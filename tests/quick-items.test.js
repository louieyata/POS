const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

/*
 * Drive the Quick and Bulk item pages in a real DOM.
 *
 * The markup loaded here is the shipped page, so the selectors under test are
 * the ones that exist at runtime - a renamed id fails these tests rather than
 * failing silently in front of a shopkeeper. Only the network is stubbed, and
 * every request is captured so the payload can be checked field by field
 * against what the full form sends.
 */
const ROOT = path.join(__dirname, '..');
const PAGE = path.join(ROOT, 'frontend/modules/quick_items.html');
const MODULE = path.join(ROOT, 'frontend/static/script/js/modules/js/quick_items.js');

const CATEGORY_ID = '65f000000000000000000001';

function boot() {
  const dom = new JSDOM('<!doctype html><html><body>'
    + fs.readFileSync(PAGE, 'utf8') + '</body></html>');
  /* jQuery stays on 3 deliberately: the frontend ships 3.3.1, and the product
     code still calls $.trim, which 4 removed. Testing this markup against 4
     would be testing it against a library it never runs on. */
  const $ = require('jquery')(dom.window);

  const sent = [];
  const alerts = [];
  const categories = [{ id: CATEGORY_ID, name: 'Grocery' }];
  const PosnicPro = {
    local: { get: () => null },
    timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    alert: (type, message) => alerts.push(type + ': ' + message),
    /* The words a module writes now come through i18n. Answer the way the
       real t() answers with no pack loaded: the English it was handed. */
    i18n: { t: (key, english) => english },

    HideSideBarModal: () => {},
    get: (params, ok) => {
      const url = String(params.url);
      if (url.includes('categories')) {
        return ok({ suggestions: categories.slice() });
      }
      if (url.includes('getUnitAll')) {
        return ok({ type: 'success', data: [
          { unit_id: 'u1', unit_name: 'Kilogram', unit_value: 'kg' },
          { unit_id: 'u2', unit_name: 'Quantity', unit_value: 'qty' },
        ] });
      }
      if (url.includes('getUnitAjaxList')) {
        return ok({ suggestions: [{ unit_id: 'u1', unit_name: 'Kilogram', unit_value: 'kg' }] });
      }
      return ok({ type: 'success', data: [] });
    },
    request: (params, ok) => {
      sent.push(JSON.parse(params.data));
      ok({ type: 'success', data: { id: 'id' + sent.length, itemid: sent.at(-1).sku_id || String(sent.length) } });
    },
  };

  new dom.window.Function('PosnicPro', '$', 'window', 'document',
    fs.readFileSync(MODULE, 'utf8'))(PosnicPro, $, dom.window, dom.window.document);

  return { dom, $, PosnicPro, sent, alerts, categories };
}

function paste($, dom, $cell, text) {
  const event = new dom.window.Event('paste', { bubbles: true, cancelable: true });
  event.clipboardData = { getData: () => text };
  $cell[0].dispatchEvent(event);
}

test('quick add posts what the full form would post', () => {
  const { $, PosnicPro, sent } = boot();
  PosnicPro.quickitems.showDataTablePage();

  $('#qa_name').val('Sugar 1kg');
  $('#qa_selling_price').val('45.50');
  $('#qa_quantity').val('12');
  PosnicPro.quickitems.save();

  assert.strictEqual(sent.length, 1);
  const item = sent[0];
  assert.strictEqual(item.name, 'Sugar 1kg');
  assert.strictEqual(item.selling_price, 45.5);
  assert.strictEqual(item.available_quantity, 12);
  // The full form ships this checked; an item added quickly must count stock
  // the same way as one added the long way.
  assert.strictEqual(item.inventory, true);
  // No barcode is invented for an item left without one - the full form does
  // not generate them either, and made-up codes are hard to undo.
  assert.strictEqual(item.barcode_id, '');
  assert.strictEqual(item.company_price, 0);
});

