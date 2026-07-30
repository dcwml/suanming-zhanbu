const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

const testUploadDir = path.join(__dirname, '..', 'test-uploads');

describe('wp-json media', () => {
  let pool, app, password;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
  });

  after(async () => {
    await teardownTestDb();
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
  });

  beforeEach(async () => {
    require('../src/routes/wpApi')._resetAttempts();
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
    fs.mkdirSync(testUploadDir, { recursive: true });
    await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
    await pool.execute('TRUNCATE TABLE page_translations');
    await pool.execute('TRUNCATE TABLE pages');
    await pool.execute('TRUNCATE TABLE languages');
    await pool.execute('TRUNCATE TABLE settings');
    await pool.execute('SET FOREIGN_KEY_CHECKS = 1');
    await seed(pool);
    const svc = require('../src/services/appPasswordService');
    password = (await svc.create('test')).password;
  });

  function auth() {
    return 'Basic ' + Buffer.from('admin:' + password).toString('base64');
  }

  it('requires auth', async () => {
    const res = await request(app).get('/wp-json/wp/v2/media');
    assert.strictEqual(res.status, 401);
  });

  it('lists files sorted by filename asc with 1-based ids', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'b.png'), 'b');
    fs.writeFileSync(path.join(testUploadDir, 'a.png'), 'a');
    const res = await request(app).get('/wp-json/wp/v2/media').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 2);
    assert.strictEqual(res.body[0].id, 1);
    assert.strictEqual(res.body[0].title.rendered, 'a.png');
    assert.strictEqual(res.body[0].mime_type, 'image/png');
    assert.strictEqual(res.body[0].media_type, 'image');
    assert.ok(res.body[0].source_url.endsWith('/uploads/a.png'));
    assert.strictEqual(res.body[1].id, 2);
    assert.strictEqual(res.headers['x-wp-total'], '2');
    assert.strictEqual(res.headers['x-wp-totalpages'], '1');
  });

  it('excludes .gitkeep from list', async () => {
    fs.writeFileSync(path.join(testUploadDir, '.gitkeep'), '');
    fs.writeFileSync(path.join(testUploadDir, 'a.png'), 'a');
    const res = await request(app).get('/wp-json/wp/v2/media').set('Authorization', auth());
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].title.rendered, 'a.png');
  });

  it('paginates with per_page and page', async () => {
    for (const name of ['a.png', 'b.png', 'c.png']) {
      fs.writeFileSync(path.join(testUploadDir, name), 'x');
    }
    const res = await request(app).get('/wp-json/wp/v2/media?per_page=2&page=2').set('Authorization', auth());
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].title.rendered, 'c.png');
    assert.strictEqual(res.headers['x-wp-total'], '3');
    assert.strictEqual(res.headers['x-wp-totalpages'], '2');
  });

  it('page beyond last returns empty array (w.py 翻页终止)', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'a.png'), 'a');
    const res = await request(app).get('/wp-json/wp/v2/media?per_page=100&page=99').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, []);
  });

  it('filters by mime_type', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'a.png'), 'a');
    fs.writeFileSync(path.join(testUploadDir, 'b.txt'), 'b');
    const res = await request(app).get('/wp-json/wp/v2/media?mime_type=image/png').set('Authorization', auth());
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].title.rendered, 'a.png');
  });

  it('uploads via multipart form-data (w.py 方式)', async () => {
    const res = await request(app).post('/wp-json/wp/v2/media')
      .set('Authorization', auth())
      .attach('file', Buffer.from('hello'), 'hello.png');
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.title.rendered, 'hello.png');
    assert.ok(res.body.id >= 1);
    assert.ok(res.body.source_url.endsWith('/uploads/hello.png'));
    assert.ok(fs.existsSync(path.join(testUploadDir, 'hello.png')));
  });

  it('uploads via raw binary with Content-Disposition', async () => {
    const res = await request(app).post('/wp-json/wp/v2/media')
      .set('Authorization', auth())
      .set('Content-Type', 'image/png')
      .set('Content-Disposition', 'attachment; filename="raw.png"')
      .send(Buffer.from('data'));
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.title.rendered, 'raw.png');
    assert.ok(fs.existsSync(path.join(testUploadDir, 'raw.png')));
  });

  it('upload without file returns 400 rest_upload_no_data', async () => {
    const res = await request(app).post('/wp-json/wp/v2/media')
      .set('Authorization', auth())
      .set('Content-Type', 'image/png')
      .send(Buffer.alloc(0));
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_upload_no_data');
  });

  it('duplicate filename gets uniquified', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'hello.png'), 'old');
    const res = await request(app).post('/wp-json/wp/v2/media')
      .set('Authorization', auth())
      .attach('file', Buffer.from('new'), 'hello.png');
    assert.strictEqual(res.status, 201);
    assert.notStrictEqual(res.body.title.rendered, 'hello.png');
    assert.ok(res.body.title.rendered.startsWith('hello-'));
    assert.strictEqual(fs.readFileSync(path.join(testUploadDir, 'hello.png'), 'utf8'), 'old');
  });
});
