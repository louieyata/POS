const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/modules/js/branches.js'), 'utf8');
function fixture() {
  const dom = new JSDOM('<span class="branch-name">Current shop</span><span id="header_current_branch">Current shop</span>', {runScripts:'outside-only'});
  const w = dom.window;
  w.eval(fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/jquery.min.js'), 'utf8'));
  const saved = {branch_id_set:'current',branchname:'Current shop',branchemail:'current@example.test'};
  const display = [];
  w.PosnicPro = {local:{get:key=>saved[key],set:(key,value)=>saved[key]=value,setVolatile:(key,value)=>saved[key]=value}};
  w.db = {customerDisplay:{put:row=>display.push(row)}};
  const start=source.indexOf('applyCurrentBranchIdentity: function');
  const method=w.eval('({' + source.slice(start,source.indexOf('showAdd: function',start)) + '})').applyCurrentBranchIdentity;
  return {dom,w,saved,display,method};
}
test('editing a different branch does not replace the active shop identity or receipt contacts',()=>{
  const f=fixture();
  assert.equal(f.method({id:'other',branch_name:'Other shop',store_email:'other@example.test'}),false);
  assert.equal(f.saved.branchname,'Current shop');
  assert.equal(f.saved.branchemail,'current@example.test');
  assert.equal(f.display.length,0);
  assert.equal(f.w.document.querySelector('.branch-name').textContent,'Current shop');
  f.dom.window.close();
});
test('editing the active branch refreshes its identity and customer display as text',()=>{
  const f=fixture();
  assert.equal(f.method({id:'current',branch_name:'Shop <new>',store_email:'new@example.test',store_telephone:'123',store_address:'New address'}),true);
  assert.equal(f.saved.branchname,'Shop <new>');
  assert.equal(f.saved.branchemail,'new@example.test');
  assert.equal(f.saved.branchaddress,'New address');
  assert.equal(f.w.document.querySelector('#header_current_branch').textContent,'Shop <new>');
  assert.equal(f.w.document.querySelector('new'),null);
  assert.equal(f.display[0].branch[0].name,'Shop <new>');
  f.dom.window.close();
});

test('the sidebar uses the active branch name regardless of user role', () => {
  const sidebar = fs.readFileSync(path.join(__dirname, '../frontend/layouts/sidebar.html'), 'utf8');
  const markup = sidebar.match(/<h1[^>]+id="sidebar_branch_title"[\s\S]*?<\/h1>/)[0];
  const dom = new JSDOM(markup, { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const w = dom.window;
    w.eval(fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/jquery.min.js'), 'utf8'));
    const core = fs.readFileSync(path.join(__dirname, '../frontend/static/script/js/core/PosnicPro.js'), 'utf8');
    const start = core.indexOf('PosnicPro.paintSidebarBranchName =');
    const end = core.indexOf('\n/*', start);
    w.eval('var PosnicPro = {}; var billingWindowStore = null; ' + core.slice(start, end));
    const heading = w.document.querySelector('#sidebar_branch_title');
    const label = heading.querySelector('#sidebar_branch_name');
    const fallback = heading.querySelector('.sidebar-branch-fallback');
    for (const role of ['normal', 'cashier', 'super_admin']) {
      w.PosnicPro.local.set('usertype', role);
      w.PosnicPro.local.set('branchname', 'Main branch');
      assert.equal(label.textContent, 'Main branch');
      assert.equal(label.hidden, false);
      assert.equal(fallback.hidden, true);
      w.PosnicPro.local.set('branchname', 'Outlet <West>');
      assert.equal(label.textContent, 'Outlet <West>');
      assert.equal(heading.title, 'Outlet <West>');
      assert.equal(label.children.length, 0);
    }
    w.PosnicPro.local.set('branchname', null);
    assert.equal(label.hidden, true);
    assert.equal(fallback.hidden, false);
  } finally {
    dom.window.close();
  }
});

test('cashier chrome hides Manage and shows the active branch name in both headers', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '../frontend', file), 'utf8');
  const core = read('static/script/js/core/PosnicPro.js');
  const css = read('static/style/css/custom.css');
  const dom = new JSDOM(read('layouts/header.html') + read('layouts/sidebar.html'), {
    url: 'http://localhost/', runScripts: 'outside-only',
  });
  try {
    const w = dom.window;
    const $ = require('jquery')(w);
    w.$ = $;
    const style = w.document.createElement('style');
    style.textContent = css.slice(css.indexOf(':root:not(.cashier-layout)'), css.indexOf('.global-search-trigger kbd'));
    w.document.head.append(style);
    const roleMethods = core.slice(core.indexOf('    isCashier: function'), core.indexOf('    redirectPage: function'));
    const start = core.indexOf('PosnicPro.paintSidebarBranchName =');
    w.eval('var PosnicPro = {' + roleMethods + 'ACLApply() {}, aclLoaded() { return Boolean(this.userACL); }}; var billingWindowStore = null; ' +
      core.slice(start, core.indexOf('\n$(function', start)));
    const pos = w.PosnicPro;
    const visible = element => w.getComputedStyle(element).display !== 'none';
    const labels = $('.cashier-branch-label').get();
    const manageControls = $('#v-pills-manage-tab, #v-pills-manage').get();
    const searchControls = $('#posnic-header-search, .mobile-search-item').get();
    assert.equal(labels.length, 2);
    assert.equal(manageControls.length, 2);
    assert.equal(searchControls.length, 2);
    for (const control of searchControls) {
      assert.equal(control.hidden, true);
      assert.equal(visible(control), false);
    }

    for (const [role, readDashboard, cashier, serverCashier] of [
      ['cashier', undefined, true],
      ['normal', false, true],
      ['staff', true, true, true],
      ['normal', true, false],
      ['manager', false, false],
    ]) {
      pos.local.set('usertype', role);
      pos.cashierAccount = serverCashier;
      pos.userACL = { dashboard: { read: readDashboard } };
      pos.ACLApplyForAll();
      pos.local.set('branchname', 'Outlet <West>');
      for (const label of labels) {
        assert.equal(visible(label), cashier);
        assert.equal(label.textContent, 'Outlet <West>');
        assert.equal(label.children.length, 0);
      }
      for (const control of manageControls) assert.equal(visible(control), !cashier);
      for (const control of searchControls) {
        assert.equal(control.hidden, cashier);
        assert.equal(visible(control), !cashier);
      }
    }
    pos.local.remove('branchname');
    for (const label of labels) assert.equal(label.textContent, '');
  } finally {
    dom.window.close();
  }
});

test('login and local account setup show the application name', () => {
  const { branding, renderBranding } = require('../api/src/helpers/product-brand');
  for (const page of ['frontend/login.html', 'frontend/ssoauth.html']) {
    const markup = fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    const dom = new JSDOM(renderBranding(markup));
    assert.equal(dom.window.document.querySelector('.auth-branch-brand').textContent, branding.applicationName);
    dom.window.close();
  }
  const setup = fs.readFileSync(path.join(__dirname, '../src/install-wizard.html'), 'utf8');
  const header = setup.match(/<div class="wizard-header">[\s\S]*?<\/div>/)[0];
  const dom = new JSDOM(header);
  assert.equal(dom.window.document.querySelector('.setup-brand').textContent, branding.applicationName);
  dom.window.close();
  assert.doesNotMatch(header, /<img\b/);
});
