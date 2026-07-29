const fs = require('node:fs');
const path = require('node:path');
const { getPool } = require('./pool');

async function initDatabase() {
  const pool = getPool();
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
  for (const stmt of statements) {
    await pool.execute(stmt);
  }

  // Seed: default language zh
  await pool.execute(
    `INSERT IGNORE INTO languages (lang_code, english_name, locale_name, is_default, is_enabled) VALUES (?, ?, ?, 1, 1)`,
    ['zh', 'Chinese', '简体中文']
  );
  // Seed: english
  await pool.execute(
    `INSERT IGNORE INTO languages (lang_code, english_name, locale_name, is_default, is_enabled) VALUES (?, ?, ?, 0, 1)`,
    ['en', 'English', 'English']
  );

  // Seed: home page
  const [pages] = await pool.execute('SELECT id FROM pages WHERE slug = ?', ['home']);
  if (pages.length === 0) {
    const [result] = await pool.execute(
      'INSERT INTO pages (slug, name) VALUES (?, ?)', ['home', '首页']
    );
    await pool.execute(
      'INSERT INTO page_translations (page_id, lang_code, content, title, description) VALUES (?, ?, ?, ?, ?)',
      [result.insertId, 'zh', '<h1>欢迎来到算命占卜</h1>', '算命占卜 - 首页', '专业的算命占卜服务']
    );
  }

  // Seed: home_slug setting
  await pool.execute(
    `INSERT IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)`,
    ['home_slug', 'home']
  );
}

module.exports = { initDatabase };
