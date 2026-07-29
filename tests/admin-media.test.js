const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

const testUploadDir = path.join(__dirname, '..', 'test-uploads');

describe('admin media', () => {
  let pool, agent;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
  });

  after(async () => {
    await teardownTestDb();
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
  });

  beforeEach(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
    fs.mkdirSync(testUploadDir, { recursive: true });
  });

  it('lists files', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'test.png'), 'data');
    const res = await agent.get('/admin/media');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('test.png'));
  });

  it('uploads file', async () => {
    const res = await agent.post('/admin/media/upload').attach('file', Buffer.from('hello'), 'hello.txt');
    assert.strictEqual(res.status, 302);
    assert.ok(fs.existsSync(path.join(testUploadDir, 'hello.txt')));
  });

  it('deletes file', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'del.txt'), 'data');
    await agent.post('/admin/media/delete').send('filename=del.txt');
    assert.ok(!fs.existsSync(path.join(testUploadDir, 'del.txt')));
  });

  it('rejects path traversal', async () => {
    const res = await agent.post('/admin/media/delete').send('filename=../secret.txt');
    assert.strictEqual(res.status, 400);
  });
});
