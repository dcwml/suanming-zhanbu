const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('appPasswordService', () => {
  let pool, svc;

  before(async () => {
    pool = await setupTestDb();
    svc = require('../src/services/appPasswordService');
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

  it('generatePassword returns 24 lowercase alnum chars', () => {
    const pw = svc.generatePassword();
    assert.match(pw, /^[a-z0-9]{24}$/);
  });

  it('formatPassword groups into 6x4', () => {
    assert.strictEqual(svc.formatPassword('abcdefghijklmnopqrstuvwx'), 'abcd efgh ijkl mnop qrst uvwx');
  });

  it('create adds item and list returns it', async () => {
    const item = await svc.create('发布脚本');
    assert.strictEqual(item.name, '发布脚本');
    assert.match(item.password, /^[a-z0-9]{24}$/);
    assert.ok(item.created_at);
    assert.strictEqual(item.last_used_at, null);
    const items = await svc.list();
    assert.strictEqual(items.length, 1);
    assert.strictEqual(items[0].password, item.password);
  });

  it('list returns [] when nothing stored', async () => {
    assert.deepStrictEqual(await svc.list(), []);
  });

  it('remove deletes by index', async () => {
    await svc.create('a');
    await svc.create('b');
    await svc.remove(0);
    const items = await svc.list();
    assert.strictEqual(items.length, 1);
    assert.strictEqual(items[0].name, 'b');
  });

  it('remove with invalid index rejects', async () => {
    await svc.create('a');
    await assert.rejects(() => svc.remove(5));
    await assert.rejects(() => svc.remove(-1));
  });

  it('verify succeeds with correct username + password', async () => {
    const item = await svc.create('t');
    assert.strictEqual(await svc.verify('admin', item.password), true);
  });

  it('verify accepts spaced (formatted) password', async () => {
    const item = await svc.create('t');
    assert.strictEqual(await svc.verify('admin', svc.formatPassword(item.password)), true);
  });

  it('verify fails with wrong password', async () => {
    await svc.create('t');
    assert.strictEqual(await svc.verify('admin', 'x'.repeat(24)), false);
  });

  it('verify fails with wrong username', async () => {
    const item = await svc.create('t');
    assert.strictEqual(await svc.verify('nobody', item.password), false);
  });

  it('verify updates last_used_at on success', async () => {
    const item = await svc.create('t');
    await svc.verify('admin', item.password);
    const items = await svc.list();
    assert.ok(items[0].last_used_at);
  });
});
