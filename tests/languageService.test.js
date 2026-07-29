const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('languageService', () => {
  let pool, languageService;

  before(async () => {
    pool = await setupTestDb();
    languageService = require('../src/services/languageService');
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

  it('getAll returns all languages', async () => {
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 2);
  });

  it('getEnabled returns only enabled', async () => {
    await pool.execute(`UPDATE languages SET is_enabled = 0 WHERE lang_code = 'en'`);
    const langs = await languageService.getEnabled();
    assert.strictEqual(langs.length, 1);
    assert.strictEqual(langs[0].lang_code, 'zh');
  });

  it('getDefault returns zh', async () => {
    const lang = await languageService.getDefault();
    assert.strictEqual(lang.lang_code, 'zh');
  });

  it('create adds a language', async () => {
    await languageService.create({ lang_code: 'ja', english_name: 'Japanese', locale_name: '日本語', is_enabled: 1 });
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 3);
  });

  it('update modifies a language', async () => {
    await languageService.update('en', { english_name: 'English US', locale_name: 'English (US)', is_enabled: 1 });
    const langs = await languageService.getAll();
    const en = langs.find(l => l.lang_code === 'en');
    assert.strictEqual(en.english_name, 'English US');
  });

  it('cannot delete default language', async () => {
    await assert.rejects(() => languageService.remove('zh'), /default/i);
  });

  it('cannot delete language with translations', async () => {
    await assert.rejects(() => languageService.remove('en'), /translation/i);
  });

  it('delete removes language without translations', async () => {
    await languageService.create({ lang_code: 'fr', english_name: 'French', locale_name: 'Français', is_enabled: 1 });
    await languageService.remove('fr');
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 2);
  });
});
