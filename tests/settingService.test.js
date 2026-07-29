const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('settingService', () => {
  let pool, settingService;

  before(async () => {
    pool = await setupTestDb();
    settingService = require('../src/services/settingService');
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

  it('get returns value', async () => {
    assert.strictEqual(await settingService.get('home_slug'), 'home');
  });

  it('get returns null for missing', async () => {
    assert.strictEqual(await settingService.get('nope'), null);
  });

  it('set creates and updates', async () => {
    await settingService.set('head_code', '<script>x</script>');
    assert.strictEqual(await settingService.get('head_code'), '<script>x</script>');
    await settingService.set('head_code', '<meta>');
    assert.strictEqual(await settingService.get('head_code'), '<meta>');
  });

  it('getMultiple returns map', async () => {
    const result = await settingService.getMultiple(['home_slug', 'missing']);
    assert.strictEqual(result.home_slug, 'home');
    assert.strictEqual(result.missing, null);
  });

  it('getAllowedDomains parses newlines', async () => {
    await settingService.set('allowed_domains', 'a.com\nb.com');
    assert.deepStrictEqual(await settingService.getAllowedDomains(), ['a.com', 'b.com']);
  });

  it('getAllowedDomains empty when blank', async () => {
    assert.deepStrictEqual(await settingService.getAllowedDomains(), []);
  });

  it('getPrimaryDomain returns first', async () => {
    await settingService.set('allowed_domains', 'a.com\nb.com');
    assert.strictEqual(await settingService.getPrimaryDomain(), 'a.com');
  });
});
