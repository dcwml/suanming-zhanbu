const express = require('express');
const router = express.Router();
const appPasswordService = require('../../services/appPasswordService');

async function renderList(res, { created = false, error = null, status = 200 } = {}) {
  const items = await appPasswordService.list();
  res.status(status).render('admin/app-passwords', {
    items, formatPassword: appPasswordService.formatPassword, created, error,
  });
}

router.get('/', async (req, res, next) => {
  try { await renderList(res, { created: req.query.created === '1' }); }
  catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return renderList(res, { error: '名称不能为空', status: 400 });
    await appPasswordService.create(name);
    res.redirect('/admin/app-passwords?created=1');
  } catch (err) { next(err); }
});

router.post('/delete', async (req, res, next) => {
  try {
    await appPasswordService.remove(parseInt(req.body.index, 10));
    res.redirect('/admin/app-passwords');
  } catch (err) { res.status(400).send(err.message); }
});

module.exports = router;
