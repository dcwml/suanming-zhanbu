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
router.use('/app-passwords', require('./appPasswords'));

module.exports = router;
