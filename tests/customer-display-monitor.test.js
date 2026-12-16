const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { createCustomerDisplay } = require('../src/customer-display');

function monitor(id, x, width = 1280) {
  return { id, label: id === 1 ? 'Operator' : 'Customer monitor',
    size: { width, height: 800 }, scaleFactor: 1,
    workArea: { x, y: 0, width, height: 760 } };
}

function setup(initial) {
  const screen = new EventEmitter();
  const powerMonitor = new EventEmitter();
  const primary = monitor(1, 0);
  screen.current = [primary, ...initial];
  screen.getPrimaryDisplay = () => primary;
  screen.getAllDisplays = () => screen.current;
  screen.getDisplayMatching = bounds =>
    screen.current.find(display => display.workArea.x === bounds.x) || primary;
  const windows = [];
  let settings = {};
  const preferences = {
    get: key => settings[key],
    all: () => settings,
    prefsPath: () => 'preferences.json',
    saveJson: (_path, value) => { settings = value; },
  };
  class BrowserWindow extends EventEmitter {
    constructor({ x, y, width, height }) {
      super();
      this.bounds = { x, y, width, height };
      this.webContents = Object.assign(new EventEmitter(), { setWindowOpenHandler() {} });
      windows.push(this);
    }
    isDestroyed() { return Boolean(this.destroyed); }
    destroy() { this.destroyed = true; this.emit('closed'); }
    loadURL(url) { this.url = url; return Promise.resolve(); }
    showInactive() { this.visible = true; }
    getBounds() { return this.bounds; }
    setBounds(bounds) { this.bounds = bounds; }
    isMinimized() { return false; }
    isMaximized() { return false; }
    focus() { this.focused = true; }
  }
  const owner = {
    webContents: { getURL: () => 'http://localhost:5555/public/dashboard.html#/sales/new' },
    getBounds: () => owner.bounds,
    bounds: primary.workArea,
    isDestroyed: () => false,
  };
  const create = () => createCustomerDisplay({ owner, screen, BrowserWindow, powerMonitor, preferences });
  function change(event, ...secondary) {
    screen.current = [primary, ...secondary];
    screen.emit(event);
  }
  return { create, change, windows, screen, preferences, owner, BrowserWindow };
}

test('the desktop menu opens and repositions Customer Display on the other monitor on every click', () => {
  const secondary = monitor(2, -1280);
  const state = setup([secondary]);
  const controller = state.create();
  const url = 'http://localhost:5555/public/customerview.html';
  const source = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8');
  const start = source.indexOf('  function isCustomerDisplay(url)');
  const handler = source.indexOf('mainWindow.webContents.setWindowOpenHandler', start);
  const end = source.indexOf('\n  });', handler) + '\n  });'.length;
  let open;
  const webContents = Object.assign(new EventEmitter(), state.owner.webContents, {
    setWindowOpenHandler: listener => { open = listener; },
  });
  const owner = { webContents };
  try {
    vm.runInNewContext(source.slice(start, end), {
      URL, path, __dirname, mainWindow: owner, displayOwner: owner, displayController: controller,
    });
    const popup = open({ url });
    assert.equal(popup.action, 'allow');
    const { x, y, width, height } = popup.overrideBrowserWindowOptions;
    assert.deepEqual({ x, y, width, height }, secondary.workArea);
    const win = new state.BrowserWindow(popup.overrideBrowserWindowOptions);
    webContents.emit('did-create-window', win, { url });
    win.setBounds(state.owner.bounds);
    assert.equal(open({ url }).action, 'deny');
    assert.deepEqual(win.bounds, secondary.workArea);
    assert.equal(win.focused, true);
    win.destroy();
    assert.equal(open({ url }).overrideBrowserWindowOptions.x, secondary.workArea.x);

    state.owner.bounds = secondary.workArea;
    assert.equal(open({ url }).overrideBrowserWindowOptions.x, 0);
    state.change('display-removed');
    assert.equal(open({ url }).overrideBrowserWindowOptions.x, undefined);
    state.change('display-added', secondary, monitor(3, 1280));
    assert.equal(open({ url }).overrideBrowserWindowOptions.x, undefined);
    controller.configure(2);
    assert.equal(open({ url }).overrideBrowserWindowOptions.x, secondary.workArea.x);
    assert.equal(open({ url: 'http://localhost:5555/public/customersearch.html' }).overrideBrowserWindowOptions.x, undefined);
  } finally {
    controller.stop();
  }
});

