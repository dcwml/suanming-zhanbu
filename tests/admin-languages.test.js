const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin languages', () => {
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

  it('lists languages', async () => {
    const res = await agent.get('/admin/languages');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('zh'));
  });

  it('creates language', async () => {
    await agent.post('/admin/languages/create').send('lang_code=ja&english_name=Japanese&locale_name=日本語&is_enabled=1');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='ja'");
    assert.strictEqual(rows.length, 1);
  });

  it('updates language', async () => {
    await agent.post('/admin/languages/update').send('lang_code=en&english_name=English US&locale_name=EN US&is_enabled=1');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='en'");
    assert.strictEqual(rows[0].english_name, 'English US');
  });

  it('cannot disable default', async () => {
    const res = await agent.post('/admin/languages/update').send('lang_code=zh&english_name=Chinese&locale_name=简体中文&is_enabled=0');
    assert.strictEqual(res.status, 400);
  });

  it('deletes language', async () => {
    await pool.execute("INSERT INTO languages VALUES ('fr','French','Français',0,1)");
    await agent.post('/admin/languages/delete').send('lang_code=fr');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='fr'");
    assert.strictEqual(rows.length, 0);
  });
});
