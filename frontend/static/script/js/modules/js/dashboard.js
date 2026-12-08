PosnicPro.dashboard = {
    showDataTablePage: function () {
        if (!PosnicPro.aclLoaded()) return;
        if (PosnicPro.isCashier() || PosnicPro.userACL.dashboard?.read === false) {
            PosnicPro.redirectPage();
            return;
        }
        PosnicPro.HideSideBarModal();
        $('.nav-link-active,.tab-pane-active,.dropdown-item').removeClass('active');
        $(".vertical-layout").removeClass("toggle-menu");
        $(".vertical-menu li a").removeClass("active");
        $("#dashboardModule a").addClass('active');
        $('.page_loader,#osk-container').hide();
        $('.page-title-box,#dashboard').show();
        $('.fc-today-button').click();
        $('.dashboard_highlight').addClass('active');
        $('.fc-time').hide();
        $('#v-pills-dashboard-tab').addClass('active');
        $('#v-pills-dashboard').addClass('show active');
        $('.dashboard_img_menu').hide();
        $('#image_sidebar_dashboard').show();
        if (PosnicPro.local.get('hourAlertregister') === 'false' && PosnicPro.local.get('RegisterId') !== '') {
            PosnicPro.registers.registerCheckTime();
        }
        PosnicPro.local.set('hourAlertregister', 'true');

    },
    toggleFullScreen: function () {
        $('.add_new_tooltip').tooltip("hide");
        if ((document.fullScreenElement && document.fullScreenElement !== null) ||
                (!document.mozFullScreen && !document.webkitIsFullScreen)) {
            if (document.documentElement.requestFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenminmise.svg');
                document.documentElement.requestFullScreen();
            } else if (document.documentElement.mozRequestFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenminmise.svg');
                document.documentElement.mozRequestFullScreen();
            } else if (document.documentElement.msRequestFullscreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenminmise.svg');
                document.documentElement.msRequestFullscreen();
            } else if (document.documentElement.webkitRequestFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenminmise.svg');
                document.documentElement.webkitRequestFullScreen(Element.ALLOW_KEYBOARD_INPUT);
            }
        } else {
            if (document.cancelFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenmaximise.svg');
                document.cancelFullScreen();
            } else if (document.mozCancelFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenmaximise.svg');
                document.mozCancelFullScreen();
            } else if (document.msExitFullscreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenmaximise.svg');
                document.msExitFullscreen();
            } else if (document.webkitCancelFullScreen) {
                jQuery('#fullscreen').attr('src', 'static/images/svg-icon/fullscreenmaximise.svg');
                document.webkitCancelFullScreen();
            }
        }

    },

    datePicker: function () {
        var listItem, applyClicked = false;
        var start = moment().startOf('month').startOf('day');
        var end = moment().endOf('day');
        var label = 'This Month';
        $('.daterange-timepicker span').html('<span>' + label + '</span>&nbsp;&nbsp;<span data-toggle="tooltip" data-placement="top" data-original-title="' + start.format('YYYY/MM/DD h:mm A') + ' - ' + end.format('YYYY/MM/DD h:mm A') + '"><i class="feather icon-help-circle setfeather_font"></i></span>');
        $('.daterange-timepicker').val(start.format('YYYY/MM/DD h:mm A') + ' - ' + end.format('YYYY/MM/DD h:mm A'));
        $('.daterange-timepicker').daterangepicker({
            showDropdowns: true,
            alwaysShowCalendars: true,
            autoApply: false,
            autoUpdateInput: false,
            autoclose: false,
            timePicker: true,
            applyButtonClasses: "btn-success datePickerApplyClasses",
            locale: {
                "format": 'YYYY/MM/DD h:mm A',
                "applyLabel": "Choose",
                "cancelLabel": "Close",
                "customRangeLabel": "Custom"
            },
            startDate: moment().startOf('month').startOf('day'),
            endDate: moment().endOf('day'),
            maxDate: moment().endOf('day'),
            ranges: {
                'Today': [moment().startOf('day'), moment().endOf('day')],
                'Yesterday': [moment().subtract(1, 'days').startOf('day'), moment().subtract(1, 'days').endOf('day')],
                'Last 7 Days': [moment().subtract(6, 'days').startOf('day'), moment().endOf('day')],
                'Last 90 Days': [moment().subtract(89, 'days').startOf('day'), moment().endOf('day')],
                'This Month': [moment().startOf('month').startOf('day'), moment().endOf('month').endOf('day')],
                'Last Month': [moment().subtract(1, 'month').startOf('month').startOf('day'), moment().subtract(1, 'month').endOf('month').endOf('day')],
                'Last Year': [moment().subtract(1, 'year').add(1, 'day').startOf('day'), moment().endOf('day')],
                'Last 3 years': [moment().subtract(3, 'years').add(1, 'day').startOf('day'), moment().endOf('day')]

            },
            opens: 'right'
        });

        $('.daterange-timepicker').on('apply.daterangepicker', function (ev, picker) {
            if (listItem !== "Custom" && !applyClicked) {
                picker.show();
                applyClicked = false;
            } else {
                picker.hide();
                applyClicked = false;
                $('.daterange-timepicker span').html('<span>' + $('.ranges ul li.active').data('range-key') + '</span>&nbsp;&nbsp;<span data-toggle="tooltip" data-placement="bottom" data-original-title="' + picker.startDate.format('YYYY/MM/DD h:mm A') + ' - ' + picker.endDate.format('YYYY/MM/DD h:mm A') + '"><i class="feather icon-help-circle setfeather_font"></i></span>');
                $('.daterange-timepicker').val(picker.startDate.format('YYYY/MM/DD h:mm A') + ' - ' + picker.endDate.format('YYYY/MM/DD h:mm A'));
            }

        });

        $(".datePickerApplyClasses").click(function () {
            applyClicked = true;
        });

        // daterangepicker All Time
        let listAllItem, applyAllClicked = false;
        let startAll = moment().subtract(10, 'years').startOf('month').startOf('day');
        let endAll = moment().endOf('day');
        let labelAll = 'All Time';
        $(".show-calendar").removeClass("gst_calender");
        $('.daterange-timepicker-all:not(.report-period) span').html('<span>' + labelAll + '</span>&nbsp;&nbsp;<span data-toggle="tooltip" data-placement="top" data-original-title="' + startAll.format('YYYY/MM/DD h:mm A') + ' - ' + endAll.format('YYYY/MM/DD h:mm A') + '"><i class="feather icon-help-circle setfeather_font"></i></span>');
        $('.daterange-timepicker-all:not(.report-period)').val(startAll.format('YYYY/MM/DD h:mm A') + ' - ' + endAll.format('YYYY/MM/DD h:mm A'));
        $('.daterange-timepicker-all:not(.report-period)').daterangepicker({
            showDropdowns: true,
            alwaysShowCalendars: true,
            autoApply: false,
            autoUpdateInput: false,
            autoclose: false,
            timePicker: true,
            applyButtonClasses: "btn-success allTimedatePickerApplyClasses",
            locale: {
                "format": 'YYYY/MM/DD h:mm A',
                "applyLabel": "Choose",
                "cancelLabel": "Close",
                "customRangeLabel": "Custom"
            },
            startDate: startAll,
            endDate: endAll,
            maxDate: endAll,
            ranges: {
                'All Time': [moment().subtract(10, 'years').startOf('month').startOf('day'), moment().endOf('day')],
                'Today': [moment().startOf('day'), moment().endOf('day')],
                'Yesterday': [moment().subtract(1, 'days').startOf('day'), moment().subtract(1, 'days').endOf('day')],
                'Last 7 Days': [moment().subtract(6, 'days').startOf('day'), moment().endOf('day')],
                'Last 90 Days': [moment().subtract(89, 'days').startOf('day'), moment().endOf('day')],
                'This Month': [moment().startOf('month').startOf('day'), moment().endOf('month').endOf('day')],
                'Last Month': [moment().subtract(1, 'month').startOf('month').startOf('day'), moment().subtract(1, 'month').endOf('month').endOf('day')],
                'Last Year': [moment().subtract(1, 'year').add(1, 'day').startOf('day'), moment().endOf('day')],
                'Last 3 years': [moment().subtract(3, 'years').add(1, 'day').startOf('day'), moment().endOf('day')]

            },
            opens: 'right'
        });

        $('.daterange-timepicker-all:not(.report-period)').on('apply.daterangepicker', function (ev, pickerAll) {
            if (listAllItem !== "Custom" && !applyAllClicked) {
                pickerAll.show();
                applyAllClicked = false;
            } else {
                pickerAll.hide();
                applyAllClicked = false;
                $('.daterange-timepicker-all:not(.report-period) span').html('<span>' + $('.ranges ul li.active').data('range-key') + '</span>&nbsp;&nbsp;<span data-toggle="tooltip" data-placement="bottom" data-original-title="' + pickerAll.startDate.format('YYYY/MM/DD h:mm A') + ' - ' + pickerAll.endDate.format('YYYY/MM/DD h:mm A') + '"><i class="feather icon-help-circle setfeather_font"></i></span>');
                $('.daterange-timepicker-all:not(.report-period)').val(pickerAll.startDate.format('YYYY/MM/DD h:mm A') + ' - ' + pickerAll.endDate.format('YYYY/MM/DD h:mm A'));
            }

        });

        $(".allTimedatePickerApplyClasses").click(function () {
            applyAllClicked = true;
        });

        $('.report-period').each(function () {
            var period = $(this);
            if (period.data('daterangepicker')) return;
            var start = moment().startOf('day'), end = moment().endOf('day');
            var ranges = {
                'Today':[start,end],
                'Yesterday':[start.clone().subtract(1,'day'),end.clone().subtract(1,'day')],
                'Last 7 Days':[start.clone().subtract(6,'days'),end],
                'Last 90 Days':[start.clone().subtract(89,'days'),end],
                'This Month':[start.clone().startOf('month'),end],
                'Last Month':[start.clone().subtract(1,'month').startOf('month'),end.clone().subtract(1,'month').endOf('month')],
                'This Year':[start.clone().startOf('year'),end],
                'Last Year':[start.clone().subtract(1,'year').add(1,'day'),end],
                'Last 3 years':[start.clone().subtract(3,'years').add(1,'day'),end],
                'All Time':[moment('1970-01-01').startOf('day'),end]
            };
            period.daterangepicker({startDate:start,endDate:end,maxDate:end,showDropdowns:true,
                timePicker:true,autoUpdateInput:false,opens:'right',ranges:ranges,
                locale:{format:'YYYY/MM/DD h:mm A',customRangeLabel:'Custom range'}});
            function paint(label, picker) {
                var interval = picker.startDate.format('YYYY/MM/DD h:mm A')+' - '+picker.endDate.format('YYYY/MM/DD h:mm A');
                var caption = label === 'Custom range' ? interval : label;
                period.val(interval).data('reportPeriod',caption);
                period.children('span').empty().append($('<span>').text(caption),
                    $('<span data-toggle="tooltip">').attr('data-original-title',interval));
                period.triggerHandler('reportPeriodChanged');
            }
            var picker = period.data('daterangepicker');
            period.on('apply.daterangepicker',function(e,p) { paint(p.chosenLabel || 'Custom range',p); });
            period.on('reportClear',function() {
                picker.setStartDate(ranges['All Time'][0]); picker.setEndDate(ranges['All Time'][1]);
                picker.chosenLabel = 'All Time';
                period.trigger('apply.daterangepicker',[picker]);
            });
            paint('Today',picker);
        });

    },

    /*
     * REMOVED 2026-08-21: getDashboardTotalAmounts and smallChartsData -
     * 147 lines that could not run (defined, never called, wrote to ids the
     * markup no longer had).
     *
     * REMOVED 2026-08-21: getDashboardCurrentWish. The dashboard no longer
     * rendered the greeting or quote. The server endpoint remains available.
     *
     * REMOVED 2026-08-26, owner order "delete all chart related code":
     * getDashboardSalesPaymentModeData (the apex donut - its
     * #apex-circle-chart container was already gone from the markup),
     * getDashboardSalesPurchase and salesPurchaseGraphData (the amCharts
     * sales/purchase bars - no caller anywhere). The SERVER endpoints
     * dashboard/getDashboardPaymentModeData, dashboard/getDashboardSalesPurchase
     * and dashboard/getDashboardTotalAmounts stay: routed, modelled and
     * tested, and this repo is not the only possible caller.
     */

    getDashboardTopPerformers: function (filter) {
        var params = {
            url: 'dashboard/getDashboardTopPerformers',
            data: {
                filter: filter
            },
        };

        PosnicPro.get(params, function (response) {
            if (response.type === 'success') {
                var data = response.data;
                $('#top_performer_name,#top_performer_email,#top_performer_designation').html('');
                $('#top_performer_sales_amount,#top_performer_sales_count').html('0');
                $('#top_performer_name').html(data.user_name);
                $('#top_performer_email').html(data.email);
                $('#top_performer_designation').html(data.user_type);
                $('#top_performer_sales_count').html(data.sales_count);
                $('#top_performer_sales_amount').number(data.sales_amount, 2);
            } else {
                PosnicPro.alert(response.type, response.message);
            }
        }, function (xhr) {
            var response = jQuery.parseJSON(xhr.responseText);
            PosnicPro.alert(response.type, response.message);
        });
    },

    getDashboardExpiredProducts: function (filter) {
        var params = {
            url: 'dashboard/getDashboardExpiredProducts',
            data: {
                filter: filter
            },
        };

        PosnicPro.get(params, function (response) {
            if (response.type === 'success') {
                var data = response.data.expired_stock_items;
                $("#expired_stock_table").children('tbody').text('');
                if (Array.isArray(data) && data.length) {
                    var html = "";
                    for (var b = 0; b < data.length; b++)
                    {
                        html = html + "<tr>";

                        html = html + "<td width='5%'>" + (b + 1) + "</td>";
                        html = html + "<td width='65%'>" + data[b]['item_name'] + "</td>";
                        html = html + "<td width='65%'>" + data[b]['quantity'] + "</td>";
                        html = html + "<td width='10%'>" + data[b]['expiry_date'] + "</td>";

                        html = html + "</tr>";
                        $('.Expireditem').show();
                    }
                    $("#expired_stock_table tbody").append(html);
                } else {
                    /* Same collapse as Best Selling above, for the same
                       reason: only the words differed. */
                    $("#expired_stock_table tbody")
                        .text(PosnicPro.i18n.t('lang_empty_product_details', 'Your product details are empty'))
                        .css({"color": "#2554C7", "column-span": "4"});
                    $('.Expireditem').css('display', 'none');
                }
                $('span.number').number(true, 2);
            } else {
                PosnicPro.alert(response.type, response.message);
            }
        }, function (xhr) {
            var response = jQuery.parseJSON(xhr.responseText);
            PosnicPro.alert(response.type, response.message);
        });
    },

    // Currency comes from the shop's own setting, never a hard-coded symbol -
    // an INR shop must never see a dollar sign, least of all if the API fails.
    money: function (v) {
        var cur = PosnicPro.local.get('currencySign') || '';
        return cur + ' ' + (Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    periodLabel: function (filter) {
        return { day: PosnicPro.i18n.t('lang_this_day', 'Today'), week: PosnicPro.i18n.t('lang_this_week', 'This Week'), month: PosnicPro.i18n.t('lang_this_month', 'This Month'), year: PosnicPro.i18n.t('lang_year', 'This Year') }[filter] || PosnicPro.i18n.t('lang_this_day', 'Today');
    },

    refreshOverview: function () {
        if (PosnicPro.dashboard._overviewLoading) return;
        PosnicPro.dashboard.loadOverview(PosnicPro.dashboard._overviewFilter || 'day');
    },

    loadOverview: function (filter) {
        var dashboard = PosnicPro.dashboard;
        filter = filter || 'day';
        dashboard._overviewFilter = filter;
        var request = dashboard._overviewRequest = (dashboard._overviewRequest || 0) + 1;
        var branch = PosnicPro.local.get('branch_id_set');
        dashboard._overviewLoading = true;
        $('#dashboard_refresh').prop('disabled', true).attr('aria-busy', 'true');
        $('#dashboard_refresh_status').text(PosnicPro.i18n.t('lang_refreshing', 'Refreshing…'));
        function current() {
            return request === dashboard._overviewRequest && branch === PosnicPro.local.get('branch_id_set');
        }
        function finish(ok) {
            if (request !== dashboard._overviewRequest) return;
            dashboard._overviewLoading = false;
            $('#dashboard_refresh').prop('disabled', false).attr('aria-busy', 'false');
            $('#dashboard_refresh_status').text(ok
                ? PosnicPro.i18n.t('lang_refreshed', 'Refreshed') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : PosnicPro.i18n.t('lang_refresh_failed', 'Refresh failed'));
        }
        dashboard.clearCharts();
        dashboard._bestSellers = [];
        dashboard._profit = null;
        $('#dashboard_best_metric').prop('disabled', true);
        $('#dashboard_best_share').prop('hidden', true);
        $('[data-dashboard-metric]').text('—');
        $('#dashboard_sales_reconciliation,#dashboard_profit_expense_exclusion,#dashboard_profit_cost_warning').prop('hidden', true);
        $('#dashboard_profit_cost_issues').empty().prop('hidden', true);
        $('#dashboard_best_empty,#dashboard_profit_empty,#dashboard_sales_empty,#dashboard_net_empty,#dashboard_net_gap_note,#profit_cashflow_note').prop('hidden', true);

        PosnicPro.get({ url: 'dashboard/getOverview', data: { filter: filter } }, function (response) {
            if (!current()) { finish(false); return; }
            /* crash-hunt probe gate: skippable render */
            if (window.__posnicSkip === 'overview' || window.__posnicSkip === 'all') { finish(false); return; }
            if (response.type !== 'success' || !response.data) {
                finish(false);
                return;
            }
            var d = response.data;
            dashboard._bestSellers = d.topItems || [];
            dashboard._profit = d.profit;
            dashboard.renderMetrics(d.kpis, d.profit, d.totals);
            dashboard.renderBestSellers();
            if (d.kpis) dashboard.renderTrends(d.profit);
            finish(true);
            if (d.kpis) dashboard.renderProfit();
        }, function () {
            if (!current()) { finish(false); return; }
            finish(false);
        });
    },

    clearCharts: function () {
        (this._charts || []).forEach(function (chart) {
            var canvas = chart.canvas;
            chart.destroy();
            canvas.hidden = true;
        });
        this._charts = [];
        if (this._chartObserver) {
            this._chartObserver.disconnect();
            this._chartObserver = null;
        }
    },

    drawChart: function (id, type, labels, datasets, options, description, plugins = []) {
        var canvas = document.getElementById(id);
        if (!canvas || !window.Chart) return;
        this._charts = (this._charts || []).filter(function (chart) {
            if (chart.canvas !== canvas) return true;
            chart.destroy();
            return false;
        });
        canvas.hidden = false;
        if (canvas.parentElement) canvas.parentElement.hidden = false;
        canvas.setAttribute('aria-label', description);
        var color = getComputedStyle(canvas).color;
        var chart = new window.Chart(canvas, {
            type: type,
            data: { labels: labels, datasets: datasets },
            plugins: plugins,
            options: Object.assign({
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                color: color,
                scale: { ticks: { color: color } }
            }, options)
        });
        this._charts.push(chart);
        if (!this._chartObserver) {
            var dashboard = this;
            // The router replaces the dashboard markup when the operator leaves.
            this._chartObserver = new MutationObserver(function () {
                if (!canvas.isConnected) dashboard.clearCharts();
            });
            this._chartObserver.observe(document.body, { childList: true, subtree: true });
        }
    },

    moneyAxis: function () {
        var currency = PosnicPro.local.get('currencySign') || '';
        var compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 });
        return {
            beginAtZero: true,
            title: { display: !!currency, text: currency },
            ticks: {
                maxTicksLimit: 6,
                callback: function (value) { return compact.format(value); }
            }
        };
    },

    lineOptions: function (showLegend) {
        var money = this.money;
        var grid = { color: 'rgba(128, 145, 165, 0.22)' };
        var moneyAxis = this.moneyAxis();
        moneyAxis.grid = grid;
        return {
            interaction: { mode: 'index', intersect: false },
            scales: {
                x: { grid: grid, ticks: { maxRotation: 0, maxTicksLimit: 8 } },
                y: moneyAxis
            },
            elements: {
                line: { cubicInterpolationMode: 'monotone', borderWidth: 2.5 },
                point: {
                    radius: function (point) {
                        var values = point.dataset?.data;
                        var index = point.dataIndex;
                        return values?.[index] != null && values[index - 1] == null && values[index + 1] == null ? 3 : 0;
                    },
                    hoverRadius: 4
                }
            },
            plugins: {
                legend: {
                    display: showLegend,
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        sort: function (a, b) { return a.datasetIndex - b.datasetIndex; }
                    }
                },
                tooltip: { callbacks: { label: function (item) {
                    return item.dataset.label + ': ' + money(item.raw);
                } } }
            }
        };
    },

    renderMetrics: function (totals, profit, summary) {
        if (!totals) return;
        var money = this.money;
        var t = PosnicPro.i18n.t;
        var reliable = profit && profit.cost_reliable;
        var unavailable = t('lang_about_unavailable', 'Unavailable');
        var amount = function (value) { return value == null ? unavailable : money(value); };
        var values = {
            sales: money(totals.total_sales),
            net: reliable ? amount(profit.net_profit) : unavailable,
            gross: reliable ? amount(profit.gross_profit) : unavailable,
            net_sales: amount(profit?.net_sales),
            sales_tax: amount(profit?.sales_tax),
            cogs: amount(profit?.cogs),
            expenses: money(totals.total_expenses),
            transactions: Number(profit?.sales_count ?? summary?.sales_count ?? 0).toLocaleString(),
            cash: money(totals.total_cash),
            card: money(totals.total_card),
            upi: money(totals.total_upi),
            purchase: money(totals.total_purchase),
            tax: amount(totals.total_tax)
        };
        $('[data-dashboard-metric]').each(function () {
            $(this).text(values[this.dataset.dashboardMetric]);
        });
        $('#dashboard_sales_reconciliation').prop('hidden', profit?.net_sales == null);
        $('#dashboard_profit_expense_exclusion').prop('hidden', profit?.pl_includes_cashbook !== false);
        $('#profit_cashflow_note').prop('hidden', profit?.cost_reliable !== false);
        var warning = $('#dashboard_profit_cost_warning').prop('hidden', profit?.cost_reliable !== false);
        if (profit?.cost_reliable === false) {
            var count = profit.cost_missing_sales || 0;
            warning.text(count
                ? t('lang_dashboard_missing_cost_count', 'Sales with missing or invalid recorded costs ({count}).').replace('{count}', count)
                : t('lang_dashboard_excess_cost', 'Recorded costs exceed sales for this period.'));
        }
        var issues = $('#dashboard_profit_cost_issues').empty();
        if (PosnicPro.checkAccess?.('sales', 'read')) {
            (profit?.cost_issues || []).forEach(function (sale) {
                if (!/^[a-f0-9]{24}$/i.test(sale._id)) return;
                issues.append($('<li>').append($('<a>')
                    .attr('href', '#/sales/' + sale._id).text(sale.sales_id || sale._id)));
            });
        }
        issues.prop('hidden', !issues.children().length);
        var hasNetGaps = profit?.trend?.some(function (point) { return point.net === null; });
        $('#dashboard_net_gap_note').prop('hidden', !hasNetGaps).text(t('lang_dashboard_profit_gaps',
            'Gaps indicate missing or unreliable recorded costs.'));
    },

    openProfitBreakdown: function () {
        var summary = document.getElementById('dashboard_profit_summary');
        if (!summary) return;
        summary.parentElement.open = true;
        summary.focus();
        summary.scrollIntoView({ block: 'start' });
    },

    showChartEmpty: function (id, message) {
        $('#' + id + '_empty').prop('hidden', false).text(message);
        $('#' + id + '_trend,#' + id + '_chart').parent().prop('hidden', true);
    },

    renderTrends: function (profit) {
        var t = PosnicPro.i18n.t;
        var points = profit?.trend;
        var money = this.money;
        var dashboard = this;
        [
            { key: 'sales', label: t('lang_sales_include_tax', 'Sales (Include Tax)'), color: '#2978de' },
            { key: 'net', label: t('lang_net_profit', 'Net profit'), color: '#087c74' }
        ].forEach(function (line) {
            var id = 'dashboard_' + line.key;
            if (!points || !points.some(function (point) { return point[line.key] != null; })) {
                dashboard.showChartEmpty(id, points?.length || !points
                    ? t('lang_about_unavailable', 'Unavailable')
                    : t('lang_no_sales_in_this_period', 'No sales in this period'));
                return;
            }
            dashboard.drawChart(id + '_trend', 'line',
                points.map(function (point) { return point.label; }),
                [{ label: line.label, data: points.map(function (point) { return point[line.key]; }),
                    borderColor: line.color, backgroundColor: line.color }],
                dashboard.lineOptions(false), points.map(function (point) {
                    return point.label + ' ' + (point[line.key] == null
                        ? t('lang_about_unavailable', 'Unavailable') : money(point[line.key]));
                }).join(', '));
        });
    },

    renderBestSellers: function () {
        var items = this._bestSellers || [];
        var t = PosnicPro.i18n.t;
        var selector = $('#dashboard_best_metric').prop('disabled', !items.length);
        $('#dashboard_best_share').prop('hidden', true);
        if (!items.length) {
            this.showChartEmpty('dashboard_best', t('lang_no_sales_in_this_period', 'No sales in this period'));
            return;
        }

        var byAmount = selector.val() === 'amount';
        var key = byAmount ? 'total_amount' : 'total_qty';
        var ranked = items.slice().sort(function (a, b) { return b[key] - a[key]; });
        var labels = ranked.map(function (item) { return item.item_name; });
        var values = ranked.map(function (item) { return Number(item[key]) || 0; });
        this.renderBestSellerShare(ranked);
        var format = byAmount ? this.money : function (value) { return value.toLocaleString(); };
        var lollipop = {
            id: 'bestSellerLollipop',
            afterDatasetsDraw: function (chart) {
                var ctx = chart.ctx;
                ctx.save();
                ctx.font = '12px ' + window.Chart.defaults.font.family;
                chart.getDatasetMeta(0).data.forEach(function (stem, index) {
                    var label = format(values[index]);
                    ctx.fillStyle = '#2978de';
                    ctx.beginPath();
                    ctx.arc(stem.x, stem.y, 5, 0, Math.PI * 2);
                    ctx.fill();

                    var labelWidth = ctx.measureText(label).width;
                    var fitsRight = stem.x + 9 + labelWidth <= chart.width - 4;
                    ctx.fillStyle = chart.options.color;
                    ctx.textBaseline = fitsRight ? 'middle' : 'bottom';
                    ctx.fillText(label, fitsRight ? stem.x + 9 : stem.x - 7 - labelWidth,
                        fitsRight ? stem.y : stem.y - 3);
                });
                ctx.restore();
            }
        };
        this.drawChart('dashboard_best_chart', 'bar', labels,
            [{ data: values, backgroundColor: '#7eafea', barThickness: 2 }], {
                indexAxis: 'y',
                layout: { padding: { top: 8, right: 8 } },
                interaction: { mode: 'index', axis: 'y', intersect: false },
                scales: {
                    x: byAmount ? this.moneyAxis() : { beginAtZero: true },
                    y: { ticks: { autoSkip: false, callback: function (value) {
                        var name = this.getLabelForValue(value);
                        return name.length > 28 ? name.slice(0, 27) + '…' : name;
                    } } }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: function (item) { return format(item.raw); } } }
                }
            }, labels.map(function (label, i) { return label + ' ' + format(values[i]); }).join(', '),
            [lollipop]);
    },

    renderBestSellerShare: function (ranked) {
        var units = ranked.map(function (item) { return Math.max(0, Number(item.total_qty) || 0); });
        var total = units.reduce(function (sum, qty) { return sum + qty; }, 0);
        if (!total) return;

        var colors = ['#145ec4', '#268473', '#8861bc', '#b05d23', '#526c8a'];
        var percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
        var bar = $('#dashboard_best_share_bar').empty();
        var legend = $('#dashboard_best_share_legend').empty();
        ranked.forEach(function (item, index) {
            var share = units[index] / total;
            var color = colors[index % colors.length];
            bar.append($('<span>').css({ flex: '0 0 ' + (share * 100) + '%', backgroundColor: color }));
            legend.append($('<li class="d-flex align-items-start mb-1">').append(
                $('<span class="rounded mr-2 mt-1 flex-shrink-0" aria-hidden="true">')
                    .css({ width: '10px', height: '10px', backgroundColor: color }),
                $('<span class="text-break mr-2">').text(item.item_name),
                $('<span class="ml-auto text-nowrap">').text(percent.format(share))
            ));
        });
        $('#dashboard_best_share').prop('hidden', false);
    },

    renderProfit: function () {
        var summary = document.getElementById('dashboard_profit_summary');
        if (!summary?.parentElement.open || this._overviewLoading) return;
        var existing = (this._charts || []).some(function (chart) { return chart.canvas.id === 'dashboard_profit_chart'; });
        if (existing) return;
        var t = PosnicPro.i18n.t;
        var points = this._profit?.trend;
        if (!points || !points.length) {
            this.showChartEmpty('dashboard_profit', points
                ? t('lang_no_sales_in_this_period', 'No sales in this period')
                : t('lang_about_unavailable', 'Unavailable'));
            return;
        }

        var series = [
            { key: 'net_sales', label: t('lang_sales_exclude_tax', 'Sales (Exclude Tax)'), color: '#2978de' },
            { key: 'cogs', label: t('lang_cost_of_goods', 'Cost of goods'), color: '#8254bd' },
            { key: 'gross', label: t('lang_gross_profit', 'Gross profit'), color: '#087c74' },
            { key: 'expenses', label: t('lang_expensecut_title', 'Expenses'), color: '#b35416', dash: [2, 3] },
            { key: 'net', label: t('lang_net_profit', 'Net profit'), color: '#b33d65', dash: [5, 3] }
        ];
        var money = this.money;
        this.drawChart('dashboard_profit_chart', 'line',
            points.map(function (point) { return point.label; }), series.map(function (line) {
                return {
                    label: line.label,
                    data: points.map(function (point) { return point[line.key] ?? null; }),
                    borderColor: line.color,
                    backgroundColor: line.color,
                    borderDash: line.dash || [],
                    order: line.key === 'net' ? -1 : 0
                };
            }), this.lineOptions(true), points.map(function (point) {
                return point.label + ' ' + series.map(function (line) {
                    var value = point[line.key];
                    return line.label + ' ' + (value == null ? t('lang_about_unavailable', 'Unavailable') : money(value));
                }).join(', ');
            }).join('; '));
    },

    activeInActiveFilterButtons: function (filter, obj) {
        var arrBtns = ['btnDashboardCountYear', 'btnDashboardCountMonth', 'btnDashboardCountWeek', 'btnDashboardCountDay'];

        for (var i = 0; i < arrBtns.length; i++)
        {
            $("#" + arrBtns[i]).removeClass("active");
        }
        $("#" + obj.id).addClass("active");
        /*
         * The module gates, again, here.
         *
         * applyModuleSidebar runs at login and after a modules save, but the
         * dashboard's own markup is fetched when its route opens - after that
         * has already run. Without this the Customer Dues panel would appear
         * for a shop with credit switched off until something else happened to
         * re-apply the gates.
         */
        if (PosnicPro.applyModuleSidebar) { PosnicPro.applyModuleSidebar(); }

        // One request for the whole dashboard - see loadOverview.
        PosnicPro.dashboard.loadOverview(filter);
    },
    outstandingCustomerViewAllClick: function () {
        $("#outstandingCustomersModal").modal('hide');
        window.location.href = "#/customerreport";
        $("#customer-tab-line").trigger("click");
        // Delay to ensure the first tab function executes before the second one
        setTimeout(function () {
            $("#customer-outstanding-tab-line").trigger("click");
        }, 500); // Adjust delay (1000ms = 1s) if needed
    }
};
$(document).ready(function () {
    /* The label is the language's own name. Nothing stored means nothing
       chosen yet; buildLanguageMenu settles it once the shipped list is in.
       It is NOT written back here: a stored value looks exactly like a
       choice, and would stop the first-run detection from ever running. */
    $('.select_language').html(PosnicPro.local.get('language') || 'English');
});

