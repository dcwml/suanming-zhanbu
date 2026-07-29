const { describe, it } = require('node:test');
const assert = require('node:assert');
const { escapeHtml } = require('../src/lib/html');

describe('escapeHtml', () => {
  it('escapes &, <, >, ", \'', () => {
    assert.strictEqual(escapeHtml('&'), '&amp;');
    assert.strictEqual(escapeHtml('<'), '&lt;');
    assert.strictEqual(escapeHtml('>'), '&gt;');
    assert.strictEqual(escapeHtml('"'), '&quot;');
    assert.strictEqual(escapeHtml("'"), '&#39;');
  });

  it('escapes mixed content', () => {
    assert.strictEqual(
      escapeHtml('<script>"alert"</script>'),
      '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;'
    );
  });

  it('returns empty string for null/undefined', () => {
    assert.strictEqual(escapeHtml(null), '');
    assert.strictEqual(escapeHtml(undefined), '');
  });
});
