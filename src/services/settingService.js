const { getPool } = require('../db/pool');

async function get(key) {
  const [rows] = await getPool().execute('SELECT setting_value FROM settings WHERE setting_key = ?', [key]);
  return rows.length > 0 ? rows[0].setting_value : null;
}

async function set(key, value) {
  await getPool().execute(
    `INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [key, value]
  );
}

async function getMultiple(keys) {
  const result = {};
  for (const key of keys) {
    result[key] = await get(key);
  }
  return result;
}

async function getAllowedDomains() {
  const val = await get('allowed_domains');
  if (!val || !val.trim()) return [];
  return val.split('\n').map(d => d.trim()).filter(Boolean);
}

async function getPrimaryDomain() {
  const domains = await getAllowedDomains();
  return domains.length > 0 ? domains[0] : null;
}

module.exports = { get, set, getMultiple, getAllowedDomains, getPrimaryDomain };
