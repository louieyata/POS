const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const jquery=require('jquery');
const source=fs.readFileSync('frontend/static/script/js/modules/js/sales.js','utf8');
function setup(){
 const dom=new JSDOM(fs.readFileSync('frontend/modules/sales_write.html','utf8'),{runScripts:'outside-only'});
 const w=dom.window,$=jquery(w);w.$=$;
 const calls=[];
 w.PosnicPro={i18n:{t(key,fallback){return fallback;}},sales:{renderRecentCustomers(){},updateCustomerChip(){},applyCustomerPick(d){calls.push(d);}},request(p,ok,fail){calls.push({p,ok,fail});}};
 const a=source.indexOf('PosnicPro.sales.setCustomerPopup =');
 w.eval(source.slice(a,source.indexOf('// Customer popover:',a)));
 return {dom,w,$,calls};
}
test('customer name stays beside item search and details opens separately',()=>{
 const {dom,w,$}=setup();try{
 w.PosnicPro.sales.updateCustomerGst=()=>{};
 assert.equal($('#sales_new_customer_name').closest('.sales-search-toolbar').length,1);
 assert.equal($('#sales_customer_popup #sales_new_customer_name').length,0);
 $('#sales_new_customer_name').val('Prasad').trigger('input');
 assert.equal($('#sales_customer_search').prop('hidden'),false);
 $('#sales_customer_btn').trigger('click');
 assert.equal($('#sales_customer_btn').attr('aria-expanded'),'true');
 assert.equal($('#sales_customer_search').prop('hidden'),true);
 assert.equal(w.document.activeElement.id,'sales_new_customer_phone');
 $('#sales_new_customer_phone').trigger($.Event('keydown',{key:'Escape'}));
 assert.equal($('#sales_customer_btn').attr('aria-expanded'),'false');
 }finally{dom.window.close();}
});
test('entering optional new customer details performs no write before sale save',()=>{
 const {dom,w,$,calls}=setup();try{
 w.PosnicPro.sales.updateCustomerGst=()=>{};
 $('#sales_new_customer_name').val('New customer');$('#sales_customer_add_new').trigger('click');
 $('#sales_new_customer_phone').val('9876543210');$('#sales_customer_done').trigger('click');
 assert.equal(calls.length,0);assert.equal($('#sales_new_customer_name').val(),'New customer');
 assert.equal($('#sales_new_customer_phone').val(),'9876543210');
 assert.equal($('#sales_customer_btn').attr('aria-expanded'),'false');
 }finally{dom.window.close();}
});

test('malformed email keeps customer details open and clearing it lets the cashier continue',()=>{
 const {dom,w,$,calls}=setup();try{
  w.PosnicPro.sales.updateCustomerGst=()=>{};
  $('#sales_new_customer_name').val('New customer');
  $('#sales_customer_add_new').trigger('click');
  $('#sales_new_customer_email').val('not-an-email');
  $('#sales_customer_done').trigger('click');
  assert.equal($('#sales_customer_btn').attr('aria-expanded'),'true');
  assert.equal(w.PosnicPro.sales.validateNewCustomerEmail(),false);
  $('#sales_new_customer_email').val('');
  $('#sales_customer_done').trigger('click');
  assert.equal($('#sales_customer_btn').attr('aria-expanded'),'false');
  assert.equal(calls.length,0);
 }finally{dom.window.close();}
});

test('customer display uses cart order and updates when the operator types a customer name', async () => {
 const {dom,w,$}=setup();
 try {
  const rows = new Map([
   ['1', {customer: [{name: 'Walk-in customer'}]}],
   ['2', {branch: []}],
   ['3', {tender: [{itemOrder: ['z', 'a']}]}],
   ['a', {id: 'a', items: [{name: 'Added first'}]}],
   ['z', {id: 'z', items: [{name: 'Added last'}]}]
  ]);
  w.db = {customerDisplay: {
   put: row => rows.set(row.id, row),
   get: async id => rows.get(id),
   where: () => ({equals: () => ({toArray: async () => [rows.get('a'), rows.get('z')]})})
  }};
  $.fn.number = function () { return this; };
  w.PosnicPro.local = {get: () => '', set: () => {}};
  const chipStart = source.indexOf('PosnicPro.sales.updateCustomerChip =');
  w.eval(source.slice(chipStart, source.indexOf('// Super-admin', chipStart)));
  const inputStart = source.indexOf('// A typed name is a sale snapshot');
  w.eval(source.slice(inputStart, source.indexOf("$('#sales_new_customer_name').click", inputStart)));
  const display = fs.readFileSync('frontend/static/script/js/modules/js/customer_view.js', 'utf8');
  w.eval(display.slice(0, display.indexOf('$(document).ready')));
  $('body').append('<div id="list_linelitem"></div><span class="customer-name"></span>');
  $('#sales_new_customer_id').val('walk-in-id');
  $('#sales_new_customer_phone').val('555-0100');
  $('#sales_new_customer_name').val('Alex & Co.').trigger('input');
  w.PosnicPro.customerview.customer_display_update();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual($('.view_item_Name').map((_, el) => el.textContent).get(), ['Added last', 'Added first']);
  assert.equal($('.customer-name').text(), 'Alex & Co.');
  assert.equal(rows.get('1').customer[0].phone, '');
  $('#sales_new_customer_name').val('').trigger('input');
  w.PosnicPro.customerview.customer_display_update();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal($('.customer-name').text(), '');
 } finally {
  dom.window.close();
 }
});
