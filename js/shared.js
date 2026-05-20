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
const SAMPLE_ORDERS = [
  { id:'#ORD-2024-001', name:'Sarah Johnson',   email:'sarah.j@email.com',   date:'2024-01-15', total:2450,  status:'Delivered', createdAt:'2024-01-15T08:00:00Z', updatedAt:'2024-01-15T08:00:00Z' },
  { id:'#ORD-2024-002', name:'Michael Chen',    email:'m.chen@email.com',    date:'2024-01-18', total:890,   status:'Shipped',   createdAt:'2024-01-18T09:00:00Z', updatedAt:'2024-01-18T09:00:00Z' },
  { id:'#ORD-2024-003', name:'Amanda Torres',   email:'a.torres@mail.com',   date:'2024-01-22', total:3120,  status:'Pending',   createdAt:'2024-01-22T10:00:00Z', updatedAt:'2024-01-22T10:00:00Z' },
  { id:'#ORD-2024-004', name:'James Whitmore',  email:'j.white@corp.com',    date:'2024-01-25', total:560,   status:'Cancelled', createdAt:'2024-01-25T11:00:00Z', updatedAt:'2024-01-25T11:00:00Z' },
  { id:'#ORD-2024-005', name:'Priya Sharma',    email:'priya.s@tech.io',     date:'2024-02-03', total:1780,  status:'Delivered', createdAt:'2024-02-03T08:00:00Z', updatedAt:'2024-02-03T08:00:00Z' },
  { id:'#ORD-2024-006', name:'Carlos Rivera',   email:'c.rivera@biz.co',     date:'2024-02-07', total:4200,  status:'Pending',   createdAt:'2024-02-07T13:00:00Z', updatedAt:'2024-02-07T13:00:00Z' },
  { id:'#ORD-2024-007', name:'Emily Park',      email:'emily.p@web.net',     date:'2024-02-11', total:930,   status:'Shipped',   createdAt:'2024-02-11T07:00:00Z', updatedAt:'2024-02-11T07:00:00Z' },
  { id:'#ORD-2024-008', name:'David Okonkwo',   email:'d.okon@ng.com',       date:'2024-02-14', total:2100,  status:'Delivered', createdAt:'2024-02-14T09:00:00Z', updatedAt:'2024-02-14T09:00:00Z' },
  { id:'#ORD-2024-009', name:'Yuki Tanaka',     email:'y.tanaka@jp.co',      date:'2024-03-01', total:750,   status:'Pending',   createdAt:'2024-03-01T08:00:00Z', updatedAt:'2024-03-01T08:00:00Z' },
  { id:'#ORD-2024-010', name:'Fatima Al-Hassan',email:'fatima@ae.net',       date:'2024-03-05', total:5340,  status:'Delivered', createdAt:'2024-03-05T10:00:00Z', updatedAt:'2024-03-05T10:00:00Z' },
  { id:'#ORD-2024-011', name:'Lucas Menezes',   email:'l.menezes@br.io',     date:'2024-03-08', total:1210,  status:'Shipped',   createdAt:'2024-03-08T11:00:00Z', updatedAt:'2024-03-08T11:00:00Z' },
  { id:'#ORD-2024-012', name:'Olivia Bennett',  email:'o.bennett@uk.co',     date:'2024-03-12', total:670,   status:'Cancelled', createdAt:'2024-03-12T12:00:00Z', updatedAt:'2024-03-12T12:00:00Z' },
];

const SAMPLE_INVENTORY = [
  { id:'PRD-001', name:'Wireless Headphones',  category:'Electronics', stock:45,  price:89.99,  cost:42.00, status:'In Stock',   supplier:'TechCorp Ltd',    lastUpdated:'2024-01-15' },
  { id:'PRD-002', name:'USB-C Hub 7-in-1',     category:'Electronics', stock:8,   price:49.99,  cost:22.00, status:'Low Stock',  supplier:'TechCorp Ltd',    lastUpdated:'2024-02-01' },
  { id:'PRD-003', name:'Laptop Stand Adjustable', category:'Accessories', stock:62, price:39.99, cost:18.00, status:'In Stock',   supplier:'DeskPro Intl',   lastUpdated:'2024-01-20' },
  { id:'PRD-004', name:'Mechanical Keyboard',  category:'Peripherals', stock:0,   price:129.99, cost:58.00, status:'Out of Stock',supplier:'InputGear Co',    lastUpdated:'2024-02-10' },
  { id:'PRD-005', name:'Webcam 1080p HD',      category:'Electronics', stock:23,  price:69.99,  cost:30.00, status:'In Stock',   supplier:'VisualTech',      lastUpdated:'2024-01-28' },
  { id:'PRD-006', name:'Desk Lamp LED',        category:'Office',      stock:5,   price:34.99,  cost:15.00, status:'Low Stock',  supplier:'LightHouse Inc',  lastUpdated:'2024-02-05' },
  { id:'PRD-007', name:'Ergonomic Mouse',      category:'Peripherals', stock:38,  price:59.99,  cost:25.00, status:'In Stock',   supplier:'InputGear Co',    lastUpdated:'2024-01-18' },
  { id:'PRD-008', name:'Monitor Privacy Filter', category:'Accessories', stock:14, price:44.99, cost:19.00, status:'In Stock',   supplier:'ShieldTech',      lastUpdated:'2024-02-12' },
  { id:'PRD-009', name:'Cable Management Kit', category:'Accessories', stock:3,   price:19.99,  cost:7.00,  status:'Low Stock',  supplier:'OrganizeIt Co',   lastUpdated:'2024-03-01' },
  { id:'PRD-010', name:'Smart Power Strip',    category:'Electronics', stock:29,  price:54.99,  cost:24.00, status:'In Stock',   supplier:'PowerSafe Ltd',   lastUpdated:'2024-02-20' },
];

