const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('site routes', () => {
  let pool, app;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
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
    const defaults = [
      ['allowed_domains', ''], ['head_code', ''], ['body_end_code', ''],
      ['nav_html.zh', '<nav>ZH</nav>'], ['footer_html.zh', '<footer>ZH</footer>'],
      ['nav_html.en', '<nav>EN</nav>'], ['footer_html.en', '<footer>EN</footer>'],
    ];
    for (const [k, v] of defaults) {
      await pool.execute(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`, [k, v]);
    }
  });

  it('GET / renders home in default lang', async () => {
    const res = await request(app).get('/');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('首页内容'));
  });

  it('GET /{home_slug} redirects 301 to /', async () => {
    const res = await request(app).get('/home');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/');
  });

  it('GET /en renders English home', async () => {
    const res = await request(app).get('/en');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('Home Content'));
  });

  it('GET /en/{home_slug} redirects 301 to /en', async () => {
    const res = await request(app).get('/en/home');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/en');
  });

  it('GET /nonexistent returns 404', async () => {
    const res = await request(app).get('/nonexistent');
    assert.strictEqual(res.status, 404);
  });

  it('invalid host returns 404', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/').set('Host', 'evil.com');
    assert.strictEqual(res.status, 404);
  });

  it('valid host passes', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/').set('Host', 'example.com');
    assert.strictEqual(res.status, 200);
  });

  it('/admin not restricted by domain', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/admin/login').set('Host', 'evil.com');
    assert.strictEqual(res.status, 200);
  });

  it('SEO tags present', async () => {
    const res = await request(app).get('/').set('Host', 'example.com');
    assert.ok(res.text.includes('<title>'));
    assert.ok(res.text.includes('rel="canonical"'));
    assert.ok(res.text.includes('hreflang'));
  });
});
