/* ================================================================
   OrderTrack — inventory.js
   Inventory management: CRUD, stock tracking, alerts
   ================================================================ */

let allItems = [];
let filteredItems = [];
let invSortKey = 'name';
let invSortDir = 'asc';
let invPage    = 1;
const INV_PAGE_SZ = 10;
let editingItemId = null;

const CATEGORIES = ['Electronics','Accessories','Peripherals','Office','Furniture','Other'];
const STATUS_MAP  = { 'In Stock': 'instock', 'Low Stock': 'lowstock', 'Out of Stock': 'outstock' };

document.addEventListener('DOMContentLoaded', () => {
  initApp({ pageId: 'inventory', title: 'Inventory', subtitle: 'Manage your product stock and catalog' });
  loadInventory();
});

function loadInventory() {
  allItems = JSON.parse(JSON.stringify(SAMPLE_INVENTORY));
  allItems.forEach(item => {
    item.status = item.stock <= 0 ? 'Out of Stock' : item.stock <= 10 ? 'Low Stock' : 'In Stock';
  });
  buildCategoryFilter();
  applyInvFilters();
  updateInvMetrics();
}

function updateInvMetrics() {
  const t  = allItems.length;
  const is = allItems.filter(i => i.status === 'In Stock').length;
  const ls = allItems.filter(i => i.status === 'Low Stock').length;
  const os = allItems.filter(i => i.status === 'Out of Stock').length;
  const tv = allItems.reduce((s,i) => s + (parseFloat(i.price)||0) * (parseInt(i.stock)||0), 0);

  setText('mInvTotal',    t);
  setText('mInvInStock',  is);
  setText('mInvLowStock', ls);
  setText('mInvOutStock', os);
  setText('mInvValue',    formatCurrency(tv));
  const lb = document.getElementById('lowstockBadge');
  if (lb) { lb.textContent = ls + os; lb.style.display = (ls + os) > 0 ? '' : 'none'; }
}

function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

function buildCategoryFilter() {
  const sel = document.getElementById('filterCategory');
  if (!sel) return;
  const cats = [...new Set(allItems.map(i => i.category))].sort();
  while (sel.options.length > 1) sel.remove(1);
  cats.forEach(c => sel.add(new Option(c, c)));
}

function applyInvFilters() {
  const q  = (document.getElementById('invSearch').value || '').toLowerCase();
  const st = document.getElementById('filterStockStatus').value;
  const ct = document.getElementById('filterCategory').value;

  filteredItems = allItems.filter(i => {
    const mQ = !q || [i.id, i.name, i.supplier, i.category].some(v => String(v).toLowerCase().includes(q));
    const mS = !st || i.status === st;
    const mC = !ct || i.category === ct;
    return mQ && mS && mC;
  }).sort((a, b) => {
    let av = a[invSortKey], bv = b[invSortKey];
    if (['stock','price','cost'].includes(invSortKey)) { av = parseFloat(av)||0; bv = parseFloat(bv)||0; }
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return invSortDir === 'asc' ? cmp : -cmp;
  });

  invPage = Math.max(1, Math.min(invPage, Math.ceil(filteredItems.length / INV_PAGE_SZ) || 1));
  renderInvTable();
}

function sortInv(key) {
  invSortDir = invSortKey === key && invSortDir === 'asc' ? 'desc' : 'asc';
  invSortKey = key;
  applyInvFilters();
}

function clearInvFilters() {
  document.getElementById('invSearch').value = '';
  document.getElementById('filterStockStatus').value = '';
  document.getElementById('filterCategory').value    = '';
  invPage = 1; applyInvFilters();
}

