const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');

describe('config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('returns defaults when optional vars missing', () => {
    process.env.DB_HOST = 'localhost';
    process.env.DB_USER = 'root';
    process.env.DB_PASSWORD = 'pass';
    process.env.DB_NAME = 'testdb';
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'secret';
    process.env.SESSION_SECRET = 'abc';
    delete process.env.PORT;
    delete process.env.DB_PORT;
    delete process.env.UPLOAD_DIR;

    delete require.cache[require.resolve('../src/config')];
    const config = require('../src/config');

    assert.strictEqual(config.port, 3000);
    assert.strictEqual(config.db.port, 3306);
    assert.strictEqual(config.uploadDir, './uploads');
  });

  it('throws when required vars missing', () => {
    delete process.env.DB_HOST;
    delete process.env.DB_USER;
    delete process.env.DB_PASSWORD;
    delete process.env.DB_NAME;
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.SESSION_SECRET;

    delete require.cache[require.resolve('../src/config')];
    assert.throws(() => require('../src/config'), /Missing required environment variables/);
  });
});
