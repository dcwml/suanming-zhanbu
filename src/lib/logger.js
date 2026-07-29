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
