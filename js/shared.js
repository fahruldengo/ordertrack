/* ================================================================
   OrderTrack — shared.js
   Sidebar, topbar, API calls, toast, modal, sample data, utils
   ================================================================ */

/* ── Global State ─────────────────────────────────────────────── */
let API_URL = localStorage.getItem('ot_api_url') || 'https://script.google.com/macros/s/AKfycbw9SrThvtEHoodcAj7ahavcPjYVApanM48jIbWjYZlVjpzjkomp3JuvvOYCKAVhWYQkdw/exec';

/* ── Sidebar / App Init ───────────────────────────────────────── */
const NAV_MAIN = [
  { id: 'dashboard',  label: 'Dashboard',        icon: 'fa-gauge-high',     href: 'index.html'      },
  { id: 'orders',     label: 'Order Management', icon: 'fa-clipboard-list', href: 'orders.html',    badge: 'pendingBadge' },
  { id: 'inventory',  label: 'Inventory',        icon: 'fa-boxes',          href: 'inventory.html', badge: 'lowstockBadge' },
  { id: 'customers',  label: 'Customers',        icon: 'fa-users',          href: 'customers.html'  },
  { id: 'analytics',  label: 'Analytics',        icon: 'fa-chart-line',     href: 'analytics.html'  },
];
const NAV_SUPPORT = [
  { id: 'help',      label: 'Help Center', icon: 'fa-circle-question', href: 'help.html'     },
  { id: 'settings',  label: 'Settings',    icon: 'fa-gear',            href: 'settings.html' },
];

function initApp({ pageId, title, subtitle = '' }) {
  injectSidebar(pageId);
  injectTopbar(title, subtitle);
  initConfigBar();
  updateSidebarBadges();
}

function injectSidebar(activeId) {
  const el = document.getElementById('sidebar-placeholder');
  if (!el) return;

  const navHTML = (items) => items.map(item => `
    <a class="nav-item${item.id === activeId ? ' active' : ''}" href="${item.href}" data-page="${item.id}">
      <i class="fas ${item.icon}" aria-hidden="true"></i>
      <span>${item.label}</span>
      ${item.badge ? `<span class="nav-badge" id="${item.badge}" data-count="0">0</span>` : ''}
    </a>`).join('');

  el.innerHTML = `
    <aside class="sidebar">
      <div class="sb-header">
        <div class="sb-logo">
          <div class="sb-logo-icon"><i class="fas fa-boxes-stacked" aria-hidden="true"></i></div>
          <div class="sb-logo-text">Order Track<span>Management System</span></div>
        </div>
      </div>
      <nav class="sb-nav" aria-label="Main navigation">
        <div class="sb-section-label">Main Menu</div>
        ${navHTML(NAV_MAIN)}
        <div class="sb-section-label" style="margin-top:12px">Support</div>
        ${navHTML(NAV_SUPPORT)}
      </nav>
      <div class="sb-footer">
        <div class="nav-item" style="cursor:default" aria-label="Current user: Fahrul Dengo, Administrator">
          <div class="avatar-sm">OM</div>
          <div style="flex:1;min-width:0">
            <span style="color:rgba(255,255,255,.8);font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Order Manager</span>
            <span style="color:rgba(255,255,255,.35);font-size:11px">Administrator</span>
          </div>
        </div>
      </div>
    </aside>`;
}

function injectTopbar(title, subtitle) {
  const el = document.getElementById('topbar-placeholder');
  if (!el) return;

  el.innerHTML = `
    <header class="topbar">
      <div class="topbar-left">
        <h1>${title}</h1>
        ${subtitle ? `<p>${subtitle}</p>` : ''}
      </div>
      <div class="topbar-right">
        <div class="topbar-sync" id="syncStatusBtn" onclick="handleSyncClick()" title="Sinkronisasi data">
          <span class="sync-dot" id="syncDot"></span>
          <span id="syncLabel">Connecting…</span>
          <i class="fas fa-rotate-right" id="syncIcon" style="font-size:11px"></i>
        </div>
        <div class="topbar-avatar" title="Order Manager">OM</div>
      </div>
    </header>`;

  // Set initial sync state
  if (API_URL) setSyncState('ok');
  else         setSyncState('local');
}

function initConfigBar() {
  const bar = document.getElementById('configBar');
  if (!bar) return;
  const input = document.getElementById('apiUrlInput');
  if (input) input.value = API_URL;
  bar.style.display = API_URL ? 'none' : 'flex';
}

function saveApiUrl() {
  const url = (document.getElementById('apiUrlInput').value || '').trim();
  if (!url.startsWith('https://script.google.com')) {
    showToast('URL tidak valid. Gunakan Google Apps Script Web App URL.', 'error'); return;
  }
  API_URL = url;
  localStorage.setItem('ot_api_url', url);
  document.getElementById('configBar').style.display = 'none';
  showToast('Berhasil terhubung ke Google Sheets!', 'success');
  setSyncState('ok');
  if (typeof onApiConnected === 'function') onApiConnected();
}