/* Type sizes and spacing a language needs, settled here rather than by
   loading a different page. Tamil runs long in the sidebar and report tabs. */
function posnicLanguageStyling(code) {
    $('.report_tab_font').toggleClass('tamil_font14', code === 'ta');
    $('.vertical-menu').toggleClass('tamil_verticalmenu', code === 'ta');
    $('.top_sales_tamil').toggleClass('card_tamil_padding', code === 'ta');
    $('.tamil_qty').toggleClass('sales_tamil_padding', code === 'ta');
    $('.discount_tamil_right').toggleClass('pull-right', code !== 'ta');
}

/*
 * Build the language menu from what the build actually shipped.
 *
 * Every language used to need its own hand-written <a> in header.html. Now the
 * list comes from languages/index.json, so adding one is a file and a line of
 * config - never markup.
 *
 * The menu keeps its English entry if this fails: an unreadable list should
 * cost the OTHER languages, never leave a shop with no way to choose at all.
 */
/*
 * Offer the shop's Posnic account, to the person who owns it.
 *
 * Two conditions, and both matter.
 *
 * The SERVER decides whether this installation has an account, because only it
 * can tell the difference that matters: a till paired to Cloud reports its mode
 * as 'desktop', not 'cloud' - so a frontend test on edition would hide the link
 * from exactly the paying customers it is for. features.account carries the
 * answer, and a white-labelled build always answers false, since that shop was
 * not sold anything called Posnic.
 *
 * The BROWSER decides whether this person should see it. A cashier has no
 * business being shown the subscription and the bill.
 *
 * Failure is silence. If runtime-info cannot be read the item stays hidden,
 * which is the same outcome as a community install and costs nobody anything.
 */
