$(document).ready(function () {
    /*
     * ACL, read safely. Every binding used to reach straight into
     * PosnicPro['userACL'].module.perm - which THROWS when a shortcut is
     * pressed in the seconds before the ACL blob loads, killing the handler
     * for the rest of the session. Absent ACL now simply means "not allowed
     * yet", the same answer the sidebar gives while it waits.
     */
    function aclCan(module, perm, event) {
        // Navigation must not interrupt an open dialog or an active editor.
        // Search widgets can retarget keyboard events away from their input.
        var active = document.activeElement;
        if (event?.repeat || event?.isComposing ||
            document.querySelector('.modal.show, .select2-container--open, .swal2-container, dialog[open], #posnic-lock.is-open, #infobar-settings-sidebar-tender-details.sidebarview') ||
            (active && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) &&
                !(event && (event.ctrlKey || event.metaKey)))) return false;
        var u = PosnicPro.userACL;
        return !!(u && u[module] && u[module][perm] === true);
    }

    // Mousetrap normally ignores every key in an input. The documented
    // modified navigation keys must still work while product search has focus;
    // bare letters continue to type normally, and dialogs stay protected.
    var originalStopCallback = Mousetrap.stopCallback;
    Mousetrap.stopCallback = function (event, element, combo, sequence) {
        if ((event.ctrlKey || event.metaKey) &&
            /^(?:ctrl|meta)\+(?:shift\+)?(?:[1-9]|d|g)$/.test(combo) &&
            !document.querySelector('.modal.show, .select2-container--open')) return false;
        return originalStopCallback.call(this, event, element, combo, sequence);
    };

    Mousetrap.bind(['ctrl+1'], function (e) {
        if (enabled()) return;
        if (aclCan('sales', 'write', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "sales/new";
            hasher.setHash(page);
            return !1;
        }
    });

    Mousetrap.bind(['ctrl+2'], function (e) {
        if (enabled()) return;
        if (aclCan('sales', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "sales";
            hasher.setHash(page);
            return !1;
        }
    });

    Mousetrap.bind(['ctrl+3'], function (e) {
        if (enabled()) return;
        if (aclCan('report', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "salereport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+4'], function (e) {
        if (aclCan('receiving', 'write', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "receivings/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+5'], function (e) {
        if (enabled()) return;
        if (aclCan('receiving', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "receivings";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+6'], function (e) {
        if (aclCan('report', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "receivingreport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+7'], function (e) {
        if (aclCan('customer', 'write', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "customers/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+8'], function (e) {
        if (enabled()) return;
        if (aclCan('customer', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "customers";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+9'], function (e) {
        if (aclCan('customer', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "customerreport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+1'], function (e) {

        if (aclCan('item', 'write', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-report-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-report').removeClass('show active');
            $('.tool-container').hide();
            var page = "items/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+2'], function (e) {
        if (enabled()) return;
        if (aclCan('item', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-report-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-report').removeClass('show active');
            $('.tool-container').hide();
            var page = "items";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+3'], function (e) {
        if (aclCan('report', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "itemreport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+4'], function (e) {
        if (aclCan('supplier', 'write', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-customer-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-customer').removeClass('show active');
            $('.tool-container').hide();
            var page = "suppliers/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+5'], function (e) {
        if (aclCan('supplier', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-customer-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-customer').removeClass('show active');
            $('.tool-container').hide();
            var page = "suppliers";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+6'], function (e) {
        if (aclCan('report', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "supplierreport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+7'], function (e) {
        if (aclCan('user', 'write', e)) {
            $('#v-pills-inventory-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-customer-tab').removeClass('active');
            $('#v-pills-inventory,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-customer').removeClass('show active');
            $('.tool-container').hide();
            var page = "users/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+8'], function (e) {
        if (aclCan('user', 'read', e)) {
            $('#v-pills-inventory-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-customer-tab').removeClass('active');
            $('#v-pills-inventory,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-customer').removeClass('show active');
            $('.tool-container').hide();
            var page = "users";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+shift+9'], function (e) {
        if (aclCan('report', 'read', e)) {
            $('#v-pills-manage-tab,#v-pills-sales-tab,#v-pills-dashboard-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-inventory-tab').removeClass('active');
            $('#v-pills-manage,#v-pills-sales,#v-pills-dashboard,#v-pills-purchase,#v-pills-customer,#v-pills-inventory').removeClass('show active');
            $('.tool-container').hide();
            var page = "userreport";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+d'], function (e) {
        if (aclCan('expense', 'write', e)) {
            $('#v-pills-inventory-tab,#v-pills-report-tab,#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-purchase-tab,#v-pills-customer-tab').removeClass('active');
            $('#v-pills-inventory,#v-pills-report,#v-pills-dashboard,#v-pills-sales,#v-pills-purchase,#v-pills-customer').removeClass('show active');
            $('.tool-container').hide();
            var page = "expenses/new";
            hasher.setHash(page);
            return !1;
        }
    });
    Mousetrap.bind(['ctrl+g'], function (e) {
        if (aclCan('branch', 'write', e)) {
            $('#v-pills-dashboard-tab,#v-pills-sales-tab,#v-pills-inventory-tab,#v-pills-purchase-tab,#v-pills-customer-tab,#v-pills-report-tab').removeClass('active');
            $('#v-pills-dashboard,#v-pills-sales,#v-pills-inventory,#v-pills-purchase,#v-pills-customer,#v-pills-report').removeClass('show active');
            $('.tool-container').hide();
            var page = "settings";
            hasher.setHash(page);
            return !1;
        }
    });
    var actions = {
        paymentNote: ['Payment note', '#click_payment_description', 'E'],
        saleNote: ['Sale note', '#click_sales_description', 'S'],
        discount: ['Add discount', '#sale_add_discount', 'D'],
        park: ['Park sale', '#holdSaleButton', 'H'],
        quote: ['Save as quote', '#saveQuoteButton', 'Q'],
        invoice: ['Save as invoice', '#saveInvoiceButton', 'I'],
        clear: ['Clear sale', '#clearSaleButton', 'X'],
        pay: ['Pay', '.salesBalanceAmount .custom_balance', 'P'],
        itemSearch: ['Focus item search', '#sales_new_item_name', 'F'],
        customerSearch: ['Find customer', '#sales_new_customer_name', 'U'],
        parked: ['Retrieve parked sale', '#parked-tab-justified', 'B'],
        newSale: ['New sale', 'sales/new', 'N', 'sales', 'write'],
        salesHistory: ['Sales history', 'sales', 'A', 'sales', 'read'],
        customers: ['Customers', 'customers', 'C', 'customer', 'read'],
        items: ['Items', 'items', 'M', 'item', 'read'],
        purchases: ['Purchases', 'receivings', 'R', 'receiving', 'read'],
        reports: ['Sales reports', 'salereport', 'T', 'report', 'read'],
        universalSearch: ['Universal search', null, 'K']
    };
    var legacy = { F2: 'itemSearch', F4: 'park', F8: 'clear', F9: 'pay' };
    var profile;
    var loadedBranch;
    var request = 0;
    var editingBranch;
    var loadingSettings = false;

    function branch() {
        return PosnicPro.local?.get('branch_id_set');
    }

    function canManage() {
        return ['owner', 'admin', 'super_admin'].includes(
            String(PosnicPro.local?.get('usertype') || '').toLowerCase()
        ) && PosnicPro.aclLoaded?.() && PosnicPro.checkAccess('branch', 'write');
    }

    function enabled() {
        return loadedBranch === branch() && profile?.enabled === true;
    }

    function preset() {
        return Object.fromEntries(Object.entries(actions).map(function ([id, action]) {
            return [id, id === 'newSale' ? 'Ctrl+S' : 'Ctrl+Alt+' + action[2]];
        }));
    }

    function bindings() {
        return { ...preset(), ...profile?.bindings };
    }

    function refresh(done) {
        var activeBranch = branch();
        $('#keyboard_shortcuts_menu').prop('hidden', !canManage());
        if (!/^[a-f0-9]{24}$/i.test(activeBranch || '') || !PosnicPro.get) {
            if (done) done(false, 'branch');
            return;
        }
        if (loadedBranch !== activeBranch) {
            try {
                var cached = window.sessionStorage.getItem('posnic-keyboard-shortcuts:' + activeBranch);
                if (cached) {
                    profile = JSON.parse(cached);
                    loadedBranch = activeBranch;
                    labelButtons();
                }
            } catch (_) { /* The local branch API supplies the profile when storage is unavailable. */ }
        }
        var version = ++request;
        PosnicPro.get({ url: 'branches/current/keyboard-shortcuts', timeout: 10000, quietStatuses: [0, 404] }, function (response) {
            if (version !== request || branch() !== activeBranch) { if (done) done(false); return; }
            var valid = response?.type === 'success' && String(response.data?.branch_id) === String(activeBranch);
            if (valid) {
                applyProfile(activeBranch, response.data.profile);
            }
            if (done) done(valid);
        }, function (xhr) { if (done) done(false, version === request ? xhr?.status : undefined); });
    }

    function applyProfile(activeBranch, value) {
        loadedBranch = activeBranch;
        profile = value;
        try {
            window.sessionStorage.setItem('posnic-keyboard-shortcuts:' + activeBranch, JSON.stringify(value));
        } catch (_) { /* Keep the in-memory profile if browser storage is unavailable. */ }
        labelButtons();
    }

    function combination(event) {
        if (!event.key || event.isComposing || event.getModifierState?.('AltGraph')) return '';
        var key = event.key.toUpperCase();
        if (!/^[A-Z0-9]$/.test(key) && event.shiftKey && /^Digit[0-9]$/.test(event.code || '')) {
            key = event.code.slice(-1);
        }
        if (!/^[A-Z0-9]$/.test(key) || !(event.ctrlKey || event.altKey || event.metaKey)) return '';
        var value = (event.ctrlKey ? 'Ctrl+' : '') + (event.altKey ? 'Alt+' : '') +
            (event.metaKey ? 'Meta+' : '') + (event.shiftKey ? 'Shift+' : '') + key;
        if (value === 'Ctrl+S') return value;
        if (/^(?:Ctrl|Meta)\+(?:[0-9ABCDEFGHIJKLNOPQRSTUVWXYZ]|Shift\+[0-9BCDIJLNQRSTVWYZ])$/.test(value) || /^Alt\+[A-Z0-9]$/.test(value) ||
            event.ctrlKey && event.metaKey) return '';
        return value;
    }

    function labelButtons() {
        var assigned = enabled() ? bindings() : {};
        if (!enabled()) Object.keys(legacy).forEach(function (key) { assigned[legacy[key]] = key; });
        Object.entries(actions).forEach(function ([id, action]) {
            if (!action[1]?.match(/^[#.]/)) return;
            $(action[1]).each(function () {
                var key = assigned[id];
                if (key) this.setAttribute('aria-keyshortcuts', key.replace('Ctrl', 'Control'));
                else this.removeAttribute('aria-keyshortcuts');
                if (!this.matches('button,a')) return;
                var tooltip = this.closest('[data-toggle="tooltip"]') || this;
                var attribute = tooltip.hasAttribute('data-original-title') ? 'data-original-title' : 'title';
                var existing = tooltip.getAttribute(attribute);
                var prior = tooltip.dataset.displayedShortcut;
                if (prior && existing?.endsWith(' (' + prior + ')')) {
                    existing = existing.slice(0, -(prior.length + 3));
                }
                var label = existing || action[0];
                tooltip.setAttribute(attribute, key ? label + ' (' + key + ')' : label);
                tooltip.dataset.displayedShortcut = key || '';
                if (!this.textContent.trim() && !this.hasAttribute('aria-label')) {
                    this.setAttribute('aria-label', label);
                }
            });
        });
    }

    function dispatch(id, event) {
        var action = actions[id];
        if (id === 'universalSearch') {
            if (!PosnicPro.searchEnabled || !PosnicPro.palette) return false;
            PosnicPro.palette.open();
            return true;
        }
        if (action[3]) {
            if (!aclCan(action[3], action[4], event)) return false;
            hasher.setHash(action[1]);
            return true;
        }
        if (!/^#\/sales\/new(?:\?|$)/.test(window.location.hash) ||
            (id !== 'itemSearch' && !PosnicPro.userACL?.sales?.write) || PosnicPro.sales?.submissionInProgress ||
            (id === 'pay' && PosnicPro.sales?.saleProcess === 'KOT')) return false;
        var target = $(action[1]).filter(':visible:not(:disabled):not(.disabled):not([aria-disabled=true])').get(0);
        if (!target) return false;
        if (id === 'itemSearch' || id === 'customerSearch') {
            target.focus();
            target.select?.();
        } else {
            target.click();
        }
        return true;
    }

    function capture(event) {
        if (event.defaultPrevented || event.isComposing || event.repeat ||
            event.target.closest?.('#keyboard_shortcuts_form') ||
            document.querySelector('.modal.show, .select2-container--open, .swal2-container, dialog[open], #posnic-lock.is-open, #infobar-settings-sidebar-tender-details.sidebarview')) return;
        var plain = !(event.ctrlKey || event.altKey || event.metaKey || event.shiftKey);
        var key = event.key || ({ 113: 'F2', 115: 'F4', 119: 'F8', 120: 'F9' })[event.which || event.keyCode];
        var combo = combination(event);
        var assigned = enabled() && combo ? bindings() : null;
        var id = assigned ? Object.keys(assigned).find(function (action) { return assigned[action] === combo; }) :
            !enabled() && plain && legacy[key];
        if (!id || !dispatch(id, event)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    function openSettings() {
        if (!canManage()) return;
        var form = $('#keyboard_shortcuts_form');
        var status = $('#keyboard_shortcuts_status');
        var retry = $('#keyboard_shortcuts_retry').prop('hidden', true);
        form.find('fieldset').prop('disabled', true);
        editingBranch = undefined;
        loadingSettings = true;
        status.text('Loading shortcuts…');
        refresh(function (ok, statusCode) {
            loadingSettings = false;
            if (!ok) {
                if (statusCode === 404) {
                    status.text('This POS server needs an update before you can enable custom shortcuts.');
                } else if (statusCode === 'branch') {
                    status.text('Select a branch before enabling custom shortcuts.');
                } else {
                    status.text('Could not load shortcuts for this branch.');
                }
                retry.prop('hidden', false);
                return;
            }
            editingBranch = branch();
            renderSettings(bindings());
            $('#keyboard_shortcuts_enabled').prop('checked', enabled());
            form.find('fieldset').prop('disabled', false);
            status.empty();
        });
    }

    function renderSettings(keys) {
        var list = $('#keyboard_shortcuts_bindings').empty();
        Object.entries(actions).forEach(function ([id, action]) {
            var inputId = 'shortcut_' + id;
            var row = $('<div class="form-group row align-items-center"></div>').appendTo(list);
            $('<label class="col-sm-4 col-form-label"></label>').attr('for', inputId).text(action[0]).appendTo(row);
            var field = $('<div class="col-sm-8"></div>').appendTo(row);
            var controls = $('<div class="d-flex"></div>').appendTo(field);
            var feedbackId = inputId + '_feedback';
            $('<input class="form-control" type="text" readonly>').attr({
                id: inputId, 'data-shortcut-action': id, placeholder: 'Click and press a key combination',
                'aria-describedby': feedbackId,
                'data-search-aliases': action[0] + ' shortcut'
            }).val(keys[id] || '').appendTo(controls);
            $('<button type="button" class="btn btn-outline-secondary ml-2">Unbind</button>')
                .attr({ 'data-unbind-shortcut': inputId, 'aria-label': 'Unbind ' + action[0] }).appendTo(controls);
            $('<div class="small mt-1" role="status"></div>').attr('id', feedbackId).appendTo(field);
        });
    }

    function shortcutFeedback(input, message) {
        document.getElementById(input.id + '_feedback').textContent = message;
    }

    $(document).on('click', '#keyboard_shortcuts_retry', openSettings);
    $(document).on('focusin', '#keyboard_shortcuts_form [data-shortcut-action]', function () {
        shortcutFeedback(this, 'Press at least one modifier and a letter or number, such as Ctrl+S or Ctrl+Alt+1.');
    });
    function recordShortcut(event) {
        var input = event.target;
        if (!input.matches?.('#keyboard_shortcuts_form [data-shortcut-action]') || input.matches(':disabled') ||
            event.key === 'Tab' || event.key === 'Escape' || /^(Control|Alt|Meta|Shift|AltGraph)$/.test(event.key)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat || event.isComposing) return;
        var combo = combination(event);
        if (!combo) {
            shortcutFeedback(input, 'Use a modifier with a letter or number. Some combinations are reserved. Try Ctrl+Alt+1.');
            return;
        }
        var conflict = $('#keyboard_shortcuts_bindings input').filter(function () {
            return this !== input && this.value === combo;
        }).first();
        if (conflict.length) {
            shortcutFeedback(input, combo + ' is already assigned to ' + conflict.closest('.row').find('label').text() + '.');
            return;
        }
        input.value = combo;
        shortcutFeedback(input, combo + ' assigned. Save to apply.');
    }
    // Record before other POS keyboard handlers can consume the combination.
    window.addEventListener('keydown', recordShortcut, true);
    $(document).on('click', '#keyboard_shortcuts_reset', function () {
        renderSettings(preset());
        $('#keyboard_shortcuts_reset').focus();
    }).on('click', '[data-unbind-shortcut]', function () {
        var input = document.getElementById(this.dataset.unbindShortcut);
        input.value = '';
        input.focus();
        shortcutFeedback(input, 'Unassigned. Press a new combination, or save to leave it unassigned.');
    }).on('submit', '#keyboard_shortcuts_form', function (event) {
        event.preventDefault();
        if (!canManage() || $(this).find('fieldset').prop('disabled')) return;
        var activeBranch = branch();
        if (editingBranch !== activeBranch) { openSettings(); return; }
        var fieldset = $(this).find('fieldset').prop('disabled', true);
        var status = $('#keyboard_shortcuts_status').text('Saving…');
        var keys = {};
        $('#keyboard_shortcuts_bindings input').each(function () {
            keys[this.dataset.shortcutAction] = this.value || null;
        });
        ++request;
        PosnicPro.put({ url: 'branches/current/keyboard-shortcuts', data: JSON.stringify({
            branch_id: activeBranch, enabled: $('#keyboard_shortcuts_enabled').prop('checked'), bindings: keys
        }) }, function (response) {
            if (activeBranch !== branch()) return;
            fieldset.prop('disabled', false);
            if (response?.type !== 'success' || String(response.data?.branch_id) !== String(activeBranch)) {
                status.text(response?.message || 'Could not save the shortcuts.');
                return;
            }
            ++request;
            applyProfile(activeBranch, response.data.profile);
            status.text('Shortcuts saved.');
        }, function () {
            if (activeBranch !== branch()) return;
            fieldset.prop('disabled', false);
            status.text('Could not save the shortcuts.');
        });
    });

    PosnicPro.keyboardShortcuts = {
        canManage, enabled, openSettings,
        updateAccess: function () { $('#keyboard_shortcuts_menu').prop('hidden', !canManage()); }
    };
    document.addEventListener('keydown', capture, true);
    window.addEventListener('hashchange', function () {
        if (!loadingSettings && loadedBranch !== branch()) refresh();
        $('#keyboard_shortcuts_menu').prop('hidden', !canManage());
        labelButtons();
    });
    window.addEventListener('online', function () { if (!loadingSettings) refresh(); });
    setInterval(function () { if (!loadingSettings) refresh(); }, 30000);
    $(document).on('shown.bs.modal', '#shortcutkey', function () {
        var assigned = enabled() ? bindings() : {
            ...Object.fromEntries(Object.entries(legacy).map(([key, id]) => [id, key])),
            newSale: 'Ctrl+1', salesHistory: 'Ctrl+2', reports: 'Ctrl+3',
            purchases: 'Ctrl+5', customers: 'Ctrl+8', items: 'Ctrl+Shift+2', universalSearch: 'Ctrl+K'
        };
        var checkout = $('#keyboard_shortcuts_help_checkout').empty();
        var navigation = $('#keyboard_shortcuts_help_navigation').empty();
        Object.entries(actions).forEach(function ([id, action]) {
            if (!assigned[id]) return;
            var list = action[3] || id === 'universalSearch' ? navigation : checkout;
            $('<li class="shortcut-help-row"></li>')
                .append($('<span></span>').text(action[0]), $('<kbd></kbd>').text(assigned[id]))
                .appendTo(list);
        });
        [checkout, navigation].forEach(function (list) {
            list.closest('.shortcut-help-group').prop('hidden', !list.children().length);
        });
        $('#keyboard_shortcuts_help_settings').prop('hidden', !canManage());
    });
    $(document).on('click', '#keyboard_shortcuts_help_settings', function () {
        $('#shortcutkey').modal('hide');
    });
    renderSettings(preset());
    refresh();
    labelButtons();
});
