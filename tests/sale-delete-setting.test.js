'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/modules/js/sales.js'), 'utf8');

for (const setting of [undefined, 'false', 'true']) {
 for (const role of ['super_admin', 'admin', 'owner', 'manager', 'cashier']) {
  test('sale delete requires an administrator with permission, opt-in and Recycle Bin: ' + role + '/' + setting, () => {
    const dom = new JSDOM('<div id="sales_doc"></div><form id="sales_delete_form"></form><div id="sales_delete_modal"></div><div id="sales_delete_summary"></div>', { runScripts: 'outside-only' });
    const win = dom.window;
    win.$ = require('jquery')(win);
    let confirmations = 0;
    win.$.fn.modal = function (options) { if (options.show) confirmations++; return this; };
    win.PosnicPro = {
      local: { get: key => ({ usertype: role, allow_sale_hard_delete: setting, general_settings: '{"module_recyclebin_enable":true}' })[key] },
      checkAccess: (module, action) => module === 'sales' && action === 'delete',
      messaging: { can: () => false },
      i18n: { t: (_key, fallback) => fallback },
      sales: { buildSaleSheet: () => '' },
      restaurantSaleDetails: { render: () => '' },
      alert: () => {}
    };
    for (const name of ['isDeleteAdmin', 'canDelete', 'renderSaleDoc', 'showDelete']) {
      const start = source.indexOf('    ' + name + ': function');
      const end = source.indexOf('\n    },', start);
      win.eval('PosnicPro.sales.' + name + ' = ' + source.slice(source.indexOf('function', start), end + 6) + ';');
    }
    win.PosnicPro.sales.renderSaleDoc({ _id: 'abc', sales_id: 'S1', payment_status: 'Paid' });
    const allowed = ['admin', 'super_admin'].includes(role) && setting === 'true';
    assert.equal(win.document.querySelectorAll('[data-access="delete"]').length, allowed ? 1 : 0);
    win.PosnicPro.sales.showDelete('abc');
    assert.equal(confirmations, allowed ? 1 : 0);
    if (allowed) assert.match(win.document.querySelector('#sales_delete_summary').textContent, /Recycle Bin/);
    dom.window.close();
  });
 }
}
