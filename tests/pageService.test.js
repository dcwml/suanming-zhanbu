const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('pageService', () => {
  let pool, pageService;

  before(async () => {
    pool = await setupTestDb();
    pageService = require('../src/services/pageService');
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

  it('getAll returns pages', async () => {
    const pages = await pageService.getAll();
    assert.strictEqual(pages.length, 1);
    assert.strictEqual(pages[0].slug, 'home');
  });

  it('getBySlug returns page with translations', async () => {
    const page = await pageService.getBySlug('home');
    assert.strictEqual(page.slug, 'home');
    assert.strictEqual(page.translations.length, 2);
  });

  it('getBySlug returns null for missing', async () => {
    assert.strictEqual(await pageService.getBySlug('nope'), null);
  });

  it('getPageWithTranslation returns specific lang', async () => {
    const result = await pageService.getPageWithTranslation('home', 'zh');
    assert.strictEqual(result.translation.content, '<h1>首页内容</h1>');
  });

  it('create adds a page', async () => {
    await pageService.create({ slug: 'about', name: '关于' });
    const pages = await pageService.getAll();
    assert.strictEqual(pages.length, 2);
  });

  it('create rejects reserved slugs', async () => {
    await assert.rejects(() => pageService.create({ slug: 'admin', name: 'x' }), /reserved/i);
    await assert.rejects(() => pageService.create({ slug: 'en', name: 'x' }), /reserved/i);
  });

  it('create rejects invalid slug format', async () => {
    await assert.rejects(() => pageService.create({ slug: 'Hello World', name: 'x' }), /format/i);
  });

  it('update modifies page', async () => {
    const pages = await pageService.getAll();
    await pageService.update(pages[0].id, { name: '新名称', featured_image: '/uploads/img.png' });
    const updated = await pageService.getBySlug('home');
    assert.strictEqual(updated.name, '新名称');
  });

  it('saveTranslation upserts', async () => {
    const pages = await pageService.getAll();
    await pageService.saveTranslation(pages[0].id, 'zh', {
      content: '<p>更新</p>', title: '新标题', description: '新描述', faq: null
    });
    const result = await pageService.getPageWithTranslation('home', 'zh');
    assert.strictEqual(result.translation.content, '<p>更新</p>');
  });

  it('remove deletes page', async () => {
    await pageService.create({ slug: 'temp', name: 'Temp' });
    const page = await pageService.getBySlug('temp');
    await pageService.remove(page.id);
    assert.strictEqual(await pageService.getBySlug('temp'), null);
  });

  it('remove rejects home page', async () => {
    const pages = await pageService.getAll();
    await assert.rejects(() => pageService.remove(pages[0].id), /home/i);
  });

  it('create returns insertId', async () => {
    const id = await pageService.create({ slug: 'ret-id', name: 'RetId' });
    assert.ok(Number.isInteger(id) && id > 0);
  });

  it('getById returns page or null', async () => {
    const id = await pageService.create({ slug: 'byid', name: 'ById' });
    const page = await pageService.getById(id);
    assert.strictEqual(page.slug, 'byid');
    assert.strictEqual(await pageService.getById(999999), null);
  });

  it('getTranslation returns row or null', async () => {
    const id = await pageService.create({ slug: 'tr', name: 'Tr' });
    assert.strictEqual(await pageService.getTranslation(id, 'en'), null);
    await pageService.saveTranslation(id, 'en', { content: '<p>c</p>', title: 't' });
    const tr = await pageService.getTranslation(id, 'en');
    assert.strictEqual(tr.content, '<p>c</p>');
    assert.strictEqual(tr.title, 't');
  });

  it('updateBasic updates provided fields only', async () => {
    const id = await pageService.create({ slug: 'ub', name: 'Old' });
    await pageService.updateBasic(id, { slug: 'ub-new' });
    let page = await pageService.getById(id);
    assert.strictEqual(page.slug, 'ub-new');
    assert.strictEqual(page.name, 'Old');
    await pageService.updateBasic(id, { name: 'New' });
    page = await pageService.getById(id);
    assert.strictEqual(page.slug, 'ub-new');
    assert.strictEqual(page.name, 'New');
  });

  it('updateBasic with no fields still touches updated_at', async () => {
    const id = await pageService.create({ slug: 'touch', name: 'T' });
    await pageService.updateBasic(id, {});
    const page = await pageService.getById(id);
    assert.ok(page.updated_at);
  });
});
