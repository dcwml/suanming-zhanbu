const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');
const { _resetAttempts } = require('../src/routes/admin/auth');

describe('admin app-passwords', () => {
  let pool, app;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
  });

  after(async () => { await teardownTestDb(); });

  beforeEach(async () => {
    _resetAttempts();
    await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
    await pool.execute('TRUNCATE TABLE page_translations');
    await pool.execute('TRUNCATE TABLE pages');
    await pool.execute('TRUNCATE TABLE languages');
    await pool.execute('TRUNCATE TABLE settings');
    await pool.execute('SET FOREIGN_KEY_CHECKS = 1');
    await seed(pool);
  });

  async function loginAgent() {
    const agent = request.agent(app);
    await agent.post('/admin/login').send('username=admin&password=testpass');
    return agent;
  }

  it('unauthenticated GET redirects to login', async () => {
    const res = await request(app).get('/admin/app-passwords');
    assert.strictEqual(res.status, 302);
    assert.ok(res.headers.location.includes('/admin/login'));
  });

  it('GET returns 200 with empty list', async () => {
    const agent = await loginAgent();
    const res = await agent.get('/admin/app-passwords');
    assert.strictEqual(res.status, 200);
  });

  it('POST creates and redirects with created=1 (PRG)', async () => {
    const agent = await loginAgent();
    const res = await agent.post('/admin/app-passwords').send('name=publish-script');
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, '/admin/app-passwords?created=1');
    const svc = require('../src/services/appPasswordService');
    const items = await svc.list();
    assert.strictEqual(items.length, 1);
    assert.strictEqual(items[0].name, 'publish-script');
  });

  it('POST with empty name returns 400', async () => {
    const agent = await loginAgent();
    const res = await agent.post('/admin/app-passwords').send('name=   ');
    assert.strictEqual(res.status, 400);
  });

  it('list page shows formatted password', async () => {
    const svc = require('../src/services/appPasswordService');
    const item = await svc.create('t1');
    const agent = await loginAgent();
    const res = await agent.get('/admin/app-passwords');
    assert.ok(res.text.includes(svc.formatPassword(item.password)));
    assert.ok(res.text.includes('t1'));
  });

  it('POST /delete removes item by index', async () => {
    const svc = require('../src/services/appPasswordService');
    await svc.create('a');
    await svc.create('b');
    const agent = await loginAgent();
    const res = await agent.post('/admin/app-passwords/delete').send('index=0');
    assert.strictEqual(res.status, 302);
    const items = await svc.list();
    assert.strictEqual(items.length, 1);
    assert.strictEqual(items[0].name, 'b');
  });

  it('POST /delete with invalid index returns 400', async () => {
    const agent = await loginAgent();
    const res = await agent.post('/admin/app-passwords/delete').send('index=9');
    assert.strictEqual(res.status, 400);
  });
});
