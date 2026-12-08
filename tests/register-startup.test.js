'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { getRequestDeviceId } = require('../api/src/utils/device-id.util');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', 'frontend/static/script/js', file), 'utf8');
const ajax = read('core/ajax.js');
const users = read('modules/js/users.js');
const sales = read('modules/js/sales.js');
const registers = read('modules/js/registers.js');

function loadClient(storage = new Map(), userAgent = 'Electron/40') {
  const requests = [];
  const context = {
    PosnicPro: {}, API_URL: '/api/', navigator: { userAgent },
    window: { crypto: webcrypto, addEventListener() {}, location: { hash: '#/sales/new' } },
    localStorage: {
      getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value),
    },
    setTimeout() {}, console: { log() {} },
    $: { ajax: (options) => { requests.push(options); return { done() {}, fail() {} }; } },
  };
  vm.runInNewContext(ajax, context);
  const request = () => {
    context.PosnicPro.request({ url: 'sales/sale' }, () => {});
    const header = requests.at(-1).headers['X-Device-Id'];
    return getRequestDeviceId({ headers: { 'x-device-id': header, 'user-agent': userAgent }, ip: 'new-network' });
  };
  return { context, request, requests };
}

test('register identity survives an app update and restart', () => {
  const storage = new Map();
  const before = loadClient(storage, 'Electron/39').request();
  const after = loadClient(storage, 'Electron/40').request();
  assert.equal(after, before);
  assert.notEqual(loadClient(new Map()).request(), before, 'a separate till must have a separate lock');
});

test('a malformed saved device ID is replaced once', () => {
  const client = loadClient(new Map([['posnic_request_device_id', '[object Object]']]));
  const first = client.request();
  assert.equal(client.request(), first);
  assert.match(client.requests[0].headers['X-Device-Id'], /^[a-f0-9]{32}$/);
});

test('unavailable browser storage does not change identity on every request', () => {
  const client = loadClient({ get() { throw new Error('storage blocked'); }, set() { throw new Error('storage blocked'); } }, 'Mozilla/5.0');
  assert.equal(client.request(), client.request());
});

function registerScreen({ moduleOn = true, branchHasNoRegisters = 'false' } = {}) {
  const state = new Map([
    ['branch_id_set', 'branch-1'], ['userRegisterStatus', 'Open'],
    ['register_id', 'register-1'], ['cash_register_id', 'cached-session'],
    ['branch_has_no_registers', branchHasNoRegisters],
  ]);
  const indexed = [];
  const shown = [];
  const requests = [];
  const context = {
    PosnicPro: {
      users: {}, sales: { _loadPriceLists() {} },
      local: { get: (key) => state.get(key), set: (key, value) => state.set(key, value) },
      shiftWidget: { _setting: (key) => key === 'cash_register_enable' ? moduleOn : false },
      i18n: { t: (_, fallback) => fallback }, alert() {},
      get: (params, callback) => requests.push({ params, callback }),
    },
    db: { currentregister: { put: (record) => { indexed.push(record); return Promise.resolve(); } } },
    window: { location: '' },
    $: (selector) => ({ val(value) { if (value !== undefined) state.set(selector, value); return state.get(selector); }, toggle() {}, show() { shown.push([selector, 'show']); }, hide() {},
      find() { return { remove() {} }; }, modal(action) { shown.push([selector, action]); } }),
  };
  const restore = users.slice(users.indexOf('    restoreRegisterSession: function'), users.indexOf('    selectedRegisterActiveBranchUser: function'));
  vm.runInNewContext('PosnicPro.users = {' + restore + '};', context);
  context.PosnicPro.users.fillRegisterSelect = (_, list) => { context.offered = list; };
  const defaults = sales.slice(sales.indexOf('PosnicPro.sales.setSaleDefaults = function'), sales.indexOf('    // For normal new sales'));
  vm.runInNewContext(defaults + '};', context);
  return { context, state, indexed, shown, requests };
}

const openRegister = (resumeRequired) => ({
  open_register: { register_status: 'Opened', resume_required: resumeRequired,
    cash_register_id: 'server-session', register_id: 'register-1', register_name: 'Main' },
  register_data: [{ register_id: 'register-1', register_name: 'Main', in_use: true, in_use_by_me: true }],
});

test('cached Open state is rechecked; a stale lock opens register selection before checkout', () => {
  const screen = registerScreen();
  screen.context.PosnicPro.sales.setSaleDefaults();
  assert.equal(screen.requests.length, 1);
  screen.requests[0].callback({ type: 'success', data: openRegister(true) });
  assert.equal(screen.state.get('userRegisterStatus'), 'Closed');
  assert.equal(screen.indexed.at(-1).register_status, 'closed');
  assert.deepEqual(screen.shown, [['#salesRegisterModal', 'show']]);
  assert.equal(screen.state.get('cash_register_id'), 'cached-session', 'a refused session must not be silently replaced');
});

