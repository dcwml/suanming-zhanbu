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
