/*
 * Two faster ways to add items, beside the full form rather than instead of it.
 *
 * The full form asks for around forty things because an item can carry around
 * forty things. That is the right form for one carefully specified product and
 * the wrong one for entering a shop's opening catalogue, where the answer to
 * most of the forty is "leave it".
 *
 * Both pages here post to the same endpoint the full form posts to, with the
 * same field names, so an item added from either is indistinguishable from one
 * added the long way. Nothing about the existing form has been touched: shops
 * already using it keep it exactly as it is.
 *
 * What is deliberately NOT done: no barcode is invented for an item left
 * without one. The full form does not generate them either, and a catalogue
 * full of made-up codes is harder to fix than a catalogue with blanks.
 */
(function () {
    'use strict';

    /*
     * The payload the items endpoint expects.
     *
     * Mirrors what the full form sends (items.js, PosnicPro.items.item) so the
     * server sees the same shape from both. Fields left out default server
     * side: prices to 0, unit to "qty", status to regular.
     */
    function itemPayload(f) {
        return {
            name: f.name,
            selling_price: f.selling_price || 0,
            company_price: f.company_price || 0,
            mrp_price: f.mrp_price || 0,
            available_quantity: f.quantity || 0,
            barcode_id: f.barcode || '',
            sku_id: f.sku || '',
            items_purchase_date: f.purchase_date,
            items_expiry_date: f.expiry_date,
            category_id: f.category_id || '',
            category_name: f.category_name || '',
            unit: f.unit || '',
            unit_id: f.unit_id || '',
            tax_id: f.tax_id || '',
            tax_name: f.tax_name || '',
            tax: f.tax || 0,
            tax_type: f.tax_type || PosnicPro.local.get('tax_type') || 'inclusive',
            // The full form ships this checked, so an item added quickly counts
            // stock the same way as one added the long way.
            inventory: f.inventory !== false,
            // Sellable in New Sale by default (the full form ships this checked
            // too) - without it, bulk/quick items are hidden from every sale view.
            ecommerce: false,
            // Allow selling even when stock is 0 (industry-standard flexible
            // default). Stock is still tracked; the shopkeeper can restrict an
            // item later by unchecking "allow negative stock" on it.
            negative_stock: true,
            item_weight_machine_based: false,
            // Imageless items dress themselves (stable from the name).
            tile_color: (PosnicPro.autoTile && PosnicPro.autoTile(f.name).color) || '',
            tile_shape: (PosnicPro.autoTile && PosnicPro.autoTile(f.name).shape) || '',
            description: ''
        };
    }

    /*
     * Create one item.
     *
     * The endpoint answers 409 with status "exist" when an identical item is
     * already on file - same name, barcode and all three prices. That is worth
     * reporting as its own outcome rather than as a failure, because when
     * someone is entering a long list the useful message is "you already have
     * this one", not "error".
     */
    function createItem(fields, onDone) {
        var params = {
            url: 'items',
            method: 'POST',
            data: JSON.stringify(itemPayload(fields))
        };
        PosnicPro.request(params, function (response) {
            if (response && response.type === 'success') {
                onDone({ ok: true, data: response.data });
            } else {
                onDone({ ok: false, message: (response && response.message) || 'Could not save' });
            }
        }, function (xhr) {
            var message = 'Could not save';
            var duplicate = false;
            try {
                var body = JSON.parse(xhr.responseText);
                message = body.message || message;
                duplicate = xhr.status === 409;
            } catch (e) {
                // A non-JSON body means the request never reached the handler -
                // the status line is the only thing left worth reporting.
                message = 'Could not save (' + (xhr.status || 'no response') + ')';
            }
            onDone({ ok: false, duplicate: duplicate, message: message });
        });
    }

    function num(sel) {
        var v = parseFloat($(sel).val());
        return isNaN(v) ? 0 : v;
    }

    /* ------------------------------------------------------------------ *
     * Quick Item Add: one item at a time, as fast as typing allows.
     * ------------------------------------------------------------------ */

    PosnicPro.quickitems = {
        added: [],

        showDataTablePage: function () {
            PosnicPro.HideSideBarModal();
            $('.nav-link-active,.tab-pane-active,.dropdown-item').removeClass('active');
            $('.vertical-layout').removeClass('toggle-menu');
            $('.vertical-menu li a').removeClass('active');
            $('.page_loader,#osk-container').hide();
            $('.page-title-box,#quickitems').show();
            $('#v-pills-inventory-tab,#view_items_page').addClass('active');
            $('#v-pills-inventory').addClass('show active');

            PosnicPro.quickitems.loadOptions();
            PosnicPro.quickitems.bind();
            $('#qa_name').focus();
        },

        // The router calls showAdd for #/<module>/new; this page is the same
        // page either way.
        showAdd: function () {
            PosnicPro.quickitems.showDataTablePage();
        },

        bound: false,
        bind: function () {
            if (PosnicPro.quickitems.bound) return;
            PosnicPro.quickitems.bound = true;

            /*
             * Enter moves on rather than submitting from wherever it is
             * pressed. Someone entering a catalogue keeps both hands on the
             * keyboard, and reaching for the mouse once per item is the whole
             * cost being removed here.
             */
            $('#qa_name').on('keydown', function (e) {
                if (e.which === 13) {
                    e.preventDefault();
                    $('#qa_selling_price').focus();
                }
            });
            $('#qa_selling_price, #qa_quantity').on('keydown', function (e) {
                if (e.which === 13) {
                    e.preventDefault();
                    PosnicPro.quickitems.save();
                }
            });

            // Warn about a name already used, without blocking it: two items
            // can legitimately share a name at different sizes or prices.
            $('#qa_name').on('blur', function () {
                var name = $.trim($(this).val());
                if (!name) { $('#qa_name_hint').text(''); return; }
                var seen = PosnicPro.quickitems.added.filter(function (a) {
                    return a.name.toLowerCase() === name.toLowerCase();
                });
                $('#qa_name_hint').text(seen.length
                    ? 'You already added "' + name + '" in this sitting.' : '');
            });
        },

        toggleMore: function () {
            var $more = $('#qa_more');
            $more.slideToggle(120);
            $('#qa_more_toggle i').toggleClass('icon-chevron-down icon-chevron-up');
        },

        loadOptions: function () {
            loadCategories(function (categories) {
                var select = $('#qa_category'), previous = select.val();
                select.empty().append($('<option>').val('').text(PosnicPro.i18n.t('lang_no_category', 'No category')));
                categories.forEach(function (category) {
                    select.append($('<option>').val(category.id).text(category.name).data('name', category.name));
                });
                select.val(previous || '');
                if (select.val() === null) select.val('');
            }, function () { $('#qa_category').empty(); });

            if (PosnicPro.quickitems.optionsLoaded) return;
            PosnicPro.quickitems.optionsLoaded = true;

            PosnicPro.get({ url: 'setting/getUnitAjaxList', data: 'query=' }, function (r) {
                var html = '<option value="">qty</option>';
                $.each((r && r.suggestions) || [], function (i, u) {
                    html += '<option value="' + u.unit_id + '" data-value="' + u.unit_value + '">'
                        + u.unit_name + ' - ' + u.unit_value + '</option>';
                });
                $('#qa_unit').html(html);
            }, function () {});

            PosnicPro.get({ url: 'setting/getTaxAll', data: { tax_group: 'all' } }, function (r) {
                var html = '<option value="" data-t="lang_no_tax">No tax</option>';
                $.each((r && r.data) || [], function (i, t) {
                    html += '<option value="' + t.tax_id + '" data-name="' + t.tax_name + '"'
                        + ' data-value="' + t.tax_value + '">' + t.tax_name + '</option>';
                });
                $('#qa_tax').html(html);
                var def = PosnicPro.local.get('default_tax_id');
                if (def && $('#qa_tax option[value="' + def + '"]').length) $('#qa_tax').val(def);
            }, function () {});
        },

        save: function () {
            var name = $.trim($('#qa_name').val());
            if (!name) {
                PosnicPro.alert('error', PosnicPro.i18n.t('lang_an_item_needs_a_name', 'An item needs a name.'));
                $('#qa_name').focus();
                return false;
            }

            var $cat = $('#qa_category').find('option:selected');
            var $unit = $('#qa_unit').find('option:selected');
            var $tax = $('#qa_tax').find('option:selected');

            var fields = {
                name: name,
                selling_price: num('#qa_selling_price'),
                company_price: num('#qa_company_price'),
                mrp_price: num('#qa_mrp_price'),
                quantity: num('#qa_quantity'),
                barcode: $.trim($('#qa_barcode').val()),
                sku: $.trim($('#qa_sku').val()),
                category_id: $('#qa_category').val() || '',
                category_name: $cat.data('name') || '',
                unit_id: $('#qa_unit').val() || '',
                unit: $unit.data('value') || '',
                tax_id: $('#qa_tax').val() || '',
                tax_name: $tax.data('name') || '',
                tax: $tax.data('value') || 0,
                inventory: $('#qa_track_inventory').is(':checked')
            };

            $('#qa_save').prop('disabled', true);
            createItem(fields, function (result) {
                $('#qa_save').prop('disabled', false);
                if (!result.ok) {
                    PosnicPro.alert('error', result.message);
                    return;
                }
                PosnicPro.quickitems.remember(name, fields.selling_price, result.data);
                PosnicPro.quickitems.clearForm();
            });
            return false;
        },

        remember: function (name, price, data) {
            PosnicPro.quickitems.added.unshift({
                name: name,
                price: price,
                id: (data && (data.id || data._id)) || ''
            });
            var html = '';
            $.each(PosnicPro.quickitems.added, function (i, a) {
                html += '<div class="d-flex justify-content-between align-items-center py-2"'
                    + ' style="border-bottom:1px solid rgba(0,0,0,.06);">'
                    + '<span style="color:inherit;">' + $('<i>').text(a.name).html() + '</span>'
                    + '<span>' + Number(a.price || 0).toFixed(2)
                    + (a.id ? ' <a href="#/items/' + a.id + '/edit" class="ml-2">edit</a>' : '')
                    + '</span></div>';
            });
            $('#qa_recent').html(html);
            $('#qa_count').text('(' + PosnicPro.quickitems.added.length + ')');
        },

        /*
         * Clear for the next item, but keep category, unit and tax.
         *
         * A catalogue is entered in runs - twenty groceries, then ten drinks -
         * so the classification usually holds from one item to the next while
         * the name and price never do.
         */
        clearForm: function () {
            $('#qa_name, #qa_selling_price, #qa_quantity, #qa_company_price,'
                + ' #qa_mrp_price, #qa_barcode, #qa_sku').val('');
            $('#qa_name_hint').text('');
            $('#qa_name').focus();
        }
    };

    /* ------------------------------------------------------------------ *
     * Bulk Item Add: a grid that grows, and takes a paste from a spreadsheet.
     * ------------------------------------------------------------------ */

    var COLUMNS = ['name', 'selling_price', 'company_price', 'quantity', 'barcode', 'category',
        'sku', 'purchase_date', 'expiry_date'];
    // Keep the existing spreadsheet paste order for the text and number cells.
    var stockUnits = [];
    var stockUnitsBranch;

    function populateStockUnits($select) {
        var previous = $select.val();
        var quantity = stockUnits.find(function (unit) { return unit.unit_value === 'qty'; });
        $select.empty().append($('<option>').val('').attr('data-unit-code', 'qty')
            .attr('data-unit-id', quantity ? quantity.unit_id : '')
            .text(PosnicPro.i18n.t('lang_quantity', 'Quantity') + ' (qty)'));
        stockUnits.forEach(function (unit) {
            if (unit.unit_value === 'qty') return;
            $select.append($('<option>').val(unit.unit_id)
                .attr('data-unit-code', unit.unit_value).attr('data-unit-id', unit.unit_id)
                .text(unit.unit_name + ' (' + unit.unit_value + ')'));
        });
        $select.val(previous);
        if ($select.val() === null) $select.val('');
    }

    function refreshStockUnits() {
        var branch = PosnicPro.local.get('branch_id_set');
        var $selects = $('#bulk_rows .bulk-stock-unit:not(:disabled)');
        if (branch !== stockUnitsBranch) {
            stockUnitsBranch = branch;
            stockUnits = [];
            $selects.each(function () { populateStockUnits($(this)); });
        }
        function loadFailed() {
            if (branch !== PosnicPro.local.get('branch_id_set')) return;
            PosnicPro.bulkitems.status('error', PosnicPro.i18n.t(
                'lang_could_not_load_units_try_again', 'Could not load units - try again.'));
        }
        PosnicPro.get({ url: 'setting/getUnitAll' }, function (response) {
            if (branch !== PosnicPro.local.get('branch_id_set')) return;
            if (response?.type !== 'success') return loadFailed();
            stockUnits = response.data || [];
            $('#bulk_rows .bulk-stock-unit:not(:disabled)').each(function () { populateStockUnits($(this)); });
        }, loadFailed);
    }

    function loadCategories(onSuccess, onFailure) {
        var branch = PosnicPro.local.get('branch_id_set');
        PosnicPro.get({ url: 'categories/getCategoryAjaxList', data: { query: '' }, cache: false }, function (result) {
            if (branch === PosnicPro.local.get('branch_id_set') && result && Array.isArray(result.suggestions)) onSuccess(result.suggestions);
            else onFailure();
        }, onFailure);
    }

    var categorySuggestions = [];
    var categoryField;
    var newCategoryField;
    var categoryNotice = '';
    var categoryQuery = '';

    function closeCategoryPicker() {
        if (!categoryField) return;
        categoryField.closest('.bulk-category-field').find('button').attr('aria-expanded', 'false');
        var menu = $('#bulk_category_menu')[0];
        if (menu.hidePopover) menu.hidePopover();
        else menu.hidden = true;
        categoryField = null;
    }

    function renderCategoryPicker() {
        if (!categoryField) return;
        var menu = $('#bulk_category_menu').empty();
        var startsWithQuery = [];
        var containsQuery = [];
        categorySuggestions.forEach(function (category) {
            var match = category.searchName.indexOf(categoryQuery);
            if (match < 0) return;
            var option = $('<button type="button" class="bulk-category-option">').text(category.name)[0];
            (match === 0 ? startsWithQuery : containsQuery).push(option);
        });
        menu.append(startsWithQuery, containsQuery);
        if (!menu.children().length) menu.append($('<div role="status">').text(categoryNotice));
        if (canCreateCategory()) {
            menu.prepend($('<button type="button" class="bulk-category-option bulk-category-create">')
                .text(PosnicPro.i18n.t('lang_new_category', 'New category')));
        }

        var anchor = categoryField.closest('.bulk-category-field')[0].getBoundingClientRect();
        var width = Math.max(0, Math.min(384, window.innerWidth - 16));
        menu.css({ width: width, left: Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8)) });
        var popup = menu[0];
        if (popup.showPopover) {
            if (!popup.matches(':popover-open')) popup.showPopover();
        } else popup.hidden = false;
        var height = popup.getBoundingClientRect().height;
        var top = anchor.bottom + height <= window.innerHeight - 8 ? anchor.bottom : anchor.top - height;
        menu.css('top', Math.max(8, top)).scrollTop(0);
    }

    function openCategoryPicker(input, query) {
        if (categoryField && categoryField[0] !== input) closeCategoryPicker();
        categoryField = $(input);
        categoryQuery = query.trim().toLowerCase();
        categoryField.closest('.bulk-category-field').find('button').attr('aria-expanded', 'true');
        renderCategoryPicker();
    }

    function canCreateCategory() {
        return PosnicPro.aclLoaded?.() && PosnicPro.checkAccess('category', 'write');
    }

    function refreshCategoryPicker() {
        loadCategories(function (categories) {
            categorySuggestions = categories.map(function (category) {
                return { name: category.name, searchName: category.name.toLowerCase() };
            });
            categoryNotice = PosnicPro.i18n.t('lang_no_results', 'No results');
            renderCategoryPicker();
        }, function () {
            categoryNotice = PosnicPro.i18n.t('lang_bulk_category_picker_failed', 'Could not load categories.');
            renderCategoryPicker();
        });
    }

    PosnicPro.bulkitems = {
        extraShown: false,

        toggleColumns: function () {
            PosnicPro.bulkitems.extraShown = !PosnicPro.bulkitems.extraShown;
            $('.bulk-extra').toggle(PosnicPro.bulkitems.extraShown);
            $('#bulk_columns_toggle').html(PosnicPro.bulkitems.extraShown
                ? '<i class="feather icon-columns mr-2"></i>Fewer columns'
                : '<i class="feather icon-columns mr-2"></i>More columns');
        },

        showDataTablePage: function () {
            PosnicPro.HideSideBarModal();
            $('.nav-link-active,.tab-pane-active,.dropdown-item').removeClass('active');
            $('.vertical-layout').removeClass('toggle-menu');
            $('.vertical-menu li a').removeClass('active');
            $('.page_loader,#osk-container').hide();
            $('.page-title-box,#bulkitems').show();
            $('#v-pills-inventory-tab,#view_items_page').addClass('active');
            $('#v-pills-inventory').addClass('show active');

            if (!PosnicPro.bulkitems.extraShown) PosnicPro.bulkitems.toggleColumns();
            categorySuggestions = [];
            categoryNotice = PosnicPro.i18n.t('lang_loading', 'Loading…');
            closeCategoryPicker();
            newCategoryField = null;
            refreshCategoryPicker();
            refreshStockUnits();
            if (!$('#bulk_rows tr').length) PosnicPro.bulkitems.addRows(8);
            $('#bulk_rows tr:first input:first').focus();
        },

        showAdd: function () {
            PosnicPro.bulkitems.showDataTablePage();
        },

        addRows: function (n) {
            var start = $('#bulk_rows tr').length;
            var html = '';
            var now = new Date();
            var timeZone = PosnicPro.timeZone();
            var purchaseDate;
            try {
                purchaseDate = now.toLocaleDateString('sv-SE', { timeZone: timeZone || undefined });
            } catch (e) {
                purchaseDate = now.toLocaleDateString('sv-SE');
            }
            for (var i = 0; i < n; i++) {
                var r = start + i;
                var hidden = PosnicPro.bulkitems.extraShown ? '' : ' style="display:none;"';
                html += '<tr data-row="' + r + '">'
                    + '<td class="text-muted bulk-row-number">' + (r + 1) + '</td>'
                    + '<td><input type="text" class="form-control form-control-sm bulk-cell"'
                    + ' data-col="name" maxlength="100"></td>'
                    + '<td><input type="number" step="0.01" min="0" class="form-control form-control-sm bulk-cell"'
                    + ' data-col="selling_price"></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="number" step="0.01" min="0"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="company_price"></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="number" step="0.001" min="0"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="quantity"></td>'
                    + '<td class="bulk-extra"' + hidden + '><select class="form-control form-control-sm bulk-stock-unit"'
                    + ' aria-label="Stock Unit" data-t-aria-label="lang_bulk_stock_unit"></select></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="text"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="barcode" maxlength="100"></td>'
                    + '<td class="bulk-extra"' + hidden + '><div class="input-group bulk-category-field">'
                    + '<input type="text" class="form-control form-control-sm bulk-cell" data-col="category"'
                    + ' maxlength="100" aria-label="Category" data-t-aria-label="lang_newcategory_title">'
                    + '<div class="input-group-append"><button type="button" class="btn btn-sm btn-outline-secondary bulk-category-toggle"'
                    + ' aria-label="Choose category" aria-expanded="false" data-t-aria-label="lang_choose_category">'
                    + '<i class="feather icon-chevron-down" aria-hidden="true"></i></button></div></div></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="text"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="sku" maxlength="20"'
                    + ' aria-label="SKU" data-t-aria-label="lang_sku_title"'
                    + ' placeholder="Automatic" data-t-placeholder="lang_automatic"></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="date"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="purchase_date"'
                    + ' aria-label="Purchase Date" data-t-aria-label="lang_purchase_date" value="' + purchaseDate + '"></td>'
                    + '<td class="bulk-extra"' + hidden + '><input type="date"'
                    + ' class="form-control form-control-sm bulk-cell" data-col="expiry_date"'
                    + ' aria-label="Expiry Date" data-t-aria-label="lang_expiry_date"></td>'
                    + '<td class="bulk-status text-muted" style="font-size:12px;"></td>'
                    + '<td><button type="button" class="btn btn-sm btn-outline-danger bulk-remove-row"'
                    + ($('#bulk_save').prop('disabled') ? ' disabled' : '')
                    + ' aria-label="Remove this line" title="Remove this line" data-t-aria-label="lang_remove_this_line" data-t-title="lang_remove_this_line">'
                    + '<i class="feather icon-trash-2" aria-hidden="true"></i></button></td>'
                    + '</tr>';
            }
            var $rows = $(html).appendTo('#bulk_rows');
            $rows.find('.bulk-stock-unit').each(function () { populateStockUnits($(this)); });
            PosnicPro.i18n.apply?.($('#bulk_rows')[0]);
            PosnicPro.bulkitems.bind();
        },

        bound: false,
        bind: function () {
            if (PosnicPro.bulkitems.bound) return;
            PosnicPro.bulkitems.bound = true;

            $('#bulk_add_row').on('click', function () {
                PosnicPro.bulkitems.addRows(1);
                $('#bulk_rows tr:last [data-col="name"]').focus();
            });
            $('#bulk_rows').on('click', '.bulk-remove-row', function () {
                if ($('#bulk_save').prop('disabled')) return;
                var $row = $(this).closest('tr');
                if ($row.data('saved')) return;
                var index = $row.index();
                closeCategoryPicker();
                $row.remove();
                if (!$('#bulk_rows tr').length) PosnicPro.bulkitems.addRows(1);
                var $rows = $('#bulk_rows tr');
                $rows.each(function (i) {
                    this.dataset.row = i;
                    $(this).find('.bulk-row-number').text(i + 1);
                });
                $rows.eq(Math.min(index, $rows.length - 1)).find('[data-col="name"]').focus();
            });
            var menu = $('#bulk_category_menu').appendTo(document.body);
            if (menu[0].showPopover) menu.attr('popover', 'manual').prop('hidden', false);
            $('#bulk_rows').on('input', '[data-col="category"]:not([readonly])', function () {
                openCategoryPicker(this, this.value);
            }).on('keydown', '[data-col="category"]:not([readonly]), .bulk-category-toggle', function (event) {
                if (event.key !== 'ArrowDown') return;
                var input = $(this).closest('.bulk-category-field').find('[data-col="category"]')[0];
                if (!categoryField || categoryField[0] !== input) openCategoryPicker(input, input.value);
                menu.find('button').first().focus();
                event.preventDefault();
            }).on('click', '.bulk-category-toggle', function () {
                var input = $(this).closest('.bulk-category-field').find('[data-col="category"]')[0];
                if (input.readOnly) return;
                if (categoryField && categoryField[0] === input) closeCategoryPicker();
                else {
                    openCategoryPicker(input, '');
                    input.focus({ preventScroll: true });
                }
            });
            menu.on('click', 'button', function () {
                var field = categoryField;
                closeCategoryPicker();
                if ($(this).hasClass('bulk-category-create')) {
                    if (!canCreateCategory()) return;
                    newCategoryField = field;
                    PosnicPro.categories.categoryClearForm();
                    PosnicPro.categories.showAdd();
                    $('#category_name').val(field.val().trim()).focus();
                    return;
                }
                field.val(this.textContent).focus();
                if (!field.closest('tr').next().length) PosnicPro.bulkitems.addRows(1);
            }).on('keydown', 'button', function (event) {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                var next = event.key === 'ArrowDown' ? $(this).next('button') : $(this).prev('button');
                next.focus();
                event.preventDefault();
            });
            $(document).on('click.bulkCategory focusin.bulkCategory', function (event) {
                if (categoryField && !$(event.target).closest('.bulk-category-field, #bulk_category_menu').length) {
                    closeCategoryPicker();
                }
            }).on('keydown.bulkCategory', function (event) {
                if (!categoryField || event.key !== 'Escape') return;
                var field = categoryField;
                closeCategoryPicker();
                field.focus();
                event.preventDefault();
            });
            $(window).on('hashchange.bulkCategory resize.bulkCategory scroll.bulkCategory', closeCategoryPicker);
            $('#bulk_table').closest('.table-responsive').on('scroll', closeCategoryPicker);

            /*
             * The grid grows as it fills, so nobody has to decide up front how
             * many rows they need. Typing in the last row adds another.
             */
            $('#bulk_rows').on('input', '.bulk-cell', function () {
                var $row = $(this).closest('tr');
                if (!$row.next('tr').length && $.trim($(this).val()) !== '') {
                    PosnicPro.bulkitems.addRows(1);
                }
            });

            /*
             * Paste a block from a spreadsheet.
             *
             * Most shops already have their list somewhere - a supplier's sheet,
             * a stocktake - and retyping it is the actual work. Excel puts tabs
             * between cells and newlines between rows on the clipboard, so a
             * block can be laid straight into the grid from wherever the cursor
             * is, growing rows to fit.
             */
            $('#bulk_rows').on('paste', '.bulk-cell', function (e) {
                var text = (e.originalEvent || e).clipboardData.getData('text/plain');
                if (text.indexOf('\t') === -1 && text.indexOf('\n') === -1) return;
                e.preventDefault();

                var rows = text.replace(/\r/g, '').split('\n').filter(function (l) {
                    return $.trim(l) !== '';
                });
                var startRow = $(this).closest('tr').index();
                var startCol = COLUMNS.indexOf($(this).data('col'));

                var needed = startRow + rows.length - $('#bulk_rows tr').length;
                if (needed > 0) PosnicPro.bulkitems.addRows(needed);

                var landedInHidden = false;
                $.each(rows, function (r, line) {
                    var cells = line.split('\t');
                    var $tr = $('#bulk_rows tr').eq(startRow + r);
                    if ($tr.data('saved')) return;
                    $.each(cells, function (c, value) {
                        var col = COLUMNS[startCol + c];
                        if (!col) return;
                        var $cell = $tr.find('[data-col="' + col + '"]');
                        // Always written, so a paste over existing rows
                        // replaces them rather than leaving stale values
                        // behind; only a real value is worth opening a column
                        // for.
                        $cell.val($.trim(value));
                        if ($.trim(value) && $cell.closest('td').hasClass('bulk-extra')) {
                            landedInHidden = true;
                        }
                    });
                });

                /*
                 * A paste wider than the visible grid opens the rest of it.
                 *
                 * Silently filling a column nobody can see would mean saving
                 * data the person pasting never got to check - and if it were
                 * wrong, they would have no way of knowing where it came from.
                 */
                if (landedInHidden && !PosnicPro.bulkitems.extraShown) {
                    PosnicPro.bulkitems.toggleColumns();
                }
                PosnicPro.bulkitems.status('info',
                    'Pasted ' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + '. Check them, then Save all.');
            });
        },

        status: function (kind, message) {
            var colour = { info: '#0c5460', error: '#721c24', success: '#155724' }[kind] || '#0c5460';
            var background = { info: '#d1ecf1', error: '#f8d7da', success: '#d4edda' }[kind] || '#d1ecf1';
            $('#bulk_status').html('<div style="padding:10px 14px;border-radius:6px;margin-bottom:12px;'
                + 'background:' + background + ';color:' + colour + ';">' + message + '</div>');
        },

        rowFields: function ($tr) {
            var f = {};
            $tr.find('.bulk-cell').each(function () {
                f[$(this).data('col')] = $.trim($(this).val());
            });
            var $unit = $tr.find('.bulk-stock-unit option:selected');
            f.unit = $unit.attr('data-unit-code') || 'qty';
            f.unit_id = $unit.attr('data-unit-id') || '';
            return f;
        },

        /*
         * Save every row that has a name.
         *
         * One at a time rather than all at once: fifty parallel writes would
         * race each other for the duplicate check, and the point of the status
         * column is that a failure names the row it belongs to. Rows that
         * succeed are locked so a second press cannot enter them twice.
         */
        saveAll: function () {
            if ($('#bulk_save').prop('disabled')) return;
            var pending = [];
            $('#bulk_rows tr').each(function () {
                var $tr = $(this);
                if ($tr.data('saved')) return;
                var f = PosnicPro.bulkitems.rowFields($tr);
                if (f.name) pending.push({ $tr: $tr, fields: f });
            });

            if (!pending.length) {
                PosnicPro.bulkitems.status('error', 'Nothing to save - every row with a name is already in.');
                return;
            }

            $('#bulk_save, #bulk_clear').prop('disabled', true);
            closeCategoryPicker();
            $('#bulk_rows .bulk-remove-row').prop('disabled', true);
            PosnicPro.bulkitems.status('info', 'Saving ' + pending.length + ' items...');

            var branch = PosnicPro.local.get('branch_id_set');
            var categoryIndex = new Map();
            var saved = 0, failed = 0;
            function finish() {
                $('#bulk_save, #bulk_clear').prop('disabled', false);
                $('#bulk_rows tr').each(function () {
                    $(this).find('.bulk-remove-row').prop('disabled', Boolean($(this).data('saved')));
                });
            }
            function next(i) {
                if (branch !== PosnicPro.local.get('branch_id_set')) {
                    finish();
                    PosnicPro.bulkitems.status('error', PosnicPro.i18n.t('lang_bulk_branch_changed', 'The branch changed during Bulk Add. Review the grid before saving again.'));
                    return;
                }
                if (i >= pending.length) {
                    finish();
                    PosnicPro.bulkitems.status(failed ? 'error' : 'success',
                        saved + ' saved' + (failed ? ', ' + failed + ' need attention - see the Status column' : '') + '.');
                    return;
                }
                var row = pending[i];
                row.$tr.find('.bulk-status').text('saving...').css('color', '#6c757d');

                var categoryName = row.fields.category;
                var category = categoryIndex.get(categoryName.toLowerCase());
                if (categoryName && !category) {
                    failed++;
                    row.$tr.find('.bulk-status')
                        .text('no category "' + row.fields.category + '"')
                        .css('color', '#856404');
                    next(i + 1);
                    return;
                }

                createItem({
                    name: row.fields.name,
                    selling_price: parseFloat(row.fields.selling_price) || 0,
                    company_price: parseFloat(row.fields.company_price) || 0,
                    quantity: parseFloat(row.fields.quantity) || 0,
                    unit: row.fields.unit,
                    unit_id: row.fields.unit_id,
                    barcode: row.fields.barcode || '',
                    sku: row.fields.sku,
                    purchase_date: row.fields.purchase_date,
                    expiry_date: row.fields.expiry_date,
                    category_id: category ? category.id : '',
                    category_name: category ? category.name : '',
                    inventory: true
                }, function (result) {
                    if (result.ok) {
                        saved++;
                        row.$tr.data('saved', true);
                        if (result.data?.itemid != null) {
                            row.$tr.find('[data-col="sku"]').val(result.data.itemid);
                        }
                        row.$tr.find('.bulk-cell').prop('readonly', true).css('background', '#f6f6f6');
                        row.$tr.find('.bulk-category-toggle').prop('disabled', true);
                        row.$tr.find('.bulk-stock-unit').prop('disabled', true);
                        row.$tr.find('.bulk-status').text('saved').css('color', '#155724');
                    } else {
                        failed++;
                        row.$tr.find('.bulk-status')
                            .text(result.duplicate ? 'already exists' : result.message)
                            .css('color', result.duplicate ? '#856404' : '#721c24');
                    }
                    next(i + 1);
                });
            }
            if (!pending.some(function (row) { return row.fields.category; })) {
                next(0);
                return;
            }
            loadCategories(function (categories) {
                categories.forEach(function (category) {
                    categoryIndex.set(category.name.trim().toLowerCase(), category);
                });
                next(0);
            }, function () {
                finish();
                PosnicPro.bulkitems.status('error', PosnicPro.i18n.t('lang_bulk_category_load_failed', 'Could not load categories. Try Save all again.'));
            });
        },

        categoryCreated: function (name) {
            var field = newCategoryField;
            newCategoryField = null;
            refreshCategoryPicker();
            if (field && field[0].isConnected && !field.prop('readonly')) {
                field.val(name).trigger('input');
                closeCategoryPicker();
                field.focus();
            }
        },

        clear: function () {
            if ($('#bulk_save').prop('disabled')) return;
            closeCategoryPicker();
            newCategoryField = null;
            $('#bulk_rows').empty();
            PosnicPro.bulkitems.addRows(8);
            $('#bulk_rows tr:first input:first').focus();
            PosnicPro.bulkitems.status('info', 'Grid cleared.');
        }
    };

    /*
     * The same create flow as this page, as a popup - the sale and purchase
     * searches open it when a typed name matches nothing. Name and price
     * now, everything else later on the Items page.
     */
    PosnicPro.quickitems.popup = function (name, onCreated) {
        if (!$('#quick_item_modal').length) {
            $('body').append(
                '<div class="modal fade" id="quick_item_modal" tabindex="-1" role="dialog" aria-hidden="true">' +
                '<div class="modal-dialog modal-dialog-centered modal-sm" role="document"><div class="modal-content">' +
                '<div class="modal-header py-2"><h5 class="modal-title"><lang class="lang_new_item">New item</lang></h5>' +
                '<button type="button" class="close" data-dismiss="modal">&times;</button></div>' +
                '<div class="modal-body">' +
                '<label class="mb-0 small text-muted" for="quick_item_name"><lang class="lang_name_title">Name</lang></label>' +
                '<input type="text" class="form-control mb-2" id="quick_item_name" maxlength="100" autocomplete="off">' +
                '<label class="mb-0 small text-muted" for="quick_item_price"><lang class="lang_selling_price_2">Selling price</lang></label>' +
                '<input type="number" min="0" step="any" class="form-control mb-2 text-right" id="quick_item_price" placeholder="0.00" autocomplete="off">' +
                '<label class="mb-0 small text-muted" for="quick_item_qty"><lang class="lang_stock_on_hand">Stock on hand</lang></label>' +
                '<input type="number" min="0" step="any" class="form-control text-right" id="quick_item_qty" placeholder="0" autocomplete="off">' +
                '<small class="text-muted d-block mt-2"><lang class="lang_saved_to_your_items_add_details_anytime_fr">Saved to your items - add details anytime from the Items page.</lang></small>' +
                '</div>' +
                '<div class="modal-footer py-2">' +
                '<button type="button" class="btn btn-secondary-rgba" data-dismiss="modal"><lang class="lang_cancel_title">Cancel</lang></button>' +
                '<button type="button" class="btn btn-primary" id="quick_item_save"><lang class="lang_save_item">Save item</lang></button>' +
                '</div></div></div></div>');
            $('#quick_item_price,#quick_item_qty').on('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); $('#quick_item_save').click(); }
            });
            $('#quick_item_save').on('click', function () { PosnicPro.quickitems._popupSave(); });
        }
        PosnicPro.quickitems._onCreated = onCreated || null;
        $('#quick_item_name').val(name || '');
        $('#quick_item_price,#quick_item_qty').val('');
        $('#quick_item_modal').modal('show');
        setTimeout(function () { $(name ? '#quick_item_price' : '#quick_item_name').focus(); }, 400);
    };

    PosnicPro.quickitems._popupSave = function () {
        var name = $.trim($('#quick_item_name').val());
        if (!name) { $('#quick_item_name').focus(); return; }
        var price = parseFloat($('#quick_item_price').val());
        var qty = parseFloat($('#quick_item_qty').val());
        // The sale page caches the shop default tax for quick sales - a new
        // item born at the till inherits it when available.
        var t = (PosnicPro.sales && PosnicPro.sales.quickSale && PosnicPro.sales.quickSale._tax) || null;
        $('#quick_item_save').prop('disabled', true);
        createItem({
            name: name,
            selling_price: isNaN(price) ? 0 : price,
            mrp_price: isNaN(price) ? 0 : price,
            quantity: isNaN(qty) ? 0 : qty,
            tax_id: (t && t.id) || '',
            tax_name: (t && t.name) || '',
            tax: (t && t.value) || 0,
            inventory: true
        }, function (result) {
            $('#quick_item_save').prop('disabled', false);
            if (!result.ok) {
                PosnicPro.alert(result.duplicate ? 'warning' : 'error', result.message);
                return;
            }
            $('#quick_item_modal').modal('hide');
            PosnicPro.alert('success', PosnicPro.i18n.t('lang_item_saved', 'Item saved'));
            var id = (result.data && (result.data.id || result.data._id)) || '';
            var cb = PosnicPro.quickitems._onCreated;
            PosnicPro.quickitems._onCreated = null;
            if (cb) {
                cb(id, {
                    name: name,
                    selling_price: isNaN(price) ? 0 : price,
                    quantity: isNaN(qty) ? 0 : qty
                });
            }
        });
    };
}());
