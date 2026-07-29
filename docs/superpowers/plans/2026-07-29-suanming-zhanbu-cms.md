# suanming-zhanbu CMS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a multi-language CMS website with Express + MySQL + EJS SSR, including admin panel, SEO output, and static file generation.

**Architecture:** Express 4 app with service layer (raw mysql2 SQL), EJS server-side rendering for both front-end and admin. Single-process deployment via PM2. Admin uses session auth with PRG pattern. Static SEO files generated to public/ directory.

**Tech Stack:** Node.js 18+, Express 4, EJS, mysql2/promise, express-session, multer, node:test + supertest, Fontawesome CDN

---

## File Structure

```
suanming-zhanbu/
├── src/
│   ├── app.js              # Express app assembly (exports app for testing)
│   ├── server.js           # Entry point (env, DB init, listen)
│   ├── config.js           # Env var reading & validation
│   ├── db/
│   │   ├── pool.js         # mysql2 connection pool
│   │   ├── init.js         # Auto create tables + seed data
│   │   └── schema.sql      # Table definitions
│   ├── services/
│   │   ├── languageService.js
│   │   ├── pageService.js
│   │   ├── settingService.js
│   │   └── mediaService.js
│   ├── routes/
│   │   ├── site.js         # Front-end pages, static files
│   │   └── admin/
│   │       ├── index.js    # Admin router + auth middleware
│   │       ├── auth.js     # Login/logout + brute force
│   │       ├── languages.js
│   │       ├── pages.js
│   │       ├── media.js
│   │       └── settings.js
│   └── lib/
│       ├── seo.js          # SEO tags, JSON-LD, hreflang builder
│       ├── logger.js       # Lightweight daily file logger
│       ├── seoFiles.js     # sitemap/robots/llms generation
│       └── html.js         # Escape utilities
├── views/
│   ├── layout.ejs          # Front-end fixed template
│   ├── page.ejs
│   ├── 404.ejs
│   ├── 500.ejs
│   └── admin/
│       ├── layout.ejs      # Admin shared layout
│       ├── login.ejs
│       ├── dashboard.ejs
│       ├── languages.ejs
│       ├── language-form.ejs
│       ├── pages.ejs
│       ├── page-form.ejs
│       ├── media.ejs
│       └── settings.ejs
├── public/
│   └── main.css
├── tests/
│   ├── helpers/
│   │   └── setup.js        # Test DB setup/teardown
│   ├── config.test.js
│   ├── logger.test.js
│   ├── html.test.js
│   ├── seo.test.js
│   ├── seoFiles.test.js
│   ├── languageService.test.js
│   ├── pageService.test.js
│   ├── settingService.test.js
│   ├── mediaService.test.js
│   ├── site.test.js
│   ├── admin-auth.test.js
│   ├── admin-languages.test.js
│   ├── admin-pages.test.js
│   ├── admin-media.test.js
│   └── admin-settings.test.js
├── logs/                   # (git ignored)
├── uploads/                # (git ignored)
├── .env.example
├── .gitignore
├── ecosystem.config.js
├── package.json
├── README.md
└── AGENTS.md
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `.env.example`
- Modify: `.gitignore`
- Create: `ecosystem.config.js`

- [ ] **Step 1: Initialize package.json**

```bash
cd d:\Projects\study\suanming-zhanbu
npm init -y
```

Then replace package.json content:

```json
{
  "name": "suanming-zhanbu",
  "version": "1.0.0",
  "description": "Multi-language CMS website",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js",
    "test": "node --test tests/"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
npm install express ejs mysql2 express-session multer
npm install -D supertest
```

- [ ] **Step 3: Create .env.example**

```env
# Server
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=suanming_zhanbu

# Test Database (used by npm test)
DB_NAME_TEST=suanming_zhanbu_test

# Admin credentials (single user)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-me

# Session
SESSION_SECRET=replace-with-random-string

# Upload directory
UPLOAD_DIR=./uploads
```

- [ ] **Step 4: Update .gitignore**

Append to existing .gitignore:

```gitignore
node_modules/
.env
logs/
uploads/
public/sitemap.xml
public/robots.txt
public/llms.txt
```

- [ ] **Step 5: Create ecosystem.config.js**

```js
module.exports = {
  apps: [{
    name: 'suanming-zhanbu',
    script: 'src/server.js',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production'
    }
  }]
};
```

- [ ] **Step 6: Create directory structure**

```bash
mkdir src src/db src/services src/routes src/routes/admin src/lib views views/admin public tests tests/helpers logs uploads
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: project scaffolding with dependencies and config"
```

---

## Task 2: Config Module

**Files:**
- Create: `src/config.js`
- Test: `tests/config.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/config.test.js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/config.test.js`
Expected: FAIL — module `../src/config` not found.

- [ ] **Step 3: Implement config.js**

```js
// src/config.js
const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'SESSION_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error('Missing required environment variables: ' + missing.join(', '));
  process.exit(1);
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  db: {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    name: process.env.DB_NAME,
  },
  dbNameTest: process.env.DB_NAME_TEST || (process.env.DB_NAME + '_test'),
  admin: {
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
  },
  sessionSecret: process.env.SESSION_SECRET,
  uploadDir: process.env.UPLOAD_DIR || './uploads',
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/config.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/config.js tests/config.test.js
git commit -m "feat: add config module with env validation"
```

---

## Task 3: Logger

**Files:**
- Create: `src/lib/logger.js`
- Test: `tests/logger.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/logger.test.js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/logger.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement logger.js**

```js
// src/lib/logger.js
const fs = require('node:fs');
const path = require('node:path');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');

class Logger {
  constructor(name) {
    this.name = name || '';
  }

  _filename() {
    const date = new Date().toISOString().slice(0, 10);
    const base = this.name ? `${this.name}.${date}.log` : `${date}.log`;
    return path.join(LOG_DIR, base);
  }

  _write(level, msg) {
    const time = new Date().toISOString();
    const line = `[${time}] [${level}] ${msg}\n`;
    process.stdout.write(line);
    try {
      if (!fs.existsSync(LOG_DIR)) {
        fs.mkdirSync(LOG_DIR, { recursive: true });
      }
      fs.appendFileSync(this._filename(), line);
    } catch (e) {
      // File write failure must not affect request handling
    }
  }

  info(msg) { this._write('info', msg); }
  warn(msg) { this._write('warn', msg); }
  error(msg) { this._write('error', msg); }
}

module.exports = Logger;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/logger.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/logger.js tests/logger.test.js
git commit -m "feat: add lightweight daily file logger"
```

---

## Task 4: HTML Utilities

**Files:**
- Create: `src/lib/html.js`
- Test: `tests/html.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/html.test.js
const { describe, it } = require('node:test');
const assert = require('node:assert');
const { escapeHtml } = require('../src/lib/html');

describe('escapeHtml', () => {
  it('escapes &, <, >, ", \'', () => {
    assert.strictEqual(escapeHtml('&'), '&amp;');
    assert.strictEqual(escapeHtml('<'), '&lt;');
    assert.strictEqual(escapeHtml('>'), '&gt;');
    assert.strictEqual(escapeHtml('"'), '&quot;');
    assert.strictEqual(escapeHtml("'"), '&#39;');
  });

  it('escapes mixed content', () => {
    assert.strictEqual(
      escapeHtml('<script>"alert"</script>'),
      '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;'
    );
  });

  it('returns empty string for null/undefined', () => {
    assert.strictEqual(escapeHtml(null), '');
    assert.strictEqual(escapeHtml(undefined), '');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/html.test.js`
Expected: FAIL

- [ ] **Step 3: Implement html.js**

```js
// src/lib/html.js
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = { escapeHtml };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/html.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/html.js tests/html.test.js
git commit -m "feat: add HTML escape utility"
```

---

## Task 5: Database Layer

**Files:**
- Create: `src/db/pool.js`
- Create: `src/db/schema.sql`
- Create: `src/db/init.js`
- Create: `tests/helpers/setup.js`

- [ ] **Step 1: Create pool.js**

```js
// src/db/pool.js
const mysql = require('mysql2/promise');
const config = require('../config');

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.name,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

function setPool(p) {
  pool = p;
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { getPool, setPool, closePool };
```

- [ ] **Step 2: Create schema.sql**

