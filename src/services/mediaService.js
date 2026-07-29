const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

function getUploadDir() {
  return path.resolve(config.uploadDir);
}

function sanitizeFilename(filename) {
  let safe = filename.replace(/[/\\]/g, '');
  safe = safe.replace(/\.\./g, '');
  safe = safe.replace(/\s+/g, '-');
  return safe;
}

function list() {
  const dir = getUploadDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => fs.statSync(path.join(dir, f)).isFile())
    .map(filename => {
      const stat = fs.statSync(path.join(dir, filename));
      return { filename, size: stat.size, modified: stat.mtime, url: `/uploads/${filename}` };
    })
    .sort((a, b) => b.modified - a.modified);
}

function deleteFile(filename) {
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw new Error('Invalid filename');
  }
  const filePath = path.join(getUploadDir(), filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function uniqueFilename(filename) {
  const dir = getUploadDir();
  if (!fs.existsSync(path.join(dir, filename))) return filename;
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  return `${base}-${Date.now()}${ext}`;
}

module.exports = { getUploadDir, sanitizeFilename, list, deleteFile, uniqueFilename };
