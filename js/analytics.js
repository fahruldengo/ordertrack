/* ================================================================
   OrderTrack — analytics.js
   Analytics: revenue charts, order trends, top customers
   ================================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initApp({ pageId: 'analytics', title: 'Analytics', subtitle: 'Sales performance and business insights' });
  renderAnalytics();
});

function renderAnalytics() {
  const orders    = SAMPLE_ORDERS;
  const customers = SAMPLE_CUSTOMERS;

  updateAnalyticsMetrics(orders, customers);
  renderMonthlyRevenueChart(orders);
  renderStatusDoughnut(orders);
  renderTopCustomers(customers);
  renderTopProducts(orders);
}

/* ── Metrics ──────────────────────────────────────────────────── */
function updateAnalyticsMetrics(orders, customers) {
  const revenue   = orders.filter(o=>o.status==='Delivered').reduce((s,o)=>s+(parseFloat(o.total)||0),0);
  const delivered = orders.filter(o=>o.status==='Delivered').length;
  const cRate     = orders.length ? Math.round(delivered/orders.length*100) : 0;
  const avgOrder  = delivered ? Math.round(revenue/delivered) : 0;
  const topSpend  = customers.reduce((max,c)=>c.totalSpent>max?c.totalSpent:max, 0);

  setText('aRevenue',  formatCurrency(revenue));
  setText('aCRate',    cRate + '%');
  setText('aAvgOrder', formatCurrency(avgOrder));
  setText('aTopSpend', formatCurrency(topSpend));
}

function setText(id, v) { const el=document.getElementById(id); if(el) el.textContent=v; }

/* ── Monthly Revenue Chart ────────────────────────────────────── */
function renderMonthlyRevenueChart(orders) {
  const byMonth = {};
  orders.forEach(o => {
    const m = String(o.date).slice(0,7);
    if (!byMonth[m]) byMonth[m] = { revenue:0, count:0 };
    if (o.status==='Delivered') byMonth[m].revenue += parseFloat(o.total)||0;
    byMonth[m].count++;
  });

  const sorted  = Object.entries(byMonth).sort(([a],[b])=>a.localeCompare(b));
  const labels  = sorted.map(([m]) => new Date(m+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}));
  const revenues= sorted.map(([,d]) => d.revenue);
  const counts  = sorted.map(([,d]) => d.count);

  const ctx = document.getElementById('revenueChart');
  if (!ctx || !window.Chart) return;

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Revenue (USD)',
          data: revenues,
          backgroundColor: 'rgba(37,99,235,.15)',
          borderColor: '#2563eb',
          borderWidth: 2,
          borderRadius: 6,
          yAxisID: 'y',
        },
        {
          label: 'Orders',
          data: counts,
          type: 'line',
          borderColor: '#10b981',
          backgroundColor: 'transparent',
          borderWidth: 2,
          pointBackgroundColor: '#10b981',
          pointRadius: 4,
          tension: .35,
          yAxisID: 'y2',
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position:'top', labels:{ boxWidth:10, font:{ family:'DM Sans', size:12 } } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const v = ctx.raw;
              return ctx.dataset.label.includes('Revenue')
                ? ` Revenue: $${v.toLocaleString()}`
                : ` Orders: ${v}`;
            }
          }
        }
      },
      scales: {
        y:  { position:'left',  grid:{ color:'rgba(0,0,0,.05)' }, ticks:{ callback:v=>'$'+v.toLocaleString(), font:{family:'DM Mono',size:11} } },
        y2: { position:'right', grid:{ display:false }, ticks:{ font:{family:'DM Mono',size:11} } },
        x:  { grid:{ display:false }, ticks:{ font:{family:'DM Sans',size:11} } }
      }
    }
  });
}

/* ── Status Doughnut ──────────────────────────────────────────── */
function renderStatusDoughnut(orders) {
  const statuses = ['Delivered','Shipped','Pending','Cancelled'];
  const colors   = ['#10b981','#2563eb','#f59e0b','#ef4444'];
  const data     = statuses.map(s => orders.filter(o=>o.status===s).length);

  const ctx = document.getElementById('statusChart');
  if (!ctx || !window.Chart) return;

  new Chart(ctx, {
    type: 'doughnut',
    data: { labels: statuses, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { position:'bottom', labels:{ boxWidth:10, padding:14, font:{family:'DM Sans',size:12} } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw} orders` } }
      }
    }
  });

  // Legend counts
  const el = document.getElementById('statusLegend');
  if (el) {
    el.innerHTML = statuses.map((s,i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;align-items:center;gap:8px;font-size:13px">
          <div style="width:10px;height:10px;border-radius:50%;background:${colors[i]};flex-shrink:0"></div>
          ${s}
        </div>
        <span style="font-family:var(--mono);font-weight:500;font-size:13px">${data[i]}</span>
      </div>`).join('');
  }
}

/* ── Top Customers ────────────────────────────────────────────── */
function renderTopCustomers(customers) {
  const el = document.getElementById('topCustomers');
  if (!el) return;
  const top = [...customers].sort((a,b)=>b.totalSpent-a.totalSpent).slice(0,5);
  const max = top[0]?.totalSpent || 1;

  el.innerHTML = top.map((c,i) => {
    const pct      = Math.round(c.totalSpent/max*100);
    const initials = c.name.split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase();
    return `
      <div style="display:flex;align-items:center;gap:12px;padding:8px 0">
        <span style="font-family:var(--mono);font-size:11px;color:var(--text-3);width:16px">${i+1}</span>
        <div style="width:28px;height:28px;border-radius:50%;background:var(--info-bg);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:var(--info-tx);flex-shrink:0">${initials}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</div>
          <div class="stat-bar" style="margin-top:4px"><div class="stat-bar-fill" style="width:${pct}%;background:var(--accent)"></div></div>
        </div>
        <span style="font-family:var(--mono);font-size:12px;font-weight:600;white-space:nowrap">${formatCurrency(c.totalSpent)}</span>
      </div>`;
  }).join('');
}

/* ── Top Products (by order count) ───────────────────────────── */
function renderTopProducts(orders) {
  const el = document.getElementById('topProducts');
  if (!el) return;
  // Simulate product data from inventory
  const products = SAMPLE_INVENTORY.map(p => ({
    name: p.name,
    revenue: Math.round(p.price * (50 - p.stock)),
    units: 50 - p.stock,
  })).filter(p => p.units > 0).sort((a,b)=>b.revenue-a.revenue).slice(0,5);

  const max = products[0]?.revenue || 1;
  el.innerHTML = products.map((p,i) => `
    <div style="display:flex;align-items:center;gap:12px;padding:8px 0">
      <span style="font-family:var(--mono);font-size:11px;color:var(--text-3);width:16px">${i+1}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}</div>
        <div class="stat-bar" style="margin-top:4px"><div class="stat-bar-fill" style="width:${Math.round(p.revenue/max*100)}%;background:#10b981"></div></div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <div style="font-family:var(--mono);font-size:12px;font-weight:600">${formatCurrency(p.revenue)}</div>
        <div style="font-size:11px;color:var(--text-3)">${p.units} units</div>
      </div>
    </div>`).join('');
}
