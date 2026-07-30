const crypto = require('node:crypto');
const settingService = require('./settingService');
const config = require('../config');

const SETTING_KEY = 'app_passwords';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const PASSWORD_LENGTH = 24;

async function list() {
  const val = await settingService.get(SETTING_KEY);
  if (!val) return [];
  try { return JSON.parse(val); } catch (err) { return []; }
}

async function save(items) {
  await settingService.set(SETTING_KEY, JSON.stringify(items));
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
  const items = await list();
  const item = { name, password: generatePassword(), created_at: new Date().toISOString(), last_used_at: null };
  items.push(item);
  await save(items);
  return item;
}

async function remove(index) {
  const items = await list();
  if (!Number.isInteger(index) || index < 0 || index >= items.length) throw new Error('Invalid index');
  items.splice(index, 1);
  await save(items);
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
  items[matched].last_used_at = new Date().toISOString();
  await save(items);
  return true;
}

module.exports = { list, create, remove, verify, generatePassword, formatPassword };
