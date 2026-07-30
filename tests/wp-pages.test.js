const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('wp-json pages/posts', () => {
  let pool, app, password;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
  });

  after(async () => { await teardownTestDb(); });

  beforeEach(async () => {
    require('../src/routes/wpApi')._resetAttempts();
    await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
    await pool.execute('TRUNCATE TABLE page_translations');
    await pool.execute('TRUNCATE TABLE pages');
    await pool.execute('TRUNCATE TABLE languages');
    await pool.execute('TRUNCATE TABLE settings');
    await pool.execute('SET FOREIGN_KEY_CHECKS = 1');
    await seed(pool);
    // seed() 会插入 home 页面；本文件的断言以空 pages 表为前提，只保留语言与设置
    await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
    await pool.execute('TRUNCATE TABLE page_translations');
    await pool.execute('TRUNCATE TABLE pages');
    await pool.execute('SET FOREIGN_KEY_CHECKS = 1');
    const svc = require('../src/services/appPasswordService');
    password = (await svc.create('test')).password;
  });

  function auth() {
    return 'Basic ' + Buffer.from('admin:' + password).toString('base64');
  }

  async function createViaApi(body) {
    return request(app).post('/wp-json/wp/v2/pages').set('Authorization', auth()).send(body);
  }

  it('requires auth', async () => {
    const res = await request(app).get('/wp-json/wp/v2/pages');
    assert.strictEqual(res.status, 401);
  });

  it('GET /pages returns [] when empty', async () => {
    const res = await request(app).get('/wp-json/wp/v2/pages').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, []);
    assert.strictEqual(res.headers['x-wp-total'], '0');
  });

  it('POST /pages creates page with explicit slug (w.py create)', async () => {
    const res = await createViaApi({ title: 'Hello World', slug: 'hello-world', content: '<p>Hi</p>', status: 'draft', parent: 3 });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.slug, 'hello-world');
    assert.strictEqual(res.body.title.raw, 'Hello World');
    assert.strictEqual(res.body.content.raw, '<p>Hi</p>');
    assert.strictEqual(res.body.status, 'publish'); // status 忽略，固定 publish
    assert.strictEqual(res.body.parent, 0);         // parent 忽略，固定 0
    assert.ok(res.body.modified);                    // w.py pull/push 依赖
    assert.ok(Number.isInteger(res.body.id));
  });

  it('POST /pages without slug generates slug from title', async () => {
    const res = await createViaApi({ title: 'My New Page!', content: '<p>x</p>' });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.slug, 'my-new-page');
  });

  it('POST /pages without title returns 400 rest_missing_callback_param', async () => {
    const res = await createViaApi({ content: '<p>x</p>' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_missing_callback_param');
  });

  it('POST /pages with duplicate explicit slug returns 400 rest_slug_exists', async () => {
    await createViaApi({ title: 'A', slug: 'dup' });
    const res = await createViaApi({ title: 'B', slug: 'dup' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_slug_exists');
  });

  it('auto-generated duplicate slug gets uniquified', async () => {
    await createViaApi({ title: 'Same Title' });
    const res = await createViaApi({ title: 'Same Title' });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.slug, 'same-title-2');
  });

  it('POST /pages with invalid explicit slug returns 400', async () => {
    const res = await createViaApi({ title: 'X', slug: 'Bad Slug!' });
    assert.strictEqual(res.status, 400);
  });

  it('GET /pages lists with title.raw/content.raw/modified (w.py cmd_pages/_pull_one)', async () => {
    await createViaApi({ title: 'P1', slug: 'p1', content: '<p>c1</p>' });
    const res = await request(app).get('/wp-json/wp/v2/pages?context=edit&status=publish,draft').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].title.raw, 'P1');
    assert.strictEqual(res.body[0].content.raw, '<p>c1</p>');
    assert.ok(res.body[0].modified);
    assert.strictEqual(res.headers['x-wp-total'], '1');
  });

  it('GET /pages paginates', async () => {
    for (let i = 1; i <= 3; i++) await createViaApi({ title: 'P' + i, slug: 'p' + i });
    const res = await request(app).get('/wp-json/wp/v2/pages?per_page=2&page=2').set('Authorization', auth());
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.headers['x-wp-totalpages'], '2');
  });

  it('GET /pages/:id returns full detail', async () => {
    const created = await createViaApi({ title: 'D', slug: 'd', content: '<p>detail</p>' });
    const res = await request(app).get('/wp-json/wp/v2/pages/' + created.body.id).set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.content.raw, '<p>detail</p>');
    assert.strictEqual(res.body.content.rendered, '<p>detail</p>');
  });

  it('GET /pages/:id with unknown id returns 404 rest_post_invalid_id', async () => {
    const res = await request(app).get('/wp-json/wp/v2/pages/999999').set('Authorization', auth());
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.code, 'rest_post_invalid_id');
  });

  it('GET /pages/abc (non-numeric) returns 404 rest_no_route', async () => {
    const res = await request(app).get('/wp-json/wp/v2/pages/abc').set('Authorization', auth());
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.code, 'rest_no_route');
  });

  it('POST /pages/:id updates content only (w.py push)', async () => {
    const created = await createViaApi({ title: 'U', slug: 'u', content: '<p>old</p>' });
    const res = await request(app).post('/wp-json/wp/v2/pages/' + created.body.id)
      .set('Authorization', auth()).send({ content: '<p>new</p>' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.content.raw, '<p>new</p>');
    assert.strictEqual(res.body.title.raw, 'U'); // 未传字段保持不变
  });

  it('PUT /pages/:id behaves same as POST', async () => {
    const created = await createViaApi({ title: 'V', slug: 'v' });
    const res = await request(app).put('/wp-json/wp/v2/pages/' + created.body.id)
      .set('Authorization', auth()).send({ title: 'V2' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.title.raw, 'V2');
  });

  it('update slug to an existing one returns 400 rest_slug_exists', async () => {
    await createViaApi({ title: 'A', slug: 'a' });
    const b = await createViaApi({ title: 'B', slug: 'b' });
    const res = await request(app).post('/wp-json/wp/v2/pages/' + b.body.id)
      .set('Authorization', auth()).send({ slug: 'a' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_slug_exists');
  });

  it('update slug to an enabled language code returns 400 and keeps slug', async () => {
    const created = await createViaApi({ title: 'L', slug: 'lang-page' });
    const res = await request(app).post('/wp-json/wp/v2/pages/' + created.body.id)
      .set('Authorization', auth()).send({ slug: 'en' }); // seed 启用 zh(默认)/en
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_slug_exists');
    const detail = await request(app).get('/wp-json/wp/v2/pages/' + created.body.id).set('Authorization', auth());
    assert.strictEqual(detail.body.slug, 'lang-page');
  });

  it('over-long explicit slug returns 400 rest_invalid_param', async () => {
    const res = await createViaApi({ title: 'X', slug: 'a'.repeat(192) });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_invalid_param');
  });

  it('over-long title returns 400 rest_invalid_param', async () => {
    const res = await createViaApi({ title: 't'.repeat(192), slug: 'ok-slug' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.code, 'rest_invalid_param');
  });

  it('posts endpoints are an alias of pages', async () => {
    const created = await request(app).post('/wp-json/wp/v2/posts')
      .set('Authorization', auth()).send({ title: 'Blog', slug: 'blog-1', content: '<p>b</p>' });
    assert.strictEqual(created.status, 201);
    const list = await request(app).get('/wp-json/wp/v2/posts').set('Authorization', auth());
    assert.strictEqual(list.body.length, 1);
    const viaPages = await request(app).get('/wp-json/wp/v2/pages/' + created.body.id).set('Authorization', auth());
    assert.strictEqual(viaPages.status, 200); // 同一数据两个入口
  });
});