(function showAccountLink() {
    var item = document.getElementById('posnic_account_item');
    if (!item || typeof fetch !== 'function') return;
    if (PosnicPro.local.get('usertype') !== 'super_admin') return;

    /*
     * API_URL, not a relative path. This page is served from /public, so
     * 'api/runtime-info' would resolve to /public/api/runtime-info, 404, land
     * in the catch below, and hide the link forever without anyone noticing -
     * which is exactly how a feature ships dead.
     */
    var base = (typeof API_URL === 'string' && API_URL) || '/';
    // Cloud and paired tills can receive their brand from brand.json rather
    // than WHITE_LABEL_NAME. Require an explicitly unbranded installation
    // before offering a Posnic account; unknown branding stays hidden.
    fetch('brand.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (brand) {
            if (!brand || brand.enabled !== false) return null;
            return fetch(base + 'api/runtime-info');
        })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (info) {
            if (info && info.features && info.features.account) item.style.display = '';
        })
        .catch(function () { /* hidden, which is the safe answer */ });
}());

(function buildLanguageMenu() {
    var menu = document.getElementById('change_language');
    if (!menu || typeof fetch !== 'function') return;
    fetch('languages/index.json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (list) {
            if (!Array.isArray(list) || !list.length) return;
            menu.innerHTML = '<div class="px-3 py-2"><input type="search" class="form-control form-control-sm" data-language-search></div>'
                + '<div data-language-options style="max-height:55vh;overflow-y:auto">' + list.map(function (l) {
                /*
                 * An unreviewed language says so. "beta" is the one word every
                 * script here reads, and the tooltip carries the number a
                 * translator wants to see move. This honesty is what lets
                 * every language ship: the shopkeeper knows what they are
                 * picking, and every missing word is still English.
                 */
                var note = l.reviewed === false
                    ? ' <small class="text-muted lang-beta">beta</small>' : '';
                var title = typeof l.coverage === 'number'
                    ? ' title="' + l.coverage + '% translated'
                        + (l.reviewed === false ? ', not yet reviewed by a speaker' : '') + '"'
                    : '';
                /*
                 * The NAME is isolated with <bdi>, not the row. dir="rtl" on the
                 * anchor mirrored the whole entry - flag on the right, "beta"
                 * before the name - in a menu every other row reads left to
                 * right. <bdi> lets Arabic shape and order its own letters and
                 * leaves the row alone.
                 */
                return '<a class="dropdown-item" href="javascript:void(0)" data-code="' + l.code + '"'
                    + ' data-value="' + l.name + '"' + title + '>'
                    + '<i class="flag flag-icon-' + (l.flag || 'us') + ' flag-icon-squared"></i> '
                    + '<bdi>' + l.name + '</bdi>' + note
                    + (typeof l.coverage === 'number' ? ' <small class="text-muted">' + l.coverage + '%</small>' : '') + '</a>';
            }).join('') + '</div><p class="px-3 py-2 mb-0" data-language-empty hidden></p>';
            var search = menu.querySelector('[data-language-search]');
            search.placeholder = PosnicPro.i18n.t('lang_search_languages', 'Search languages');
            search.setAttribute('aria-label', search.placeholder);
            search.setAttribute('data-t-placeholder', 'lang_search_languages');
            search.setAttribute('data-t-aria-label', 'lang_search_languages');
            var empty = menu.querySelector('[data-language-empty]');
            empty.textContent = PosnicPro.i18n.t('lang_no_languages_found', 'No languages found');
            empty.setAttribute('data-t', 'lang_no_languages_found');
            function foldLanguage(text) {
                return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            }
            search.addEventListener('click', function (event) { event.stopPropagation(); });
            search.addEventListener('keydown', function (event) {
                if (event.key !== 'Escape') event.stopPropagation();
            });
            search.addEventListener('input', function () {
                var query = foldLanguage(search.value.trim());
                var shown = 0;
                menu.querySelectorAll('a[data-code]').forEach(function (row, i) {
                    var language = list[i];
                    var matches = foldLanguage(language.name + ' ' + (language.englishName || '') + ' ' + language.code).indexOf(query) !== -1;
                    row.style.display = matches ? '' : 'none';
                    if (matches) shown++;
                });
                empty.hidden = shown !== 0;
            });

            /* The label and the type sizes follow the SETTLED language - after
               the first-run detection in PosnicPro.i18n has had its say. */
            PosnicPro.i18n.ready.then(function () {
                var current = PosnicPro.i18n.code();
                var entry = null;
                for (var i = 0; i < list.length; i++) {
                    if (list[i].code === current) entry = list[i];
                }
                if (entry) {
                    $('.select_language').html(entry.name);
                    PosnicPro.local.set('language', entry.name);
                }
                posnicLanguageStyling(current);
            });
        })
        .catch(function () { /* the English entry in the markup stands */ });
}());

