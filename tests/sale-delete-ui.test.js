const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const { blockAt } = require('./helpers/source-lookup');
const source = fs.readFileSync('frontend/static/script/js/modules/js/sales.js', 'utf8');
const markup = fs.readFileSync('frontend/modules/sales_read.html', 'utf8');

function setup(role, enabled) {
    const dom = new JSDOM(markup + '<div id="sales_doc"></div>', { runScripts: 'outside-only' });
    const w = dom.window;
    const $ = w.$ = w.jQuery = require('jquery')(w);
    const requests = [];
    const values = { usertype: role, allow_sale_hard_delete: enabled, general_settings: '{"module_recyclebin_enable":true}', branch_id_set: 'branch' };
    $.fn.modal = function () { return this; };
    w.PosnicPro = {
        messaging: { can: () => false },
        i18n: { t: (_key, fallback) => fallback },
        local: { get: key => values[key] },
        checkAccess: () => true,
        restaurantSaleDetails: { render: () => '' },
        sales: { buildSaleSheet: () => '' },
        alert: () => {},
        delete: (request, success, failure) => requests.push({ request, success, failure }),
    };
    for (const method of ['renderSaleDoc', 'isDeleteAdmin', 'canDelete', 'explainDeleteAvailability', 'showDelete']) {
        const fn = blockAt(source, '    ' + method + ': function (');
        w.eval('PosnicPro.sales.' + method + ' = ' + fn.slice(fn.indexOf('function')));
    }
    w.eval(source.slice(source.indexOf("$(document).on('change', '#sales_select_page"), source.indexOf('// Select checkout numbers')));
    return { dom, w, $, requests, values };
}

test('admin can select a page, deselect a sale and confirm the remaining IDs with a password', () => {
    const { dom, $, requests } = setup('admin', 'true');
    try {
        $('#sales_list_rows').html('<input id="sales_select_page" type="checkbox"><input data-sales-delete type="checkbox" value="one"><input data-sales-delete type="checkbox" value="two"><input data-sales-delete type="checkbox" value="three">');
        $('#sales_select_page').prop('checked', true).trigger('change');
        $('[value=two]').prop('checked', false).trigger('change');
        assert.equal($('#sales_select_page').prop('indeterminate'), true);
        $('#sales_delete_selected').trigger('click');
        assert.match($('#sales_delete_summary').text(), /2 selected sale.*Recycle Bin/);
        assert.match($('#sales_delete_form').text(), /Stock will be added back/);
        assert.equal(requests.length, 0);
        $('#sales_delete_password').val('test-only');
        $('#sales_delete_form').trigger('submit').trigger('submit');
        assert.equal(requests.length, 1);
        assert.deepEqual(JSON.parse(requests[0].request.data), { data: ['one', 'three'], password: 'test-only' });
        assert.equal($('#sales_delete_password').val(), '');
        requests[0].failure({ responseJSON: { message: 'Administrator password is incorrect' } });
        assert.match($('#sales_delete_error').text(), /password is incorrect/);
        assert.equal($('#sales_delete_password').prop('disabled'), false);
    } finally { dom.window.close(); }
});

test('single sale opens the same password prompt from the detail menu', () => {
    const { dom, w, $ } = setup('super_admin', 'true');
    try {
        w.PosnicPro.sales.renderSaleDoc({ _id: 'bill', sales_id: 'S-1', payment_status: 'Paid' });
        const actions = $('#sales_doc .dropdown-item').map((_, row) => $(row).text()).get();
        assert.equal(actions[actions.indexOf('Return items') + 1], 'Delete sale');
        w.PosnicPro.sales.showDelete('bill');
        assert.match($('#sales_delete_summary').text(), /1 selected sale/);
    } finally { dom.window.close(); }
});

test('cashiers and branches with deletion disabled cannot open the password prompt', () => {
    for (const [role, enabled] of [['admin', 'false'], ['normal', 'true']]) {
        const { dom, w, $ } = setup(role, enabled);
        try {
            w.PosnicPro.sales.renderSaleDoc({ _id: 'bill', sales_id: 'S-1', payment_status: 'Paid' });
            assert.doesNotMatch($('#sales_doc').text(), /Delete sale/);
            w.PosnicPro.sales.showDelete('bill');
            assert.equal($('#sales_delete_form').data('selection'), undefined);
        } finally { dom.window.close(); }
    }
});

test('Sales History identifies a disabled Recycle Bin to administrators only', () => {
    for (const role of ['admin', 'normal']) {
        const { dom, w, $, values } = setup(role, 'true');
        try {
            values.general_settings = '{"module_recyclebin_enable":false}';
            w.PosnicPro.sales.explainDeleteAvailability();
            assert.equal($('#sales_delete_unavailable').hasClass('d-none'), role !== 'admin');
            if (role === 'admin') assert.match($('#sales_delete_unavailable').text(), /Enable Recycle Bin/);
            values.general_settings = '{"module_recyclebin_enable":true}';
            w.PosnicPro.sales.explainDeleteAvailability();
            assert.equal($('#sales_delete_unavailable').hasClass('d-none'), true);
            assert.equal(w.PosnicPro.sales.canDelete(), role === 'admin');
        } finally { dom.window.close(); }
    }
});
