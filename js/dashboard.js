/* ================================================================
   OrderTrack — dashboard.js
   Dashboard page logic: metrics, recent orders, activity
   ================================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initApp({ pageId: 'dashboard', title: 'Dashboard', subtitle: 'Welcome back, Order Manager!' });
  renderDashboard();
});

function renderDashboard() {
  const orders    = SAMPLE_ORDERS;
  const customers = SAMPLE_CUSTOMERS;
  const inventory = SAMPLE_INVENTORY;

  const revenue   = orders.filter(o => o.status === 'Delivered').reduce((s, o) => s + (parseFloat(o.total) || 0), 0);
  const pending   = orders.filter(o => o.status === 'Pending').length;
  const lowStock  = inventory.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').length;
  const activeC   = customers.filter(c => c.status === 'Active').length;

  // Metrics
  document.getElementById('mRevenue').textContent   = formatCurrency(revenue);
  document.getElementById('mOrders').textContent    = orders.length.toLocaleString();
  document.getElementById('mCustomers').textContent = activeC.toLocaleString();
  document.getElementById('mLowStock').textContent  = lowStock.toLocaleString();

  // Recent orders
  renderRecentOrders(orders.slice(0, 5));

  // Status summary
  renderStatusSummary(orders);

  // Revenue by month
  renderMonthlyRevenue(orders);

  // Activity
  renderActivity(orders);
}

function renderRecentOrders(orders) {
  const body = document.getElementById('recentOrdersBody');
  if (!body) return;
  body.innerHTML = orders.map(o => {
    const cls = o.status.toLowerCase().replace(' ', '');
    return `
      <tr>
        <td><span style="font-family:var(--mono);font-size:12px;color:var(--text-2)">${esc(o.id)}</span></td>
        <td><div style="font-weight:500;font-size:13px">${esc(o.name)}</div><div style="font-size:11px;color:var(--text-3)">${esc(o.email)}</div></td>
        <td>${formatDate(o.date)}</td>
        <td style="font-weight:600;font-family:var(--mono);font-size:13px">${formatCurrency(o.total)}</td>
        <td><span class="badge badge-${cls}">${esc(o.status)}</span></td>
      </tr>`;
  }).join('');
}

function renderStatusSummary(orders) {
  const total = orders.length;
  const statuses = ['Delivered','Shipped','Pending','Cancelled'];
  const colors   = { Delivered:'#10b981', Shipped:'#2563eb', Pending:'#f59e0b', Cancelled:'#ef4444' };
  const el = document.getElementById('statusSummary');
  if (!el) return;
  el.innerHTML = statuses.map(st => {
    const count = orders.filter(o => o.status === st).length;
    const pct   = total ? Math.round(count / total * 100) : 0;
    return `
      <div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px">
          <span style="font-weight:500">${st}</span>
          <span style="color:var(--text-2)">${count} <span style="color:var(--text-3)">(${pct}%)</span></span>
        </div>
        <div class="stat-bar">
          <div class="stat-bar-fill" style="width:${pct}%;background:${colors[st]}"></div>
        </div>
      </div>`;
  }).join('');
}

function renderMonthlyRevenue(orders) {
  const el = document.getElementById('monthlyRevenue');
  if (!el) return;
  const byMonth = {};
  orders.filter(o => o.status === 'Delivered').forEach(o => {
    const m = String(o.date).slice(0, 7);
    byMonth[m] = (byMonth[m] || 0) + (parseFloat(o.total) || 0);
  });
  const sorted = Object.entries(byMonth).sort(([a],[b]) => a.localeCompare(b));
  el.innerHTML = sorted.map(([m, rev]) => `
    <div class="rev-row">
      <span>${new Date(m + '-01').toLocaleDateString('en-US',{month:'short',year:'numeric'})}</span>
      <span style="font-weight:600;font-family:var(--mono);font-size:13px">${formatCurrency(rev)}</span>
    </div>`).join('') || '<div style="color:var(--text-3);font-size:13px;padding:12px 0">No revenue data</div>';
}

function renderActivity(orders) {
  const el = document.getElementById('activityFeed');
  if (!el) return;
  const dotColors = { Delivered:'#10b981', Shipped:'#2563eb', Pending:'#f59e0b', Cancelled:'#ef4444' };
  const recent = [...orders].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 6);
  el.innerHTML = recent.map(o => `
    <div class="activity-item">
      <div class="activity-dot" style="background:${dotColors[o.status] || '#94a3b8'}"></div>
      <div class="activity-content">
        <strong>${esc(o.id)} — ${esc(o.name)}</strong>
        <span>${formatDate(o.date)} · ${esc(o.status)}</span>
      </div>
    </div>`).join('');
}
