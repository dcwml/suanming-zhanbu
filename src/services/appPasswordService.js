const crypto = require('node:crypto');
const settingService = require('./settingService');
const config = require('../config');
const { getPool } = require('../db/pool');

const SETTING_KEY = 'app_passwords';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const PASSWORD_LENGTH = 24;

async function list() {
  const val = await settingService.get(SETTING_KEY);
  if (!val) return [];
  try { return JSON.parse(val); } catch (err) { return []; }
}

// 事务 + 行锁串行化读改写，避免并发覆盖丢失条目
async function withItemsLocked(fn) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      'SELECT setting_value FROM settings WHERE setting_key = ? FOR UPDATE', [SETTING_KEY]
    );
    let items = [];
    if (rows.length > 0 && rows[0].setting_value) {
      try { items = JSON.parse(rows[0].setting_value); } catch (err) { items = []; }
    }
    const result = await fn(items);
    await conn.execute(
      `INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [SETTING_KEY, JSON.stringify(items)]
    );
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

function generatePassword() {
  let pw = '';
  for (let i = 0; i < PASSWORD_LENGTH; i++) pw += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return pw;
}

function formatPassword(pw) {
  return String(pw).replace(/(.{4})(?=.)/g, '$1 ');
}

async function create(name) {
  return withItemsLocked(async (items) => {
    const item = { name, password: generatePassword(), created_at: new Date().toISOString(), last_used_at: null };
    items.push(item);
    return item;
  });
}

async function remove(index) {
  await withItemsLocked(async (items) => {
    if (!Number.isInteger(index) || index < 0 || index >= items.length) throw new Error('Invalid index');
    items.splice(index, 1);
  });
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) { crypto.timingSafeEqual(bufA, bufA); return false; }
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verify(username, password) {
  const userOk = safeCompare(username || '', config.admin.username);
  const candidate = String(password || '').replace(/\s+/g, '');
  const items = await list();
  let matched = -1;
  for (let i = 0; i < items.length; i++) {
    if (safeCompare(candidate, items[i].password) && matched === -1) matched = i;
  }
  if (!userOk || matched === -1) return false;
  const matchedPassword = items[matched].password;
  await withItemsLocked(async (lockedItems) => {
    const item = lockedItems.find((it) => it.password === matchedPassword);
    if (item) item.last_used_at = new Date().toISOString();
  });
  return true;
}

module.exports = { list, create, remove, verify, generatePassword, formatPassword };
