const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

/*
 * The keys a cashier uses while a queue waits.
 *
 * The screen-navigation shortcuts were bound through Mousetrap, which ignores
 * keystrokes inside inputs by design. That is right for the bare-letter
 * shortcuts - "s" must type an s in a customer's name - and precisely wrong for
 * the till actions, because the cursor is in the search box almost all the
 * time. So these are a plain keydown handler, and this test holds that apart.
 */
const SOURCE = path.join(__dirname, '..', 'frontend', 'static', 'script', 'js',
  'custom-shortcutkey.js');
const source = fs.readFileSync(SOURCE, 'utf8');

test('navigation ignores dialogs and focused editors, but works on the page', () => {
  const vm = require('node:vm');
  const document = { activeElement: null, querySelector: () => null };
  const mousetrap = { stopCallback: (_event, element) => element.tagName === 'INPUT' };
  const context = {
    document, $: () => ({ attr: () => undefined, length: 0 }), Mousetrap: mousetrap, PosnicPro: { userACL: { branch: { write: true } } },
  };
  const start = source.indexOf('function aclCan(');
  const end = source.indexOf('Mousetrap.bind', start);
  vm.runInNewContext(source.slice(start, end), context);
  assert.equal(context.aclCan('branch', 'write'), true);
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
    document.activeElement = { tagName };
    assert.equal(context.aclCan('branch', 'write'), false);
    assert.equal(context.aclCan('branch', 'write', { ctrlKey: true }), true);
  }
  document.activeElement = { isContentEditable: true };
  assert.equal(context.aclCan('branch', 'write'), false);
  document.activeElement = { tagName: 'BODY' };
  document.querySelector = () => ({});
  assert.equal(context.aclCan('branch', 'write'), false);
  document.querySelector = () => null;
  assert.equal(context.aclCan('branch', 'write'), true);
  assert.equal(context.aclCan('branch', 'read'), false);
  const input = { tagName: 'INPUT' };
  assert.equal(mousetrap.stopCallback({ ctrlKey: true }, input, 'ctrl+1'), false);
  assert.equal(mousetrap.stopCallback({ ctrlKey: false }, input, 's'), true);
  document.querySelector = () => ({});
  assert.equal(context.aclCan('branch', 'write', { ctrlKey: true }), false);
  assert.equal(mousetrap.stopCallback({ ctrlKey: true }, input, 'ctrl+1'), true);
});

test('documented Ctrl+1 navigates from a focused search field', async () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<input id="search"><div class="tool-container"></div>', {
    url: 'https://shop.example/dashboard.html#/dashboard', runScripts: 'outside-only',
  });
  const w = dom.window;
  w.$ = w.jQuery = require('jquery')(w);
  let route;
  w.hasher = { setHash: (value) => { route = value; } };
  w.PosnicPro = { userACL: { sales: { write: true } } };
  // Load the real always-present account dialogs: a hidden timeout dialog
  // must not claim to be open and suppress every navigation shortcut.
  w.document.body.insertAdjacentHTML('beforeend', fs.readFileSync(
    path.join(__dirname, '..', 'frontend/modals/change_password.html'), 'utf8'));
  assert.equal(w.document.querySelector('.modal.show'), null);
  w.eval(fs.readFileSync(path.join(__dirname, '..', 'frontend/static/script/js/plugins/mousetrap.min.js'), 'utf8'));
  w.eval(source);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded', { bubbles: true }));
  await new Promise((resolve) => w.setTimeout(resolve, 0));
  try {
    w.document.getElementById('search').focus();
    const event = new w.KeyboardEvent('keydown', { key: '1', code: 'Digit1', ctrlKey: true, bubbles: true, cancelable: true });
    Object.defineProperty(event, 'which', { value: 49 });
    Object.defineProperty(event, 'keyCode', { value: 49 });
    w.document.getElementById('search').dispatchEvent(event);
    assert.equal(route, 'sales/new');
    route = undefined;
    const letter = new w.KeyboardEvent('keypress', { key: 's', code: 'KeyS', bubbles: true, cancelable: true });
    Object.defineProperty(letter, 'which', { value: 115 });
    Object.defineProperty(letter, 'keyCode', { value: 115 });
    w.document.getElementById('search').dispatchEvent(letter);
    assert.equal(route, undefined, 'a bare letter must remain available for typing');
    const modal = w.document.createElement('div');
    modal.className = 'modal show';
    Object.defineProperty(modal, 'offsetWidth', { value: 100 });
    w.document.body.appendChild(modal);
    w.document.getElementById('search').dispatchEvent(event);
    assert.equal(route, undefined, 'a dialog must suppress navigation');
  } finally { dom.window.close(); }
});

