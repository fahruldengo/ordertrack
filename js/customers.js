/* ================================================================
   OrderTrack — customers.js
   Customer management: list, detail, add/edit, search
   ================================================================ */

let allCustomers = [];
let filteredCustomers = [];
let cSortKey = 'totalSpent';
let cSortDir = 'desc';
let cPage    = 1;
const C_PAGE_SZ = 10;
let editingCustId = null;

document.addEventListener('DOMContentLoaded', () => {
  initApp({ pageId: 'customers', title: 'Customers', subtitle: 'Manage and view your customer base' });
  loadCustomers();
});

function loadCustomers() {
  allCustomers = JSON.parse(JSON.stringify(SAMPLE_CUSTOMERS));
  applyCustFilters();
  updateCustMetrics();
}

function updateCustMetrics() {
  const t  = allCustomers.length;
  const ac = allCustomers.filter(c => c.status === 'Active').length;
  const ic = allCustomers.filter(c => c.status === 'Inactive').length;
  const tv = allCustomers.reduce((s, c) => s + (parseFloat(c.totalSpent)||0), 0);
  const ao = t ? Math.round(allCustomers.reduce((s,c)=>s+(parseInt(c.totalOrders)||0),0)/t*10)/10 : 0;

  setText('mCustTotal',     t);
  setText('mCustActive',    ac);
  setText('mCustInactive',  ic);
  setText('mCustRevenue',   formatCurrency(tv));
  setText('mCustAvgOrders', ao.toFixed(1));
}

function setText(id, val) { const el = document.getElementById(id); if(el) el.textContent = val; }

function applyCustFilters() {
  const q  = (document.getElementById('custSearch').value || '').toLowerCase();
  const st = document.getElementById('filterCustStatus').value;
  const ct = document.getElementById('filterCustCity').value;

  filteredCustomers = allCustomers.filter(c => {
    const mQ = !q || [c.id, c.name, c.email, c.phone, c.city].some(v => String(v).toLowerCase().includes(q));
    const mS = !st || c.status === st;
    const mC = !ct || c.city === ct;
    return mQ && mS && mC;
  }).sort((a, b) => {
    let av = a[cSortKey], bv = b[cSortKey];
    if (['totalOrders','totalSpent'].includes(cSortKey)) { av = parseFloat(av)||0; bv = parseFloat(bv)||0; }
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return cSortDir === 'asc' ? cmp : -cmp;
  });

  buildCityFilter();
  cPage = Math.max(1, Math.min(cPage, Math.ceil(filteredCustomers.length / C_PAGE_SZ) || 1));
  renderCustTable();
}

function buildCityFilter() {
  const sel = document.getElementById('filterCustCity');
  if (!sel) return;
  const cur = sel.value;
  const cities = [...new Set(allCustomers.map(c => c.city))].sort();
  while (sel.options.length > 1) sel.remove(1);
  cities.forEach(c => sel.add(new Option(c, c)));
  sel.value = cur;
}

function sortCust(key) {
  cSortDir = cSortKey === key && cSortDir === 'desc' ? 'asc' : 'desc';
  cSortKey = key;
  applyCustFilters();
}

function clearCustFilters() {
  document.getElementById('custSearch').value = '';
  document.getElementById('filterCustStatus').value = '';
  document.getElementById('filterCustCity').value   = '';
  cPage = 1; applyCustFilters();
}

