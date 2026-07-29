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
