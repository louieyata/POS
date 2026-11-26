'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pages = require('../frontend/pages_css_js_map.json');

test('page bundles do not load the desktop-app promotion', () => {
  for (const [page, assets] of Object.entries(pages)) {
    assert.ok(
      !(assets.js || []).includes('static/script/js/core/desktop-nudge.js'),
      page + ' loads the desktop-app promotion'
    );
  }
});
