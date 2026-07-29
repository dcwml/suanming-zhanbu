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
