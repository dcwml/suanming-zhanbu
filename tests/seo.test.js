const { describe, it } = require('node:test');
const assert = require('node:assert');
const { buildSeoTags } = require('../src/lib/seo');

describe('seo', () => {
  const mockData = {
    title: 'Test Page',
    description: 'A test description',
    canonicalPath: '/test-page',
    host: 'example.com',
    protocol: 'https',
    lang: 'zh',
    featuredImage: '/uploads/hero.png',
    hreflangs: [
      { lang: 'zh', path: '/test-page' },
      { lang: 'en', path: '/en/test-page' },
    ],
    defaultLangPath: '/test-page',
    faq: [{ question: 'Q1?', answer: 'A1' }],
  };

  it('generates title and meta description', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('<title>Test Page</title>'));
    assert.ok(tags.includes('<meta name="description" content="A test description">'));
  });

  it('generates canonical', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('<link rel="canonical" href="https://example.com/test-page">'));
  });

  it('generates OG tags with image', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('og:title'));
    assert.ok(tags.includes('og:image'));
    assert.ok(tags.includes('https://example.com/uploads/hero.png'));
  });

  it('omits og:image when empty', () => {
    const tags = buildSeoTags({ ...mockData, featuredImage: '' });
    assert.ok(!tags.includes('og:image'));
  });

  it('generates Twitter card', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('twitter:card'));
    assert.ok(tags.includes('summary_large_image'));
  });

  it('generates hreflang with x-default', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('hreflang="zh"'));
    assert.ok(tags.includes('hreflang="en"'));
    assert.ok(tags.includes('hreflang="x-default"'));
  });

  it('generates WebPage JSON-LD', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('"@type":"WebPage"'));
  });

  it('generates FAQPage when faq present', () => {
    const tags = buildSeoTags(mockData);
    assert.ok(tags.includes('"@type":"FAQPage"'));
  });

  it('omits FAQPage when faq empty', () => {
    const tags = buildSeoTags({ ...mockData, faq: [] });
    assert.ok(!tags.includes('FAQPage'));
  });

  it('escapes HTML in title', () => {
    const tags = buildSeoTags({ ...mockData, title: '<script>x</script>' });
    assert.ok(!tags.includes('<script>x'));
    assert.ok(tags.includes('&lt;script&gt;'));
  });
});