$('#change_language').on('click', 'a', function () {
    var nav_language = $(this).data('value');
    var nav_id = $(this).data('code');

    // Persist selected language for subsequent loads, and say so in the
    // header now: there is no navigation any more to redraw the label.
    PosnicPro.local.set('language', nav_language);
    $('.select_language').html(nav_language);

    /*
     * No navigation. There used to be a page per language, so switching meant
     * loading ta_dashboard.html and losing everything on screen. There is one
     * page now: change() records the code, fetches that language's words and
     * redraws in place, which is both simpler and instant.
     *
     * The menu carries the code itself now. A filename is still tolerated so a
     * cached older header cannot break the switcher on the first load after an
     * update.
     */
    var code = /^[a-z]{2}(?:-[A-Za-z]{2,4})?$/.test(nav_id) ? nav_id
        : (/^([a-z]{2})_/.test(nav_id) ? nav_id.slice(0, 2) : 'en');
    PosnicPro.i18n.change(code).then(function () { posnicLanguageStyling(code); });
});
jQuery(document).ready(function () {
    console.log('WORKING');
    /* Tamil needs its own type sizes and menu spacing. Asked of the language,
       not of the URL - the filename stops being the language as soon as the
       HTML is no longer built per language. */
    if (PosnicPro.i18n.is('ta')) {
        $('.report_tab_font').addClass('tamil_font14');
        $('.vertical-menu').addClass('tamil_verticalmenu');
        $('.top_sales_tamil').addClass('card_tamil_padding');
        $('.tamil_qty').addClass('sales_tamil_padding');
        $('.discount_tamil_right').removeClass('pull-right');
    } else {
        $('.tamil_qty').removeClass('sales_tamil_padding');
        $('.top_sales_tamil').removeClass('card_tamil_padding');

    }
});

