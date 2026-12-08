'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
function setup() {
    const markup = fs.readFileSync('frontend/modules/dashboard.html', 'utf8');
    const dom = new JSDOM(markup, { runScripts: 'outside-only' });
    const w = dom.window, calls = [], renders = [];
    w.$ = require('jquery')(w);
    w.PosnicPro = { local: { get: () => 'branch1' }, checkAccess: () => true, i18n: { t: (_, fallback) => fallback }, get: (params, ok, fail) => calls.push({ params, ok, fail }) };
    const source = fs.readFileSync('frontend/static/script/js/modules/js/dashboard.js', 'utf8');
    w.eval(source.slice(0, source.indexOf('\n};') + 3));
    const d = w.PosnicPro.dashboard;
    d.money = String;
    w.Chart = class {
        constructor(canvas, config) {
            this.canvas = canvas;
            renders.push(config);
        }
        destroy() {}
    };
    return { w, d, calls, renders, close: () => dom.window.close() };
}
const result = value => ({ type: 'success', data: { kpis: { total_sales: value }, profit: {}, topItems: [] } });
const salesMetric = h => h.w.document.querySelector('[data-dashboard-metric="sales"]').textContent;
test('dashboard refresh preserves the selected period, updates totals and avoids duplicate clicks', () => {
    const h = setup();
    h.d.loadOverview('week');
    h.d.refreshOverview();
    assert.equal(h.calls.length, 1);
    assert.equal(h.w.document.querySelector('#dashboard_refresh').disabled, true);
    h.calls[0].ok(result(400));
    h.d.refreshOverview();
    assert.equal(h.calls[1].params.data.filter, 'week');
    h.calls[1].ok(result(550));
    assert.equal(salesMetric(h), '550');
    assert.match(h.w.document.querySelector('#dashboard_refresh_status').textContent, /^Refreshed /);
    assert.equal(h.w.document.querySelector('#dashboard_refresh').disabled, false);
    h.close();
});

test('single-series trends and a switchable ranking leave all five lines in the profit breakdown', () => {
    const h = setup();
    h.d.loadOverview('day');
    h.calls[0].ok({ type: 'success', data: {
        kpis: { total_sales: 30, total_expenses: 6 },
        profit: { cost_reliable: false, sales_count: 2, net_sales: 27, sales_tax: 3,
            cost_issues: [{ _id: '5f0000000000000000000001', sales_id: 'S-1' }], trend: [
            { label: '10:00', sales: 10, net_sales: 9, cogs: null, gross: null, expenses: 2, net: null },
            { label: '11:00', sales: 20, net_sales: 18, cogs: 8, gross: 10, expenses: 4, net: 6 }
        ] },
        topItems: [
            { item_name: 'Water', total_qty: 5, total_amount: 30 },
            { item_name: 'Batteries', total_qty: 2, total_amount: 40 }
        ]
    } });
    const [best, sales, net] = h.renders;
    assert.deepEqual(h.renders.map(chart => chart.type), ['bar', 'line', 'line']);
    assert.equal(best.options.indexAxis, 'y');
    assert.equal(best.data.datasets[0].barThickness, 2);
    assert.equal(best.plugins[0].id, 'bestSellerLollipop');
    assert.deepEqual(Array.from(best.data.labels), ['Water', 'Batteries']);
    const shares = () => Array.from(h.w.document.querySelectorAll('#dashboard_best_share_legend li'),
        row => [row.children[1].textContent, row.children[2].textContent]);
    assert.deepEqual(shares(), [['Water', '71.4%'], ['Batteries', '28.6%']]);
    assert.deepEqual(Array.from(sales.data.datasets[0].data), [10, 20]);
    assert.deepEqual(Array.from(net.data.datasets[0].data), [null, 6]);
    assert.equal(sales.options.elements.line.cubicInterpolationMode, 'monotone');
    const tickLabel = sales.options.scales.y.ticks.callback;
    assert.deepEqual([0, 33.5, 25000, 125500000, -900000000, 1000000000].map(tickLabel),
        ['0', '33.5', '25K', '125.5M', '-900M', '1B']);
    assert.equal(sales.options.plugins.tooltip.callbacks.label({ dataset: { label: 'Sales' }, raw: 125500123.45 }),
        'Sales: 125500123.45');
    assert.equal(h.w.document.querySelector('[data-dashboard-metric="net"]').textContent, 'Unavailable');
    assert.equal(h.w.document.querySelector('[data-dashboard-metric="transactions"]').textContent, '2');
    h.w.document.querySelector('#dashboard_best_metric').value = 'amount';
    h.d.renderBestSellers();
    assert.deepEqual(Array.from(h.renders.at(-1).data.labels), ['Batteries', 'Water']);
    assert.deepEqual(Array.from(h.renders.at(-1).data.datasets[0].data), [40, 30]);
    assert.deepEqual(shares(), [['Batteries', '28.6%'], ['Water', '71.4%']]);
    assert.equal(h.d._charts.length, 3);
    h.w.document.querySelector('#dashboard_profit_summary').parentElement.open = true;
    h.d.renderProfit();
    const profit = h.renders.at(-1);
    assert.deepEqual(Array.from(profit.data.datasets, line => line.label),
        ['Sales (Exclude Tax)', 'Cost of goods', 'Gross profit', 'Expenses', 'Net profit']);
    assert.deepEqual(Array.from(profit.data.datasets, line => Array.from(line.data)),
        [[9, 18], [null, 8], [null, 10], [2, 4], [null, 6]]);
    assert.equal(profit.options.plugins.legend.position, 'bottom');
    assert.equal(profit.options.elements.point.radius({ dataset: { data: [null, 8, null] }, dataIndex: 1 }), 3);
    assert.equal(h.w.document.querySelector('#profit_cashflow_note').hidden, false);
    assert.equal(h.w.document.querySelector('#dashboard_sales_reconciliation [data-dashboard-metric="net_sales"]').textContent, '27');
    assert.equal(h.w.document.querySelector('#dashboard_profit_cost_issues a').getAttribute('href'), '#/sales/5f0000000000000000000001');
    h.close();
});
test('the overview can show best sellers without financial charts or figures', () => {
    const h = setup();
    h.d.loadOverview('day');
    h.calls[0].ok({ type: 'success', data: {
        kpis: null, profit: null, topItems: [{ item_name: 'Water', total_qty: 5, total_amount: 30 }]
    } });
    assert.deepEqual(h.renders.map(chart => chart.type), ['bar']);
    assert.equal(salesMetric(h), '—');
    h.close();
});
test('late dashboard responses cannot overwrite a newer period, and failure permits retry', () => {
    const h = setup();
    h.d.loadOverview('day');
    h.d.loadOverview('month');
    h.calls[1].ok(result(900));
    h.calls[0].ok(result(10));
    assert.equal(salesMetric(h), '900');
    h.d.refreshOverview();
    h.calls[2].fail();
    assert.equal(h.w.document.querySelector('#dashboard_refresh_status').textContent, 'Refresh failed');
    assert.equal(h.w.document.querySelector('#dashboard_refresh').disabled, false);
    assert.equal(salesMetric(h), '—');
    h.d.refreshOverview();
    assert.equal(h.calls[3].params.data.filter, 'month');
    h.close();
});