/* ── Render Table ─────────────────────────────────────────────── */
function renderCustTable() {
  const tbody = document.getElementById('custTableBody');
  const start = (cPage - 1) * C_PAGE_SZ;
  const slice = filteredCustomers.slice(start, start + C_PAGE_SZ);

  if (!slice.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-users"></i><p>No customers found.</p><button class="btn btn-sm" onclick="clearCustFilters()">Clear Filters</button></div></td></tr>`;
  } else {
    tbody.innerHTML = slice.map(c => {
      const initials = c.name.split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase();
      const color    = c.status === 'Active' ? 'var(--accent)' : 'var(--text-3)';
      const cls      = c.status.toLowerCase();
      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              <div style="width:32px;height:32px;border-radius:50%;background:${color}22;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:${color};flex-shrink:0">${initials}</div>
              <div>
                <div style="font-weight:500">${esc(c.name)}</div>
                <div style="font-size:11px;color:var(--text-3)">${esc(c.email)}</div>
              </div>
            </div>
          </td>
          <td style="font-size:12px;color:var(--text-2)">${esc(c.phone)}</td>
          <td>${esc(c.city)}</td>
          <td style="font-weight:500;text-align:center">${c.totalOrders}</td>
          <td style="font-weight:600;font-family:var(--mono);font-size:13px">${formatCurrency(c.totalSpent)}</td>
          <td><span class="badge badge-${cls}">${esc(c.status)}</span></td>
          <td>
            <div style="display:flex;gap:4px">
              <button class="icon-btn" onclick="viewCustomer('${esc(c.id)}')" title="View Details"><i class="fas fa-eye"></i></button>
              <button class="icon-btn edit" onclick="editCustomer('${esc(c.id)}')" title="Edit"><i class="fas fa-pen"></i></button>
              <button class="icon-btn danger" onclick="confirmDeleteCust('${esc(c.id)}')" title="Delete"><i class="fas fa-trash-can"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  buildPagination('custPageBtns', 'custPageInfo', filteredCustomers.length, cPage, C_PAGE_SZ, (p) => { cPage = p; renderCustTable(); });
}

/* ── View Customer ────────────────────────────────────────────── */
function viewCustomer(id) {
  const c = allCustomers.find(x => x.id === id);
  if (!c) return;
  const cls      = c.status.toLowerCase();
  const initials = c.name.split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase();
  const color    = c.status === 'Active' ? 'var(--accent)' : 'var(--text-3)';

  document.getElementById('viewCustBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;align-items:center;gap:14px;padding-bottom:16px;border-bottom:1px solid var(--border)">
        <div style="width:52px;height:52px;border-radius:50%;background:${color}22;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;color:${color};flex-shrink:0">${initials}</div>
        <div>
          <div style="font-size:17px;font-weight:600">${esc(c.name)}</div>
          <div style="font-size:13px;color:var(--text-3)">${esc(c.id)}</div>
        </div>
        <span class="badge badge-${cls}" style="margin-left:auto">${esc(c.status)}</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
        ${dCRow('Email', c.email)} ${dCRow('Phone', c.phone)}
        ${dCRow('City', c.city)} ${dCRow('Join Date', formatDate(c.joinDate))}
        ${dCRow('Total Orders', c.totalOrders)} ${dCRow('Total Spent', formatCurrency(c.totalSpent))}
        ${dCRow('Last Order', formatDate(c.lastOrder))} ${dCRow('Avg per Order', formatCurrency(c.totalSpent / (c.totalOrders || 1)))}
      </div>
    </div>`;
  document.getElementById('viewCustEditBtn').onclick = () => { closeModal('viewCustModal'); editCustomer(id); };
  openModal('viewCustModal');
}

function dCRow(label, val) {
  return `<div><div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--text-3);margin-bottom:3px">${label}</div><div style="font-size:14px">${esc(String(val||'—'))}</div></div>`;
}

/* ── New / Edit Customer ─────────────────────────────────────── */
function openNewCustomer() {
  editingCustId = null;
  document.getElementById('custModalTitle').textContent = 'Add New Customer';
  document.getElementById('custSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Add Customer';
  ['fCustName','fCustEmail','fCustPhone','fCustCity'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('fCustStatus').value   = 'Active';
  document.getElementById('fCustJoinDate').value = today();
  openModal('custModal');
}

function editCustomer(id) {
  const c = allCustomers.find(x => x.id === id);
  if (!c) return;
  editingCustId = id;
  document.getElementById('custModalTitle').textContent = 'Edit Customer';
  document.getElementById('custSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Update Customer';
  document.getElementById('fCustName').value     = c.name;
  document.getElementById('fCustEmail').value    = c.email;
  document.getElementById('fCustPhone').value    = c.phone;
  document.getElementById('fCustCity').value     = c.city;
  document.getElementById('fCustStatus').value   = c.status;
  document.getElementById('fCustJoinDate').value = c.joinDate;
  openModal('custModal');
}

function saveCustomer() {
  const name     = document.getElementById('fCustName').value.trim();
  const email    = document.getElementById('fCustEmail').value.trim();
  const phone    = document.getElementById('fCustPhone').value.trim();
  const city     = document.getElementById('fCustCity').value.trim();
  const status   = document.getElementById('fCustStatus').value;
  const joinDate = document.getElementById('fCustJoinDate').value;

  if (!name || !email) { showToast('Name and email are required.', 'error'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Invalid email format.', 'error'); return; }

  if (editingCustId) {
    const idx = allCustomers.findIndex(c => c.id === editingCustId);
    if (idx >= 0) allCustomers[idx] = { ...allCustomers[idx], name, email, phone, city, status, joinDate };
    showToast('Customer updated.', 'success');
  } else {
    const id = 'CUS-' + String(allCustomers.length + 1).padStart(3, '0');
    allCustomers.push({ id, name, email, phone, city, status, joinDate, totalOrders: 0, totalSpent: 0, lastOrder: '—' });
    showToast('Customer added.', 'success');
  }

  applyCustFilters(); updateCustMetrics(); closeModal('custModal');
}

/* ── Delete ──────────────────────────────────────────────────── */
function confirmDeleteCust(id) {
  const c = allCustomers.find(x => x.id === id);
  if (!c) return;
  document.getElementById('confirmText').textContent = `Customer "${c.name}" (${c.id}) will be permanently deleted.`;
  document.getElementById('confirmDeleteBtn').onclick = () => {
    allCustomers = allCustomers.filter(x => x.id !== id);
    applyCustFilters(); updateCustMetrics(); closeModal('confirmModal');
    showToast('Customer deleted.', 'success');
  };
  openModal('confirmModal');
}

/* ── Export ──────────────────────────────────────────────────── */
function exportCustCSV() {
  const rows = [
    ['Customer ID','Name','Email','Phone','City','Total Orders','Total Spent','Status','Join Date'],
    ...filteredCustomers.map(c => [c.id, c.name, c.email, c.phone, c.city, c.totalOrders, c.totalSpent, c.status, c.joinDate])
  ];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a   = document.createElement('a');
  a.href     = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = `Customers_${today()}.csv`;
  a.click();
  showToast(`${filteredCustomers.length} customers exported.`, 'success');
}
