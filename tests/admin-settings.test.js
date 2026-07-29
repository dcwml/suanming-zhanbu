const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin settings', () => {
  let pool, agent;
  const publicDir = path.join(__dirname, '..', 'public');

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
    await pool.execute(`INSERT INTO settings (setting_key, setting_value) VALUES ('allowed_domains', 'example.com') ON DUPLICATE KEY UPDATE setting_value = 'example.com'`);
  });

  it('shows settings form', async () => {
    const res = await agent.get('/admin/settings');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('allowed_domains'));
  });

  it('saves settings', async () => {
    await agent.post('/admin/settings').send('allowed_domains=example.com&home_slug=home&head_code=<meta>&body_end_code=&nav_html_zh=<nav>&footer_html_zh=<f>&nav_html_en=&footer_html_en=&sitemap_xml=&robots_txt=&llms_txt=');
    const [rows] = await pool.execute("SELECT setting_value FROM settings WHERE setting_key='head_code'");
    assert.strictEqual(rows[0].setting_value, '<meta>');
  });

  it('generates sitemap', async () => {
    await agent.post('/admin/settings/generate-sitemap');
    const [rows] = await pool.execute("SELECT setting_value FROM settings WHERE setting_key='sitemap_xml'");
    assert.ok(rows[0].setting_value.includes('<urlset'));
  });

  it('writes static files on save', async () => {
    await agent.post('/admin/settings').send('allowed_domains=example.com&home_slug=home&head_code=&body_end_code=&nav_html_zh=&footer_html_zh=&nav_html_en=&footer_html_en=&sitemap_xml=&robots_txt=custom-robots&llms_txt=custom-llms');
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8'), 'custom-robots');
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'llms.txt'), 'utf8'), 'custom-llms');
  });
});
