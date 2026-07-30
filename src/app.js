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

  // /wp-json 全部返回 JSON，且不经过全局 body parser
  app.use('/wp-json', require('./routes/wpApi'));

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
