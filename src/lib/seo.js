const { escapeHtml } = require('./html');

function buildSeoTags(data) {
  const { title, description, canonicalPath, host, protocol, lang, featuredImage, hreflangs, defaultLangPath, faq } = data;
  const baseUrl = `${protocol}://${host}`;
  const canonicalUrl = `${baseUrl}${canonicalPath}`;
  const tags = [];

  tags.push(`<title>${escapeHtml(title)}</title>`);
  if (description) tags.push(`<meta name="description" content="${escapeHtml(description)}">`);
  tags.push(`<link rel="canonical" href="${canonicalUrl}">`);

  // OG
  tags.push(`<meta property="og:title" content="${escapeHtml(title)}">`);
  if (description) tags.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
  tags.push(`<meta property="og:url" content="${canonicalUrl}">`);
  tags.push(`<meta property="og:type" content="website">`);
  tags.push(`<meta property="og:locale" content="${escapeHtml(lang)}">`);
  if (featuredImage) {
    const imgUrl = featuredImage.startsWith('http') ? featuredImage : `${baseUrl}${featuredImage}`;
    tags.push(`<meta property="og:image" content="${imgUrl}">`);
  }

  // Twitter
  tags.push(`<meta name="twitter:card" content="summary_large_image">`);
  tags.push(`<meta name="twitter:title" content="${escapeHtml(title)}">`);
  if (description) tags.push(`<meta name="twitter:description" content="${escapeHtml(description)}">`);
  if (featuredImage) {
    const imgUrl = featuredImage.startsWith('http') ? featuredImage : `${baseUrl}${featuredImage}`;
    tags.push(`<meta name="twitter:image" content="${imgUrl}">`);
  }

  // Hreflang
  if (hreflangs && hreflangs.length > 0) {
    for (const h of hreflangs) {
      tags.push(`<link rel="alternate" hreflang="${h.lang}" href="${baseUrl}${h.path}">`);
    }
    tags.push(`<link rel="alternate" hreflang="x-default" href="${baseUrl}${defaultLangPath}">`);
  }

  // JSON-LD WebPage
  tags.push(`<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage',
    name: escapeHtml(title), description: escapeHtml(description || ''), url: canonicalUrl, inLanguage: lang
  })}</script>`);

  // JSON-LD FAQPage
  if (faq && faq.length > 0) {
    tags.push(`<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faq.map(item => ({
        '@type': 'Question', name: escapeHtml(item.question),
        acceptedAnswer: { '@type': 'Answer', text: escapeHtml(item.answer) }
      }))
    })}</script>`);
  }

  return tags.join('\n');
}

module.exports = { buildSeoTags };