```sql
-- src/db/schema.sql
CREATE TABLE IF NOT EXISTS languages (
  lang_code VARCHAR(10) PRIMARY KEY,
  english_name VARCHAR(64) NOT NULL,
  locale_name VARCHAR(64) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(191) NOT NULL UNIQUE,
  name VARCHAR(191) NOT NULL,
  featured_image VARCHAR(500) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS page_translations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  page_id INT NOT NULL,
  lang_code VARCHAR(10) NOT NULL,
  content MEDIUMTEXT,
  title VARCHAR(255) DEFAULT '',
  description VARCHAR(500) DEFAULT '',
  faq JSON,
  UNIQUE KEY uq_page_lang (page_id, lang_code),
  CONSTRAINT fk_pt_page FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
  CONSTRAINT fk_pt_lang FOREIGN KEY (lang_code) REFERENCES languages(lang_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS settings (
  setting_key VARCHAR(191) PRIMARY KEY,
  setting_value MEDIUMTEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 3: Create init.js**

```js
// src/db/init.js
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
```

- [ ] **Step 4: Create test helper**

```js
// tests/helpers/setup.js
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
```

- [ ] **Step 5: Verify DB connection**

```bash
node -e "require('./tests/helpers/setup').setupTestDb().then(() => { console.log('DB OK'); process.exit(0); }).catch(e => { console.error(e.message); process.exit(1); })"
```

Expected: "DB OK" (requires MySQL running with test DB created)

- [ ] **Step 6: Commit**

```bash
git add src/db/ tests/helpers/setup.js
git commit -m "feat: add database layer with schema, pool, init and test helper"
```

---

## Task 6: Language Service

**Files:**
- Create: `src/services/languageService.js`
- Test: `tests/languageService.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/languageService.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('languageService', () => {
  let pool, languageService;

  before(async () => {
    pool = await setupTestDb();
    languageService = require('../src/services/languageService');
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
  });

  it('getAll returns all languages', async () => {
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 2);
  });

  it('getEnabled returns only enabled', async () => {
    await pool.execute(`UPDATE languages SET is_enabled = 0 WHERE lang_code = 'en'`);
    const langs = await languageService.getEnabled();
    assert.strictEqual(langs.length, 1);
    assert.strictEqual(langs[0].lang_code, 'zh');
  });

  it('getDefault returns zh', async () => {
    const lang = await languageService.getDefault();
    assert.strictEqual(lang.lang_code, 'zh');
  });

  it('create adds a language', async () => {
    await languageService.create({ lang_code: 'ja', english_name: 'Japanese', locale_name: '日本語', is_enabled: 1 });
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 3);
  });

  it('update modifies a language', async () => {
    await languageService.update('en', { english_name: 'English US', locale_name: 'English (US)', is_enabled: 1 });
    const langs = await languageService.getAll();
    const en = langs.find(l => l.lang_code === 'en');
    assert.strictEqual(en.english_name, 'English US');
  });

  it('cannot delete default language', async () => {
    await assert.rejects(() => languageService.remove('zh'), /default/i);
  });

  it('cannot delete language with translations', async () => {
    await assert.rejects(() => languageService.remove('en'), /translation/i);
  });

  it('delete removes language without translations', async () => {
    await languageService.create({ lang_code: 'fr', english_name: 'French', locale_name: 'Français', is_enabled: 1 });
    await languageService.remove('fr');
    const langs = await languageService.getAll();
    assert.strictEqual(langs.length, 2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/languageService.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement languageService.js**

```js
// src/services/languageService.js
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/languageService.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/languageService.js tests/languageService.test.js
git commit -m "feat: add language service with CRUD operations"
```

---

## Task 7: Page Service

**Files:**
- Create: `src/services/pageService.js`
- Test: `tests/pageService.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/pageService.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('pageService', () => {
  let pool, pageService;

  before(async () => {
    pool = await setupTestDb();
    pageService = require('../src/services/pageService');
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
  });

  it('getAll returns pages', async () => {
    const pages = await pageService.getAll();
    assert.strictEqual(pages.length, 1);
    assert.strictEqual(pages[0].slug, 'home');
  });

  it('getBySlug returns page with translations', async () => {
    const page = await pageService.getBySlug('home');
    assert.strictEqual(page.slug, 'home');
    assert.strictEqual(page.translations.length, 2);
  });

  it('getBySlug returns null for missing', async () => {
    assert.strictEqual(await pageService.getBySlug('nope'), null);
  });

  it('getPageWithTranslation returns specific lang', async () => {
    const result = await pageService.getPageWithTranslation('home', 'zh');
    assert.strictEqual(result.translation.content, '<h1>首页内容</h1>');
  });

  it('create adds a page', async () => {
    await pageService.create({ slug: 'about', name: '关于' });
    const pages = await pageService.getAll();
    assert.strictEqual(pages.length, 2);
  });

  it('create rejects reserved slugs', async () => {
    await assert.rejects(() => pageService.create({ slug: 'admin', name: 'x' }), /reserved/i);
    await assert.rejects(() => pageService.create({ slug: 'en', name: 'x' }), /reserved/i);
  });

  it('create rejects invalid slug format', async () => {
    await assert.rejects(() => pageService.create({ slug: 'Hello World', name: 'x' }), /format/i);
  });

  it('update modifies page', async () => {
    const pages = await pageService.getAll();
    await pageService.update(pages[0].id, { name: '新名称', featured_image: '/uploads/img.png' });
    const updated = await pageService.getBySlug('home');
    assert.strictEqual(updated.name, '新名称');
  });

  it('saveTranslation upserts', async () => {
    const pages = await pageService.getAll();
    await pageService.saveTranslation(pages[0].id, 'zh', {
      content: '<p>更新</p>', title: '新标题', description: '新描述', faq: null
    });
    const result = await pageService.getPageWithTranslation('home', 'zh');
    assert.strictEqual(result.translation.content, '<p>更新</p>');
  });

  it('remove deletes page', async () => {
    await pageService.create({ slug: 'temp', name: 'Temp' });
    const page = await pageService.getBySlug('temp');
    await pageService.remove(page.id);
    assert.strictEqual(await pageService.getBySlug('temp'), null);
  });

  it('remove rejects home page', async () => {
    const pages = await pageService.getAll();
    await assert.rejects(() => pageService.remove(pages[0].id), /home/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/pageService.test.js`
Expected: FAIL

- [ ] **Step 3: Implement pageService.js**

```js
// src/services/pageService.js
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
  await getPool().execute('INSERT INTO pages (slug, name) VALUES (?, ?)', [slug, name]);
}

async function update(id, { name, featured_image }) {
  await getPool().execute(
    'UPDATE pages SET name = ?, featured_image = ? WHERE id = ?',
    [name, featured_image || '', id]
  );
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

module.exports = { getAll, getBySlug, getPageWithTranslation, create, update, saveTranslation, remove };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/pageService.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/pageService.js tests/pageService.test.js
git commit -m "feat: add page service with CRUD and translation support"
```

---

## Task 8: Setting Service

**Files:**
- Create: `src/services/settingService.js`
- Test: `tests/settingService.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/settingService.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('settingService', () => {
  let pool, settingService;

  before(async () => {
    pool = await setupTestDb();
    settingService = require('../src/services/settingService');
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
  });

  it('get returns value', async () => {
    assert.strictEqual(await settingService.get('home_slug'), 'home');
  });

  it('get returns null for missing', async () => {
    assert.strictEqual(await settingService.get('nope'), null);
  });

  it('set creates and updates', async () => {
    await settingService.set('head_code', '<script>x</script>');
    assert.strictEqual(await settingService.get('head_code'), '<script>x</script>');
    await settingService.set('head_code', '<meta>');
    assert.strictEqual(await settingService.get('head_code'), '<meta>');
  });

  it('getMultiple returns map', async () => {
    const result = await settingService.getMultiple(['home_slug', 'missing']);
    assert.strictEqual(result.home_slug, 'home');
    assert.strictEqual(result.missing, null);
  });

  it('getAllowedDomains parses newlines', async () => {
    await settingService.set('allowed_domains', 'a.com\nb.com');
    assert.deepStrictEqual(await settingService.getAllowedDomains(), ['a.com', 'b.com']);
  });

  it('getAllowedDomains empty when blank', async () => {
    assert.deepStrictEqual(await settingService.getAllowedDomains(), []);
  });

  it('getPrimaryDomain returns first', async () => {
    await settingService.set('allowed_domains', 'a.com\nb.com');
    assert.strictEqual(await settingService.getPrimaryDomain(), 'a.com');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/settingService.test.js`
Expected: FAIL

- [ ] **Step 3: Implement settingService.js**

```js
// src/services/settingService.js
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/settingService.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/settingService.js tests/settingService.test.js
git commit -m "feat: add setting service with key-value operations"
```

---

## Task 9: Media Service

**Files:**
- Create: `src/services/mediaService.js`
- Test: `tests/mediaService.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/mediaService.test.js
const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const testUploadDir = path.join(__dirname, '..', 'test-uploads');
process.env.UPLOAD_DIR = testUploadDir;

describe('mediaService', () => {
  let mediaService;

  before(() => { mediaService = require('../src/services/mediaService'); });

  beforeEach(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
    fs.mkdirSync(testUploadDir, { recursive: true });
  });

  after(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
  });

  it('list returns files with metadata', () => {
    fs.writeFileSync(path.join(testUploadDir, 'test.png'), 'fake');
    const files = mediaService.list();
    assert.strictEqual(files.length, 1);
    assert.strictEqual(files[0].filename, 'test.png');
    assert.ok(files[0].url.includes('/uploads/test.png'));
  });

  it('sanitizeFilename removes dangerous chars', () => {
    assert.strictEqual(mediaService.sanitizeFilename('../evil.png'), 'evil.png');
    assert.strictEqual(mediaService.sanitizeFilename('my file.png'), 'my-file.png');
    assert.strictEqual(mediaService.sanitizeFilename('a/b\\c.jpg'), 'abc.jpg');
  });

  it('delete removes file', () => {
    fs.writeFileSync(path.join(testUploadDir, 'del.txt'), 'data');
    mediaService.deleteFile('del.txt');
    assert.ok(!fs.existsSync(path.join(testUploadDir, 'del.txt')));
  });

  it('delete rejects path traversal', () => {
    assert.throws(() => mediaService.deleteFile('../secret.txt'), /invalid/i);
    assert.throws(() => mediaService.deleteFile('a/b.txt'), /invalid/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/mediaService.test.js`
Expected: FAIL

- [ ] **Step 3: Implement mediaService.js**

```js
// src/services/mediaService.js
const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

function getUploadDir() {
  return path.resolve(config.uploadDir);
}

function sanitizeFilename(filename) {
  let safe = filename.replace(/[/\\]/g, '');
  safe = safe.replace(/\.\./g, '');
  safe = safe.replace(/\s+/g, '-');
  return safe;
}

function list() {
  const dir = getUploadDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => fs.statSync(path.join(dir, f)).isFile())
    .map(filename => {
      const stat = fs.statSync(path.join(dir, filename));
      return { filename, size: stat.size, modified: stat.mtime, url: `/uploads/${filename}` };
    })
    .sort((a, b) => b.modified - a.modified);
}

function deleteFile(filename) {
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw new Error('Invalid filename');
  }
  const filePath = path.join(getUploadDir(), filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function uniqueFilename(filename) {
  const dir = getUploadDir();
  if (!fs.existsSync(path.join(dir, filename))) return filename;
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  return `${base}-${Date.now()}${ext}`;
}

module.exports = { getUploadDir, sanitizeFilename, list, deleteFile, uniqueFilename };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/mediaService.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/mediaService.js tests/mediaService.test.js
git commit -m "feat: add media service with file management"
```

---

## Task 10: SEO Library

**Files:**
- Create: `src/lib/seo.js`
- Test: `tests/seo.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/seo.test.js
const { describe, it } = require('node:test');
const assert = require('node:assert');
const { buildSeoTags } = require('../src/lib/seo');

describe('seo', () => {
  const mockData = {
    title: 'Test Page',
    description: 'A test description',
    canonicalPath: '/test-page',
    host: 'example.com',
    protocol: 'https',
    lang: 'zh',
    featuredImage: '/uploads/hero.png',
    hreflangs: [
      { lang: 'zh', path: '/test-page' },
      { lang: 'en', path: '/en/test-page' },
    ],
    defaultLangPath: '/test-page',
    faq: [{ question: 'Q1?', answer: 'A1' }],
  };

  it('generates title and meta description', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('<title>Test Page</title>'));
    assert.ok(tags.includes('<meta name="description" content="A test description">'));
  });

  it('generates canonical', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('<link rel="canonical" href="https://example.com/test-page">'));
  });

  it('generates OG tags with image', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('og:title'));
    assert.ok(tags.includes('og:image'));
    assert.ok(tags.includes('https://example.com/uploads/hero.png'));
  });

  it('omits og:image when empty', () => {
    const tags = buildSeoTags({ ...mockData, featuredImage: '' });
    assert.ok(!tags.includes('og:image'));
  });

  it('generates Twitter card', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('twitter:card'));
    assert.ok(tags.includes('summary_large_image'));
  });

  it('generates hreflang with x-default', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('hreflang="zh"'));
    assert.ok(tags.includes('hreflang="en"'));
    assert.ok(tags.includes('hreflang="x-default"'));
  });

  it('generates WebPage JSON-LD', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('"@type":"WebPage"'));
  });

  it('generates FAQPage when faq present', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('"@type":"FAQPage"'));
  });

  it('omits FAQPage when faq empty', () => {
    const tags = buildSeoTags({ ...mockData, faq: [] });
    assert.ok(!tags.includes('FAQPage'));
  });

  it('escapes HTML in title', () => {
    const tags = buildSeoTags({ ...mockData, title: '<script>x</script>' });
    assert.ok(!tags.includes('<script>x'));
    assert.ok(tags.includes('&lt;script&gt;'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/seo.test.js`
Expected: FAIL

- [ ] **Step 3: Implement seo.js**

```js
// src/lib/seo.js
const { escapeHtml } = require('./html');

function buildSeoTags(data) {
  const { title, description, canonicalPath, host, protocol, lang, featuredImage, hreflangs, defaultLangPath, faq } = data;
  const baseUrl = `${protocol}://${host}`;
  const canonicalUrl = `${baseUrl}${canonicalPath}`;
  const tags = [];

  tags.push(`<title>${escapeHtml(title)}</title>`);
  if (description) tags.push(`<meta name="description" content="${escapeHtml(description)}">`);
  tags.push(`<link rel="canonical" href="${canonicalUrl}">`);

  // OG
  tags.push(`<meta property="og:title" content="${escapeHtml(title)}">`);
  if (description) tags.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
  tags.push(`<meta property="og:url" content="${canonicalUrl}">`);
  tags.push(`<meta property="og:type" content="website">`);
  tags.push(`<meta property="og:locale" content="${escapeHtml(lang)}">`);
  if (featuredImage) {
    const imgUrl = featuredImage.startsWith('http') ? featuredImage : `${baseUrl}${featuredImage}`;
    tags.push(`<meta property="og:image" content="${imgUrl}">`);
  }

  // Twitter
  tags.push(`<meta name="twitter:card" content="summary_large_image">`);
  tags.push(`<meta name="twitter:title" content="${escapeHtml(title)}">`);
  if (description) tags.push(`<meta name="twitter:description" content="${escapeHtml(description)}">`);
  if (featuredImage) {
    const imgUrl = featuredImage.startsWith('http') ? featuredImage : `${baseUrl}${featuredImage}`;
    tags.push(`<meta name="twitter:image" content="${imgUrl}">`);
  }

  // Hreflang
  if (hreflangs && hreflangs.length > 0) {
    for (const h of hreflangs) {
      tags.push(`<link rel="alternate" hreflang="${h.lang}" href="${baseUrl}${h.path}">`);
    }
    tags.push(`<link rel="alternate" hreflang="x-default" href="${baseUrl}${defaultLangPath}">`);
  }

  // JSON-LD WebPage
  tags.push(`<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage',
    name: title, description: description || '', url: canonicalUrl, inLanguage: lang
  })}</script>`);

  // JSON-LD FAQPage
  if (faq && faq.length > 0) {
    tags.push(`<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faq.map(item => ({
        '@type': 'Question', name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer }
      }))
    })}</script>`);
  }

  return tags.join('\n');
}

module.exports = { buildSeoTags };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/seo.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/seo.js tests/seo.test.js
git commit -m "feat: add SEO tag builder with OG, Twitter, hreflang, JSON-LD"
```

---

## Task 11: SEO Files Generator

**Files:**
- Create: `src/lib/seoFiles.js`
- Test: `tests/seoFiles.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/seoFiles.test.js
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
    await pool.execute(`INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('allowed_domains', 'example.com')`);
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/seoFiles.test.js`
Expected: FAIL

- [ ] **Step 3: Implement seoFiles.js**

```js
// src/lib/seoFiles.js
const fs = require('node:fs');
const path = require('node:path');
const { getPool } = require('../db/pool');
const settingService = require('../services/settingService');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');

function writeSeoFile(filename, content) {
  if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, filename), content, 'utf8');
}