test('a verified same-device session restores without another opening float or register prompt', () => {
  const screen = registerScreen();
  screen.context.PosnicPro.sales.setSaleDefaults();
  screen.requests[0].callback({ type: 'success', data: openRegister(false) });
  assert.equal(screen.state.get('userRegisterStatus'), 'Open');
  assert.equal(screen.state.get('cash_register_id'), 'server-session');
  assert.equal(screen.indexed.at(-1).register_status, 'open');
  assert.equal(screen.shown.length, 0);
});

test('unverified legacy responses never mark a register ready', () => {
  const screen = registerScreen();
  assert.equal(screen.context.PosnicPro.users.restoreRegisterSession(openRegister(undefined)), false);
});

test('a register response from the previous branch cannot restore its session', () => {
  const screen = registerScreen();
  screen.context.PosnicPro.sales.setSaleDefaults();
  screen.state.set('branch_id_set', 'branch-2');
  screen.requests[0].callback({ type: 'success', data: openRegister(false) });
  assert.equal(screen.indexed.length, 0);
});

test('shops with Cash Register off still go straight to selling', () => {
  const screen = registerScreen({ moduleOn: false });
  screen.context.PosnicPro.sales.setSaleDefaults();
  assert.equal(screen.requests.length, 0);
  assert.equal(screen.shown.length, 0);
});

test('login restores only a verified lock and offers selection for a stale one', () => {
  for (const required of [false, true]) {
    const screen = registerScreen();
    const source = users.slice(users.indexOf('    openAfterLogin: function'), users.indexOf('    loginregisterSelectFormSubmit: function'));
    vm.runInNewContext('Object.assign(PosnicPro.users, {' + source + '});', screen.context);
    screen.context.PosnicPro.users.createCookie = () => {};
    screen.context.PosnicPro.users.selectedRegisterActiveBranchUser('branch-1');
    screen.requests[0].callback({ type: 'success', data: openRegister(required) });
    assert.equal(screen.context.window.location, required ? '' : 'dashboard.html#/dashboard');
    assert.equal(screen.state.get('userRegisterStatus'), required ? 'Closed' : 'Open');
    assert.equal(screen.shown.some(([selector]) => selector === '#registerselect_form'), required);
  }
});

test('Cash Register offers Resume even when the browser still remembers Open', () => {
  let rendered = '';
  const context = {
    PosnicPro: { registers: {}, local: { get: () => 'Open' } },
    $: (selector) => ({ text: (value) => ({ html: () => value }), html: (value) => {
      if (selector === '#register_overview_body') rendered = value;
    } }),
  };
  const source = registers.slice(registers.indexOf('    renderOverview: function'), registers.indexOf('    /* Row\'s Open/Resume'));
  vm.runInNewContext('PosnicPro.registers = {' + source + '};', context);
  const row = { register_id: 'r1', register_name: 'Main', in_use: true, in_use_by_me: true };
  context.PosnicPro.registers.renderOverview({ register_data: [{ ...row, resume_required: true }] });
  assert.match(rendered, /Resume/);
  context.PosnicPro.registers.renderOverview({ register_data: [{ ...row, resume_required: false }] });
  assert.doesNotMatch(rendered, /Resume/);
});

test('cashier login opens New Sale only with sales write access', () => {
  const core = read('core/PosnicPro.js');
  const redirect = core.slice(core.indexOf('    isCashier: function'), core.indexOf('    showAddModal: function'));
  const landing = users.slice(users.indexOf('    openAfterLogin: function'), users.indexOf('    selectedRegisterActiveBranchUser: function'));
  for (const [role, write, dashboardRead, expected] of [
    ['cashier', true, false, 'sales/new'],
    ['cashier', false, undefined, ''],
    ['normal', true, false, 'sales/new'],
    ['normal', true, true, ''],
    ['normal', false, undefined, ''],
    ['manager', true, undefined, ''],
  ]) {
    const screen = registerScreen();
    screen.state.set('usertype', role);
    vm.runInNewContext('Object.assign(PosnicPro.users, {' + landing + '});', screen.context);
    screen.context.PosnicPro.users.openAfterLogin();
    const url = new URL(screen.context.window.location, 'http://localhost/public/');
    assert.equal(url.searchParams.has('start'), role === 'cashier' || role === 'normal');

    let nextHash = '';
    screen.context.URL = URL;
    screen.context.window = {
      location: url,
      history: { replaceState: (_, title, next) => { screen.context.window.location = next; } },
    };
    screen.context.hasher = { replaceHash: (hash) => { nextHash = hash; } };
    screen.context.PosnicPro.userACL = { sales: { write } };
    if (dashboardRead !== undefined) screen.context.PosnicPro.userACL.dashboard = { read: dashboardRead };
    screen.context.PosnicPro.dashboard = { activeInActiveFilterButtons() {} };
    screen.context.document = { getElementById() {} };
    screen.context.PosnicPro.aclLoaded = () => true;
    vm.runInNewContext('Object.assign(PosnicPro, {' + redirect + '});', screen.context);
    screen.context.PosnicPro.redirectPage();
    assert.equal(nextHash, expected);
    assert.equal(screen.context.window.location.search, '');
  }
});

