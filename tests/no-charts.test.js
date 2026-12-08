/*
 * Dashboard charts use a single local Chart.js bundle. Keep the former
 * chart stacks and shared chart namespace out of the frontend.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const FRONTEND = path.join(__dirname, '..', 'frontend');

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'public' || name === '.git') continue;
      walk(p, out);
    } else if (/\.(js|html)$/.test(name) && !/\.min\.js$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

test('former chart libraries are absent from frontend source', () => {
  const needles = /am4core|am4charts|am4themes|ApexCharts|c3\.generate|new Chartist|Morris\.|\$\.plot\(/;
  const hits = [];
  for (const f of walk(FRONTEND, [])) {
    const src = fs.readFileSync(f, 'utf8');
    if (needles.test(src)) {
      hits.push(path.relative(FRONTEND, f));
    }
  }
  assert.deepStrictEqual(hits, [],
    'former chart library reference found: ' + hits.join(', '));
});

test('the former chart vendor directories stay deleted', () => {
  const banned = [
    'static/script/js/plugins/amcharts',
    'static/script/js/plugins/apexcharts',
    'static/script/js/plugins/c3',
    'static/script/js/plugins/d3',
    'static/style/plugins/apexcharts',
    'static/style/plugins/chart.js',
    'static/style/plugins/chartist-js',
    'static/style/plugins/flot-chart',
    'static/style/plugins/morris',
    'static/style/plugins/peity',
  ];
  const present = banned.filter((d) => fs.existsSync(path.join(FRONTEND, d)));
  assert.deepStrictEqual(present, [], 'chart vendor directory came back: ' + present.join(', '));
});

test('PosnicPro.chart namespace stays deleted', () => {
  const core = fs.readFileSync(
    path.join(FRONTEND, 'static/script/js/core/PosnicPro.js'), 'utf8');
  assert.ok(!/chart:\s*\{/.test(core), 'a chart: namespace reappeared in PosnicPro core');
});
