const express = require('express');
const crypto = require('node:crypto');
const config = require('../../config');
const Logger = require('../../lib/logger');

const logger = new Logger('auth');
const loginRouter = express.Router();

const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function isLocked(ip) {
  const record = loginAttempts.get(ip);
  if (!record) return false;
  if (Date.now() - record.firstAttempt > WINDOW_MS) { loginAttempts.delete(ip); return false; }
  return record.count >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const record = loginAttempts.get(ip);
  if (!record || Date.now() - record.firstAttempt > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAttempt: Date.now() });
  } else { record.count++; }
  logger.info('Login failed ' + JSON.stringify({ ip, time: new Date().toISOString() }));
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) { crypto.timingSafeEqual(bufA, bufA); return false; }
  return crypto.timingSafeEqual(bufA, bufB);
}

loginRouter.get('/', (req, res) => {
  if (req.session && req.session.isAdmin) return res.redirect('/admin');
  res.render('admin/login', { error: null });
});

loginRouter.post('/', (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (isLocked(ip)) return res.status(429).render('admin/login', { error: '登录尝试过多，请 15 分钟后再试。' });

  const { username, password } = req.body;
  if (safeCompare(username || '', config.admin.username) && safeCompare(password || '', config.admin.password)) {
    loginAttempts.delete(ip);
    req.session.isAdmin = true;
    return res.redirect('/admin');
  }
  recordFailure(ip);
  res.status(401).render('admin/login', { error: '用户名或密码错误' });
});

function logoutHandler(req, res) {
  req.session.destroy(() => res.redirect('/admin/login'));
}

function _resetAttempts() { loginAttempts.clear(); }

module.exports = { loginRouter, logoutHandler, _resetAttempts };
