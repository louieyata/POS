const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const core = read('frontend/static/script/js/core/PosnicPro.js');
const sales = read('frontend/static/script/js/modules/js/sales.js');
function fixture(saved) {
  const dom = new JSDOM('<div id="newsalespage"><div class="sale-done-card"><button class="sale-done-primary">New sale</button></div></div>', { runScripts: 'outside-only', url: 'https://test.invalid' });
  const w = dom.window;
  w.eval(read('frontend/static/script/js/jquery.min.js'));
  w.$.expr.pseudos.visible = node => node.style.display !== 'none';
  w.currentHash = 'sales/new';
  w.PosnicPro = { local: { get: () => JSON.stringify(saved || {}) }, sales: {} };
  const a = core.indexOf('saleRedirectSeconds: function');
  const b = core.indexOf('}, 800);', a);
  Object.assign(w.PosnicPro, w.eval('({' + core.slice(a, b) + '}, 800); }})'));
  const t = sales.indexOf('PosnicPro.sales.saleDoneTimer = {');
  w.eval(sales.slice(t, sales.indexOf('\n};', t) + 3));
  const timers = new Map(); let seq = 0, clicked = 0;
  w.setTimeout = (fn, delay) => { timers.set(++seq, { fn, delay }); return seq; };
  w.clearTimeout = id => timers.delete(id);
  w.$('.sale-done-primary').on('click', () => { clicked++; w.$('#newsalespage').hide(); });
  return { dom, w, timers, clicks: () => clicked, fire: () => { const entries = [...timers.values()]; timers.clear(); entries.forEach(x => x.fn()); } };
}
for (const [saved, delay] of [[{ sale_redirect_seconds: 0 }, 0], [{ sale_redirect_seconds: 1 }, 1000], [{}, 6000], [{ sale_redirect_seconds: 12 }, 12000], [{ sale_redirect_seconds: '0' }, 0]]) {
  test('completion uses configured delay: ' + JSON.stringify(saved), () => {
    const f = fixture(saved);
    f.w.PosnicPro.sales.saleDoneTimer.start();
    assert.equal([...f.timers.values()][0].delay, delay);
    assert.equal(f.clicks(), 0);
    f.fire(); assert.equal(f.clicks(), 1); f.dom.window.close();
  });
}
test('print completion restarts configured countdown, late prints leave the next cart alone', () => {
  const f = fixture({ sale_redirect_seconds: 3 });
  f.w.PosnicPro.sales.saleDoneTimer.start(); f.w.PosnicPro.afterPrint();
  assert.equal(f.timers.size, 1); assert.equal([...f.timers.values()][0].delay, 3000);
  f.fire(); f.w.PosnicPro.afterPrint();
  assert.equal(f.timers.size, 0); assert.equal(f.clicks(), 1); f.dom.window.close();
});
test('a paused countdown and navigation cannot close another sale', () => {
  const f = fixture({ sale_redirect_seconds: 10 });
  f.w.PosnicPro.sales.saleDoneTimer.start(); f.w.PosnicPro.sales.saleDoneTimer.hold();
  assert.equal(f.timers.size, 0);
  f.w.PosnicPro.sales.saleDoneTimer.start(); f.w.$('#newsalespage').hide(); f.fire();
  assert.equal(f.clicks(), 0); f.dom.window.close();
});
for (const hash of ['kot/6', 'sales/0123456789abcdef01234567']) test('printing stays in ' + hash, () => {
  const f = fixture(); f.w.currentHash = hash;
  f.w.hasher = { setHash: () => assert.fail('unexpected navigation') };
  f.w.PosnicPro.afterPrint(); f.fire(); assert.equal(f.clicks(), 0); f.dom.window.close();
});
test('invalid settings use the default', () => {
  const f = fixture({ sale_redirect_seconds: -1 });
  f.w.PosnicPro.sales.saleDoneTimer.start(); assert.equal([...f.timers.values()][0].delay, 6000); f.fire(); assert.equal(f.clicks(), 1); f.dom.window.close();
});
for (const [seconds, delay] of [[0, 0], [6, 6000]]) test('reduced motion allows automatic return with a setting of ' + seconds, () => {
  const f = fixture({ sale_redirect_seconds: seconds });
  f.w.matchMedia = () => ({ matches: true });
  f.w.PosnicPro.sales.saleDoneTimer.start();
  assert.equal([...f.timers.values()][0].delay, delay);
  f.fire(); assert.equal(f.clicks(), 1); f.dom.window.close();
});

test('a saved cash checkout pulses the drawer once, independent of receipt printing', () => {
  const tenderStart = sales.indexOf('var cashTendered =');
  const tenderEnd = sales.indexOf('let register_id', tenderStart);
  const saveStart = sales.indexOf('if (!isKotNewSale && !response.data.duplicate)');
  const saveEnd = sales.indexOf('if (isKotNewSale && PosnicPro.kotPrint)', saveStart);
  const complete = new Function('$', 'PosnicPro', 'response', 'payments', 'modes',
    'payment_mode_val', 'partial', 'isKotNewSale', 'askPrint',
    sales.slice(tenderStart, tenderEnd) + sales.slice(saveStart, saveEnd));

  function checkout({ payments = {}, mode = 'Cash', paid = true, split = false,
    duplicate = false, kot = false, autoPrint = true } = {}) {
    const actions = [];
    const pos = {
      local: { get: () => split ? 'enable' : 'disable' },
      receiptDesigner: { openSaleDrawer: () => actions.push('drawer') },
      sales: {
        parkedMenu: { printEnabled: value => value },
        view: { printSale: (...args) => actions.push(args) }
      }
    };
    complete(() => ({ is: () => paid }), pos, { data: { sales_id: 'sale-id', print: autoPrint, duplicate } },
      payments, Object.keys(payments).join(', '), mode, '12.50', kot, false);
    return actions;
  }

  const print = ['sale-id', 'sale'];
  assert.deepEqual(checkout(), ['drawer', print]);
  assert.deepEqual(checkout({ autoPrint: false }), ['drawer']);
  assert.deepEqual(checkout({ split: true, payments: { cash: 5, Card: 7.5 } }), ['drawer', print]);
  assert.deepEqual(checkout({ mode: 'Card' }), [print]);
  assert.deepEqual(checkout({ paid: false, payments: { Cash: 12.5 } }), [print]);
  assert.deepEqual(checkout({ duplicate: true }), []);
  assert.deepEqual(checkout({ kot: true }), []);
});
