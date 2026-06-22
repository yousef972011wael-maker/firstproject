/* ============================================================
   INTERACTIVE DASHBOARD — Main Application
   Features: Real-time charts (Chart.js), KPI cards,
   interactive filters, searchable data table, collapsible sidebar.
   ============================================================ */

(function () {
  'use strict';

  // ============================================================
  // 1. CENTRAL DATA STORE (Source of Truth)
  // ============================================================

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const categories = ['Electronics', 'Clothing', 'Food & Beverage', 'Home & Garden', 'Sports'];

  const DashboardStore = {
    // --- Raw data ---
    months,
    revenue: [12500, 19800, 15200, 22500, 18900, 26700, 21300, 28100, 24300, 31200, 27800, 33400],
    users: [420, 535, 480, 620, 570, 690, 640, 780, 720, 850, 790, 920],
    orders: [145, 178, 162, 210, 195, 238, 220, 265, 248, 290, 275, 310],
    categories: {
      labels: categories,
      data: [35, 25, 20, 12, 8]
    },

    // --- Recent activities ---
    activities: [
      { user: 'Alice Johnson',    action: 'Purchase',        category: 'Electronics',     date: '2026-06-20', status: 'Completed' },
      { user: 'Bob Smith',        action: 'Refund',          category: 'Clothing',         date: '2026-06-19', status: 'Completed' },
      { user: 'Carol White',      action: 'Purchase',        category: 'Food & Beverage',  date: '2026-06-19', status: 'Pending' },
      { user: 'David Lee',        action: 'Subscription',    category: 'Electronics',      date: '2026-06-18', status: 'Completed' },
      { user: 'Eva Martinez',     action: 'Purchase',        category: 'Home & Garden',    date: '2026-06-18', status: 'Completed' },
      { user: 'Frank Brown',      action: 'Cancellation',    category: 'Sports',           date: '2026-06-17', status: 'Cancelled' },
      { user: 'Grace Kim',        action: 'Purchase',        category: 'Clothing',         date: '2026-06-17', status: 'Pending' },
      { user: 'Henry Davis',      action: 'Refund',          category: 'Electronics',      date: '2026-06-16', status: 'Completed' },
      { user: 'Ivy Chen',         action: 'Purchase',        category: 'Food & Beverage',  date: '2026-06-16', status: 'Completed' },
      { user: 'Jack Wilson',      action: 'Purchase',        category: 'Sports',           date: '2026-06-15', status: 'Completed' },
      { user: 'Karen Taylor',     action: 'Subscription',    category: 'Electronics',      date: '2026-06-15', status: 'Pending' },
      { user: 'Leo Anderson',     action: 'Purchase',        category: 'Home & Garden',    date: '2026-06-14', status: 'Completed' },
      { user: 'Mia Thomas',       action: 'Refund',          category: 'Clothing',         date: '2026-06-14', status: 'Cancelled' },
      { user: 'Noah Jackson',     action: 'Purchase',        category: 'Electronics',      date: '2026-06-13', status: 'Completed' },
      { user: 'Olivia Harris',    action: 'Purchase',        category: 'Food & Beverage',  date: '2026-06-13', status: 'Completed' },
    ],

    // --- Filter state ---
    filters: {
      dateRange: 'year',
      category: 'all'
    },

    // --- Date range helpers ---
    getMonthSlice() {
      const map = { '7days': 1, '30days': 3, '90days': 6, 'year': 12 };
      return map[this.filters.dateRange] || 12;
    },

    // --- Get filtered dataset ---
    getFilteredData() {
      const slice = this.getMonthSlice();
      const start = Math.max(0, this.months.length - slice);

      let rev = this.revenue.slice(start);
      let usr = this.users.slice(start);
      let ord = this.orders.slice(start);
      let mon = this.months.slice(start);

      // Apply category filter on aggregates
      const cat = this.filters.category;
      const categoryIndexMap = { electronics: 0, clothing: 1, food: 2, home: 3, sports: 4 };
      const catIndex = cat !== 'all' ? (categoryIndexMap[cat] ?? -1) : -1;

      let catData = this.categories.data;
      let catLabels = this.categories.labels;

      if (catIndex !== -1) {
        catData = this.categories.data.map((v, i) => (i === catIndex ? v : 0));
      }

      // Filter activities by category
      let activities = this.activities;
      if (cat !== 'all') {
        const catMap = {
          electronics: 'Electronics',
          clothing: 'Clothing',
          food: 'Food & Beverage',
          home: 'Home & Garden',
          sports: 'Sports'
        };
        const target = catMap[cat];
        if (target) {
          activities = activities.filter(a => a.category === target);
        }
      }

      return { months: mon, revenue: rev, users: usr, orders: ord, categories: { labels: catLabels, data: catData }, activities };
    },

    // --- Set a filter and trigger update ---
    setFilter(key, value) {
      this.filters[key] = value;
    },

    // --- Reset all filters ---
    resetFilters() {
      this.filters.dateRange = 'year';
      this.filters.category = 'all';
    }
  };

  // ============================================================
  // 2. DOM REFERENCES
  // ============================================================

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const els = {
    sidebar: $('#sidebar'),
    sidebarOverlay: $('#sidebarOverlay'),
    sidebarToggle: $('#sidebarToggle'),
    sidebarClose: $('#sidebarClose'),
    mainContent: $('#mainContent'),

    dateRange: $('#dateRange'),
    categoryFilter: $('#categoryFilter'),
    resetBtn: $('#resetFilters'),

    kpiRevenue: $('#kpiRevenue'),
    kpiUsers: $('#kpiUsers'),
    kpiOrders: $('#kpiOrders'),
    kpiConversion: $('#kpiConversion'),
    kpiRevenueTrend: $('#kpiRevenueTrend'),
    kpiUsersTrend: $('#kpiUsersTrend'),
    kpiOrdersTrend: $('#kpiOrdersTrend'),
    kpiConversionTrend: $('#kpiConversionTrend'),

    tableBody: $('#tableBody'),
    tableSearch: $('#tableSearch'),
    tableInfo: $('#tableInfo')
  };

  // ============================================================
  // 3. CHART INSTANCES
  // ============================================================

  let lineChart, barChart, doughnutChart;

  // Chart default options (shared)
  const chartDefaults = {
    responsive: true,
    maintainAspectRatio: true,
    animation: { duration: 500, easing: 'easeOutQuart' },
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: '#1e293b',
        titleFont: { size: 13, family: "'Inter', sans-serif" },
        bodyFont: { size: 12, family: "'Inter', sans-serif" },
        padding: 12,
        cornerRadius: 8,
        boxPadding: 4
      }
    }
  };

  // --- Color palette for charts ---
  const chartColors = {
    primary: '#6366f1',
    primaryLight: 'rgba(99, 102, 241, 0.2)',
    secondary: '#8b5cf6',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    info: '#3b82f6',
    grid: 'rgba(0, 0, 0, 0.06)'
  };

  // Doughnut segment colors
  const doughnutColors = ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];

  // --- Utility: money format ---
  function formatMoney(val) {
    return '$' + Number(val).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  // --- Utility: number format ---
  function formatNum(val) {
    return Number(val).toLocaleString('en-US');
  }

  // ============================================================
  // 4. INIT CHARTS
  // ============================================================

  function initCharts() {
    const data = DashboardStore.getFilteredData();

    // --- Line Chart: Revenue ---
    const lineCtx = document.getElementById('lineChart').getContext('2d');
    const lineGradient = lineCtx.createLinearGradient(0, 0, 0, 280);
    lineGradient.addColorStop(0, 'rgba(99, 102, 241, 0.3)');
    lineGradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');

    lineChart = new Chart(lineCtx, {
      type: 'line',
      data: {
        labels: data.months,
        datasets: [{
          label: 'Revenue',
          data: data.revenue,
          borderColor: chartColors.primary,
          backgroundColor: lineGradient,
          borderWidth: 3,
          pointBackgroundColor: '#fff',
          pointBorderColor: chartColors.primary,
          pointBorderWidth: 3,
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        ...chartDefaults,
        scales: {
          x: {
            grid: { color: chartColors.grid, drawBorder: false },
            ticks: { color: '#94a3b8', font: { size: 11 } }
          },
          y: {
            grid: { color: chartColors.grid, drawBorder: false },
            ticks: {
              color: '#94a3b8',
              font: { size: 11 },
              callback: (v) => '$' + v.toLocaleString()
            },
            beginAtZero: true
          }
        },
        plugins: {
          ...chartDefaults.plugins,
          tooltip: {
            ...chartDefaults.plugins.tooltip,
            callbacks: {
              label: (ctx) => 'Revenue: $' + Number(ctx.parsed.y).toLocaleString()
            }
          }
        }
      }
    });

    // --- Bar Chart: Users ---
    barChart = new Chart(document.getElementById('barChart'), {
      type: 'bar',
      data: {
        labels: data.months,
        datasets: [{
          label: 'Active Users',
          data: data.users,
          backgroundColor: 'rgba(99, 102, 241, 0.7)',
          borderColor: chartColors.primary,
          borderWidth: 1,
          borderRadius: 4,
          borderSkipped: false
        }]
      },
      options: {
        ...chartDefaults,
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { size: 11 } }
          },
          y: {
            grid: { color: chartColors.grid, drawBorder: false },
            ticks: { color: '#94a3b8', font: { size: 11 } },
            beginAtZero: true
          }
        }
      }
    });

    // --- Doughnut Chart: Categories ---
    doughnutChart = new Chart(document.getElementById('doughnutChart'), {
      type: 'doughnut',
      data: {
        labels: data.categories.labels,
        datasets: [{
          data: data.categories.data,
          backgroundColor: doughnutColors,
          borderWidth: 3,
          borderColor: '#fff',
          hoverOffset: 8
        }]
      },
      options: {
        ...chartDefaults,
        cutout: '65%',
        plugins: {
          ...chartDefaults.plugins,
          legend: {
            display: true,
            position: 'bottom',
            labels: {
              color: '#64748b',
              font: { size: 11, family: "'Inter', sans-serif" },
              padding: 12,
              usePointStyle: true,
              pointStyle: 'circle'
            }
          }
        }
      }
    });
  }

  // ============================================================
  // 5. UPDATE CHARTS
  // ============================================================

  function updateCharts() {
    const data = DashboardStore.getFilteredData();

    // Update Line Chart
    lineChart.data.labels = data.months;
    lineChart.data.datasets[0].data = data.revenue;
    lineChart.update();

    // Update Bar Chart
    barChart.data.labels = data.months;
    barChart.data.datasets[0].data = data.users;
    barChart.update();

    // Update Doughnut Chart
    doughnutChart.data.labels = data.categories.labels;
    doughnutChart.data.datasets[0].data = data.categories.data;
    doughnutChart.update();
  }

  // ============================================================
  // 6. KPI CARDS
  // ============================================================

  // --- Compute trend between current and previous period ---
  function computeTrend(currentSum, previousSum) {
    if (!previousSum || previousSum === 0) {
      return { direction: '—', percent: '0.0', isUp: true };
    }
    const change = ((currentSum - previousSum) / previousSum) * 100;
    const isUp = change >= 0;
    return {
      direction: isUp ? '▲' : '▼',
      percent: Math.abs(change).toFixed(1),
      isUp
    };
  }

  function updateKPIs() {
    const data = DashboardStore.getFilteredData();

    // Current period sums
    const totalRevenue = data.revenue.reduce((a, b) => a + b, 0);
    const totalUsers = data.users.reduce((a, b) => a + b, 0);
    const totalOrders = data.orders.reduce((a, b) => a + b, 0);
    const conversionRate = ((totalOrders / (totalUsers || 1)) * 100).toFixed(1);

    // Previous period sums (same count, preceding months)
    const slice = DashboardStore.getMonthSlice();
    const prevStart = Math.max(0, DashboardStore.months.length - slice * 2);
    const currStart = DashboardStore.months.length - slice;
    const prevRevenue = DashboardStore.revenue.slice(prevStart, currStart).reduce((a, b) => a + b, 0);
    const prevUsers = DashboardStore.users.slice(prevStart, currStart).reduce((a, b) => a + b, 0);
    const prevOrders = DashboardStore.orders.slice(prevStart, currStart).reduce((a, b) => a + b, 0);

    // Compute trends
    const revTrend = computeTrend(totalRevenue, prevRevenue);
    const usrTrend = computeTrend(totalUsers, prevUsers);
    const ordTrend = computeTrend(totalOrders, prevOrders);
    const convTrend = computeTrend(Number(conversionRate), prevOrders > 0 && prevUsers > 0
      ? ((prevOrders / prevUsers) * 100) : 0);

    // Update values
    els.kpiRevenue.textContent = formatMoney(totalRevenue);
    els.kpiUsers.textContent = formatNum(totalUsers);
    els.kpiOrders.textContent = formatNum(totalOrders);
    els.kpiConversion.textContent = conversionRate + '%';

    // Update trend indicators
    const setTrend = (el, trend) => {
      el.textContent = `${trend.direction} ${trend.percent}%`;
      el.className = 'kpi-trend ' + (trend.isUp ? 'trend-up' : 'trend-down');
    };
    setTrend(els.kpiRevenueTrend, revTrend);
    setTrend(els.kpiUsersTrend, usrTrend);
    setTrend(els.kpiOrdersTrend, ordTrend);
    setTrend(els.kpiConversionTrend, convTrend);
  }

  // ============================================================
  // 7. TABLE
  // ============================================================

  // --- Render table rows ---
  function renderTable(activities) {
    if (!activities || activities.length === 0) {
      els.tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px 0;color:var(--color-text-muted);">No activities found</td></tr>`;
      els.tableInfo.textContent = 'Showing 0 of 0 entries';
      return;
    }

    const rows = activities.map(a => {
      const statusClass = 'status-' + a.status.toLowerCase();
      return `
        <tr>
          <td><strong>${a.user}</strong></td>
          <td>${a.action}</td>
          <td>${a.category}</td>
          <td>${a.date}</td>
          <td><span class="status-badge ${statusClass}"><span class="status-dot"></span>${a.status}</span></td>
        </tr>
      `;
    }).join('');

    els.tableBody.innerHTML = rows;
    els.tableInfo.textContent = `Showing ${activities.length} of ${activities.length} entries`;
  }

  // --- Filter table by search term ---
  function filterTable(searchTerm) {
    const data = DashboardStore.getFilteredData();
    const term = searchTerm.toLowerCase().trim();

    if (!term) {
      renderTable(data.activities);
      return;
    }

    const filtered = data.activities.filter(a =>
      a.user.toLowerCase().includes(term) ||
      a.action.toLowerCase().includes(term) ||
      a.category.toLowerCase().includes(term) ||
      a.status.toLowerCase().includes(term)
    );

    renderTable(filtered);
  }

  // ============================================================
  // 8. FULL DASHBOARD UPDATE
  // ============================================================

  function refreshDashboard() {
    updateCharts();
    updateKPIs();
    // Re-filter table with current search text
    filterTable(els.tableSearch.value);
  }

  // ============================================================
  // 9. FILTER EVENT HANDLERS
  // ============================================================

  function onFilterChange() {
    DashboardStore.setFilter('dateRange', els.dateRange.value);
    DashboardStore.setFilter('category', els.categoryFilter.value);
    refreshDashboard();
  }

  function onResetFilters() {
    els.dateRange.value = 'year';
    els.categoryFilter.value = 'all';
    DashboardStore.resetFilters();
    refreshDashboard();
  }

  els.dateRange.addEventListener('change', onFilterChange);
  els.categoryFilter.addEventListener('change', onFilterChange);
  els.resetBtn.addEventListener('click', onResetFilters);

  // Real-time table search
  els.tableSearch.addEventListener('input', function () {
    filterTable(this.value);
  });

  // ============================================================
  // 10. SIDEBAR TOGGLE
  // ============================================================

  function openSidebar() {
    els.sidebar.classList.add('active');
    els.sidebarOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    els.sidebar.classList.remove('active');
    els.sidebarOverlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  els.sidebarToggle.addEventListener('click', openSidebar);
  els.sidebarClose.addEventListener('click', closeSidebar);
  els.sidebarOverlay.addEventListener('click', closeSidebar);

  // Close sidebar on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.sidebar.classList.contains('active')) {
      closeSidebar();
    }
  });

  // ============================================================
  // 11. REAL-TIME DATA SIMULATION
  // ============================================================

  function simulateRealTimeUpdate() {
    // Add small random fluctuations to the latest data point
    const revIdx = DashboardStore.revenue.length - 1;
    const usrIdx = DashboardStore.users.length - 1;
    const ordIdx = DashboardStore.orders.length - 1;

    // Fluctuate revenue by -5% to +5%
    const revFluctuation = DashboardStore.revenue[revIdx] * (Math.random() * 0.1 - 0.05);
    DashboardStore.revenue[revIdx] = Math.max(0, DashboardStore.revenue[revIdx] + Math.round(revFluctuation));

    // Fluctuate users
    const usrFluctuation = Math.round(Math.random() * 20 - 10);
    DashboardStore.users[usrIdx] = Math.max(0, DashboardStore.users[usrIdx] + usrFluctuation);

    // Fluctuate orders
    const ordFluctuation = Math.round(Math.random() * 8 - 4);
    DashboardStore.orders[ordIdx] = Math.max(0, DashboardStore.orders[ordIdx] + ordFluctuation);

    // Refresh visible data
    refreshDashboard();
  }

  // Run simulation every 4 seconds
  let realtimeInterval = setInterval(simulateRealTimeUpdate, 4000);

  // ============================================================
  // 12. INITIALIZATION
  // ============================================================

  function init() {
    // Wait for Chart.js to be available (loaded via CDN with defer)
    if (typeof Chart === 'undefined') {
      // Retry after a short delay
      setTimeout(init, 200);
      return;
    }

    initCharts();
    updateKPIs();
    renderTable(DashboardStore.getFilteredData().activities);
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