//   customer tab

$('#customerdisplay').click(function () {
    PosnicPro.HideSideBarModal();
    $('#image_sidebar_customsdetails,#image_sidebar_customsearch').hide();
    $('#image_sidebar_customview').show();
});
$('#view_customersearch').click(function () {
    PosnicPro.HideSideBarModal();
    $('#image_sidebar_customview,#image_sidebar_customsdetails').hide();
    $('#image_sidebar_customsearch').show();
});
$('#dashboard_page').click(function () {
    let objDay = document.getElementById('btnDashboardCountDay');
    PosnicPro.dashboard.activeInActiveFilterButtons('day', objDay);
});
/* -- Sweet Alert - Warning -- */
$("#logout").on("click", function () {
    // Check if user has session filter permission
    var isSessionFilterUser = false;
    if (typeof PosnicPro !== 'undefined' && PosnicPro.userACL && PosnicPro.userACL.sales && PosnicPro.userACL.sales.session_filter === true) {
        isSessionFilterUser = true;
    }
    
    // Set different messages for session filter users vs regular users
    var title, text;
    if (isSessionFilterUser) {
        title = 'Are you sure want to logout?';
        text = 'Session filter will be deactivated and your old details will not be available until next login.';
    } else {
        title = 'Are you sure want to logout?';
        text = '';
    }
    
    swal({
        title: title,
        text: text,
        showCancelButton: true,
        confirmButtonClass: 'btn btn-primary',
        cancelButtonClass: 'btn btn-danger m-l-10',
        confirmButtonText: 'Yes',
        cancelButtonText: 'No'
    }).then(function () {
        PosnicPro.users.logoutCheck();
    }, function () {});
});