const SAMPLE_CUSTOMERS = [
  { id:'CUS-001', name:'Sarah Johnson',    email:'sarah.j@email.com',  phone:'+1 555-0101', city:'New York',      totalOrders:8,  totalSpent:12450, status:'Active',   joinDate:'2023-06-15', lastOrder:'2024-01-15' },
  { id:'CUS-002', name:'Michael Chen',     email:'m.chen@email.com',   phone:'+1 555-0102', city:'San Francisco', totalOrders:4,  totalSpent:3560,  status:'Active',   joinDate:'2023-08-20', lastOrder:'2024-01-18' },
  { id:'CUS-003', name:'Amanda Torres',    email:'a.torres@mail.com',  phone:'+1 555-0103', city:'Los Angeles',   totalOrders:3,  totalSpent:8900,  status:'Active',   joinDate:'2023-09-05', lastOrder:'2024-01-22' },
  { id:'CUS-004', name:'James Whitmore',   email:'j.white@corp.com',   phone:'+1 555-0104', city:'Chicago',       totalOrders:1,  totalSpent:560,   status:'Inactive', joinDate:'2023-11-12', lastOrder:'2024-01-25' },
  { id:'CUS-005', name:'Priya Sharma',     email:'priya.s@tech.io',    phone:'+1 555-0105', city:'Austin',        totalOrders:6,  totalSpent:9240,  status:'Active',   joinDate:'2023-07-01', lastOrder:'2024-02-03' },
  { id:'CUS-006', name:'Carlos Rivera',    email:'c.rivera@biz.co',    phone:'+1 555-0106', city:'Miami',         totalOrders:2,  totalSpent:5780,  status:'Active',   joinDate:'2023-10-18', lastOrder:'2024-02-07' },
  { id:'CUS-007', name:'Emily Park',       email:'emily.p@web.net',    phone:'+1 555-0107', city:'Seattle',       totalOrders:5,  totalSpent:4120,  status:'Active',   joinDate:'2023-08-30', lastOrder:'2024-02-11' },
  { id:'CUS-008', name:'David Okonkwo',    email:'d.okon@ng.com',      phone:'+1 555-0108', city:'Houston',       totalOrders:7,  totalSpent:14300, status:'Active',   joinDate:'2023-05-22', lastOrder:'2024-02-14' },
  { id:'CUS-009', name:'Yuki Tanaka',      email:'y.tanaka@jp.co',     phone:'+1 555-0109', city:'Portland',      totalOrders:2,  totalSpent:1900,  status:'Active',   joinDate:'2023-12-01', lastOrder:'2024-03-01' },
  { id:'CUS-010', name:'Fatima Al-Hassan', email:'fatima@ae.net',      phone:'+1 555-0110', city:'Boston',        totalOrders:9,  totalSpent:18750, status:'Active',   joinDate:'2023-04-10', lastOrder:'2024-03-05' },
  { id:'CUS-011', name:'Lucas Menezes',    email:'l.menezes@br.io',    phone:'+1 555-0111', city:'Dallas',        totalOrders:3,  totalSpent:2890,  status:'Active',   joinDate:'2023-10-05', lastOrder:'2024-03-08' },
  { id:'CUS-012', name:'Olivia Bennett',   email:'o.bennett@uk.co',    phone:'+1 555-0112', city:'Denver',        totalOrders:1,  totalSpent:670,   status:'Inactive', joinDate:'2023-11-28', lastOrder:'2024-03-12' },
];