test('function keys work when desktop events expose only a key code', async () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<button id="holdSaleButton">Hold</button>', {
    url: 'https://shop.example/dashboard.html#/sales/new', runScripts: 'outside-only',
  });
  const w = dom.window;
  w.eval(fs.readFileSync(path.join(__dirname, '..', 'frontend/static/script/js/jquery.min.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(__dirname, '..', 'frontend/static/script/js/plugins/mousetrap.min.js'), 'utf8'));
  w.PosnicPro = { userACL: { sales: { write: true } } };
  w.$.expr.pseudos.visible = (element) => !element.hidden;
  const press = (key, options = {}) => {
    const event = new w.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options });
    Object.defineProperty(event, 'keyCode', { value: key });
    w.document.body.dispatchEvent(event);
  };
  let held = 0;
  w.$('#holdSaleButton').on('click', () => { held += 1; });
  w.eval(source);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded', { bubbles: true }));
  await new Promise(resolve => w.setTimeout(resolve, 10));
  try {
    press(115);
    assert.equal(held, 1);
    press(115, { repeat: true });
    assert.equal(held, 1, 'holding the key must not repeat');
    w.PosnicPro.userACL.sales.write = false;
    press(115);
    assert.equal(held, 1, 'fallback must not bypass permission checks');
    w.PosnicPro.userACL.sales.write = true;
    w.document.body.insertAdjacentHTML('beforeend', '<div class="modal show"></div>');
    press(115);
    assert.equal(held, 1, 'fallback must not act behind a dialog');
  } finally { w.close(); }
});

test('the till actions are function keys, not letters', () => {
  // Letters cannot be bound here: the cursor lives in the search box, and a
  // shortcut that eats a keystroke from a product name is worse than no
  // shortcut. Function keys insert nothing.
  for (const key of ['F2', 'F4', 'F8', 'F9']) {
    assert.ok(source.includes("'" + key + "'"), 'no binding for ' + key);
  }
});

