const path = require('node:path');
const prefs = require('./device-preferences');

function identity(display) {
  return { label: display.label, internal: display.internal === true,
    width: display.size.width, height: display.size.height, scale: display.scaleFactor };
}

function createCustomerDisplay({ owner, screen, BrowserWindow, powerMonitor, preferences = prefs }) {
  let ready = false;
  let displayWindow;
  let assignment = preferences.get('customerDisplayMonitor') || null;
  let dismissed = false;
  let connected = false;
  let managed = false;
  let stopped = false;
  const identifiers = new Set();

  function displays() {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().filter(display => display.id !== primaryId);
  }

  function target() {
    if (!assignment) return null;
    const available = displays();
    const exact = available.find(display => display.id === assignment.id);
    if (exact) return exact;
    const saved = assignment.identity;
    if (!saved?.label) return null;
    const matches = available.filter(display => {
      const current = identity(display);
      return Object.keys(saved).every(key => saved[key] === current[key]);
    });
    return matches.length === 1 ? matches[0] : null;
  }

  function close() {
    const win = displayWindow;
    displayWindow = null;
    managed = false;
    if (win && !win.isDestroyed()) win.destroy();
  }

  function track(win) {
    displayWindow = win;
    win.on('closed', () => {
      if (displayWindow !== win) return;
      displayWindow = null;
      dismissed = managed;
      managed = false;
    });
  }

  function manualBounds() {
    if (assignment) return target()?.workArea;
    const available = screen.getAllDisplays();
    if (available.length !== 2) return;
    const operator = screen.getDisplayMatching(owner.getBounds());
    return available.find(display => display.id !== operator.id)?.workArea;
  }

  function fit(win, area) {
    if (!area) return;
    const bounds = win.getBounds();
    if (Object.keys(area).every(key => bounds[key] === area[key])) return;
    if (win.isMaximized()) win.unmaximize();
    win.setBounds(area);
  }

  function reconcile() {
    if (!ready || stopped || owner.isDestroyed()) return;
    const monitor = target();
    if (!monitor) {
      connected = false;
      dismissed = false;
      if (managed) close();
      return;
    }
    if (!connected) dismissed = false;
    connected = true;
    if (assignment.id !== monitor.id) {
      const rebound = { id: monitor.id, identity: identity(monitor) };
      try {
        preferences.saveJson(preferences.prefsPath(), { ...preferences.all(true), customerDisplayMonitor: rebound });
        assignment = rebound;
      } catch (error) {
        console.warn('[customer-display] could not save monitor assignment:', error.message);
      }
    }
    if (dismissed) return;
    if (displayWindow) {
      managed = true;
      fit(displayWindow, monitor.workArea);
      return;
    }
    const url = new URL('customerview.html', owner.webContents.getURL()).href;
    const win = new BrowserWindow({
      ...monitor.workArea, show: false, autoHideMenuBar: true,
      webPreferences: {
        session: owner.webContents.session, preload: path.join(__dirname, 'preload.js'),
        sandbox: true, contextIsolation: true, nodeIntegration: false,
      },
    });
    managed = true;
    track(win);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', event => event.preventDefault());
    win.loadURL(url).then(() => {
      if (displayWindow === win && !win.isDestroyed()) win.showInactive();
    }).catch(error => {
      if (displayWindow === win) close();
      console.warn('[customer-display] could not open:', error.message);
    });
  }

  function refresh() {
    try { reconcile(); }
    catch (error) { console.warn('[customer-display] monitor update failed:', error.message); }
  }

  const events = ['display-added', 'display-removed', 'display-metrics-changed'];
  for (const event of events) screen.on(event, refresh);
  powerMonitor.on('resume', refresh);
  const poll = setInterval(refresh, 10000);
  poll.unref();

  function list() {
    return { selected: target()?.id ?? assignment?.id ?? null,
      displays: displays().map((display, index) => ({
        id: display.id, number: index + 1, label: display.label,
        width: display.size.width, height: display.size.height,
      })) };
  }

  function clearIdentifiers() {
    for (const win of identifiers) win.destroy();
    identifiers.clear();
  }

  function identify() {
    clearIdentifiers();
    for (const [index, { workArea }] of displays().entries()) {
      const width = 140, height = 110;
      const win = new BrowserWindow({
        x: workArea.x + Math.floor((workArea.width - width) / 2),
        y: workArea.y + Math.floor((workArea.height - height) / 2),
        width, height, frame: false, show: false, focusable: false, skipTaskbar: true, alwaysOnTop: true,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
      });
      identifiers.add(win);
      const timer = setTimeout(() => { if (!win.isDestroyed()) win.destroy(); }, 3500);
      win.on('closed', () => { clearTimeout(timer); identifiers.delete(win); });
      const html = `<body style="margin:0;display:grid;place-items:center;height:100vh;background:#142341;color:white;font:bold 64px system-ui">${index + 1}</body>`;
      win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
        .then(() => { if (!win.isDestroyed()) win.showInactive(); })
        .catch(() => { if (!win.isDestroyed()) win.destroy(); });
    }
    return list();
  }

  function configure(id) {
    const display = displays().find(candidate => candidate.id === id);
    if (!display && id === assignment?.id) return list();
    if (id !== null && !display) throw new Error('Display is no longer connected');
    const next = display ? { id, identity: identity(display) } : null;
    preferences.saveJson(preferences.prefsPath(), { ...preferences.all(true), customerDisplayMonitor: next });
    assignment = next;
    dismissed = false;
    refresh();
    return list();
  }

  return {
    list,
    configure,
    identify,
    manualBounds,
    setReady(value) {
      ready = value;
      if (!ready) {
        close();
        clearIdentifiers();
        dismissed = false;
      } else refresh();
    },
    showExisting(bounds) {
      if (!displayWindow) return false;
      if (displayWindow.isMinimized()) displayWindow.restore();
      fit(displayWindow, bounds);
      displayWindow.focus();
      return true;
    },
    trackManual(win) {
      if (displayWindow) return;
      track(win);
      fit(win, manualBounds());
      dismissed = false;
      refresh();
    },
    stop() {
      stopped = true;
      clearInterval(poll);
      for (const event of events) screen.removeListener(event, refresh);
      powerMonitor.removeListener('resume', refresh);
      clearIdentifiers();
      close();
    },
  };
}

module.exports = { createCustomerDisplay };
