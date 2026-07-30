const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('wp-json users', () => {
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
    const svc = require('../src/services/appPasswordService');
    const item = await svc.create('test');
    password = item.password;
  });

  function auth(pw) {
    return 'Basic ' + Buffer.from('admin:' + (pw || password)).toString('base64');
  }

  it('no auth returns 401 rest_not_logged_in', async () => {
    const res = await request(app).get('/wp-json/wp/v2/users');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.code, 'rest_not_logged_in');
    assert.ok(res.headers['www-authenticate']);
  });

  it('wrong password returns 401 rest_authentication_error', async () => {
    const res = await request(app).get('/wp-json/wp/v2/users').set('Authorization', auth('wrongpassword0000000000x'));
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.code, 'rest_authentication_error');
  });

  it('GET /users returns array with admin user', async () => {
    const res = await request(app).get('/wp-json/wp/v2/users').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, [{ id: 1, name: 'admin', slug: 'admin' }]);
  });

  it('GET /users/me returns single user object', async () => {
    const res = await request(app).get('/wp-json/wp/v2/users/me').set('Authorization', auth());
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { id: 1, name: 'admin', slug: 'admin' });
  });

  it('spaced password format also works', async () => {
    const svc = require('../src/services/appPasswordService');
    const spaced = svc.formatPassword(password);
    const res = await request(app).get('/wp-json/wp/v2/users').set('Authorization', auth(spaced));
    assert.strictEqual(res.status, 200);
  });

  it('unknown wp-json route returns JSON 404 rest_no_route', async () => {
    const res = await request(app).get('/wp-json/wp/v2/nothing').set('Authorization', auth());
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.code, 'rest_no_route');
  });

  it('rate limit: 5 failures then 429', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).get('/wp-json/wp/v2/users').set('Authorization', auth('badbadbadbadbadbadbadbad'));
    }
    const res = await request(app).get('/wp-json/wp/v2/users').set('Authorization', auth());
    assert.strictEqual(res.status, 429);
    assert.strictEqual(res.body.code, 'rest_too_many_attempts');
  });
});
