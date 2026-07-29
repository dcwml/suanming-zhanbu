const { getPool } = require('../db/pool');

async function getAll() {
  const [rows] = await getPool().execute('SELECT * FROM languages ORDER BY is_default DESC, lang_code');
  return rows;
}

async function getEnabled() {
  const [rows] = await getPool().execute('SELECT * FROM languages WHERE is_enabled = 1 ORDER BY is_default DESC, lang_code');
  return rows;
}

async function getDefault() {
  const [rows] = await getPool().execute('SELECT * FROM languages WHERE is_default = 1 LIMIT 1');
  return rows[0] || null;
}

async function getByCode(langCode) {
  const [rows] = await getPool().execute('SELECT * FROM languages WHERE lang_code = ?', [langCode]);
  return rows[0] || null;
}

async function create({ lang_code, english_name, locale_name, is_enabled }) {
  await getPool().execute(
    'INSERT INTO languages (lang_code, english_name, locale_name, is_default, is_enabled) VALUES (?, ?, ?, 0, ?)',
    [lang_code, english_name, locale_name, is_enabled ? 1 : 0]
  );
}

async function update(langCode, { english_name, locale_name, is_enabled }) {
  await getPool().execute(
    'UPDATE languages SET english_name = ?, locale_name = ?, is_enabled = ? WHERE lang_code = ?',
    [english_name, locale_name, is_enabled ? 1 : 0, langCode]
  );
}

async function remove(langCode) {
  const lang = await getByCode(langCode);
  if (!lang) throw new Error('Language not found');
  if (lang.is_default) throw new Error('Cannot delete default language');
  const [refs] = await getPool().execute(
    'SELECT COUNT(*) as cnt FROM page_translations WHERE lang_code = ?', [langCode]
  );
  if (refs[0].cnt > 0) throw new Error('Cannot delete language with existing translations');
  await getPool().execute('DELETE FROM languages WHERE lang_code = ?', [langCode]);
}

module.exports = { getAll, getEnabled, getDefault, getByCode, create, update, remove };
