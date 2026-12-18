'use strict';

jest.mock('../../../src/constants/items.constants', () => ({
  FIELD_LIMITS: { NAME_MAX: 20 },
  ERROR_MESSAGES: { ITEM_NAME_REQUIRED: 'Item name is required' },
}));

const helper = require('../../../src/helpers/items.helper');

describe('items.helper', () => {
  test('exports item helper functions', () => {
    expect(helper.sanitizeItemData({ name: '  Item ' }).name).toBe('Item');
    expect(helper.validateItemData({ name: 'Item' }, { requireName: true }).valid).toBe(true);
  });

  test('validates purchase dates and preserves omission for existing items', () => {
    expect(helper.sanitizeItemData({ name: 'Item' })).not.toHaveProperty('items_purchase_date');
    expect(helper.sanitizeItemData({ items_purchase_date: '' }).items_purchase_date).toBeNull();
    expect(helper.sanitizeItemData({ items_purchase_date: '2028-02-29' }).items_purchase_date).toBe(
      '2028-02-29'
    );
    expect(() => helper.sanitizeItemData({ items_purchase_date: '2026-02-29' })).toThrow(
      'Enter a valid purchase date'
    );
  });
});
