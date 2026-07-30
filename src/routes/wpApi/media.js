const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const router = express.Router();
const mediaService = require('../../services/mediaService');
const { sendError, getBaseUrl } = require('./util');

const MIME_MAP = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf', '.txt': 'text/plain',
};

function mimeOf(filename) {
  return MIME_MAP[path.extname(filename).toLowerCase()] || 'application/octet-stream';
}

// 文件名升序排序，1-based 序号即媒体 id（spec 决策 6）
function sortedFiles() {
  return mediaService.list()
    .filter(f => f.filename !== '.gitkeep')
    .sort((a, b) => a.filename.localeCompare(b.filename));
}

function mediaObject(file, id, baseUrl) {
  const mime = mimeOf(file.filename);
  return {
    id,
    date: file.modified,
    modified: file.modified,
    slug: path.basename(file.filename, path.extname(file.filename)),
    status: 'inherit',
    title: { raw: file.filename, rendered: file.filename },
    alt_text: '',
    media_type: mime.startsWith('image/') ? 'image' : 'file',
    mime_type: mime,
    source_url: baseUrl + '/uploads/' + file.filename,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const baseUrl = await getBaseUrl(req);
    let files = sortedFiles().map((f, i) => mediaObject(f, i + 1, baseUrl));
    if (req.query.mime_type) files = files.filter(m => m.mime_type === req.query.mime_type);
    const perPage = Math.min(Math.max(parseInt(req.query.per_page, 10) || 10, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    res.set('X-WP-Total', String(files.length));
    res.set('X-WP-TotalPages', String(Math.ceil(files.length / perPage)));
    // 超尾页返回 []（w.py 用 count < per_page 终止翻页，不能返回 400）
    res.json(files.slice((page - 1) * perPage, page * perPage));
  } catch (err) { next(err); }
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const rawParser = express.raw({ type: () => true, limit: '10mb' });

function parseDispositionFilename(header) {
  if (!header) return null;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8) return decodeURIComponent(utf8[1]);
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

// 双格式：multipart/form-data（file 字段，w.py 方式）或 raw binary + Content-Disposition
router.post('/', (req, res, next) => {
  const ct = req.headers['content-type'] || '';
  if (ct.startsWith('multipart/form-data')) return upload.single('file')(req, res, next);
  return rawParser(req, res, next);
}, async (req, res, next) => {
  try {
    let originalName = null;
    let buffer = null;
    if (req.file) {
      originalName = req.file.originalname;
      buffer = req.file.buffer;
    } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
      originalName = parseDispositionFilename(req.headers['content-disposition']);
      buffer = req.body;
    }
    if (!originalName || !buffer || buffer.length === 0) {
      return sendError(res, 400, 'rest_upload_no_data', '未收到文件数据（multipart file 字段或 raw body + Content-Disposition）。');
    }
    const safeName = mediaService.uniqueFilename(mediaService.sanitizeFilename(originalName));
    const dir = mediaService.getUploadDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, safeName), buffer);
    const baseUrl = await getBaseUrl(req);
    const files = sortedFiles();
    const index = files.findIndex(f => f.filename === safeName);
    res.status(201).json(mediaObject(files[index], index + 1, baseUrl));
  } catch (err) { next(err); }
});

module.exports = router;
