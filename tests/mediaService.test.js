const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const testUploadDir = path.join(__dirname, '..', 'test-uploads');
process.env.UPLOAD_DIR = testUploadDir;
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || '';
process.env.DB_NAME = process.env.DB_NAME || 'suanming_zhanbu_test';
process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'testpass';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret';

describe('mediaService', () => {
  let mediaService;

  before(() => { mediaService = require('../src/services/mediaService'); });

  beforeEach(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
    fs.mkdirSync(testUploadDir, { recursive: true });
  });

  after(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
  });

  it('list returns files with metadata', () => {
    fs.writeFileSync(path.join(testUploadDir, 'test.png'), 'fake');
    const files = mediaService.list();
    assert.strictEqual(files.length, 1);
    assert.strictEqual(files[0].filename, 'test.png');
    assert.ok(files[0].url.includes('/uploads/test.png'));
  });

  it('sanitizeFilename removes dangerous chars', () => {
    assert.strictEqual(mediaService.sanitizeFilename('../evil.png'), 'evil.png');
    assert.strictEqual(mediaService.sanitizeFilename('my file.png'), 'my-file.png');
    assert.strictEqual(mediaService.sanitizeFilename('a/b\\c.jpg'), 'abc.jpg');
  });

  it('delete removes file', () => {
    fs.writeFileSync(path.join(testUploadDir, 'del.txt'), 'data');
    mediaService.deleteFile('del.txt');
    assert.ok(!fs.existsSync(path.join(testUploadDir, 'del.txt')));
  });

  it('delete rejects path traversal', () => {
    assert.throws(() => mediaService.deleteFile('../secret.txt'), /invalid/i);
    assert.throws(() => mediaService.deleteFile('a/b.txt'), /invalid/i);
  });
});
