const express = require('express');
const router = express.Router();
const appPasswordService = require('../../services/appPasswordService');
const { sendError } = require('./util');
const Logger = require('../../lib/logger');

const logger = new Logger('wp-api');

const authAttempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function isLocked(ip) {
  const record = authAttempts.get(ip);
  if (!record) return false;
  if (Date.now() - record.firstAttempt > WINDOW_MS) { authAttempts.delete(ip); return false; }
  return record.count >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const record = authAttempts.get(ip);
  if (!record || Date.now() - record.firstAttempt > WINDOW_MS) {
    authAttempts.set(ip, { count: 1, firstAttempt: Date.now() });
  } else { record.count++; }
  logger.info('wp-api auth failed ' + JSON.stringify({ ip, time: new Date().toISOString() }));
}

async function basicAuth(req, res, next) {
  try {
    const ip = req.ip || req.connection.remoteAddress;
    if (isLocked(ip)) return sendError(res, 429, 'rest_too_many_attempts', '认证失败次数过多，请 15 分钟后再试。');
    const header = req.headers.authorization || '';
    if (!header.startsWith('Basic ')) {
      res.set('WWW-Authenticate', 'Basic realm="wp-json"');
      return sendError(res, 401, 'rest_not_logged_in', '需要 Basic Auth 认证。');
    }
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    const username = sep >= 0 ? decoded.slice(0, sep) : decoded;
    const password = sep >= 0 ? decoded.slice(sep + 1) : '';
    const ok = await appPasswordService.verify(username, password);
    if (!ok) {
      recordFailure(ip);
      res.set('WWW-Authenticate', 'Basic realm="wp-json"');
      return sendError(res, 401, 'rest_authentication_error', '用户名或应用密码错误。');
    }
    authAttempts.delete(ip);
    next();
  } catch (err) { next(err); }
}

router.use(basicAuth);
router.use(express.json({ limit: '10mb' }));

router.use('/wp/v2/users', require('./users'));
router.use('/wp/v2/media', require('./media'));

const pagesRouter = require('./pages');
router.use('/wp/v2/pages', pagesRouter);
router.use('/wp/v2/posts', pagesRouter); // posts 是 pages 的别名（spec 决策 3）

// JSON 404（不走 EJS 模板）
router.use((req, res) => { sendError(res, 404, 'rest_no_route', '未找到匹配的路由。'); });

// JSON 错误处理
router.use((err, req, res, _next) => {
  logger.error('wp-api error ' + JSON.stringify({ method: req.method, path: req.path, message: err.message }));
  sendError(res, 500, 'rest_internal_error', '服务器内部错误。');
});

function _resetAttempts() { authAttempts.clear(); }

module.exports = router;
module.exports._resetAttempts = _resetAttempts;
