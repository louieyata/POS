const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const jquery = require('jquery');

test('item import errors remain visible with row numbers and inert product names', () => {
  const source = fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/core/PosnicPro.js'), 'utf8');
  const start = source.indexOf('showItemImportErrors: function (response)');
  const method = source.slice(start, source.indexOf('    /*Images view*/', start)).trim().replace(/,$/, '');
  const dom = new JSDOM('<div id="errorMessages"></div><table id="errorTable" style="display:none"><tbody></tbody></table>', { runScripts: 'outside-only' });
  try {
    const w = dom.window; w.$ = jquery(w);
    w.eval('window.PosnicPro = { importAction: "items", ' + method + ' };');
    w.PosnicPro.showItemImportErrors({ type: 'error', message: 'Nothing was imported.', data: [
      { row: 3, name: '<img src=x onerror=alert(1)>', status: 'Barcode "6223014652308" is already used by "Milk &amp; cream".' },
      { row: 5, name: 'حليب', status: 'Barcode "ALT" is already used by another item.' },
    ] });
    assert.equal(w.document.querySelector('#errorMessages').textContent, 'Nothing was imported.');
    assert.equal(w.document.querySelectorAll('#errorTable tbody tr').length, 2);
    assert.equal(w.document.querySelector('#errorTable td').textContent, '3');
    assert.match(w.document.querySelector('#errorTable').textContent, /Milk & cream/);
    assert.equal(w.document.querySelector('img'), null);
    assert.notEqual(w.document.querySelector('#errorTable').style.display, 'none');
    assert.match(source, /PosnicPro\.showItemImportErrors\(response\);/);
  } finally { dom.window.close(); }
});

test('CSV import shows progress before the API responds and clears it on success or network failure', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/core/PosnicPro.js'), 'utf8');
  const start = source.indexOf('/*Import Csv File Into Table');
  const modal = fs.readFileSync(path.join(__dirname, '../frontend/modals/import_customer.html'), 'utf8');
  const dom = new JSDOM(modal, { runScripts: 'outside-only' });
  try {
    const w = dom.window;
    w.$ = jquery(w);
    const input = w.document.querySelector('.files');
    const progress = w.document.querySelector('#progressBar');
    const alerts = [];
    let request;
    let refreshes = 0;
    w.FileReader = class {
      readAsText() {
        this.onload({ target: { result: 'name\nTea' } });
      }
    };
    w.PosnicPro = {
      importAction: 'items',
      parseImportCsv: () => [['name'], ['Tea']],
      importTableHeader: () => ['name'],
      importHeaderAlias: () => ({}),
      appendImportDataTableBody() {},
      showItemImportErrors() {},
      items: { loadSelectCategory() {}, itemsTable() { refreshes++; } },
      stocklogs: { viewLowStockDashboard() {} },
      i18n: { t: (_key, text) => text },
      alert: (type, message) => alerts.push([type, message]),
      post: (params, success, failure) => { request = { params, success, failure }; },
    };
    w.eval(source.slice(start, source.indexOf('/*GO Back History*/', start)));

    Object.defineProperty(input, 'files', {
      value: { 0: { size: 8, name: 'items.csv' }, length: 1, item: (index) => input.files[index] },
    });
    const selectFile = () => input.dispatchEvent(new w.Event('change'));
    selectFile();
    assert.notEqual(progress.style.display, 'none');
    assert.equal(progress.querySelector('progress').hasAttribute('value'), false);
    assert.equal(input.disabled, true);
    assert.equal(request.params.url, 'items/itemsImport');
    assert.deepEqual(JSON.parse(request.params.data), { result: [{ name: 'Tea' }] });
    const pending = request;
    selectFile();
    assert.equal(request, pending);

    request.success({ type: 'success', message: 'Imported', data: [] });
    assert.equal(progress.style.display, 'none');
    assert.equal(input.disabled, false);
    assert.equal(refreshes, 1);

    selectFile();
    assert.notEqual(progress.style.display, 'none');
    request.failure({ status: 0, responseText: '' });
    assert.equal(progress.style.display, 'none');
    assert.equal(input.disabled, false);
    assert.deepEqual(alerts.at(-1), ['error', 'Request failed']);
  } finally {
    dom.window.close();
  }
});