async function generateSitemap() {
  const pool = getPool();
  const primaryDomain = await settingService.getPrimaryDomain();
  const baseUrl = `https://${primaryDomain}`;
  const [langs] = await pool.execute('SELECT lang_code, is_default FROM languages WHERE is_enabled = 1');
  const [pages] = await pool.execute('SELECT id, slug, updated_at FROM pages');

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

  for (const page of pages) {
    const [translations] = await pool.execute('SELECT lang_code FROM page_translations WHERE page_id = ?', [page.id]);
    const translatedCodes = translations.map(t => t.lang_code);
    const enabled = langs.filter(l => translatedCodes.includes(l.lang_code));
    if (enabled.length === 0) continue;

    const defaultPath = `/${page.slug}`;
    const lastmod = page.updated_at ? new Date(page.updated_at).toISOString().slice(0, 10) : '';
    xml += '  <url>\n';
    xml += `    <loc>${baseUrl}${defaultPath}</loc>\n`;
    if (lastmod) xml += `    <lastmod>${lastmod}</lastmod>\n`;
    for (const l of enabled) {
      const href = l.is_default ? `/${page.slug}` : `/${l.lang_code}/${page.slug}`;
      xml += `    <xhtml:link rel="alternate" hreflang="${l.lang_code}" href="${baseUrl}${href}"/>\n`;
    }
    xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${baseUrl}${defaultPath}"/>\n`;
    xml += '  </url>\n';
  }
  xml += '</urlset>';
  return xml;
}

function defaultRobots(primaryDomain) {
  return `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: https://${primaryDomain}/sitemap.xml`;
}

function defaultLlms(primaryDomain) {
  return `# Site\n\nhttps://${primaryDomain}`;
}

async function rebuildIfMissing() {
  const primaryDomain = await settingService.getPrimaryDomain() || 'localhost';
  const files = [
    { key: 'sitemap_xml', file: 'sitemap.xml', gen: generateSitemap },
    { key: 'robots_txt', file: 'robots.txt', gen: null },
    { key: 'llms_txt', file: 'llms.txt', gen: null },
  ];
  for (const { key, file, gen } of files) {
    if (fs.existsSync(path.join(PUBLIC_DIR, file))) continue;
    let content = await settingService.get(key);
    if (!content || !content.trim()) {
      if (gen) content = await gen();
      else if (file === 'robots.txt') content = defaultRobots(primaryDomain);
      else if (file === 'llms.txt') content = defaultLlms(primaryDomain);
      else content = '';
    }
    writeSeoFile(file, content);
  }
}

