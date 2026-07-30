const { getPool } = require('../db/pool');

const RESERVED_SLUGS = ['admin', 'uploads', 'main.css', 'sitemap.xml', 'robots.txt', 'llms.txt'];
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function getAll() {
  const [rows] = await getPool().execute('SELECT * FROM pages ORDER BY created_at DESC');
  return rows;
}

async function getBySlug(slug) {
  const [pages] = await getPool().execute('SELECT * FROM pages WHERE slug = ?', [slug]);
  if (pages.length === 0) return null;
  const page = pages[0];
  const [translations] = await getPool().execute(
    'SELECT * FROM page_translations WHERE page_id = ?', [page.id]
  );
  page.translations = translations;
  return page;
}

async function getPageWithTranslation(slug, langCode) {
  const [pages] = await getPool().execute('SELECT * FROM pages WHERE slug = ?', [slug]);
  if (pages.length === 0) return null;
  const page = pages[0];
  const [translations] = await getPool().execute(
    'SELECT * FROM page_translations WHERE page_id = ? AND lang_code = ?', [page.id, langCode]
  );
  if (translations.length === 0) return null;
  return { page, translation: translations[0] };
}

async function create({ slug, name }) {
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error('Invalid slug format: must be lowercase letters, numbers, and hyphens');
  }
  const [enabledLangs] = await getPool().execute('SELECT lang_code FROM languages WHERE is_enabled = 1 AND is_default = 0');
  const langCodes = enabledLangs.map(r => r.lang_code);
  if ([...RESERVED_SLUGS, ...langCodes].includes(slug)) {
    throw new Error('Slug is reserved and cannot be used');
  }
  const [result] = await getPool().execute('INSERT INTO pages (slug, name) VALUES (?, ?)', [slug, name]);
  return result.insertId;
}

async function update(id, { name, featured_image }) {
  await getPool().execute(
    'UPDATE pages SET name = ?, featured_image = ? WHERE id = ?',
    [name, featured_image || '', id]
  );
}

async function getById(id) {
  const [rows] = await getPool().execute('SELECT * FROM pages WHERE id = ?', [id]);
  return rows[0] || null;
}

async function getTranslation(pageId, langCode) {
  const [rows] = await getPool().execute(
    'SELECT * FROM page_translations WHERE page_id = ? AND lang_code = ?', [pageId, langCode]
  );
  return rows[0] || null;
}

// 按提供的字段局部更新；无字段时仅 touch updated_at（供 API 更新 content 后刷新 modified）
async function updateBasic(id, { slug, name }) {
  const sets = [];
  const params = [];
  if (slug !== undefined) { sets.push('slug = ?'); params.push(slug); }
  if (name !== undefined) { sets.push('name = ?'); params.push(name); }
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);
  await getPool().execute(`UPDATE pages SET ${sets.join(', ')} WHERE id = ?`, params);
}

async function saveTranslation(pageId, langCode, { content, title, description, faq }) {
  await getPool().execute(
    `INSERT INTO page_translations (page_id, lang_code, content, title, description, faq)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE content = VALUES(content), title = VALUES(title), description = VALUES(description), faq = VALUES(faq)`,
    [pageId, langCode, content || '', title || '', description || '', faq || null]
  );
}

async function remove(id) {
  const [settings] = await getPool().execute("SELECT setting_value FROM settings WHERE setting_key = 'home_slug'");
  const homeSlug = settings.length > 0 ? settings[0].setting_value : null;
  if (homeSlug) {
    const [pages] = await getPool().execute('SELECT slug FROM pages WHERE id = ?', [id]);
    if (pages.length > 0 && pages[0].slug === homeSlug) {
      throw new Error('Cannot delete the home page');
    }
  }
  await getPool().execute('DELETE FROM pages WHERE id = ?', [id]);
}

module.exports = { getAll, getBySlug, getPageWithTranslation, create, update, saveTranslation, remove, getById, getTranslation, updateBasic };
module.exports.RESERVED_SLUGS = RESERVED_SLUGS;
module.exports.SLUG_PATTERN = SLUG_PATTERN;
