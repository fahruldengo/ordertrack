/* ================================================================
   OrderTrack — orders.js
   Full CRUD order management with API + local fallback
   ================================================================ */

let allOrders = [];
let filtered  = [];
let sortKey   = 'date';
let sortDir   = 'desc';
let page      = 1;
const PAGE_SZ = 10;
let editingId = null;

document.addEventListener('DOMContentLoaded', () => {
  initApp({ pageId: 'orders', title: 'Order Management', subtitle: 'Track and manage all customer orders' });
  document.getElementById('fDate').value = today();
  loadOrders();
});

/* ── Load ─────────────────────────────────────────────────────── */
async function loadOrders() {
  setSyncState('loading');
  try {
    if (API_URL) {
      const res = await apiGet('getOrders');
      allOrders = res.orders || [];
      setSyncState('ok');
      showToast(`${allOrders.length} orders loaded from Google Sheets.`, 'success');
    } else throw new Error('No API');
  } catch {
    allOrders = JSON.parse(JSON.stringify(SAMPLE_ORDERS));
    setSyncState('local');
  }
  buildDateOptions('filterDate', allOrders.map(o => o.date));
  applyFilters();
  updateMetrics();
}

async function syncData() { await loadOrders(); }
function onApiConnected() { loadOrders(); }

/* ── Metrics ──────────────────────────────────────────────────── */
function updateMetrics() {
  const t = allOrders.length;
  const p = allOrders.filter(o => o.status === 'Pending').length;
  const d = allOrders.filter(o => o.status === 'Delivered').length;
  const c = allOrders.filter(o => o.status === 'Cancelled').length;
  setText('metricTotal',     t.toLocaleString());
  setText('metricPending',   p.toLocaleString());
  setText('metricDelivered', d.toLocaleString());
  setText('metricCancelled', c.toLocaleString());
  setText('metricBadgePending',   t ? Math.round(p/t*100) + '%' : '0%');
  setText('metricBadgeDelivered', t ? Math.round(d/t*100) + '%' : '0%');
  setText('metricBadgeCancelled', t ? Math.round(c/t*100) + '%' : '0%');
  const pb = document.getElementById('pendingBadge');
  if (pb) { pb.textContent = p; pb.style.display = p > 0 ? '' : 'none'; }
}

function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

/* ── Filter & Sort ────────────────────────────────────────────── */
function onSearch() {
  const q = document.getElementById('searchInput').value;
  const cl = document.getElementById('searchClear');
  if (cl) cl.style.display = q ? '' : 'none';
  page = 1; applyFilters();
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  const cl = document.getElementById('searchClear');
  if (cl) cl.style.display = 'none';
  applyFilters();
}