test('the form clears and keeps focus for the next item', () => {
  const { $, PosnicPro } = boot();
  PosnicPro.quickitems.showDataTablePage();
  $('#qa_name').val('Tea');
  $('#qa_selling_price').val('10');
  PosnicPro.quickitems.save();

  assert.strictEqual($('#qa_name').val(), '');
  assert.strictEqual($('#qa_selling_price').val(), '');
  assert.strictEqual(PosnicPro.quickitems.added.length, 1);
});

test('an item with no name is refused rather than posted', () => {
  const { $, PosnicPro, sent, alerts } = boot();
  PosnicPro.quickitems.showDataTablePage();
  $('#qa_name').val('   ');
  PosnicPro.quickitems.save();

  assert.strictEqual(sent.length, 0);
  assert.match(alerts.join(' '), /needs a name/);
});

test('the grid grows a row as the last one is filled', () => {
  const { $, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  const before = $('#bulk_rows tr').length;
  assert.ok(before > 0, 'the grid should open with rows ready');

  $('#bulk_rows tr').last().find('[data-col="name"]').val('Tea').trigger('input');
  assert.strictEqual($('#bulk_rows tr').length, before + 1);
});

test('Bulk Add saves optional SKUs and dates and displays the SKU assigned by the server', () => {
  const { dom, $, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  const first = $('#bulk_rows tr').eq(0);
  const second = $('#bulk_rows tr').eq(1);
  const today = new Date().toLocaleDateString('sv-SE');
  assert.equal(first.find('[data-col="purchase_date"]').val(), today);
  assert.equal(first.find('[data-col="expiry_date"]').val(), '');
  first.find('[data-col="name"]').val('Tea');
  second.find('[data-col="name"]').val('Coffee');
  paste($, dom, second.find('[data-col="sku"]'), '0008\t2026-04-01\t2027-04-01');

  PosnicPro.bulkitems.saveAll();

  assert.equal(sent.length, 2);
  assert.equal(sent[0].sku_id, '');
  assert.equal(sent[0].items_purchase_date, today);
  assert.equal(sent[0].items_expiry_date, '');
  assert.equal(first.find('[data-col="sku"]').val(), '1');
  assert.equal(sent[1].sku_id, '0008');
  assert.equal(sent[1].items_purchase_date, '2026-04-01');
  assert.equal(sent[1].items_expiry_date, '2027-04-01');
});

test('Bulk Add saves the selected stock unit and defaults other rows to Quantity', () => {
  const { $, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  const first = $('#bulk_rows tr').first();
  first.find('[data-col="name"]').val('Rice');
  first.find('[data-col="quantity"]').val('12.5');
  first.find('.bulk-stock-unit').val('u1');
  $('#bulk_add_row').trigger('click');
  const last = $('#bulk_rows tr').last();
  last.find('[data-col="name"]').val('Tea');
  assert.equal(last.find('option:selected').text(), 'Quantity (qty)');

  PosnicPro.bulkitems.saveAll();
  assert.deepEqual(sent.map(item => [item.unit, item.unit_id, item.available_quantity]),
    [['kg', 'u1', 12.5], ['qty', 'u2', 0]]);
  assert.equal(first.find('.bulk-stock-unit').prop('disabled'), true);
});

test('removing a draft row renumbers the grid and excludes it from Save all', () => {
  const { $, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  $('#bulk_rows tr').eq(0).find('[data-col="name"]').val('Remove me');
  $('#bulk_rows tr').eq(1).find('[data-col="name"]').val('Keep me');
  $('#bulk_rows tr').eq(0).find('.bulk-remove-row').trigger('click');
  assert.equal($('#bulk_rows tr').first().attr('data-row'), '0');
  assert.equal($('#bulk_rows .bulk-row-number').first().text(), '1');
  PosnicPro.bulkitems.saveAll();
  assert.deepEqual(sent.map(item => item.name), ['Keep me']);
  assert.equal($('#bulk_rows .bulk-remove-row').first().prop('disabled'), true);
});

test('Add row appends an empty row and focuses its item name', () => {
  const { dom, $, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  $('#bulk_rows [data-col="name"]').first().val('Tea');
  const before = $('#bulk_rows tr').length;
  $('#bulk_add_row').trigger('click');
  assert.equal($('#bulk_rows tr').length, before + 1);
  assert.equal($('#bulk_rows [data-col="name"]').first().val(), 'Tea');
  assert.equal(dom.window.document.activeElement, $('#bulk_rows tr:last [data-col="name"]')[0]);
});

test('a block pasted from a spreadsheet lands in the right cells', () => {
  // Excel puts tabs between cells and newlines between rows on the clipboard.
  const { $, dom, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();

  paste($, dom, $('#bulk_rows tr').first().find('[data-col="name"]'),
    'Rice 5kg\t480\t410\t20\t8901234567890\tGrocery\n'
    + 'Salt 1kg\t22\t18\t50\t\tGrocery\n'
    + 'Oil 1L\t145\t120\t15\t\tGrocery');

  const row = (n, col) => $('#bulk_rows tr').eq(n).find('[data-col="' + col + '"]').val();
  assert.strictEqual(row(0, 'name'), 'Rice 5kg');
  assert.strictEqual(row(0, 'selling_price'), '480');
  assert.strictEqual(row(0, 'barcode'), '8901234567890');
  assert.strictEqual(row(2, 'name'), 'Oil 1L');
  assert.strictEqual(row(1, 'barcode'), '', 'an empty pasted cell must stay empty');
});

test('the grid opens all columns and allows collapsing them', () => {
  const { $, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();

  // jsdom does no layout, so jQuery's :hidden is true for every element here.
  // The display style is what the code actually sets, and what can be checked.
  const shown = ($cell) => $cell.closest('td')[0].style.display !== 'none';

  const $row = $('#bulk_rows tr').first();
  assert.strictEqual(shown($row.find('[data-col="name"]')), true);
  assert.strictEqual(shown($row.find('[data-col="selling_price"]')), true);
  assert.strictEqual(shown($row.find('[data-col="barcode"]')), true);
  assert.equal($('#bulkitems a').first().attr('href'), '#/items');

  PosnicPro.bulkitems.toggleColumns();
  assert.strictEqual(shown($row.find('[data-col="barcode"]')), false);

  PosnicPro.bulkitems.addRows(1);
  assert.strictEqual(shown($('#bulk_rows tr').last().find('[data-col="barcode"]')), false);
  PosnicPro.bulkitems.showDataTablePage();
  assert.strictEqual(shown($row.find('[data-col="barcode"]')), true);
});

test('a paste wider than the visible grid opens the rest of it', () => {
  // Filling a column nobody can see would save data the person pasting never
  // got to check.
  const { $, dom, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  PosnicPro.bulkitems.toggleColumns();
  assert.strictEqual(PosnicPro.bulkitems.extraShown, false);

  paste($, dom, $('#bulk_rows tr').first().find('[data-col="name"]'),
    'Rice 5kg\t480\t410\t20\t8901234567890\tGrocery');

  assert.strictEqual(PosnicPro.bulkitems.extraShown, true, 'hidden columns should have opened');
  const $barcode = $('#bulk_rows tr').eq(0).find('[data-col="barcode"]');
  assert.strictEqual($barcode.val(), '8901234567890');
  assert.notStrictEqual($barcode.closest('td')[0].style.display, 'none');
});

test('a name-and-price paste leaves the extra columns closed', () => {
  const { $, dom, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  PosnicPro.bulkitems.toggleColumns();

  paste($, dom, $('#bulk_rows tr').first().find('[data-col="name"]'),
    'Rice 5kg\t480\nSugar 1kg\t45');

  assert.strictEqual(PosnicPro.bulkitems.extraShown, false);
  assert.strictEqual($('#bulk_rows tr').eq(1).find('[data-col="name"]').val(), 'Sugar 1kg');
});

test('a paste longer than the grid grows it to fit', () => {
  const { $, dom, PosnicPro } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  const lines = [];
  for (let i = 0; i < 40; i++) lines.push('Item ' + i + '\t' + i);

  paste($, dom, $('#bulk_rows tr').first().find('[data-col="name"]'), lines.join('\n'));

  assert.ok($('#bulk_rows tr').length >= 40, 'grid should have grown to hold every pasted row');
  assert.strictEqual($('#bulk_rows tr').eq(39).find('[data-col="name"]').val(), 'Item 39');
});

test('saving the grid posts every named row once', () => {
  const { $, dom, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  paste($, dom, $('#bulk_rows tr').first().find('[data-col="name"]'),
    'Rice 5kg\t480\t410\t20\t8901234567890\tGrocery\nSalt 1kg\t22\t18\t50\t\tGrocery');

  PosnicPro.bulkitems.saveAll();
  assert.strictEqual(sent.length, 2);

  const rice = sent.find((s) => s.name === 'Rice 5kg');
  assert.strictEqual(rice.company_price, 410);
  // A typed category has to become a real one: the server keeps category_name
  // as given but only sets category_id when it is a valid id, so posting a
  // bare name would file the item under a category nothing else knows about.
  assert.strictEqual(rice.category_id, CATEGORY_ID);
  assert.strictEqual(rice.category_name, 'Grocery');

  // Pressing Save all twice must not enter the shop's stock twice.
  PosnicPro.bulkitems.saveAll();
  assert.strictEqual(sent.length, 2, 'a second press posted rows again');
  assert.strictEqual(
    $('#bulk_rows tr').eq(0).find('[data-col="name"]').prop('readonly'), true,
    'saved rows should be locked');
});

test('Bulk Add ranks category prefixes before other matches as the operator types', () => {
  const { $, PosnicPro, categories } = boot();
  categories.push({ id: 'measuring', name: 'Cutting & Measuring' }, { id: 'medicine', name: 'Medicine' });
  PosnicPro.bulkitems.showDataTablePage();
  const input = $('#bulk_rows [data-col="category"]').first();
  const options = () => $('.bulk-category-option').map((_i, option) => option.textContent).get();
  $('#bulk_rows .bulk-category-toggle').first().trigger('click');
  assert.deepEqual(options(), ['Grocery', 'Cutting & Measuring', 'Medicine']);
  input.val('M').trigger('input');
  assert.deepEqual(options(), ['Medicine', 'Cutting & Measuring']);
  input.val('me').trigger('input');
  assert.deepEqual(options(), ['Medicine', 'Cutting & Measuring']);
});

test('Bulk Add discovers categories added in the same session and resolves pasted names at save', () => {
  const { $, PosnicPro, sent, categories } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  categories.push({ id: '65f000000000000000000002', name: 'Tea & Coffee' });
  PosnicPro.bulkitems.showDataTablePage();
  const toggle = $('#bulk_rows .bulk-category-toggle').first();
  toggle.trigger('click');
  const menu = $('.bulk-category-menu');
  assert.deepEqual(menu.find('.bulk-category-option').map((_i, option) => option.textContent).get(), ['Grocery', 'Tea & Coffee']);
  assert.equal(menu.prop('hidden'), false);
  assert.equal(toggle.attr('aria-expanded'), 'true');
  const input = $('#bulk_rows [data-col="category"]').first();
  assert.equal(input[0].ownerDocument.activeElement, input[0]);
  input.val('coffee').trigger('input');
  assert.equal(menu.find('.bulk-category-option').length, 1);
  menu.find('.bulk-category-option').trigger('click');
  assert.equal(input.val(), 'Tea & Coffee');
  assert.equal(toggle.attr('aria-expanded'), 'false');

  categories.push({ id: '65f000000000000000000003', name: 'Biscuits' });
  const row = $('#bulk_rows tr').first();
  row.find('[data-col="name"]').val('Butter biscuit');
  row.find('[data-col="category"]').val('biscuits');
  PosnicPro.bulkitems.saveAll();
  assert.equal(sent[0].category_id, categories[2].id);
  assert.equal(sent[0].category_name, 'Biscuits');
});

test('a category the shop does not have is reported, not saved as a label', () => {
  const { $, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  $('#bulk_rows tr').eq(0).find('[data-col="name"]').val('Mystery');
  $('#bulk_rows tr').eq(0).find('[data-col="category"]').val('Nonesuch');

  PosnicPro.bulkitems.saveAll();

  assert.strictEqual(sent.length, 0);
  assert.match($('#bulk_rows tr').eq(0).find('.bulk-status').text(), /no category/);
});

test('clearing the grid resets saved and draft rows without writing to inventory', () => {
  const { $, PosnicPro, sent } = boot();
  PosnicPro.bulkitems.showDataTablePage();
  $('#bulk_rows tr').eq(0).find('[data-col="name"]').val('Saved one');
  $('#bulk_rows tr').eq(1).find('[data-col="name"]').val('Not yet');
  PosnicPro.bulkitems.saveAll();

  // Row 0 is now saved; row 1 was saved too, so type into a fresh row.
  $('#bulk_rows tr').last().find('[data-col="name"]').val('Draft');
  PosnicPro.bulkitems.clear();

  assert.equal($('#bulk_rows tr').length, 8);
  assert.equal($('#bulk_rows .bulk-cell').filter((_i, cell) =>
    cell.readOnly || (cell.dataset.col !== 'purchase_date' && cell.value)).length, 0);
  assert.ok($('#bulk_rows [data-col="purchase_date"]').toArray().every(
    cell => cell.value === new Date().toLocaleDateString('sv-SE')));
  assert.equal($('#bulk_rows .bulk-status').text(), '');
  assert.equal(sent.length, 2);
});

test('authorized operators can add a missing category and use it in the originating row', () => {
  const { dom, $, PosnicPro, sent, categories } = boot();
  dom.window.location.hash = '#/bulkitems';
  $('body').append(fs.readFileSync(path.join(ROOT, 'frontend/modals/category_add.html'), 'utf8'));
  $.fn.validate = () => ({ resetForm() {} });
  $.fn.tooltip = function () { return this; };
  PosnicPro.showAddModal = (page) => $('#infobar-settings-sidebar-' + page).addClass('sidebarshow');
  PosnicPro.getFormData = (form) => Object.fromEntries(form.serializeArray().map(({ name, value }) => [name, value]));
  PosnicPro.items = { loadSelectCategory() {} };
  new dom.window.Function('PosnicPro', '$', 'window', 'document',
    fs.readFileSync(path.join(path.dirname(MODULE), 'categories.js'), 'utf8'))(PosnicPro, $, dom.window, dom.window.document);

  let categoryWrite = false;
  PosnicPro.aclLoaded = () => true;
  PosnicPro.checkAccess = (module, access) => categoryWrite && module === 'category' && access === 'write';
  PosnicPro.bulkitems.showDataTablePage();
  const row = $('#bulk_rows tr').eq(1);
  const field = row.find('[data-col="category"]');
  field.val('Fresh fruit').trigger('input');
  assert.equal($('.bulk-category-create').length, 0);
  categoryWrite = true;
  field.trigger('input');
  $('.bulk-category-create').trigger('click');
  assert.equal($('#infobar-settings-sidebar-category').hasClass('sidebarshow'), true);
  assert.equal($('#category_name').val(), 'Fresh fruit');
  assert.equal(sent.length, 0);

  const request = PosnicPro.request;
  const created = { id: '65f000000000000000000004', name: 'Fresh Fruit' };
  PosnicPro.request = (params, ok) => {
    assert.equal(params.url, 'categories');
    assert.equal(params.method, 'POST');
    assert.equal(JSON.parse(params.data).name, created.name);
    categories.push(created);
    ok({ type: 'success', data: created.id });
  };
  $('#category_name').val(created.name);
  PosnicPro.categories.category();
  PosnicPro.request = request;
  assert.equal(dom.window.location.hash, '#/bulkitems');
  assert.equal(field.val(), created.name);
  assert.equal($('#bulk_rows tr').first().find('[data-col="category"]').val(), '');
  row.find('[data-col="name"]').val('Mango');
  PosnicPro.bulkitems.saveAll();
  assert.equal(sent[0].category_id, created.id);
});
