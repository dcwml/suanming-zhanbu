const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin pages', () => {
  let pool, agent;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
  });

  after(async () => { await teardownTestDb(); });

  beforeEach(async () => {
    await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
    await pool.execute('TRUNCATE TABLE page_translations');
    await pool.execute('TRUNCATE TABLE pages');
    await pool.execute('TRUNCATE TABLE languages');
    await pool.execute('TRUNCATE TABLE settings');
    await pool.execute('SET FOREIGN_KEY_CHECKS = 1');
    await seed(pool);
  });

  it('lists pages', async () => {
    const res = await agent.get('/admin/pages');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('home'));
  });

  it('creates page', async () => {
    await agent.post('/admin/pages/create').send('slug=about&name=关于');
    const [rows] = await pool.execute("SELECT * FROM pages WHERE slug='about'");
    assert.strictEqual(rows.length, 1);
  });

  it('rejects invalid slug', async () => {
    const res = await agent.post('/admin/pages/create').send('slug=INVALID&name=x');
    assert.strictEqual(res.status, 400);
  });

  it('updates page with translations', async () => {
    const [pages] = await pool.execute("SELECT id FROM pages WHERE slug='home'");
    const id = pages[0].id;
    await agent.post(`/admin/pages/update/${id}`).send('name=新首页&featured_image=&content_zh=<p>ZH</p>&title_zh=T&description_zh=D&faq_zh=&content_en=<p>EN</p>&title_en=T&description_en=D&faq_en=');
    const [trans] = await pool.execute('SELECT * FROM page_translations WHERE page_id=? AND lang_code=?', [id, 'zh']);
    assert.strictEqual(trans[0].content, '<p>ZH</p>');
  });

  it('deletes page', async () => {
    await pool.execute("INSERT INTO pages (slug,name) VALUES ('temp','T')");
    const [p] = await pool.execute("SELECT id FROM pages WHERE slug='temp'");
    await agent.post('/admin/pages/delete').send(`id=${p[0].id}`);
    const [rows] = await pool.execute("SELECT * FROM pages WHERE slug='temp'");
    assert.strictEqual(rows.length, 0);
  });

  it('cannot delete home page', async () => {
    const [p] = await pool.execute("SELECT id FROM pages WHERE slug='home'");
    const res = await agent.post('/admin/pages/delete').send(`id=${p[0].id}`);
    assert.strictEqual(res.status, 400);
  });
});