test('custom shortcut presses open Tender, honor unbinds and never submit', async () => {
  const { JSDOM } = require('jsdom');
  const saleMarkup = fs.readFileSync(path.join(__dirname, '../frontend/modules/sales_write.html'), 'utf8');
  const payControl = saleMarkup.match(/<span class="salesBalanceAmount"[\s\S]*?<\/span>/)[0];
  const dom = new JSDOM(
    payControl + '<input id="sales_new_item_name" value="fer">' +
    '<div class="swal2-container"><div class="swal2-modal" hidden></div></div>' +
    '<form id="keyboard_shortcuts_form"><input id="capturing"></form>',
    { url: 'https://shop.example/dashboard.html#/sales/new', runScripts: 'dangerously' });
  const w = dom.window;
  w.$ = w.jQuery = require('jquery')(w);
  w.$.expr.pseudos.visible = (element) => !element.hidden;
  let opens = 0;
  let profile = { enabled: true, bindings: { pay: 'Ctrl+P' } };
  let branchId = '64b000000000000000000001';
  w.PosnicPro = {
    local: { get: (key) => key === 'branch_id_set' ? branchId : 'cashier' },
    userACL: { sales: { write: true } },
    get: (request, done) => {
      assert.equal(request.url, 'branches/current/keyboard-shortcuts');
      assert.ok(request.quietStatuses.includes(404), 'an older API must not show a reload toast');
      done({ type: 'success', data: { branch_id: branchId, profile } });
    },
    sales: {
      openTenderModel: () => opens++,
      addSale: { cartOrderSubmit: () => assert.fail('a shortcut must never directly submit') },
    },
  };
  w.document.querySelector('.salesBalanceAmount').style.display = '';
  w.eval(fs.readFileSync(path.join(__dirname, '..', 'frontend/static/script/js/plugins/mousetrap.min.js'), 'utf8'));
  w.eval(source);
  await new Promise((resolve) => w.setTimeout(resolve, 20));
  const press = (key, options = {}, target = w.document.body) => target.dispatchEvent(
    new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
  const modifiers = { ctrlKey: true };
  try {
    assert.equal(w.PosnicPro.keyboardShortcuts.canManage(), false);
    assert.equal(w.PosnicPro.keyboardShortcuts.enabled(), true);
    assert.equal(w.document.querySelector('.custom_balance').getAttribute('aria-keyshortcuts'), 'Control+P');
    press('p');
    press('P', { ...modifiers, repeat: true });
    press('P', modifiers, w.document.querySelector('#capturing'));
    assert.equal(opens, 0);
    const search = w.document.querySelector('#sales_new_item_name');
    search.focus();
    assert.equal(press('p', modifiers, search), false, 'checkout handles Ctrl+P before browser print');
    assert.equal(opens, 1, 'a dismissed alert must not swallow shortcuts');
    assert.equal(press('Unidentified', { ...modifiers, code: 'KeyP' }, search), false);
    assert.equal(opens, 2, 'keyboard code works when the desktop omits the character');
    const alert = w.document.querySelector('.swal2-modal');
    alert.hidden = false;
    press('p', modifiers, search);
    assert.equal(opens, 2, 'an open alert still blocks checkout shortcuts');
    alert.hidden = true;
    w.PosnicPro.userACL.sales.write = false;
    press('P', modifiers);
    assert.equal(opens, 2);
    w.PosnicPro.userACL.sales.write = true;
    profile = { enabled: true, bindings: { pay: null } };
    w.dispatchEvent(new w.Event('online'));
    press('P', modifiers);
    press('F9');
    assert.equal(opens, 2);
    branchId = '64b000000000000000000002';
    assert.equal(w.PosnicPro.keyboardShortcuts.enabled(), false);
    press('F9');
    assert.equal(opens, 3, 'legacy F9 opens Tender on a branch without a custom profile');
  } finally { w.close(); }
});

test('all documented defaults and custom shortcuts keep working across checkout navigation', async (t) => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM(
    '<section id="sales_new"><input id="sales_new_item_name"><button id="holdSaleButton"></button>' +
    '<button id="clearSaleButton"></button><span class="salesBalanceAmount"><button class="custom_balance"></button></span>' +
    '<table><tbody><tr id="touch_row_item"><td>Cart item</td></tr></tbody></table></section>' +
    '<div id="infobar-settings-sidebar-tender-details"></div>',
    { url: 'http://localhost/dashboard.html#/sales/new', runScripts: 'outside-only' });
  const w = dom.window;
  t.after(() => w.close());
  w.$ = w.jQuery = require('jquery')(w);
  w.$.expr.pseudos.visible = (element) => !element.closest('[hidden]');
  w.eval(fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/plugins/mousetrap.min.js'), 'utf8'));
  const branch = '64b000000000000000000001';
  const actions = [];
  const cart = w.document.querySelector('#sales_new');
  const tender = w.document.querySelector('#infobar-settings-sidebar-tender-details');
  const search = w.document.querySelector('#sales_new_item_name');
  let profile = { enabled: false, bindings: {} };
  const routeTo = (route) => {
    w.history.replaceState(null, '', '#/' + route);
    cart.hidden = route !== 'sales/new';
    w.dispatchEvent(new w.Event('hashchange'));
  };
  w.hasher = { setHash: (route) => { actions.push(route); routeTo(route); } };
  w.PosnicPro = {
    local: { get: () => branch },
    userACL: Object.fromEntries(['sales', 'report', 'receiving', 'customer', 'item']
      .map((module) => [module, { read: true, write: true }])),
    get: (_request, done) => done({ type: 'success', data: { branch_id: branch, profile } }),
    searchEnabled: true,
    palette: { open: () => actions.push('search'), toggle: () => actions.push('search') },
  };
  w.document.querySelector('#holdSaleButton').onclick = () => actions.push('park');
  w.document.querySelector('#clearSaleButton').onclick = () => actions.push('clear');
  w.document.querySelector('.custom_balance').onclick = () => actions.push('pay');
  search.onfocus = () => actions.push('item search');
  w.eval(source);
  await new Promise((resolve) => w.setTimeout(resolve, 20));
  const press = (key, options) => (w.document.activeElement || w.document.body).dispatchEvent(
    new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
  const cases = [
    ['F2', 'F', 'itemSearch', 'item search'],
    ['F4', 'E', 'park', 'park'],
    ['F8', 'X', 'clear', 'clear'],
    ['F9', 'P', 'pay', 'pay'],
    ['Ctrl+1', 'S', 'newSale', 'sales/new'],
    ['Ctrl+2', 'A', 'salesHistory', 'sales'],
    ['Ctrl+3', 'J', 'reports', 'salereport'],
    ['Ctrl+5', 'M', 'purchases', 'receivings'],
    ['Ctrl+8', 'C', 'customers', 'customers'],
    ['Ctrl+Shift+2', 'I', 'items', 'items'],
    ['Ctrl+K', 'K', 'universalSearch', 'search'],
  ];
  for (const customized of [false, true]) {
    profile = { enabled: customized, bindings: Object.fromEntries(
      cases.map(([, letter, id]) => [id, 'Ctrl+' + letter])) };
    w.dispatchEvent(new w.Event('online'));
    for (const [binding, letter, , expected] of cases) {
      routeTo(expected === 'sales/new' ? 'dashboard' : 'sales/new');
      const key = binding.split('+').at(-1);
      const shiftKey = !customized && binding.includes('Shift');
      const options = customized
        ? { ctrlKey: true, code: 'Key' + letter }
        : { ctrlKey: binding.includes('Ctrl'), shiftKey, code: shiftKey ? 'Digit2' : undefined };
      const count = actions.length;
      assert.equal(press(customized ? 'Unidentified' : shiftKey ? '@' : key, options), false, binding);
      assert.equal(actions.length, count + 1, binding);
      assert.equal(actions.at(-1), expected, binding);
      search.blur();
    }
    routeTo('sales/new');
    assert.ok(cart.querySelector('#touch_row_item'));
    tender.classList.add('sidebarview');
    tender.dataset.openedOnRoute = '#/sales/new';
    const goToCustomers = () => press(customized ? 'c' : '8', { ctrlKey: true });
    assert.equal(goToCustomers(), true, 'the active tender protects checkout');
    routeTo('items');
    assert.equal(goToCustomers(), false, 'tender from the prior route cannot block navigation');
    assert.equal(actions.at(-1), 'customers');
    tender.classList.remove('sidebarview');
    assert.equal(press(customized ? 's' : '1', { ctrlKey: true }), false);
    assert.equal(actions.at(-1), 'sales/new');
    assert.equal(press(customized ? 'p' : 'F9', { ctrlKey: customized }), false);
    assert.equal(actions.at(-1), 'pay');
  }
});

test('server rejects bare keys, reserved shortcuts and collisions', () => {
  const { validateProfile } = require('../api/src/utils/keyboard-shortcuts');
  const ids = [...source.matchAll(/^        (\w+): \[/gm)].map((match) => match[1]);
  const bindings = Object.fromEntries(ids.map((id) => [id, null]));
  assert.deepEqual(validateProfile({ enabled: false, bindings }), { enabled: false, bindings });
  for (const key of ['P', 'Shift+P', 'Ctrl+R', 'Ctrl+L', 'Ctrl+1', 'Ctrl+G', 'Ctrl+Shift+I', 'Ctrl+N', 'Meta+Q', 'Alt+F', 'Ctrl+Meta+P']) {
    assert.throws(() => validateProfile({ enabled: true, bindings: { ...bindings, pay: key } }));
  }
  const pay = 'Ctrl+Alt+Shift+P';
  assert.throws(() => validateProfile({ enabled: true, bindings: { ...bindings, pay, park: pay } }), /once/);
  for (const newSale of ['Ctrl+S', 'Ctrl+P', 'Ctrl+F', 'Ctrl+M', 'Ctrl+K', 'Ctrl+Alt+N', 'Ctrl+Alt+Shift+N', 'Ctrl+Shift+F']) {
    assert.equal(validateProfile({ enabled: true, bindings: { ...bindings, newSale } }).bindings.newSale, newSale);
  }
  assert.equal(validateProfile({ enabled: true, bindings: { ...bindings, pay } }).bindings.pay, pay);
});

/*
 * Two handlers answering the same key.
 *
 * Ctrl+L was bound to Expenses here and to the lock in lock-screen.js, on
 * separate document listeners, so both ran: the till locked and the page
 * navigated behind it, and whoever unlocked found a different screen with the
 * cart gone. Nothing errors when this happens, which is why it needs a test
 * rather than a careful reading.
 */
const LOCK_SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'frontend', 'static', 'script', 'js', 'core', 'lock-screen.js'),
  'utf8');

test('Ctrl+L belongs to the lock and to nothing else', () => {
  assert.ok(/e\.key === 'l' \|\| e\.key === 'L'/.test(LOCK_SOURCE),
    'the lock should still claim Ctrl+L');
  assert.ok(!/Mousetrap\.bind\(\[[^\]]*'ctrl\+l'/.test(source),
    'navigation must not also claim Ctrl+L');
});

test('the keys the shell claims are not also claimed by the page', () => {
  /*
   * An accelerator in the Electron menu is handled before the page sees the
   * key, so a page binding on the same combination is simply dead on the
   * desktop while still working in a browser - which is the kind of difference
   * that gets reported as "the shortcut works on my laptop".
   */
  const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8');
  const shellKeys = [...main.matchAll(/accelerator: 'CmdOrCtrl\+([A-Z])'/g)]
    .map((m) => 'ctrl+' + m[1].toLowerCase());

  const pageKeys = [...source.matchAll(/Mousetrap\.bind\(\[([^\]]+)\]/g)]
    .flatMap((m) => m[1].split(',').map((s) => s.trim().replace(/['"]/g, '')));

  const clash = shellKeys.filter((k) => pageKeys.includes(k));
  assert.deepStrictEqual(clash, [],
    'these keys are claimed by both the menu and the page: ' + clash.join(', '));
});

test('shortcut editor explains an older API and enables editing after retry', async (t) => {
  const { JSDOM } = require('jsdom');
  const markup = fs.readFileSync(path.join(__dirname, '../frontend/modules/settings_write.html'), 'utf8');
  const pane = markup.slice(markup.indexOf('<section class="tab-pane fade" id="v-pills-keyboard"'));
  const dom = new JSDOM(pane.slice(0, pane.indexOf('</section>') + 10), {
    url: 'https://shop.example/dashboard.html#/settings/keyboard', runScripts: 'outside-only',
  });
  const w = dom.window;
  t.after(() => w.close());
  w.$ = w.jQuery = require('jquery')(w);
  w.eval(fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/plugins/mousetrap.min.js'), 'utf8'));
  const branchId = '64b000000000000000000001';
  let available = false;
  let saved;
  w.PosnicPro = {
    local: { get: (key) => key === 'branch_id_set' ? branchId : 'admin' },
    aclLoaded: () => true,
    checkAccess: () => true,
    get: (_request, done, fail) => available
      ? done({ type: 'success', data: { branch_id: branchId, profile: { enabled: false, bindings: {} } } })
      : fail({ status: 404 }),
    put: (request, done) => {
      const { branch_id, ...profile } = JSON.parse(request.data);
      saved = profile;
      done({ type: 'success', data: { branch_id, profile } });
    },
  };
  w.eval(source);
  await new Promise((resolve) => w.setTimeout(resolve, 20));
  w.PosnicPro.keyboardShortcuts.openSettings();
  const checkbox = w.document.getElementById('keyboard_shortcuts_enabled');
  const retry = w.document.getElementById('keyboard_shortcuts_retry');
  assert.equal(checkbox.matches(':disabled'), true);
  assert.match(w.document.getElementById('keyboard_shortcuts_status').textContent, /server needs an update/);
  assert.equal(retry.hidden, false);
  available = true;
  retry.click();
  assert.equal(retry.hidden, true);
  assert.equal(checkbox.matches(':disabled'), false);
  const press = (input, key, options = {}) => input.dispatchEvent(
    new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
  const modifiers = { ctrlKey: true, altKey: true, shiftKey: true };
  const fields = [...w.document.querySelectorAll('[data-shortcut-action]')];
  assert.equal(fields.length, 18);
  for (const input of fields) {
    const preset = input.value;
    w.document.querySelector('[data-unbind-shortcut="' + input.id + '"]').click();
    assert.equal(w.document.activeElement, input);
    assert.equal(input.value, '');
    press(input, 'p', { ctrlKey: true });
    assert.equal(input.value, 'Ctrl+P', 'Ctrl-only works for ' + input.dataset.shortcutAction);
    press(input, preset.slice(-1), { ctrlKey: true, altKey: preset.includes('Alt+') });
    assert.equal(input.value, preset);
  }
  const newSale = w.document.getElementById('shortcut_newSale');
  w.document.querySelector('[data-unbind-shortcut="shortcut_newSale"]').click();
  press(newSale, 'A', { ctrlKey: true, altKey: true });
  assert.equal(newSale.value, '');
  assert.match(w.document.getElementById('shortcut_newSale_feedback').textContent, /already assigned to Sales history/);
  press(newSale, 'n', { ctrlKey: true });
  assert.match(w.document.getElementById('shortcut_newSale_feedback').textContent, /Ctrl\+N is reserved for the browser/);
  press(newSale, 'b', { ctrlKey: true });
  assert.match(w.document.getElementById('shortcut_newSale_feedback').textContent, /Ctrl\+B is reserved for the POS desktop menu/);
  press(newSale, '!', { ...modifiers, code: 'Digit1' });
  assert.equal(newSale.value, 'Ctrl+Alt+Shift+1');
  press(newSale, 's', { ctrlKey: true });
  assert.equal(newSale.value, 'Ctrl+S');
  checkbox.click();
  w.document.getElementById('keyboard_shortcuts_form').dispatchEvent(
    new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(saved.enabled, true);
  assert.equal(saved.bindings.newSale, 'Ctrl+S');
  assert.deepEqual(require('../api/src/utils/keyboard-shortcuts').validateProfile(saved), saved);
  let destination;
  w.hasher = { setHash: (route) => { destination = route; } };
  w.PosnicPro.userACL = { sales: { write: true } };
  const ctrlS = new w.KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
  w.document.body.dispatchEvent(ctrlS);
  assert.equal(destination, 'sales/new');
  assert.equal(ctrlS.defaultPrevented, true, 'the browser Save Page action is suppressed for this binding');
  assert.equal(w.PosnicPro.keyboardShortcuts.enabled(), true);
});
