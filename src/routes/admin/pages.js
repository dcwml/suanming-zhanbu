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