test('reloading New Sale preserves the route only with sales write access', () => {
  const core = read('core/PosnicPro.js');
  const redirect = core.slice(core.indexOf('    isCashier: function'), core.indexOf('    showAddModal: function'));
  for (const write of [true, false]) {
    const screen = registerScreen();
    const context = screen.context;
    const redirects = [];
    context.URL = URL;
    context.window.location = new URL('http://localhost/public/dashboard.html#/sales/new');
    context.hasher = { setHash: (hash) => redirects.push(hash) };
    context.$ = Object.assign(() => ({ removeClass() {} }), {
      each: (values, callback) => values.forEach((value, index) => callback(index, value)),
      inArray: (value, values) => values.indexOf(value),
    });
    context.PosnicPro.aclLoaded = () => true;
    context.PosnicPro.userACL = { dashboard: { read: false }, sales: { read: true, write } };
    context.PosnicPro.checkAccess = (module, action) => context.PosnicPro.userACL[module][action];
    context.PosnicPro.routes = ['sales'];
    vm.runInNewContext('Object.assign(PosnicPro, {' + redirect + '});', context);
    context.PosnicPro.redirectPage();
    assert.deepEqual(redirects, write ? [] : ['sales']);
  }
});

test('a server-confirmed cashier attempting to open Dashboard is sent to an authorized sales screen', () => {
  const core = read('core/PosnicPro.js');
  const redirect = core.slice(core.indexOf('    isCashier: function'), core.indexOf('    showAddModal: function'));
  for (const [sales, expected] of [[{ write: true }, 'sales/new'], [{ read: true }, 'sales'], [{}, undefined]]) {
    const { context, state } = registerScreen();
    state.set('usertype', 'normal');
    context.URL = URL;
    context.window.location = new URL('http://localhost/dashboard.html#/dashboard');
    let next;
    context.hasher = { replaceHash: hash => { next = hash; } };
    Object.assign(context.PosnicPro, {
      userACL: { dashboard: { read: true }, sales },
      cashierAccount: true,
      aclLoaded: () => true,
    });
    vm.runInNewContext('Object.assign(PosnicPro, {' + redirect + '});', context);
    context.PosnicPro.redirectPage();
    assert.equal(next, expected);
  }
});

test('New Sale reserves the viewport below the header regardless of cart row count', () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<div id="sales_new"><div class="sale-register-workspace"><div class="sale-cart-scroll"><table><tbody></tbody></table></div></div></div>', {
    url: 'http://localhost/public/dashboard.html#/sales/new', runScripts: 'outside-only',
  });
  try {
    const win = dom.window;
    const workspace = win.document.querySelector('.sale-register-workspace');
    const cart = workspace.querySelector('.sale-cart-scroll');
    const body = cart.querySelector('tbody');
    let top = 160;
    let viewportHeight = 900;
    workspace.getClientRects = () => [{}];
    workspace.getBoundingClientRect = () => ({ top });
    Object.defineProperty(win.document.documentElement, 'clientHeight', { get: () => viewportHeight });
    win.$ = (ready) => ready();
    const start = sales.indexOf('// Size the register below');
    win.eval(sales.slice(start, sales.indexOf('// Read-only invalidation', start)));
    const refresh = () => win.dispatchEvent(new win.Event('resize'));

    assert.equal(workspace.style.getPropertyValue('--sale-register-height'), '728px');
    assert.equal(cart.tabIndex, 0);

    for (let line = 0; line < 12; line++) body.insertRow();
    refresh();
    assert.equal(workspace.style.getPropertyValue('--sale-register-height'), '728px');

    top = 200;
    viewportHeight = 600;
    refresh();
    assert.equal(workspace.style.getPropertyValue('--sale-register-height'), '388px');

    win.history.replaceState(null, '', '#/sales/bill/edit');
    refresh();
    assert.equal(workspace.classList.contains('is-viewport-sized'), false);
    assert.equal(cart.hasAttribute('tabindex'), false);
  } finally {
    dom.window.close();
  }
});
