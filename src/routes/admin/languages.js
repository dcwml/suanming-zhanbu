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
    const enabled = is_enabled && is_enabled !== '0' ? 1 : 0;
    const lang = await languageService.getByCode(lang_code);
    if (lang && lang.is_default && !enabled) {
      return res.status(400).render('admin/language-form', { isNew: false, lang, error: '不能停用默认语言' });
    }
    await languageService.update(lang_code, { english_name, locale_name, is_enabled: enabled });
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