function renderInvTable() {
  const tbody = document.getElementById('invTableBody');
  const start = (invPage - 1) * INV_PAGE_SZ;
  const slice = filteredItems.slice(start, start + INV_PAGE_SZ);

  if (!slice.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-box-open"></i><p>No products match your filters.</p><button class="btn btn-sm" onclick="clearInvFilters()">Clear Filters</button></div></td></tr>`;
  } else {
    tbody.innerHTML = slice.map(i => {
      const cls   = STATUS_MAP[i.status] || 'instock';
      const pct   = Math.min(100, Math.round((i.stock / 50) * 100));
      const color = i.status === 'In Stock' ? '#10b981' : i.status === 'Low Stock' ? '#f59e0b' : '#ef4444';
      return `
        <tr>
          <td><span style="font-family:var(--mono);font-size:12px;color:var(--text-2)">${esc(i.id)}</span></td>
          <td>
            <div style="font-weight:500">${esc(i.name)}</div>
            <div style="font-size:11px;color:var(--text-3)">${esc(i.supplier)}</div>
          </td>
          <td><span class="tag">${esc(i.category)}</span></td>
          <td>
            <div class="stock-cell">
              <span class="stock-num" style="color:${color}">${i.stock}</span>
              <div style="flex:1;max-width:60px">
                <div class="stat-bar"><div class="stat-bar-fill" style="width:${pct}%;background:${color}"></div></div>
              </div>
            </div>
          </td>
          <td style="font-family:var(--mono);font-size:13px;font-weight:500">${formatCurrency(i.price)}</td>
          <td style="font-family:var(--mono);font-size:12px;color:var(--text-2)">${formatCurrency(i.cost)}</td>
          <td><span class="badge badge-${cls}">${esc(i.status)}</span></td>
          <td>
            <div style="display:flex;gap:4px">
              <button class="icon-btn edit" onclick="editItem('${esc(i.id)}')" title="Edit"><i class="fas fa-pen"></i></button>
              <button class="icon-btn" onclick="adjustStock('${esc(i.id)}')" title="Adjust Stock"><i class="fas fa-sliders"></i></button>
              <button class="icon-btn danger" onclick="confirmDeleteItem('${esc(i.id)}')" title="Delete"><i class="fas fa-trash-can"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  buildPagination('invPageBtns', 'invPageInfo', filteredItems.length, invPage, INV_PAGE_SZ, (p) => { invPage = p; renderInvTable(); });
}

/* ── New / Edit Item ─────────────────────────────────────────── */
function openNewItem() {
  editingItemId = null;
  document.getElementById('itemModalTitle').textContent = 'Add New Product';
  document.getElementById('itemSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Add Product';
  ['fItemId','fItemName','fItemSupplier','fItemCost','fItemPrice','fItemStock'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('fItemCategory').value = 'Electronics';
  document.getElementById('fItemId').value = 'PRD-' + String(allItems.length + 1).padStart(3, '0');
  openModal('itemModal');
}

function editItem(id) {
  const i = allItems.find(x => x.id === id);
  if (!i) return;
  editingItemId = id;
  document.getElementById('itemModalTitle').textContent = 'Edit Product';
  document.getElementById('itemSaveBtn').innerHTML = '<i class="fas fa-floppy-disk"></i> Update Product';
  document.getElementById('fItemId').value       = i.id;
  document.getElementById('fItemName').value     = i.name;
  document.getElementById('fItemCategory').value = i.category;
  document.getElementById('fItemSupplier').value = i.supplier;
  document.getElementById('fItemPrice').value    = i.price;
  document.getElementById('fItemCost').value     = i.cost;
  document.getElementById('fItemStock').value    = i.stock;
  openModal('itemModal');
}

function saveItem() {
  const name     = document.getElementById('fItemName').value.trim();
  const category = document.getElementById('fItemCategory').value;
  const supplier = document.getElementById('fItemSupplier').value.trim();
  const price    = parseFloat(document.getElementById('fItemPrice').value) || 0;
  const cost     = parseFloat(document.getElementById('fItemCost').value)  || 0;
  const stock    = parseInt(document.getElementById('fItemStock').value)   || 0;

  if (!name || !supplier) { showToast('Name and supplier are required.', 'error'); return; }

  const status = stock <= 0 ? 'Out of Stock' : stock <= 10 ? 'Low Stock' : 'In Stock';
  const now    = today();

  if (editingItemId) {
    const idx = allItems.findIndex(i => i.id === editingItemId);
    if (idx >= 0) allItems[idx] = { ...allItems[idx], name, category, supplier, price, cost, stock, status, lastUpdated: now };
    showToast('Product updated.', 'success');
  } else {
    const id = 'PRD-' + String(allItems.length + 1).padStart(3, '0');
    allItems.push({ id, name, category, supplier, price, cost, stock, status, lastUpdated: now });
    showToast('Product added.', 'success');
  }

  applyInvFilters(); updateInvMetrics(); closeModal('itemModal');
}

/* ── Adjust Stock ────────────────────────────────────────────── */
function adjustStock(id) {
  const i = allItems.find(x => x.id === id);
  if (!i) return;
  document.getElementById('adjItemName').textContent = i.name;
  document.getElementById('adjCurrentStock').textContent = i.stock;
  document.getElementById('adjQty').value = '';
  document.getElementById('adjSaveBtn').onclick = () => {
    const qty    = parseInt(document.getElementById('adjQty').value) || 0;
    const action = document.getElementById('adjAction').value;
    const idx    = allItems.findIndex(x => x.id === id);
    if (idx < 0) return;
    let newStock = action === 'add' ? allItems[idx].stock + qty
                 : action === 'sub' ? Math.max(0, allItems[idx].stock - qty) : qty;
    allItems[idx].stock  = newStock;
    allItems[idx].status = newStock <= 0 ? 'Out of Stock' : newStock <= 10 ? 'Low Stock' : 'In Stock';
    allItems[idx].lastUpdated = today();
    applyInvFilters(); updateInvMetrics(); closeModal('adjModal');
    showToast(`Stock updated to ${newStock}.`, 'success');
  };
  openModal('adjModal');
}

/* ── Delete ──────────────────────────────────────────────────── */
function confirmDeleteItem(id) {
  const i = allItems.find(x => x.id === id);
  if (!i) return;
  document.getElementById('confirmText').textContent = `Product "${i.name}" (${i.id}) will be permanently deleted.`;
  document.getElementById('confirmDeleteBtn').onclick = () => {
    allItems = allItems.filter(x => x.id !== id);
    applyInvFilters(); updateInvMetrics(); closeModal('confirmModal');
    showToast('Product deleted.', 'success');
  };
  openModal('confirmModal');
}

/* ── Export ──────────────────────────────────────────────────── */
function exportInvCSV() {
  const rows = [
    ['Product ID','Name','Category','Stock','Price (USD)','Cost (USD)','Status','Supplier','Last Updated'],
    ...filteredItems.map(i => [i.id, i.name, i.category, i.stock, i.price, i.cost, i.status, i.supplier, i.lastUpdated])
  ];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = `Inventory_${today()}.csv`;
  a.click();
  showToast(`${filteredItems.length} products exported.`, 'success');
}