module.exports = { writeSeoFile, generateSitemap, defaultRobots, defaultLlms, rebuildIfMissing };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/seoFiles.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/seoFiles.js tests/seoFiles.test.js
git commit -m "feat: add SEO files generator (sitemap, robots, llms)"
```

---

## Task 12: Express App Assembly + Views

**Files:**
- Create: `src/app.js`
- Create: `src/server.js`
- Create: `public/main.css`
- Create: `views/layout.ejs`
- Create: `views/page.ejs`
- Create: `views/404.ejs`
- Create: `views/500.ejs`

- [ ] **Step 1: Create public/main.css**

```css
/* public/main.css */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
a { color: #2563eb; text-decoration: none; }
a:hover { text-decoration: underline; }
.container { max-width: 1200px; margin: 0 auto; padding: 0 1rem; }
```

- [ ] **Step 2: Create views/layout.ejs**

```html
<!DOCTYPE html>
<html lang="<%= lang %>" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <%- seoTags %>
  <link rel="stylesheet" href="/main.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
  <%- headCode %>
</head>
<body>
  <%- nav %>
  <main>
    <%- content %>
  </main>
  <%- footer %>
  <%- bodyEndCode %>
</body>
</html>
```

- [ ] **Step 3: Create views/page.ejs**

```html
<%- include('layout', { lang: lang, seoTags: seoTags, headCode: headCode, nav: nav, footer: footer, bodyEndCode: bodyEndCode, content: content }) %>
```

- [ ] **Step 4: Create views/404.ejs**

```html
<!DOCTYPE html>
<html lang="zh" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 - 页面未找到</title>
  <link rel="stylesheet" href="/main.css">
</head>
<body>
  <%- nav %>
  <main class="container" style="text-align:center;padding:4rem 0;">
    <h1>404</h1>
    <p>页面未找到</p>
    <a href="/">返回首页</a>
  </main>
  <%- footer %>
</body>
</html>
```

- [ ] **Step 5: Create views/500.ejs**

```html
<!DOCTYPE html>
<html lang="zh" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>500 - 服务器错误</title>
  <link rel="stylesheet" href="/main.css">
</head>
<body>
  <main class="container" style="text-align:center;padding:4rem 0;">
    <h1>500</h1>
    <p>服务器内部错误，请稍后重试。</p>
  </main>
</body>
</html>
```

- [ ] **Step 6: Create src/app.js**

```js
// src/app.js
const express = require('express');
const session = require('express-session');
const path = require('node:path');
const config = require('./config');
const Logger = require('./lib/logger');

const logger = new Logger('app');

function createApp() {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));

  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  app.use(session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 },
  }));

  app.use('/uploads', express.static(path.resolve(config.uploadDir)));
  app.use(express.static(path.join(__dirname, '..', 'public'), { index: false }));

  app.use('/admin', require('./routes/admin'));
  app.use('/', require('./routes/site'));

  // 404
  app.use((req, res) => {
    res.status(404).render('404', { nav: '', footer: '' });
  });

  // Error handler
  app.use((err, req, res, _next) => {
    logger.error(`${req.method} ${req.path} - ${err.stack}`);
    res.status(500).render('500', {});
  });

  return app;
}

module.exports = { createApp };
```

- [ ] **Step 7: Create src/server.js**

```js
// src/server.js
const config = require('./config');
const { initDatabase } = require('./db/init');
const { rebuildIfMissing } = require('./lib/seoFiles');
const { createApp } = require('./app');
const Logger = require('./lib/logger');

const logger = new Logger('server');