function applyFilters() {
  const q  = (document.getElementById('searchInput').value || '').toLowerCase();
  const st = document.getElementById('filterStatus').value;
  const dt = document.getElementById('filterDate').value;

  filtered = allOrders.filter(o => {
    const mQ = !q || [o.id, o.name, o.email].some(v => String(v).toLowerCase().includes(q));
    const mS = !st || o.status === st;
    const mD = !dt || String(o.date).startsWith(dt);
    return mQ && mS && mD;
  }).sort((a, b) => {
    let av = a[sortKey], bv = b[sortKey];
    if (sortKey === 'total') { av = parseFloat(av)||0; bv = parseFloat(bv)||0; }
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  page = Math.max(1, Math.min(page, Math.ceil(filtered.length / PAGE_SZ) || 1));
  renderTable();
}

function clearFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('filterStatus').value = '';
  document.getElementById('filterDate').value   = '';
  const cl = document.getElementById('searchClear');
  if (cl) cl.style.display = 'none';
  page = 1; applyFilters();
}

function sortBy(key) {
  sortDir = sortKey === key && sortDir === 'desc' ? 'asc' : 'desc';
  sortKey = key;
  document.querySelectorAll('thead th').forEach(th => th.classList.remove('sort-asc','sort-desc'));
  applyFilters();
}

/* ── Render Table ─────────────────────────────────────────────── */
function renderTable() {
  const tbody = document.getElementById('tableBody');
  const start = (page - 1) * PAGE_SZ;
  const slice = filtered.slice(start, start + PAGE_SZ);

  if (!slice.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-inbox"></i><p>No orders match your filters.</p><button class="btn btn-sm" onclick="clearFilters()">Clear Filters</button></div></td></tr>`;
  } else {
    tbody.innerHTML = slice.map(o => {
      const cls = o.status.toLowerCase().replace(' ', '');
      return `
        <tr>
          <td><span style="font-family:var(--mono);font-size:12px;color:var(--text-2)">${esc(o.id)}</span></td>
          <td>
            <div style="font-weight:500">${esc(o.name)}</div>
            <div style="font-size:12px;color:var(--text-3)">${esc(o.email)}</div>
          </td>
          <td>${formatDate(o.date)}</td>
          <td style="font-weight:600;font-family:var(--mono);font-size:13px">${formatCurrency(o.total)}</td>
          <td><span class="badge badge-${cls}">${esc(o.status)}</span></td>
          <td>
            <div style="display:flex;gap:4px">
              <button class="icon-btn" onclick="viewOrder('${esc(o.id)}')" title="View Details"><i class="fas fa-eye"></i></button>
              <button class="icon-btn edit" onclick="editOrder('${esc(o.id)}')" title="Edit Order"><i class="fas fa-pen"></i></button>
              <button class="icon-btn danger" onclick="confirmDelete('${esc(o.id)}')" title="Delete"><i class="fas fa-trash-can"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  buildPagination('pageBtns', 'pageInfo', filtered.length, page, PAGE_SZ, (p2) => { page = p2; renderTable(); });
}

/* ── View ─────────────────────────────────────────────────────── */
function viewOrder(id) {
  const o = allOrders.find(x => x.id === id);
  if (!o) return;
  const cls = o.status.toLowerCase().replace(' ', '');
  document.getElementById('viewModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <span style="font-family:var(--mono);font-size:13px;color:var(--text-2)">${esc(o.id)}</span>
        <span class="badge badge-${cls}">${esc(o.status)}</span>
      </div>
      <hr style="border:none;border-top:1px solid var(--border)">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
        ${dRow('Customer Name', o.name)} ${dRow('Email', o.email)}
        ${dRow('Order Date', formatDate(o.date))} ${dRow('Total', formatCurrency(o.total))}
        ${dRow('Created', formatDateTime(o.createdAt))} ${dRow('Updated', formatDateTime(o.updatedAt))}
      </div>
    </div>`;
  document.getElementById('viewEditBtn').onclick = () => { closeModal('viewModal'); editOrder(id); };
  openModal('viewModal');
}

function dRow(label, val) {
  return `<div><div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3);margin-bottom:3px">${label}</div><div style="font-size:14px">${esc(String(val||'—'))}</div></div>`;
}

/* ── New / Edit ───────────────────────────────────────────────── */
function openNewOrder() {
  editingId = null;
  document.getElementById('orderModalTitle').textContent = 'New Order';
  document.getElementById('orderSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Save Order';
  document.getElementById('fOrderId').value = '(auto-generated)';
  ['fName','fEmail','fTotal'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('fDate').value   = today();
  document.getElementById('fStatus').value = 'Pending';
  openModal('orderModal');
}

function editOrder(id) {
  const o = allOrders.find(x => x.id === id);
  if (!o) return;
  editingId = id;
  document.getElementById('orderModalTitle').textContent = 'Edit Order';
  document.getElementById('orderSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Update Order';
  document.getElementById('fOrderId').value = o.id;
  document.getElementById('fName').value    = o.name;
  document.getElementById('fEmail').value   = o.email;
  document.getElementById('fDate').value    = o.date;
  document.getElementById('fTotal').value   = o.total;
  document.getElementById('fStatus').value  = o.status;
  openModal('orderModal');
}

async function saveOrder() {
  const name   = document.getElementById('fName').value.trim();
  const email  = document.getElementById('fEmail').value.trim();
  const date   = document.getElementById('fDate').value;
  const total  = document.getElementById('fTotal').value;
  const status = document.getElementById('fStatus').value;

  if (!name || !email || !date || !total) { showToast('Please fill in all required fields.', 'error'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Invalid email format.', 'error'); return; }

  const btn = document.getElementById('orderSaveBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner spin"></i> Saving…';
  const payload = { name, email, date, total: parseFloat(total), status };

  try {
    if (API_URL) {
      if (editingId) await apiPost({ action: 'updateOrder', id: editingId, data: payload });
      else { const r = await apiPost({ action: 'addOrder', data: payload }); payload.id = r.id; }
    }
    const now = new Date().toISOString();
    if (editingId) {
      const idx = allOrders.findIndex(o => o.id === editingId);
      if (idx >= 0) allOrders[idx] = { ...allOrders[idx], ...payload, updatedAt: now };
    } else {
      if (!payload.id) payload.id = '#ORD-LOCAL-' + Date.now().toString().slice(-5);
      allOrders.unshift({ ...payload, createdAt: now, updatedAt: now });
    }
    applyFilters(); updateMetrics(); closeModal('orderModal');
    showToast(editingId ? 'Order updated successfully.' : 'New order created.', 'success');
  } catch (e) {
    showToast('Failed to save: ' + e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = editingId ? '<i class="fas fa-floppy-disk"></i> Update Order' : '<i class="fas fa-floppy-disk"></i> Save Order';
  }
}

/* ── Delete ───────────────────────────────────────────────────── */
function confirmDelete(id) {
  const o = allOrders.find(x => x.id === id);
  if (!o) return;
  document.getElementById('confirmText').textContent = `Order ${o.id} from ${o.name} will be permanently deleted.`;
  document.getElementById('confirmDeleteBtn').onclick = () => doDelete(id);
  openModal('confirmModal');
}

async function doDelete(id) {
  try {
    if (API_URL) await apiPost({ action: 'deleteOrder', id });
    allOrders = allOrders.filter(o => o.id !== id);
    applyFilters(); updateMetrics(); closeModal('confirmModal');
    showToast('Order deleted.', 'success');
  } catch (e) { showToast('Failed to delete: ' + e.message, 'error'); }
}

/* ── Export CSV ───────────────────────────────────────────────── */
function exportCSV() {
  const rows = [
    ['Order ID','Customer Name','Customer Email','Date','Total (USD)','Status'],
    ...filtered.map(o => [o.id, o.name, o.email, o.date, o.total, o.status])
  ];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = `Orders_${today()}.csv`;
  a.click();
  showToast(`${filtered.length} rows exported to CSV.`, 'success');
}