test('Customer Display opts in once, starts after sign-in, resizes, and reconnects', async () => {
  const secondary = monitor(2, -1280);
  const state = setup([secondary]);
  let display = state.create();
  try {
    display.setReady(true);
    assert.equal(state.windows.length, 0);
    assert.throws(() => display.configure(1), /no longer connected/);
    display.setReady(false);
    display.configure(2);
    assert.equal(state.windows.length, 0);
    display.stop();
    display = state.create();
    display.setReady(true);
    await Promise.resolve();
    const win = state.windows[0];
    assert.equal(win.url, 'http://localhost:5555/public/customerview.html');
    assert.deepEqual(win.bounds, secondary.workArea);
    assert.equal(win.visible, true);
    assert.equal(display.showExisting(), true);
    assert.equal(win.focused, true);

    const resized = monitor(2, -1920, 1920);
    state.change('display-metrics-changed', resized);
    assert.deepEqual(win.bounds, resized.workArea);
    state.change('display-removed');
    assert.equal(win.destroyed, true);
    state.change('display-added', monitor(3, -1280), monitor(4, 1280));
    assert.equal(state.windows.length, 1, 'ambiguous matches wait for a selection');
    state.change('display-removed', monitor(3, -1280));
    assert.equal(state.preferences.get('customerDisplayMonitor').id, 3);
    assert.equal(state.windows.length, 2);
    display.setReady(false);
    assert.equal(state.windows[1].destroyed, true);
  } finally {
    display.stop();
  }
});

test('late monitor connection opens the display and manual close lasts until reconnect', () => {
  const secondary = monitor(2, 1280);
  const state = setup([secondary]);
  const display = state.create();
  try {
    display.configure(2);
    state.change('display-removed');
    display.setReady(true);
    assert.equal(state.windows.length, 0);
    state.change('display-added', secondary);
    state.windows[0].destroy();
    state.change('display-metrics-changed', secondary);
    assert.equal(state.windows.length, 1);
    state.change('display-removed');
    state.change('display-added', secondary);
    assert.equal(state.windows.length, 2);
    display.configure(null);
    assert.equal(state.windows[1].destroyed, true);
  } finally {
    display.stop();
  }
});

test('desktop monitor settings require Customer Display and branch write access', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8');
  const start = source.indexOf('let customerDisplay;');
  const handlers = new Map();
  const ready = [];
  let access = { plan: { read: false }, branch: { write: false } };
  let resolveAccess;
  const mainFrame = { url: 'http://localhost:5555/public/dashboard.html#/settings/customer-display' };
  const sender = { mainFrame, session: {
    fetch: async (url) => {
      assert.equal(url, 'http://localhost:5555/users/getUserAccessDetails');
      if (resolveAccess) await new Promise(resolve => { resolveAccess = resolve; });
      return { ok: true, json: async () => ({ data: access }) };
    },
  } };
  const settings = { selected: null, displays: [] };
  const context = {
    URL, AbortSignal, apiPort: () => 5555,
    mainWindow: { webContents: sender },
    ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
    display: { setReady: value => ready.push(value), list: () => settings, configure() { assert.fail('restricted write'); } },
  };
  const tail = "ipcMain.handle('customer-display:identify'";
  vm.runInNewContext(source.slice(start, source.indexOf('\n', source.indexOf(tail, start))) +
    '\ncustomerDisplay = display;', context);
  const event = { sender, senderFrame: mainFrame };
  const invoke = (name, ...args) => handlers.get('customer-display:' + name)(event, null, ...args);
  await assert.rejects(invoke('ready', true), /access denied/);
  access.plan.read = true;
  await invoke('ready', true);
  assert.deepEqual(ready, [true]);
  await assert.rejects(invoke('configure', 2), /access denied/);
  access.branch.write = true;
  assert.equal(await invoke('list'), settings);
  resolveAccess = () => {};
  const pending = invoke('ready', true);
  await invoke('ready', false);
  resolveAccess();
  await assert.rejects(pending, /access denied/);
  assert.deepEqual(ready, [true, false]);
});