async function main() {
  try {
    await initDatabase();
    logger.info('Database initialized');
    await rebuildIfMissing();
    logger.info('SEO files checked');
    const app = createApp();
    app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`);
    });
  } catch (err) {
    logger.error('Startup failed: ' + err.message);
    process.exit(1);
  }
}

main();
```

- [ ] **Step 8: Commit**

```bash
git add src/app.js src/server.js public/main.css views/
git commit -m "feat: add Express app, server entry, and front-end views"
```

---

## Task 13: Site Routes (Front-end)

**Files:**
- Create: `src/routes/site.js`
- Test: `tests/site.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/site.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('site routes', () => {
  let pool, app;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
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
    const defaults = [
      ['allowed_domains', ''], ['head_code', ''], ['body_end_code', ''],
      ['nav_html.zh', '<nav>ZH</nav>'], ['footer_html.zh', '<footer>ZH</footer>'],
      ['nav_html.en', '<nav>EN</nav>'], ['footer_html.en', '<footer>EN</footer>'],
    ];
    for (const [k, v] of defaults) {
      await pool.execute(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`, [k, v]);
    }
  });

  it('GET / renders home in default lang', async () => {
    const res = await request(app).get('/');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('首页内容'));
  });

  it('GET /{home_slug} redirects 301 to /', async () => {
    const res = await request(app).get('/home');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/');
  });

  it('GET /en renders English home', async () => {
    const res = await request(app).get('/en');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('Home Content'));
  });

  it('GET /en/{home_slug} redirects 301 to /en', async () => {
    const res = await request(app).get('/en/home');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/en');
  });

  it('GET /nonexistent returns 404', async () => {
    const res = await request(app).get('/nonexistent');
    assert.strictEqual(res.status, 404);
  });

  it('invalid host returns 404', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/').set('Host', 'evil.com');
    assert.strictEqual(res.status, 404);
  });

  it('valid host passes', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/').set('Host', 'example.com');
    assert.strictEqual(res.status, 200);
  });

  it('/admin not restricted by domain', async () => {
    await pool.execute(`UPDATE settings SET setting_value = 'example.com' WHERE setting_key = 'allowed_domains'`);
    const res = await request(app).get('/admin/login').set('Host', 'evil.com');
    assert.strictEqual(res.status, 200);
  });

  it('SEO tags present', async () => {
    const res = await request(app).get('/').set('Host', 'example.com');
    assert.ok(res.text.includes('<title>'));
    assert.ok(res.text.includes('rel="canonical"'));
    assert.ok(res.text.includes('hreflang'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/site.test.js`
Expected: FAIL

- [ ] **Step 3: Implement src/routes/site.js**

```js
// src/routes/site.js
const express = require('express');
const router = express.Router();
const languageService = require('../services/languageService');
const pageService = require('../services/pageService');
const settingService = require('../services/settingService');
const { buildSeoTags } = require('../lib/seo');

// Domain validation
router.use(async (req, res, next) => {
  try {
    const domains = await settingService.getAllowedDomains();
    if (domains.length === 0) return next();
    if (!domains.includes(req.hostname)) {
      return res.status(404).render('404', { nav: '', footer: '' });
    }
    next();
  } catch (err) { next(err); }
});

function getProtocol(req) {
  return req.headers['x-forwarded-proto'] || 'https';
}

async function renderPage(req, res, slug, langCode) {
  const result = await pageService.getPageWithTranslation(slug, langCode);
  if (!result) return res.status(404).render('404', { nav: '', footer: '' });

  const { page, translation } = result;
  const protocol = getProtocol(req);
  const host = req.get('host');
  const defaultLang = await languageService.getDefault();
  const isDefault = langCode === defaultLang.lang_code;
  const canonicalPath = isDefault ? `/${slug}` : `/${langCode}/${slug}`;

  // Hreflangs
  const enabledLangs = await languageService.getEnabled();
  const hreflangs = [];
  for (const l of enabledLangs) {
    const trans = await pageService.getPageWithTranslation(slug, l.lang_code);
    if (trans) {
      hreflangs.push({ lang: l.lang_code, path: l.is_default ? `/${slug}` : `/${l.lang_code}/${slug}` });
    }
  }

  let faq = [];
  if (translation.faq) {
    try { faq = typeof translation.faq === 'string' ? JSON.parse(translation.faq) : translation.faq; } catch (e) { /* ignore */ }
  }

  const seoTags = buildSeoTags({
    title: translation.title || page.name,
    description: translation.description || '',
    canonicalPath, host, protocol, lang: langCode,
    featuredImage: page.featured_image || '',
    hreflangs, defaultLangPath: `/${slug}`, faq,
  });

  const headCode = (await settingService.get('head_code')) || '';
  const bodyEndCode = (await settingService.get('body_end_code')) || '';
  const nav = (await settingService.get(`nav_html.${langCode}`)) || '';
  const footer = (await settingService.get(`footer_html.${langCode}`)) || '';

  res.render('page', { lang: langCode, seoTags, headCode, bodyEndCode, nav, footer, content: translation.content || '' });
}

// GET /
router.get('/', async (req, res, next) => {
  try {
    const homeSlug = await settingService.get('home_slug');
    const defaultLang = await languageService.getDefault();
    if (!homeSlug || !defaultLang) return res.status(404).render('404', { nav: '', footer: '' });
    await renderPage(req, res, homeSlug, defaultLang.lang_code);
  } catch (err) { next(err); }
});

// GET /:langOrSlug
router.get('/:langOrSlug', async (req, res, next) => {
  try {
    const param = req.params.langOrSlug;
    const defaultLang = await languageService.getDefault();
    const homeSlug = await settingService.get('home_slug');
    const enabledLangs = await languageService.getEnabled();
    const langMatch = enabledLangs.find(l => l.lang_code === param && !l.is_default);

    if (langMatch) return await renderPage(req, res, homeSlug, langMatch.lang_code);
    if (param === homeSlug) return res.redirect(301, '/');
    await renderPage(req, res, param, defaultLang.lang_code);
  } catch (err) { next(err); }
});

// GET /:lang/:slug
router.get('/:lang/:slug', async (req, res, next) => {
  try {
    const { lang, slug } = req.params;
    const enabledLangs = await languageService.getEnabled();
    const langMatch = enabledLangs.find(l => l.lang_code === lang && !l.is_default);
    if (!langMatch) return res.status(404).render('404', { nav: '', footer: '' });

    const homeSlug = await settingService.get('home_slug');
    if (slug === homeSlug) return res.redirect(301, `/${lang}`);
    await renderPage(req, res, slug, lang);
  } catch (err) { next(err); }
});

module.exports = router;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/site.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/routes/site.js tests/site.test.js
git commit -m "feat: add front-end site routes with multi-language rendering"
```

---

## Task 14: Admin Auth + Brute Force Protection

**Files:**
- Create: `src/routes/admin/index.js`
- Create: `src/routes/admin/auth.js`
- Create: `views/admin/layout.ejs`
- Create: `views/admin/login.ejs`
- Create: `views/admin/dashboard.ejs`
- Test: `tests/admin-auth.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/admin-auth.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin auth', () => {
  let pool, app;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    app = createApp();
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
  });

  it('GET /admin/login returns 200', async () => {
    const res = await request(app).get('/admin/login');
    assert.strictEqual(res.status, 200);
  });

  it('unauthenticated /admin redirects', async () => {
    const res = await request(app).get('/admin');
    assert.strictEqual(res.status, 302);
    assert.ok(res.headers.location.includes('/admin/login'));
  });

  it('login with correct creds redirects to /admin', async () => {
    const res = await request(app).post('/admin/login').send('username=admin&password=testpass');
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, '/admin');
  });

  it('login with wrong creds returns 401', async () => {
    const res = await request(app).post('/admin/login').send('username=admin&password=wrong');
    assert.strictEqual(res.status, 401);
  });

  it('brute force: 5 fails then 429', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post('/admin/login').send('username=admin&password=wrong');
    }
    const res = await request(app).post('/admin/login').send('username=admin&password=wrong');
    assert.strictEqual(res.status, 429);
  });

  it('authenticated access works', async () => {
    const agent = request.agent(app);
    await agent.post('/admin/login').send('username=admin&password=testpass');
    const res = await agent.get('/admin');
    assert.strictEqual(res.status, 200);
  });

  it('logout destroys session', async () => {
    const agent = request.agent(app);
    await agent.post('/admin/login').send('username=admin&password=testpass');
    await agent.post('/admin/logout');
    const res = await agent.get('/admin');
    assert.strictEqual(res.status, 302);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/admin-auth.test.js`
Expected: FAIL

- [ ] **Step 3: Create views/admin/layout.ejs**

```html
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= typeof pageTitle !== 'undefined' ? pageTitle : '管理后台' %> - CMS</title>
  <link rel="stylesheet" href="/main.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
  <style>
    .admin-wrap { display: flex; min-height: 100vh; }
    .admin-sidebar { width: 220px; background: #1e293b; color: #fff; padding: 1rem; }
    .admin-sidebar a { color: #cbd5e1; display: block; padding: 0.5rem 0; text-decoration: none; }
    .admin-sidebar a:hover { color: #fff; }
    .admin-main { flex: 1; padding: 2rem; }
    .btn { display: inline-block; padding: 0.5rem 1rem; background: #2563eb; color: #fff; border: none; border-radius: 4px; cursor: pointer; text-decoration: none; }
    .btn-danger { background: #dc2626; color: #fff; border: none; padding: 0.25rem 0.5rem; border-radius: 4px; cursor: pointer; }
    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; margin-bottom: 0.25rem; font-weight: 600; }
    .form-group input, .form-group textarea, .form-group select { width: 100%; padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px; }
    .form-group textarea { min-height: 150px; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
    th, td { padding: 0.75rem; border-bottom: 1px solid #e5e7eb; text-align: left; }
    .alert-error { padding: 0.75rem; background: #fef2f2; color: #dc2626; border-radius: 4px; margin-bottom: 1rem; }
    .alert-success { padding: 0.75rem; background: #f0fdf4; color: #16a34a; border-radius: 4px; margin-bottom: 1rem; }
  </style>
</head>
<body>
  <div class="admin-wrap">
    <aside class="admin-sidebar">
      <h3 style="margin-bottom:1rem;">CMS 管理</h3>
      <a href="/admin"><i class="fas fa-home"></i> 仪表盘</a>
      <a href="/admin/pages"><i class="fas fa-file"></i> 页面</a>
      <a href="/admin/languages"><i class="fas fa-language"></i> 语言</a>
      <a href="/admin/media"><i class="fas fa-image"></i> 媒体</a>
      <a href="/admin/settings"><i class="fas fa-cog"></i> 设置</a>
      <form method="POST" action="/admin/logout" style="margin-top:2rem;">
        <button type="submit" style="background:none;border:none;color:#cbd5e1;cursor:pointer;"><i class="fas fa-sign-out-alt"></i> 退出</button>
      </form>
    </aside>
    <main class="admin-main">
      <%- body %>
    </main>
  </div>
</body>
</html>
```

- [ ] **Step 4: Create views/admin/login.ejs**

```html
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>登录 - CMS</title>
  <link rel="stylesheet" href="/main.css">
  <style>
    .login-wrap { display: flex; justify-content: center; align-items: center; min-height: 100vh; }
    .login-box { width: 320px; padding: 2rem; border: 1px solid #e5e7eb; border-radius: 8px; }
    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; margin-bottom: 0.25rem; }
    .form-group input { width: 100%; padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px; }
    .btn { width: 100%; padding: 0.75rem; background: #2563eb; color: #fff; border: none; border-radius: 4px; cursor: pointer; }
    .alert-error { color: #dc2626; margin-bottom: 1rem; }
  </style>
</head>
<body>
  <div class="login-wrap">
    <div class="login-box">
      <h2 style="margin-bottom:1rem;">CMS 登录</h2>
      <% if (error) { %><p class="alert-error"><%= error %></p><% } %>
      <form method="POST" action="/admin/login">
        <div class="form-group"><label>用户名</label><input type="text" name="username" required></div>
        <div class="form-group"><label>密码</label><input type="password" name="password" required></div>
        <button type="submit" class="btn">登录</button>
      </form>
    </div>
  </div>
</body>
</html>
```

- [ ] **Step 5: Create views/admin/dashboard.ejs**

```html
<% var body = '<h1>仪表盘</h1><p>欢迎使用 CMS 管理后台。</p><ul><li><a href="/admin/pages">管理页面</a></li><li><a href="/admin/languages">管理语言</a></li><li><a href="/admin/media">管理媒体</a></li><li><a href="/admin/settings">站点设置</a></li></ul>'; %>
<%- include('layout', { pageTitle: '仪表盘', body: body }) %>
```

- [ ] **Step 6: Implement src/routes/admin/auth.js**

```js
// src/routes/admin/auth.js
const express = require('express');
const crypto = require('node:crypto');
const config = require('../../config');
const Logger = require('../../lib/logger');

const logger = new Logger('auth');
const loginRouter = express.Router();

const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function isLocked(ip) {
  const record = loginAttempts.get(ip);
  if (!record) return false;
  if (Date.now() - record.firstAttempt > WINDOW_MS) { loginAttempts.delete(ip); return false; }
  return record.count >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const record = loginAttempts.get(ip);
  if (!record || Date.now() - record.firstAttempt > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAttempt: Date.now() });
  } else { record.count++; }
  logger.info('Login failed ' + JSON.stringify({ ip, time: new Date().toISOString() }));
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) { crypto.timingSafeEqual(bufA, bufA); return false; }
  return crypto.timingSafeEqual(bufA, bufB);
}

loginRouter.get('/', (req, res) => {
  if (req.session && req.session.isAdmin) return res.redirect('/admin');
  res.render('admin/login', { error: null });
});

loginRouter.post('/', (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (isLocked(ip)) return res.status(429).render('admin/login', { error: '登录尝试过多，请 15 分钟后再试。' });

  const { username, password } = req.body;
  if (safeCompare(username || '', config.admin.username) && safeCompare(password || '', config.admin.password)) {
    loginAttempts.delete(ip);
    req.session.isAdmin = true;
    return res.redirect('/admin');
  }
  recordFailure(ip);
  res.status(401).render('admin/login', { error: '用户名或密码错误' });
});

function logoutHandler(req, res) {
  req.session.destroy(() => res.redirect('/admin/login'));
}

module.exports = { loginRouter, logoutHandler };
```

- [ ] **Step 7: Implement src/routes/admin/index.js**

```js
// src/routes/admin/index.js
const express = require('express');
const router = express.Router();
const { loginRouter, logoutHandler } = require('./auth');

function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  res.redirect('/admin/login');
}

router.use('/login', loginRouter);
router.post('/logout', logoutHandler);

router.use(requireAuth);

router.get('/', (req, res) => { res.render('admin/dashboard'); });
router.use('/languages', require('./languages'));
router.use('/pages', require('./pages'));
router.use('/media', require('./media'));
router.use('/settings', require('./settings'));

module.exports = router;
```

- [ ] **Step 8: Run test to verify it passes**

Run: `node --test tests/admin-auth.test.js`
Expected: PASS (requires placeholder routes for languages/pages/media/settings — create minimal stubs)

Create temporary stubs if needed:

```js
// src/routes/admin/languages.js (stub)
const express = require('express');
module.exports = express.Router();
```

```js
// src/routes/admin/pages.js (stub)
const express = require('express');
module.exports = express.Router();
```

```js
// src/routes/admin/media.js (stub)
const express = require('express');
module.exports = express.Router();
```

```js
// src/routes/admin/settings.js (stub)
const express = require('express');
module.exports = express.Router();
```

- [ ] **Step 9: Commit**

```bash
git add src/routes/admin/ views/admin/ tests/admin-auth.test.js
git commit -m "feat: add admin auth with brute force protection"
```

---

## Task 15: Admin Languages Route

**Files:**
- Modify: `src/routes/admin/languages.js` (replace stub)
- Create: `views/admin/languages.ejs`
- Create: `views/admin/language-form.ejs`
- Test: `tests/admin-languages.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/admin-languages.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin languages', () => {
  let pool, agent;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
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
  });

  it('lists languages', async () => {
    const res = await agent.get('/admin/languages');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('zh'));
  });

  it('creates language', async () => {
    await agent.post('/admin/languages/create').send('lang_code=ja&english_name=Japanese&locale_name=日本語&is_enabled=1');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='ja'");
    assert.strictEqual(rows.length, 1);
  });

  it('updates language', async () => {
    await agent.post('/admin/languages/update').send('lang_code=en&english_name=English US&locale_name=EN US&is_enabled=1');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='en'");
    assert.strictEqual(rows[0].english_name, 'English US');
  });

  it('cannot disable default', async () => {
    const res = await agent.post('/admin/languages/update').send('lang_code=zh&english_name=Chinese&locale_name=简体中文&is_enabled=0');
    assert.strictEqual(res.status, 400);
  });

  it('deletes language', async () => {
    await pool.execute("INSERT INTO languages VALUES ('fr','French','Français',0,1)");
    await agent.post('/admin/languages/delete').send('lang_code=fr');
    const [rows] = await pool.execute("SELECT * FROM languages WHERE lang_code='fr'");
    assert.strictEqual(rows.length, 0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/admin-languages.test.js`
Expected: FAIL

- [ ] **Step 3: Create views and implement route**

Create `views/admin/languages.ejs`:

```html
<% var body = `
<h1>语言管理</h1>
<a href="/admin/languages/new" class="btn" style="margin-bottom:1rem;display:inline-block;">新增语言</a>
<table>
  <thead><tr><th>代码</th><th>英文名</th><th>本地名</th><th>默认</th><th>启用</th><th>操作</th></tr></thead>
  <tbody>
    ${languages.map(l => `<tr>
      <td>${l.lang_code}</td><td>${l.english_name}</td><td>${l.locale_name}</td>
      <td>${l.is_default ? '✓' : ''}</td><td>${l.is_enabled ? '✓' : '✗'}</td>
      <td><a href="/admin/languages/edit/${l.lang_code}">编辑</a>
      ${!l.is_default ? `<form method="POST" action="/admin/languages/delete" style="display:inline"><input type="hidden" name="lang_code" value="${l.lang_code}"><button class="btn-danger" onclick="return confirm('确认？')">删除</button></form>` : ''}
      </td></tr>`).join('')}
  </tbody>
</table>`; %>
<%- include('layout', { pageTitle: '语言管理', body: body }) %>
```

Create `views/admin/language-form.ejs`:

```html
<% var body = `
<h1>${isNew ? '新增语言' : '编辑语言'}</h1>
${error ? `<p class="alert-error">${error}</p>` : ''}
<form method="POST" action="/admin/languages/${isNew ? 'create' : 'update'}">
  <div class="form-group"><label>语言代码</label><input type="text" name="lang_code" value="${lang ? lang.lang_code : ''}" ${!isNew ? 'readonly' : 'required'}></div>
  <div class="form-group"><label>英文名称</label><input type="text" name="english_name" value="${lang ? lang.english_name : ''}" required></div>
  <div class="form-group"><label>本地名称</label><input type="text" name="locale_name" value="${lang ? lang.locale_name : ''}" required></div>
  <div class="form-group"><label><input type="checkbox" name="is_enabled" value="1" ${lang && lang.is_enabled ? 'checked' : ''}> 启用</label></div>
  <button type="submit" class="btn">保存</button> <a href="/admin/languages">取消</a>
</form>`; %>
<%- include('layout', { pageTitle: isNew ? '新增语言' : '编辑语言', body: body }) %>
```

Replace `src/routes/admin/languages.js`:

```js
// src/routes/admin/languages.js
const express = require('express');
const router = express.Router();
const languageService = require('../../services/languageService');

router.get('/', async (req, res, next) => {
  try { res.render('admin/languages', { languages: await languageService.getAll() }); }
  catch (err) { next(err); }
});

router.get('/new', (req, res) => {
  res.render('admin/language-form', { isNew: true, lang: null, error: null });
});

router.get('/edit/:langCode', async (req, res, next) => {
  try {
    const lang = await languageService.getByCode(req.params.langCode);
    if (!lang) return res.redirect('/admin/languages');
    res.render('admin/language-form', { isNew: false, lang, error: null });
  } catch (err) { next(err); }
});

router.post('/create', async (req, res) => {
  try {
    const { lang_code, english_name, locale_name, is_enabled } = req.body;
    await languageService.create({ lang_code, english_name, locale_name, is_enabled: is_enabled ? 1 : 0 });
    res.redirect('/admin/languages');
  } catch (err) {
    res.status(400).render('admin/language-form', { isNew: true, lang: req.body, error: err.message });
  }
});

router.post('/update', async (req, res) => {
  try {
    const { lang_code, english_name, locale_name, is_enabled } = req.body;
    const lang = await languageService.getByCode(lang_code);
    if (lang && lang.is_default && !is_enabled) {
      return res.status(400).render('admin/language-form', { isNew: false, lang, error: '不能停用默认语言' });
    }
    await languageService.update(lang_code, { english_name, locale_name, is_enabled: is_enabled ? 1 : 0 });
    res.redirect('/admin/languages');
  } catch (err) {
    res.status(400).render('admin/language-form', { isNew: false, lang: req.body, error: err.message });
  }
});

router.post('/delete', async (req, res) => {
  try { await languageService.remove(req.body.lang_code); res.redirect('/admin/languages'); }
  catch (err) { res.status(400).send(err.message); }
});

module.exports = router;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/admin-languages.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/routes/admin/languages.js views/admin/languages.ejs views/admin/language-form.ejs tests/admin-languages.test.js
git commit -m "feat: add admin language management"
```

---

## Task 16: Admin Pages Route

**Files:**
- Modify: `src/routes/admin/pages.js` (replace stub)
- Create: `views/admin/pages.ejs`
- Create: `views/admin/page-form.ejs`
- Test: `tests/admin-pages.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/admin-pages.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin pages', () => {
  let pool, agent;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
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
  });

  it('lists pages', async () => {
    const res = await agent.get('/admin/pages');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('home'));
  });

  it('creates page', async () => {
    await agent.post('/admin/pages/create').send('slug=about&name=关于');
    const [rows] = await pool.execute("SELECT * FROM pages WHERE slug='about'");
    assert.strictEqual(rows.length, 1);
  });

  it('rejects invalid slug', async () => {
    const res = await agent.post('/admin/pages/create').send('slug=INVALID&name=x');
    assert.strictEqual(res.status, 400);
  });

  it('updates page with translations', async () => {
    const [pages] = await pool.execute("SELECT id FROM pages WHERE slug='home'");
    const id = pages[0].id;
    await agent.post(`/admin/pages/update/${id}`).send('name=新首页&featured_image=&content_zh=<p>ZH</p>&title_zh=T&description_zh=D&faq_zh=&content_en=<p>EN</p>&title_en=T&description_en=D&faq_en=');
    const [trans] = await pool.execute('SELECT * FROM page_translations WHERE page_id=? AND lang_code=?', [id, 'zh']);
    assert.strictEqual(trans[0].content, '<p>ZH</p>');
  });

  it('deletes page', async () => {
    await pool.execute("INSERT INTO pages (slug,name) VALUES ('temp','T')");
    const [p] = await pool.execute("SELECT id FROM pages WHERE slug='temp'");
    await agent.post('/admin/pages/delete').send(`id=${p[0].id}`);
    const [rows] = await pool.execute("SELECT * FROM pages WHERE slug='temp'");
    assert.strictEqual(rows.length, 0);
  });

  it('cannot delete home page', async () => {
    const [p] = await pool.execute("SELECT id FROM pages WHERE slug='home'");
    const res = await agent.post('/admin/pages/delete').send(`id=${p[0].id}`);
    assert.strictEqual(res.status, 400);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/admin-pages.test.js`
Expected: FAIL

- [ ] **Step 3: Create views and implement route**

Create `views/admin/pages.ejs`:

```html
<% var body = `
<h1>页面管理</h1>
<a href="/admin/pages/new" class="btn" style="margin-bottom:1rem;display:inline-block;">新建页面</a>
<table>
  <thead><tr><th>Slug</th><th>名称</th><th>翻译</th><th>操作</th></tr></thead>
  <tbody>
    ${pages.map(p => `<tr>
      <td>${p.slug}</td><td>${p.name}</td>
      <td>${(p.translations||[]).map(t=>t.lang_code).join(', ')||'-'}</td>
      <td><a href="/admin/pages/edit/${p.id}">编辑</a>
      <form method="POST" action="/admin/pages/delete" style="display:inline"><input type="hidden" name="id" value="${p.id}"><button class="btn-danger" onclick="return confirm('确认？')">删除</button></form></td>
    </tr>`).join('')}
  </tbody>
</table>`; %>
<%- include('layout', { pageTitle: '页面管理', body: body }) %>
```

Create `views/admin/page-form.ejs`:

```html
<% var body = isNew ? `
<h1>新建页面</h1>
${error ? `<p class="alert-error">${error}</p>` : ''}
<form method="POST" action="/admin/pages/create">
  <div class="form-group"><label>Slug</label><input type="text" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></div>
  <div class="form-group"><label>名称</label><input type="text" name="name" required></div>
  <button type="submit" class="btn">创建</button>
</form>` : `
<h1>编辑页面</h1>
${error ? `<p class="alert-error">${error}</p>` : ''}
<form method="POST" action="/admin/pages/update/${page.id}">
  <div class="form-group"><label>Slug</label><input type="text" value="${page.slug}" disabled></div>
  <div class="form-group"><label>名称</label><input type="text" name="name" value="${page.name}" required></div>
  <div class="form-group"><label>Featured Image URL</label><input type="text" name="featured_image" value="${page.featured_image||''}"></div>
  ${languages.map(l => `<fieldset style="margin:1rem 0;padding:1rem;border:1px solid #e5e7eb;border-radius:4px;">
    <legend>${l.locale_name} (${l.lang_code})</legend>
    <div class="form-group"><label>Content (HTML)</label><textarea name="content_${l.lang_code}" rows="10">${(translations[l.lang_code]||{}).content||''}</textarea></div>
    <div class="form-group"><label>SEO Title</label><input type="text" name="title_${l.lang_code}" value="${(translations[l.lang_code]||{}).title||''}"></div>
    <div class="form-group"><label>Meta Description</label><input type="text" name="description_${l.lang_code}" value="${(translations[l.lang_code]||{}).description||''}"></div>
    <div class="form-group"><label>FAQ (JSON)</label><textarea name="faq_${l.lang_code}" rows="3">${(translations[l.lang_code]||{}).faq||''}</textarea></div>
  </fieldset>`).join('')}
  <button type="submit" class="btn">保存</button> <a href="/admin/pages">取消</a>
</form>`; %>
<%- include('layout', { pageTitle: isNew ? '新建页面' : '编辑页面', body: body }) %>
```

Replace `src/routes/admin/pages.js`:

```js
// src/routes/admin/pages.js
const express = require('express');
const router = express.Router();
const pageService = require('../../services/pageService');
const languageService = require('../../services/languageService');

router.get('/', async (req, res, next) => {
  try {
    const pages = await pageService.getAll();
    for (const p of pages) {
      const full = await pageService.getBySlug(p.slug);
      p.translations = full ? full.translations : [];
    }
    res.render('admin/pages', { pages });
  } catch (err) { next(err); }
});

router.get('/new', (req, res) => {
  res.render('admin/page-form', { isNew: true, page: null, languages: [], translations: {}, error: null });
});

router.get('/edit/:id', async (req, res, next) => {
  try {
    const pages = await pageService.getAll();
    const page = pages.find(p => p.id === parseInt(req.params.id));
    if (!page) return res.redirect('/admin/pages');
    const full = await pageService.getBySlug(page.slug);
    const languages = await languageService.getEnabled();
    const translations = {};
    if (full && full.translations) {
      for (const t of full.translations) {
        translations[t.lang_code] = { content: t.content||'', title: t.title||'', description: t.description||'', faq: t.faq ? (typeof t.faq === 'string' ? t.faq : JSON.stringify(t.faq)) : '' };
      }
    }
    res.render('admin/page-form', { isNew: false, page, languages, translations, error: null });
  } catch (err) { next(err); }
});

router.post('/create', async (req, res) => {
  try {
    await pageService.create({ slug: req.body.slug, name: req.body.name });
    res.redirect('/admin/pages');
  } catch (err) {
    res.status(400).render('admin/page-form', { isNew: true, page: null, languages: [], translations: {}, error: err.message });
  }
});

router.post('/update/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    await pageService.update(id, { name: req.body.name, featured_image: req.body.featured_image || '' });
    const languages = await languageService.getEnabled();
    for (const l of languages) {
      const content = req.body[`content_${l.lang_code}`];
      if (content !== undefined) {
        let faq = null;
        const faqRaw = req.body[`faq_${l.lang_code}`];
        if (faqRaw && faqRaw.trim()) { try { JSON.parse(faqRaw); faq = faqRaw.trim(); } catch(e) {} }
        await pageService.saveTranslation(id, l.lang_code, {
          content, title: req.body[`title_${l.lang_code}`] || '', description: req.body[`description_${l.lang_code}`] || '', faq
        });
      }
    }
    res.redirect('/admin/pages');
  } catch (err) { next(err); }
});

router.post('/delete', async (req, res) => {
  try { await pageService.remove(parseInt(req.body.id)); res.redirect('/admin/pages'); }
  catch (err) { res.status(400).send(err.message); }
});

module.exports = router;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/admin-pages.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/routes/admin/pages.js views/admin/pages.ejs views/admin/page-form.ejs tests/admin-pages.test.js
git commit -m "feat: add admin page management with translations"
```

---

## Task 17: Admin Media Route

**Files:**
- Modify: `src/routes/admin/media.js` (replace stub)
- Create: `views/admin/media.ejs`
- Test: `tests/admin-media.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/admin-media.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

const testUploadDir = path.join(__dirname, '..', 'test-uploads');

describe('admin media', () => {
  let pool, agent;

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
  });

  after(async () => {
    await teardownTestDb();
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
  });

  beforeEach(() => {
    if (fs.existsSync(testUploadDir)) fs.rmSync(testUploadDir, { recursive: true });
    fs.mkdirSync(testUploadDir, { recursive: true });
  });

  it('lists files', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'test.png'), 'data');
    const res = await agent.get('/admin/media');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('test.png'));
  });

  it('uploads file', async () => {
    const res = await agent.post('/admin/media/upload').attach('file', Buffer.from('hello'), 'hello.txt');
    assert.strictEqual(res.status, 302);
    assert.ok(fs.existsSync(path.join(testUploadDir, 'hello.txt')));
  });

  it('deletes file', async () => {
    fs.writeFileSync(path.join(testUploadDir, 'del.txt'), 'data');
    await agent.post('/admin/media/delete').send('filename=del.txt');
    assert.ok(!fs.existsSync(path.join(testUploadDir, 'del.txt')));
  });

  it('rejects path traversal', async () => {
    const res = await agent.post('/admin/media/delete').send('filename=../secret.txt');
    assert.strictEqual(res.status, 400);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/admin-media.test.js`
Expected: FAIL

- [ ] **Step 3: Create view and implement route**

Create `views/admin/media.ejs`:

```html
<% var body = `
<h1>媒体管理</h1>
${error ? `<p class="alert-error">${error}</p>` : ''}
<form method="POST" action="/admin/media/upload" enctype="multipart/form-data" style="margin-bottom:1rem;">
  <input type="file" name="file" required> <button type="submit" class="btn">上传</button>
</form>
<table>
  <thead><tr><th>文件名</th><th>大小</th><th>修改时间</th><th>URL</th><th>操作</th></tr></thead>
  <tbody>
    ${files.map(f => `<tr>
      <td>${f.filename}</td><td>${(f.size/1024).toFixed(1)} KB</td>
      <td>${new Date(f.modified).toLocaleString()}</td>
      <td><code>${f.url}</code></td>
      <td><form method="POST" action="/admin/media/delete" style="display:inline"><input type="hidden" name="filename" value="${f.filename}"><button class="btn-danger" onclick="return confirm('确认？')">删除</button></form></td>
    </tr>`).join('')}
  </tbody>
</table>`; %>
<%- include('layout', { pageTitle: '媒体管理', body: body }) %>
```

Replace `src/routes/admin/media.js`:

```js
// src/routes/admin/media.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const mediaService = require('../../services/mediaService');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, mediaService.getUploadDir()),
  filename: (req, file, cb) => {
    let safe = mediaService.sanitizeFilename(file.originalname);
    safe = mediaService.uniqueFilename(safe);
    cb(null, safe);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.get('/', (req, res) => {
  res.render('admin/media', { files: mediaService.list(), error: null });
});

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).render('admin/media', { files: mediaService.list(), error: '请选择文件' });
  res.redirect('/admin/media');
});

router.post('/delete', (req, res) => {
  try { mediaService.deleteFile(req.body.filename); res.redirect('/admin/media'); }
  catch (err) { res.status(400).send(err.message); }
});

module.exports = router;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/admin-media.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/routes/admin/media.js views/admin/media.ejs tests/admin-media.test.js
git commit -m "feat: add admin media management"
```

---

## Task 18: Admin Settings Route

**Files:**
- Modify: `src/routes/admin/settings.js` (replace stub)
- Create: `views/admin/settings.ejs`
- Test: `tests/admin-settings.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/admin-settings.test.js
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const fs = require('node:fs');
const path = require('node:path');
const { setupTestDb, teardownTestDb, seed } = require('./helpers/setup');

describe('admin settings', () => {
  let pool, agent;
  const publicDir = path.join(__dirname, '..', 'public');

  before(async () => {
    pool = await setupTestDb();
    const { createApp } = require('../src/app');
    agent = request.agent(createApp());
    await agent.post('/admin/login').send('username=admin&password=testpass');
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
    await pool.execute(`INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('allowed_domains', 'example.com')`);
  });

  it('shows settings form', async () => {
    const res = await agent.get('/admin/settings');
    assert.strictEqual(res.status, 200);
    assert.ok(res.text.includes('allowed_domains'));
  });

  it('saves settings', async () => {
    await agent.post('/admin/settings').send('allowed_domains=example.com&home_slug=home&head_code=<meta>&body_end_code=&nav_html_zh=<nav>&footer_html_zh=<f>&nav_html_en=&footer_html_en=&sitemap_xml=&robots_txt=&llms_txt=');
    const [rows] = await pool.execute("SELECT setting_value FROM settings WHERE setting_key='head_code'");
    assert.strictEqual(rows[0].setting_value, '<meta>');
  });

  it('generates sitemap', async () => {
    await agent.post('/admin/settings/generate-sitemap');
    const [rows] = await pool.execute("SELECT setting_value FROM settings WHERE setting_key='sitemap_xml'");
    assert.ok(rows[0].setting_value.includes('<urlset'));
  });

  it('writes static files on save', async () => {
    await agent.post('/admin/settings').send('allowed_domains=example.com&home_slug=home&head_code=&body_end_code=&nav_html_zh=&footer_html_zh=&nav_html_en=&footer_html_en=&sitemap_xml=&robots_txt=custom-robots&llms_txt=custom-llms');
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8'), 'custom-robots');
    assert.strictEqual(fs.readFileSync(path.join(publicDir, 'llms.txt'), 'utf8'), 'custom-llms');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/admin-settings.test.js`
Expected: FAIL

- [ ] **Step 3: Create view and implement route**

Create `views/admin/settings.ejs`:

```html
<% var body = `
<h1>站点设置</h1>
${success ? '<p class="alert-success">保存成功</p>' : ''}
<form method="POST" action="/admin/settings">
  <h2>常规</h2>
  <div class="form-group"><label>允许域名（每行一个，首个为主域名）</label><textarea name="allowed_domains" rows="3">${settings.allowed_domains||''}</textarea></div>
  <div class="form-group"><label>首页 Slug</label>
    <select name="home_slug">${pages.map(p => `<option value="${p.slug}" ${p.slug===settings.home_slug?'selected':''}>${p.slug}</option>`).join('')}</select>
  </div>
  <h2>代码注入</h2>
  <div class="form-group"><label>Head Code</label><textarea name="head_code" rows="4">${settings.head_code||''}</textarea></div>
  <div class="form-group"><label>Body End Code</label><textarea name="body_end_code" rows="4">${settings.body_end_code||''}</textarea></div>
  <h2>导航 / 页脚</h2>
  ${languages.map(l => `
    <div class="form-group"><label>Nav HTML (${l.lang_code})</label><textarea name="nav_html_${l.lang_code}" rows="4">${settings['nav_html.'+l.lang_code]||''}</textarea></div>
    <div class="form-group"><label>Footer HTML (${l.lang_code})</label><textarea name="footer_html_${l.lang_code}" rows="4">${settings['footer_html.'+l.lang_code]||''}</textarea></div>
  `).join('')}
  <h2>SEO 文件</h2>
  <div class="form-group"><label>sitemap.xml</label><textarea name="sitemap_xml" rows="8">${settings.sitemap_xml||''}</textarea></div>
  <button type="submit" formaction="/admin/settings/generate-sitemap" class="btn" style="margin-bottom:1rem;">自动生成 Sitemap</button>
  <div class="form-group"><label>robots.txt</label><textarea name="robots_txt" rows="4">${settings.robots_txt||''}</textarea></div>
  <div class="form-group"><label>llms.txt</label><textarea name="llms_txt" rows="4">${settings.llms_txt||''}</textarea></div>
  <button type="submit" class="btn">保存设置</button>
</form>`; %>
<%- include('layout', { pageTitle: '站点设置', body: body }) %>
```

Replace `src/routes/admin/settings.js`:

```js
// src/routes/admin/settings.js
const express = require('express');
const router = express.Router();
const settingService = require('../../services/settingService');
const pageService = require('../../services/pageService');
const languageService = require('../../services/languageService');
const seoFiles = require('../../lib/seoFiles');

router.get('/', async (req, res, next) => {
  try {
    const languages = await languageService.getEnabled();
    const keys = ['allowed_domains', 'home_slug', 'head_code', 'body_end_code', 'sitemap_xml', 'robots_txt', 'llms_txt'];
    for (const l of languages) { keys.push(`nav_html.${l.lang_code}`, `footer_html.${l.lang_code}`); }
    const settings = await settingService.getMultiple(keys);
    const pages = await pageService.getAll();
    res.render('admin/settings', { settings, pages, languages, success: false });
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { allowed_domains, home_slug, head_code, body_end_code, sitemap_xml, robots_txt, llms_txt } = req.body;
    await settingService.set('allowed_domains', allowed_domains || '');
    await settingService.set('home_slug', home_slug || '');
    await settingService.set('head_code', head_code || '');
    await settingService.set('body_end_code', body_end_code || '');
    await settingService.set('sitemap_xml', sitemap_xml || '');
    await settingService.set('robots_txt', robots_txt || '');
    await settingService.set('llms_txt', llms_txt || '');

    const languages = await languageService.getEnabled();
    for (const l of languages) {
      if (req.body[`nav_html_${l.lang_code}`] !== undefined) await settingService.set(`nav_html.${l.lang_code}`, req.body[`nav_html_${l.lang_code}`]);
      if (req.body[`footer_html_${l.lang_code}`] !== undefined) await settingService.set(`footer_html.${l.lang_code}`, req.body[`footer_html_${l.lang_code}`]);
    }

    if (sitemap_xml) seoFiles.writeSeoFile('sitemap.xml', sitemap_xml);
    if (robots_txt) seoFiles.writeSeoFile('robots.txt', robots_txt);
    if (llms_txt) seoFiles.writeSeoFile('llms.txt', llms_txt);

    res.redirect('/admin/settings');
  } catch (err) { next(err); }
});

router.post('/generate-sitemap', async (req, res, next) => {
  try {
    const xml = await seoFiles.generateSitemap();
    await settingService.set('sitemap_xml', xml);
    seoFiles.writeSeoFile('sitemap.xml', xml);
    res.redirect('/admin/settings');
  } catch (err) { next(err); }
});

module.exports = router;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/admin-settings.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/routes/admin/settings.js views/admin/settings.ejs tests/admin-settings.test.js
git commit -m "feat: add admin settings with SEO file management"
```

---

## Task 19: Full Test Suite Run & Fixes

**Files:**
- Modify: any files with failures

- [ ] **Step 1: Run all tests**

```bash
node --test tests/
```

Expected: All tests PASS.

- [ ] **Step 2: Fix any failures**

Common issues to check:
- Missing view variables causing EJS errors
- Database state leaks between test files
- Port conflicts if app listens during tests (it shouldn't — we export app, not listen)
- `require.cache` issues between test files sharing modules

- [ ] **Step 3: Commit fixes**

```bash
git add -A
git commit -m "fix: resolve integration test issues"
```

---

## Task 20: Documentation

**Files:**
- Create: `README.md` (replace)
- Create: `AGENTS.md`

- [ ] **Step 1: Write README.md**

Content covers: environment requirements (Node 18+, MySQL 5.7+), database creation SQL, .env configuration, npm install, start command, PM2 deployment, admin access, backup suggestions, test instructions.

- [ ] **Step 2: Write AGENTS.md**

Content covers: directory structure explanation, coding conventions (POST forms, PRG, service layer), common commands (start, test), how to add a new language.

- [ ] **Step 3: Commit**

```bash
git add README.md AGENTS.md
git commit -m "docs: add README and AGENTS documentation"
```

---

## Task 21: Final Smoke Test

- [ ] **Step 1: Start server**

```bash
node src/server.js
```

- [ ] **Step 2: Verify endpoints**

- `http://localhost:3000/` → renders home page with SEO tags
- `http://localhost:3000/en` → renders English home
- `http://localhost:3000/admin/login` → login form
- Login → dashboard → navigate all admin sections
- Create a page, add translation, verify front-end rendering
- Upload a media file, verify it appears at /uploads/
- Edit settings, verify sitemap generation

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "chore: final verification complete"
```
