'use strict';

const ACTION_IDS = new Set([
  'paymentNote',
  'saleNote',
  'discount',
  'park',
  'quote',
  'invoice',
  'clear',
  'pay',
  'itemSearch',
  'customerSearch',
  'parked',
  'newSale',
  'salesHistory',
  'customers',
  'items',
  'purchases',
  'reports',
  'universalSearch',
]);

function validateProfile(value) {
  if (
    !value ||
    typeof value.enabled !== 'boolean' ||
    !value.bindings ||
    typeof value.bindings !== 'object' ||
    Array.isArray(value.bindings)
  ) {
    throw new Error('Provide a shortcut profile with an enabled switch and bindings.');
  }
  const bindings = {};
  const used = new Set();
  for (const [action, key] of Object.entries(value.bindings)) {
    if (!ACTION_IDS.has(action)) throw new Error('Unknown shortcut action.');
    if (
      key !== null &&
      key !== 'Ctrl+S' &&
      (typeof key !== 'string' ||
        !/^(?=.*(?:Ctrl|Alt|Meta)\+)(?:Ctrl\+)?(?:Alt\+)?(?:Meta\+)?(?:Shift\+)?[A-Z0-9]$/.test(
          key
        ) ||
        /^(?:Ctrl|Meta)\+(?:[0-9ABCDEFGHIJKLNOPQRSTUVWXYZ]|Shift\+[0-9BCDIJLNQRSTVWYZ])$/.test(
          key
        ) ||
        /^Alt\+[A-Z0-9]$/.test(key) ||
        (key.includes('Ctrl+') && key.includes('Meta+')))
    )
      throw new Error('Choose a combination that is available in the POS.');
    if (key !== null && used.has(key))
      throw new Error('A key combination can only be assigned once.');
    if (key !== null) used.add(key);
    bindings[action] = key;
  }
  if (Object.keys(bindings).length !== ACTION_IDS.size) {
    throw new Error('Provide a binding or an explicit unbind for every shortcut action.');
  }
  return { enabled: value.enabled, bindings };
}

module.exports = { validateProfile };
