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
