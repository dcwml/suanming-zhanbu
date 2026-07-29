const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

describe('Logger', () => {
  const testLogDir = path.join(__dirname, '..', 'logs');

  beforeEach(() => {
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true });
    }
  });

  it('creates log file with date only when no name', () => {
    const Logger = require('../src/lib/logger');
    const logger = new Logger();
    logger.info('hello world');

    const today = new Date().toISOString().slice(0, 10);
    const filePath = path.join(testLogDir, `${today}.log`);
    assert.ok(fs.existsSync(filePath));
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(content.includes('[info] hello world'));
  });

  it('creates log file with name prefix when name given', () => {
    const Logger = require('../src/lib/logger');
    const logger = new Logger('app');
    logger.error('something broke');

    const today = new Date().toISOString().slice(0, 10);
    const filePath = path.join(testLogDir, `app.${today}.log`);
    assert.ok(fs.existsSync(filePath));
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(content.includes('[error] something broke'));
  });

  it('outputs all three levels', () => {
    const Logger = require('../src/lib/logger');
    const logger = new Logger('test');
    logger.info('i');
    logger.warn('w');
    logger.error('e');

    const today = new Date().toISOString().slice(0, 10);
    const filePath = path.join(testLogDir, `test.${today}.log`);
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(content.includes('[info] i'));
    assert.ok(content.includes('[warn] w'));
    assert.ok(content.includes('[error] e'));
  });
});