function skipConfig() {
  document.getElementById('configBar').style.display = 'none';
  showToast('Menggunakan data lokal (offline mode).', 'info');
}

/* ── Sync UI ──────────────────────────────────────────────────── */
function setSyncState(state) {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncLabel');
  const ico = document.getElementById('syncIcon');
  if (!dot) return;
  dot.className = 'sync-dot';
  if (ico) ico.className = 'fas fa-rotate-right';
  if (state === 'loading') { dot.classList.add('loading'); if(lbl) lbl.textContent = 'Syncing…'; if(ico) ico.classList.add('spin'); }
  else if (state === 'ok')    { if(lbl) lbl.textContent = 'Connected'; }
  else if (state === 'error') { dot.classList.add('error'); if(lbl) lbl.textContent = 'Error'; }
  else { dot.classList.add('local'); if(lbl) lbl.textContent = 'Local Mode'; }
}

function handleSyncClick() {
  if (typeof syncData === 'function') syncData();
}

function updateSidebarBadges() {
  // Pending orders badge
  const orders = SAMPLE_ORDERS;
  const pending = orders.filter(o => o.status === 'Pending').length;
  const pb = document.getElementById('pendingBadge');
  if (pb) { pb.textContent = pending; pb.dataset.count = pending; pb.style.display = pending > 0 ? '' : 'none'; }

  // Low stock badge
  const inv = SAMPLE_INVENTORY;
  const low = inv.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').length;
  const lb = document.getElementById('lowstockBadge');
  if (lb) { lb.textContent = low; lb.dataset.count = low; lb.style.display = low > 0 ? '' : 'none'; }
}

/* ── API ──────────────────────────────────────────────────────── */
async function apiGet(action, params = {}) {
  if (!API_URL) throw new Error('No API URL configured');
  const qs  = new URLSearchParams({ action, ...params }).toString();
  const res = await fetch(`${API_URL}?${qs}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

async function apiPost(payload) {
  if (!API_URL) throw new Error('No API URL configured');
  const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

/* ── Toast ────────────────────────────────────────────────────── */
function showToast(msg, type = 'info', duration = 3500) {
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info', warning: 'fa-triangle-exclamation' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="fas ${icons[type] || icons.info}" aria-hidden="true"></i><span class="toast-msg">${msg}</span>`;
  document.getElementById('toastContainer').appendChild(t);
  setTimeout(() => {
    t.style.transition = 'all .3s'; t.style.opacity = '0'; t.style.transform = 'translateX(20px)';
    setTimeout(() => t.remove(), 300);
  }, duration);
}

/* ── Modal ────────────────────────────────────────────────────── */
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

window.addEventListener('click', e => {
  document.querySelectorAll('.modal-backdrop.open').forEach(m => {
    if (e.target === m) m.classList.remove('open');
  });
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
});

/* ── Utilities ────────────────────────────────────────────────── */
function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function today() { return new Date().toISOString().split('T')[0]; }

function formatDate(d) {
  if (!d) return '—';
  try { return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
  catch { return d; }
}

function formatDateTime(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return d; }
}

function formatCurrency(n) {
  return 'Rp' + (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function buildPagination(containerId, infoId, total, currentPage, pageSize, onPageChange) {
  const pages = Math.ceil(total / pageSize) || 1;
  const start = (currentPage - 1) * pageSize + 1;
  const end   = Math.min(currentPage * pageSize, total);
  const info  = document.getElementById(infoId);
  if (info) info.textContent = total ? `Showing ${start}–${end} of ${total}` : 'No results';

  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = '';

  const add = (label, pg, disabled, active) => {
    const b = document.createElement('button');
    b.className = 'page-btn' + (active ? ' active' : '');
    b.disabled  = disabled;
    b.innerHTML = label;
    b.onclick   = () => onPageChange(pg);
    cont.appendChild(b);
  };

  add('<i class="fas fa-chevron-left"></i>', currentPage - 1, currentPage <= 1, false);
  for (let i = Math.max(1, currentPage - 2); i <= Math.min(pages, currentPage + 2); i++)
    add(i, i, false, i === currentPage);
  add('<i class="fas fa-chevron-right"></i>', currentPage + 1, currentPage >= pages, false);
}

function buildDateOptions(selectId, dates) {
  const sel    = document.getElementById(selectId);
  if (!sel) return;
  const months = [...new Set(dates.map(d => String(d).slice(0, 7)))].sort().reverse();
  while (sel.options.length > 1) sel.remove(1);
  months.forEach(m => {
    const opt = new Option(new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), m);
    sel.add(opt);
  });
}

/* ── Sample Data ──────────────────────────────────────────────── */
const SAMPLE_ORDERS = [];

const SAMPLE_INVENTORY = [];

const SAMPLE_CUSTOMERS = [];
