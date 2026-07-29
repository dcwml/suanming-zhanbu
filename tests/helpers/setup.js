const mysql = require('mysql2/promise');
const fs = require('node:fs');
const path = require('node:path');

// Set test env before any src module is loaded
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || '';
process.env.DB_NAME = process.env.DB_NAME_TEST || 'suanming_zhanbu_test';
process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'testpass';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret';
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'test-uploads');

let pool;

async function setupTestDb() {
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 5,
  });

  await pool.execute('SET FOREIGN_KEY_CHECKS = 0');
  await pool.execute('DROP TABLE IF EXISTS page_translations');
  await pool.execute('DROP TABLE IF EXISTS pages');
  await pool.execute('DROP TABLE IF EXISTS languages');
  await pool.execute('DROP TABLE IF EXISTS settings');
  await pool.execute('SET FOREIGN_KEY_CHECKS = 1');

  const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'db', 'schema.sql'), 'utf8');
  const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
  for (const stmt of statements) {
    await pool.execute(stmt);
  }

  const { setPool } = require('../../src/db/pool');
  setPool(pool);

  return pool;
}

async function teardownTestDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

async function seed(p) {
  const db = p || pool;
  await db.execute(
    `INSERT IGNORE INTO languages (lang_code, english_name, locale_name, is_default, is_enabled) VALUES ('zh', 'Chinese', '简体中文', 1, 1)`
  );
  await db.execute(
    `INSERT IGNORE INTO languages (lang_code, english_name, locale_name, is_default, is_enabled) VALUES ('en', 'English', 'English', 0, 1)`
  );
  const [result] = await db.execute(`INSERT INTO pages (slug, name) VALUES ('home', '首页')`);
  const pageId = result.insertId;
  await db.execute(
    `INSERT INTO page_translations (page_id, lang_code, content, title, description) VALUES (?, 'zh', '<h1>首页内容</h1>', '首页标题', '首页描述')`,
    [pageId]
  );
  await db.execute(
    `INSERT INTO page_translations (page_id, lang_code, content, title, description) VALUES (?, 'en', '<h1>Home Content</h1>', 'Home Title', 'Home Description')`,
    [pageId]
  );
  await db.execute(`INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('home_slug', 'home')`);
  await db.execute(`INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('allowed_domains', '')`);
  return { pageId };
}

module.exports = { setupTestDb, teardownTestDb, seed };