/*
 * Setup checklist (Lightspeed study LS1). Cards come from LIVE server-side
 * checks - the strip disappears the moment reality changes, and Dismiss is
 * a per-browser choice, never a stored "done" that can lie.
 */
PosnicPro.dashboard.SETUP_CARDS = {
    /* Labels as <lang> markup, not t(): this object is built when the module
       loads, before any language pack has arrived, and the cards are drawn
       as HTML - so the observer translates them on the screen instead. */
    /* {branch} resolves to THIS till's branch at render - the outlet card
       lands on the outlet's own edit page, not on a settings section that
       no longer exists ("#/settings/branches" was the broken page the owner
       walked into from the desktop). */
    outlet: { label: '<lang class="lang_set_up_your_outlet_info">Set up your outlet info</lang>', hint: '<lang class="lang_address_and_phone_print_on_receipts">Address and phone print on receipts</lang>', hash: '#/branches/{branch}/edit' },
    items: { label: '<lang class="lang_add_your_first_items">Add your first items</lang>', hint: '<lang class="lang_or_import_them_from_a_file">Or import them from a file</lang>', hash: '#/items/new' },
    receipt: { label: '<lang class="lang_add_your_logo">Add your logo</lang>', hint: '<lang class="lang_it_shows_on_receipts_and_the_dashboard">It shows on receipts and the dashboard</lang>', hash: '#/branches/{branch}/edit' },
    employees: { label: '<lang class="lang_add_your_employees">Add your employees</lang>', hint: '<lang class="lang_each_gets_their_own_login_and_role">Each gets their own login and role</lang>', hash: '#/users' },
    taxes: { label: '<lang class="lang_set_up_taxes">Set up taxes</lang>', hint: '<lang class="lang_rates_apply_to_every_sale_automatically">Rates apply to every sale automatically</lang>', hash: '#/settings/taxmodule' }
};
PosnicPro.dashboard.loadSetupChecklist = function () {
    if (PosnicPro.local.get('setup_checklist_dismissed') === 'true') { return; }
    PosnicPro.get({ url: 'dashboard/setupChecklist', data: '' }, function (response) {
        var checks = (response && response.data && response.data.checks) || [];
        var undone = checks.filter(function (c) { return !c.done; });
        if (!undone.length) { $('#setup_checklist_strip').hide(); return; }
        var branchId = PosnicPro.local.get('branch_id_set') || '';
        var html = undone.map(function (c) {
            var card = PosnicPro.dashboard.SETUP_CARDS[c.key];
            if (!card) { return ''; }
            var hash = branchId
                ? card.hash.replace('{branch}', branchId)
                : card.hash.replace('/{branch}/edit', '');
            return '<a href="' + hash + '" class="border rounded p-2 d-block" style="min-width:180px;text-decoration:none;">' +
                '<div style="font-weight:600;font-size:.85rem;"><i class="feather icon-circle mr-1"></i>' + card.label + '</div>' +
                '<small class="text-muted">' + card.hint + '</small>' +
                '</a>';
        }).join('');
        $('#setup_checklist_cards').html(html);
        $('#setup_checklist_strip').show();
    }, function () { /* the dashboard must never break over a nicety */ });
};
PosnicPro.dashboard.dismissSetupChecklist = function () {
    PosnicPro.local.set('setup_checklist_dismissed', 'true');
    $('#setup_checklist_strip').hide();
};

