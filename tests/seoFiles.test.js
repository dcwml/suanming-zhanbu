const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('seoFiles', () => {
  let pool, seoFiles;
  const publicDir = path.join(__dirname, '..', 'public');

  before(async () => {
    pool = await setupTestDb();
    seoFiles = require('../src/lib/seoFiles');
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

  it('generateSitemap produces valid urlset', async () => {
    const xml = await seoFiles.generateSitemap();
    assert.ok(xml.includes('<?xml'));
    assert.ok(xml.includes('<urlset'));
    assert.ok(xml.includes('https://example.com/'));
    assert.ok(xml.includes('hreflang="x-default"'));
  });

  it('writeSeoFile writes to public dir', () => {
    seoFiles.writeSeoFile('robots.txt', 'User-agent: *');
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8'), 'User-agent: *');
  });

  it('defaultRobots has correct content', () => {
    const content = seoFiles.defaultRobots('example.com');
    assert.ok(content.includes('Disallow: /admin'));
    assert.ok(content.includes('Sitemap: https://example.com/sitemap.xml'));
  });

  it('defaultLlms includes domain', () => {
    assert.ok(seoFiles.defaultLlms('example.com').includes('example.com'));
  });

  it('rebuildIfMissing creates missing files', async () => {
    for (const f of ['sitemap.xml', 'robots.txt', 'llms.txt']) {
      const fp = path.join(publicDir, f);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    await pool.execute(`INSERT INTO settings (setting_key, setting_value) VALUES ('robots_txt', 'custom') ON DUPLICATE KEY UPDATE setting_value = 'custom'`);
    await seoFiles.rebuildIfMissing();
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8'), 'custom');
  });
});
