'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

test('header search resolves action wording, settings and role changes through the normal click path', () => {
  const frontend = path.resolve(__dirname, '../frontend');
  const read = (file) => fs.readFileSync(path.join(frontend, file), 'utf8');
  const dom = new JSDOM(
    read('layouts/header.html') + read('layouts/sidebar.html') + read('modules/settings_write.html'),
    { runScripts: 'outside-only', url: 'http://localhost/dashboard.html' },
  );
  const w = dom.window,
    d = w.document;
  const routes = [];
  w.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  w.hasher = { setHash: (hash) => routes.push(hash) };
  w.PosnicPro = {
    local: { get: () => null },
    userACL: {
      sales: { write: true },
      customer: { write: true },
      receiving: { write: true },
      branch: { write: true },
      report: { read: true },
      expense: { read: true, write: true },
    },
    i18n: { t: (_, s) => s },
    get: (params, done) => {
      if (params.url === 'extensions/v1') done({extensions:[{
        id:'rewards', displayName:'Rewards', searchPages:[
          {target:'ledger', label:'Points history', keywords:['points ledger'], action:'open'},
          {target:'issue', label:'Issue points', keywords:['points'], action:'create'},
        ],
      }]});
    },
    post: () => {},
  };
  w.eval(read('static/script/js/core/command-palette.js'));
  const shortcut = () => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  for (const searchEnabled of [undefined, false]) {
    w.PosnicPro.searchEnabled = searchEnabled;
    d.getElementById('posnic-header-search').click();
    d.getElementById('posnic-mobile-search').click();
    shortcut();
    w.PosnicPro.palette.open();
    assert.equal(d.getElementById('cmdk-overlay'), null);
  }
  w.PosnicPro.searchEnabled = true;
  shortcut();
  assert.equal(d.getElementById('cmdk-overlay').hasAttribute('open'), true);
  w.PosnicPro.palette.close();
  function matches(q) {
    d.getElementById('posnic-header-search').click();
    const input = d.getElementById('cmdk-input');
    input.value = q;
    input.dispatchEvent(new w.Event('input'));
    return [...d.querySelectorAll('#cmdk-list [role=option]')];
  }
  for (const verb of ['add', 'new', 'create'])
    for (const noun of ['sale', 'sales']) {
      matches(verb + ' ' + noun)[0].click();
      assert.equal(routes.at(-1), 'sales/new');
    }
  for (const [q, route] of [
    ['sales create', 'sales/new'],
    ['create a client', 'customers/new'],
    ['new purchase', 'receivings/new'],
    ['configure invoice', 'settings/invoices'],
  ]) {
    matches(q)[0].click();
    assert.equal(routes.at(-1), route);
  }
  const addExpense = d.querySelector('#expenses .cashbook-heading a[href="#/expenses/new"]');
  assert.equal(addExpense.dataset.access, 'write');
  assert.match(addExpense.textContent, /New Expense/);
  assert.ok(matches('add expense').some((row) => /expense/i.test(row.textContent)));
  d.getElementById('cmdk-input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' }));
  assert.equal(routes.at(-1), 'expenses/new');
  w.PosnicPro.userACL.expense.write = false;
  assert.ok(!matches('add expense').some((row) => /Add Expense|New Expense/i.test(row.textContent)));
  w.PosnicPro.palette.close();
  for (const phrase of ['view sales','show sale','list the sales','sales view','open sales history']) {
    const rows = matches(phrase);
    assert.equal(rows.length,1,phrase);
    assert.match(rows[0].textContent,/Sales History/i);
    d.getElementById('cmdk-input').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter'}));
    assert.equal(routes.at(-1),'sales');
  }
  for (const [phrase,label] of [['view sales report','Sales Report'],['view points ledger','Points history'],['add points','Issue points']]) {
    const rows = matches(phrase);
    assert.equal(rows.length,1,phrase);
    assert.ok(rows[0].textContent.includes(label),phrase);
    w.PosnicPro.palette.close();
  }
  let isAdmin = false;
  w.PosnicPro.keyboardShortcuts = { canManage: () => isAdmin };
  const menu = d.getElementById('keyboard_shortcuts_menu');
  assert.ok(!matches('hotkeys').some((row) => /Keyboard Shortcuts/i.test(row.textContent)));
  w.PosnicPro.palette.close();
  isAdmin = true;
  menu.hidden = false;
  assert.match(matches('hotkeys')[0].textContent, /Keyboard Shortcuts/i);
  d.getElementById('cmdk-input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' }));
  assert.equal(routes.at(-1), 'settings/keyboard');
  assert.ok(matches('enable custom shortcuts').some((row) => /Enable custom shortcuts/i.test(row.textContent)));
  w.PosnicPro.palette.close();
  isAdmin = false;
  assert.ok(!matches('enable custom shortcuts').some((row) => /Enable custom shortcuts/i.test(row.textContent)));
  w.PosnicPro.palette.close();
  assert.ok(matches('measurement id').some((r) => /Measurement id/i.test(r.textContent)));
  w.PosnicPro.palette.close();
  w.PosnicPro.userACL.sales.read = true;
  w.PosnicPro.sales = { canDelete: () => true };
  w.PosnicPro.invoices = { _on: () => true };
  const convertInvoice = matches('convert completed sale to invoice')
    .find((row) => /Create invoice from sale/.test(row.textContent));
  assert.ok(convertInvoice);
  convertInvoice.click();
  assert.equal(routes.at(-1), 'sales');
  w.PosnicPro.invoices._on = () => false;
  assert.ok(!matches('convert completed sale to invoice').some((row) => /Create invoice from sale/.test(row.textContent)));
  w.PosnicPro.palette.close();
  w.PosnicPro.invoices._on = () => true;
  const deleteAction = matches('bulk delete sales').find((r) => /Delete selected sales/.test(r.textContent));
  assert.ok(deleteAction);
  deleteAction.click();
  assert.equal(routes.at(-1), 'sales');
  w.PosnicPro.sales.canDelete = () => false;
  assert.ok(!matches('bulk delete sales').some((r) => /Delete selected sales/.test(r.textContent)));
  w.PosnicPro.palette.close();
  w.PosnicPro.userACL.sales.write = false;
  assert.equal(matches('new sales').length, 0);
  w.PosnicPro.palette.close();
  assert.ok(!matches('convert completed sale to invoice').some((row) => /Create invoice from sale/.test(row.textContent)));
  dom.window.close();
});