/*
 * The sample records this shop still has, said where the figures are.
 *
 * The counts come from the shell, which reads them once a visit and is what
 * the line on every other page is drawn from too - so the two can never
 * disagree, and both go quiet together the moment the samples are gone.
 */
PosnicPro.dashboard.DEMO_KINDS = ['items', 'sales', 'receivings', 'quotes', 'customers', 'suppliers'];
/* Written out rather than looked up from a table: the translation scanner
   reads literal t('lang_...') calls, and a key held in a variable is a key no
   translator is ever offered. */
PosnicPro.dashboard.demoKindLabel = function (kind) {
    if (kind === 'items') { return PosnicPro.i18n.t('lang_demo_kind_items', 'products'); }
    if (kind === 'sales') { return PosnicPro.i18n.t('lang_demo_kind_sales', 'sales'); }
    if (kind === 'receivings') { return PosnicPro.i18n.t('lang_demo_kind_purchases', 'purchases'); }
    if (kind === 'quotes') { return PosnicPro.i18n.t('lang_demo_kind_quotes', 'quotes'); }
    if (kind === 'customers') { return PosnicPro.i18n.t('lang_demo_kind_customers', 'customers'); }
    if (kind === 'suppliers') { return PosnicPro.i18n.t('lang_demo_kind_suppliers', 'suppliers'); }
    return kind;
};
PosnicPro.dashboard.loadDemoCard = function () {
    /* Kept for a month, not for ever: somebody who meant to clear them and
       was interrupted by a customer at the counter should be asked again. */
    var quiet = PosnicPro.local.get('demo_card_kept');
    if (quiet && (Date.now() - Number(quiet)) < 30 * 24 * 60 * 60 * 1000) { return; }
    PosnicPro.demoSamples.load(function (status) {
        if (!status || !status.on || !(Number(status.total) > 0)) {
            $('#demo_data_card').hide();
            PosnicPro.demoSamples.paint();
            return;
        }
        var counts = status.counts || {};
        var html = PosnicPro.dashboard.DEMO_KINDS.map(function (kind) {
            var n = Number(counts[kind]) || 0;
            if (!n) { return ''; }
            return '<span class="demo-count"><strong>' + n + '</strong> '
                + PosnicPro.escapeHtml(PosnicPro.dashboard.demoKindLabel(kind)) + '</span>';
        }).join('');
        $('#demo_data_card_counts').html(html);
        $('#demo_data_card').show();
        /* The card and the line say the same thing; only one of them at a time. */
        PosnicPro.demoSamples.paint();
    });
};
$(document).on('click', '#demo_card_remove', function () {
    PosnicPro.demoSamples.remove();
});
$(document).on('click', '#demo_card_keep', function () {
    PosnicPro.local.set('demo_card_kept', String(Date.now()));
    $('#demo_data_card').hide();
    PosnicPro.demoSamples.paint();
});

$(document).ready(function () {
    setTimeout(function () { PosnicPro.dashboard.loadDemoCard(); }, 2000);
});
