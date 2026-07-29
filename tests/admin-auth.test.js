const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');
const { _resetAttempts } = require('../src/routes/admin/auth');

describe('admin auth', () => {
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

  it('GET /admin/login returns 200', async () => {
    const res = await request(app).get('/admin/login');
    assert.strictEqual(res.status, 200);
  });

  it('unauthenticated /admin redirects', async () => {
    const res = await request(app).get('/admin');
    assert.strictEqual(res.status, 302);
    assert.ok(res.headers.location.includes('/admin/login'));
  });

  it('login with correct creds redirects to /admin', async () => {
    const res = await request(app).post('/admin/login').send('username=admin&password=testpass');
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, '/admin');
  });

  it('login with wrong creds returns 401', async () => {
    const res = await request(app).post('/admin/login').send('username=admin&password=wrong');
    assert.strictEqual(res.status, 401);
  });

  it('brute force: 5 fails then 429', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post('/admin/login').send('username=admin&password=wrong');
    }
    const res = await request(app).post('/admin/login').send('username=admin&password=wrong');
    assert.strictEqual(res.status, 429);
  });

  it('authenticated access works', async () => {
    const agent = request.agent(app);
    await agent.post('/admin/login').send('username=admin&password=testpass');
    const res = await agent.get('/admin');
    assert.strictEqual(res.status, 200);
  });

  it('logout destroys session', async () => {
    const agent = request.agent(app);
    await agent.post('/admin/login').send('username=admin&password=testpass');
    await agent.post('/admin/logout');
    const res = await agent.get('/admin');
    assert.strictEqual(res.status, 302);
  });
});
