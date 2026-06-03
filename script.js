/* ═══════════════════════════════════════════════════
   AgroSys — script.js
   Roles:  salesperson (PIN 1111) → Sales Input only
           manager     (PIN 9999) → All sections
   Real-time sync: localStorage + storage event
═══════════════════════════════════════════════════ */

/* ── Auth config ──────────────────────────────── */
const PINS = {
  salesperson: '1111',
  manager:     '9999'
};

/* ── Nav config per role ──────────────────────── */
const NAV = {
  salesperson: [
    { id: 'salesInput', label: 'Record Sale', icon: 'ti-plus-square', group: null }
  ],
  manager: [
    { id: 'salesInput', label: 'Record Sale',  icon: 'ti-plus-square',  group: 'Sales' },
    { id: 'salesLog',   label: 'Sales Log',    icon: 'ti-receipt',      group: 'Sales' },
    { id: 'dashboard',  label: 'Dashboard',    icon: 'ti-layout-dashboard', group: 'Reports' },
    { id: 'inventory',  label: 'Inventory',    icon: 'ti-package',      group: 'Reports' },
    { id: 'reports',    label: 'Analytics',    icon: 'ti-chart-bar',    group: 'Reports' }
  ]
};

/* ── State ────────────────────────────────────── */
let currentRole = null;
let selectedRole = null;
let sales        = [];
let inventory    = [];
let revChart, prodChart, pieChart, monthChart;

/* ── Persistence ──────────────────────────────── */
function loadData() {
  sales     = JSON.parse(localStorage.getItem('agro_sales')     || '[]');
  inventory = JSON.parse(localStorage.getItem('agro_inventory') || '[]');
}

function saveData() {
  localStorage.setItem('agro_sales',     JSON.stringify(sales));
  localStorage.setItem('agro_inventory', JSON.stringify(inventory));
}

/* ── Real-time: listen for changes from other tabs ── */
window.addEventListener('storage', e => {
  if (e.key === 'agro_sales' || e.key === 'agro_inventory') {
    loadData();
    refreshAll();
    if (e.key === 'agro_sales' && e.newValue !== e.oldValue) {
      const newSales = JSON.parse(e.newValue || '[]');
      const oldSales = JSON.parse(e.oldValue || '[]');
      if (newSales.length > oldSales.length) {
        const latest = newSales[newSales.length - 1];
        showToast(`📥 New sale: ${latest.product} — ${fmt(latest.total)}`);
      }
    }
  }
});

/* ── Helpers ──────────────────────────────────── */
function fmt(n) {
  return 'KES ' + Number(n).toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function isToday(iso) {
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() &&
         d.getMonth()    === n.getMonth()    &&
         d.getDate()     === n.getDate();
}

/* ── Login ────────────────────────────────────── */
function selectRole(role) {
  selectedRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('selected'));
  document.getElementById('roleBtn-' + role).classList.add('selected');
  document.getElementById('loginPin').focus();
  document.getElementById('loginError').style.display = 'none';
}

function doLogin() {
  const pin = document.getElementById('loginPin').value.trim();
  const err = document.getElementById('loginError');

  if (!selectedRole) { err.textContent = 'Please select a role first.'; err.style.display = 'block'; return; }
  if (pin !== PINS[selectedRole]) { err.textContent = 'Incorrect PIN. Try again.'; err.style.display = 'block'; return; }

  currentRole = selectedRole;
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appShell').style.display    = 'flex';

  document.getElementById('roleLabel').textContent  = currentRole === 'manager' ? 'Manager' : 'Salesperson';
  document.getElementById('footerUser').textContent = 'Signed in as ' + (currentRole === 'manager' ? 'Manager' : 'Salesperson');

  buildNav();
  loadData();
  refreshAll();

  const defaultSection = currentRole === 'manager' ? 'dashboard' : 'salesInput';
  showSection(defaultSection);
}

function logout() {
  currentRole = null;
  selectedRole = null;
  document.getElementById('loginPin').value = '';
  document.getElementById('loginError').style.display = 'none';
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('selected'));
  document.getElementById('appShell').style.display    = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  destroyCharts();
}

/* ── Nav ──────────────────────────────────────── */
function buildNav() {
  const nav   = document.getElementById('sidebarNav');
  const items = NAV[currentRole];
  nav.innerHTML = '';
  let lastGroup = null;

  items.forEach(item => {
    if (item.group && item.group !== lastGroup) {
      const lbl = document.createElement('div');
      lbl.className   = 'nav-section-label';
      lbl.textContent = item.group;
      nav.appendChild(lbl);
      lastGroup = item.group;
    }
    const el = document.createElement('div');
    el.className = 'nav-item';
    el.id        = 'nav-' + item.id;
    el.innerHTML = `<i class="ti ${item.icon}" aria-hidden="true"></i> ${item.label}`;
    el.onclick   = () => showSection(item.id);
    nav.appendChild(el);
  });
}

function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const sec = document.getElementById(id);
  const nav = document.getElementById('nav-' + id);
  if (sec) sec.classList.add('active');
  if (nav) nav.classList.add('active');
  if (id === 'dashboard')  { renderDashboard(); }
  if (id === 'reports')    { renderReports(); }
  if (id === 'salesLog')   { renderSalesLog(); }
  if (id === 'inventory')  { renderInventory(); }
  if (id === 'salesInput') { renderTodaySales(); }
}

/* ── Refresh all visible data ─────────────────── */
function refreshAll() {
  const active = document.querySelector('.section.active');
  if (!active) return;
  const id = active.id;
  if (id === 'dashboard')  renderDashboard();
  if (id === 'reports')    renderReports();
  if (id === 'salesLog')   renderSalesLog();
  if (id === 'inventory')  renderInventory();
  if (id === 'salesInput') renderTodaySales();
}

/* ══ SALES INPUT ════════════════════════════════ */
function addSale() {
  const p  = document.getElementById('product').value.trim();
  const pr = parseFloat(document.getElementById('price').value);
  const q  = parseInt(document.getElementById('qty').value);

  if (!p || isNaN(pr) || isNaN(q) || pr <= 0 || q <= 0) {
    showToast('⚠ Please fill all fields correctly'); return;
  }

  sales.push({ id: Date.now(), product: p, price: pr, qty: q, total: pr * q, date: new Date().toISOString() });
  saveData();
  renderTodaySales();

  document.getElementById('product').value = '';
  document.getElementById('price').value   = '';
  document.getElementById('qty').value     = '';
  document.getElementById('product').focus();
  showToast('✓ Sale recorded');
}

function renderTodaySales() {
  const today  = sales.filter(s => isToday(s.date));
  const tb     = document.getElementById('todayTable');
  const cnt    = document.getElementById('todayCount');
  if (cnt) cnt.textContent = today.length;

  if (!today.length) {
    tb.innerHTML = '<tr><td colspan="5" class="empty-state">No sales recorded today.</td></tr>'; return;
  }
  tb.innerHTML = today.slice().reverse().map(s => `
    <tr>
      <td style="font-weight:500">${s.product}</td>
      <td>${s.qty}</td>
      <td class="mono">${fmt(s.price)}</td>
      <td class="mono" style="font-weight:600">${fmt(s.total)}</td>
      <td style="color:var(--muted);font-size:12px">${new Date(s.date).toLocaleTimeString('en-KE',{hour:'2-digit',minute:'2-digit'})}</td>
    </tr>`).join('');
}

/* ══ SALES LOG (manager) ════════════════════════ */
function renderSalesLog() {
  const q        = (document.getElementById('salesSearch') || {}).value || '';
  const filtered = sales.filter(s => s.product.toLowerCase().includes(q.toLowerCase()));
  const tb       = document.getElementById('salesLogTable');

  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="6" class="empty-state">No sales found.</td></tr>'; return;
  }
  tb.innerHTML = filtered.slice().reverse().map(s => `
    <tr>
      <td style="font-weight:500">${s.product}</td>
      <td>${s.qty}</td>
      <td class="mono">${fmt(s.price)}</td>
      <td class="mono" style="font-weight:600">${fmt(s.total)}</td>
      <td style="color:var(--muted);font-size:12px">
        ${new Date(s.date).toLocaleDateString('en-KE',{day:'numeric',month:'short',year:'numeric'})}
        ${new Date(s.date).toLocaleTimeString('en-KE',{hour:'2-digit',minute:'2-digit'})}
      </td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="deleteSale(${s.id})">
          <i class="ti ti-trash"></i>
        </button>
      </td>
    </tr>`).join('');
}

function deleteSale(id) {
  sales = sales.filter(s => s.id !== id);
  saveData();
  renderSalesLog();
  showToast('Sale removed');
}

/* ══ DASHBOARD ══════════════════════════════════ */
function renderDashboard() {
  document.getElementById('dash-date').textContent =
    new Date().toLocaleDateString('en-KE', { weekday:'long', day:'numeric', month:'long', year:'numeric' });

  const total  = sales.reduce((a, s) => a + s.total, 0);
  const profit = total * 0.2;

  document.getElementById('totalSales').textContent   = fmt(total);
  document.getElementById('profit').textContent       = fmt(profit);
  document.getElementById('salesCount').textContent   = sales.length + ' transaction' + (sales.length !== 1 ? 's' : '');
  document.getElementById('inventoryCount').textContent = inventory.length;

  const low = inventory.filter(i => i.qty <= i.threshold).length;
  const ln  = document.getElementById('lowStockNote');
  ln.textContent = low ? low + ' low stock alert' + (low > 1 ? 's' : '') : 'All items OK';
  ln.style.color = low ? 'var(--red)' : '';

  const byProd = {};
  sales.forEach(s => { byProd[s.product] = (byProd[s.product] || 0) + s.total; });
  const top = Object.entries(byProd).sort((a, b) => b[1] - a[1])[0];
  document.getElementById('topProduct').textContent = top ? top[0] : '—';

  const recent = document.getElementById('recentSalesTable');
  const last5  = sales.slice().reverse().slice(0, 5);
  recent.innerHTML = last5.length
    ? last5.map(s => `<tr>
        <td style="font-weight:500">${s.product}</td>
        <td>${s.qty}</td>
        <td class="mono">${fmt(s.price)}</td>
        <td class="mono" style="font-weight:600">${fmt(s.total)}</td>
        <td style="color:var(--muted);font-size:12px">${new Date(s.date).toLocaleDateString('en-KE',{day:'numeric',month:'short'})}</td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="empty-state">No sales yet</td></tr>';

  renderDashCharts();
}

function destroyCharts() {
  [revChart, prodChart, pieChart, monthChart].forEach(c => { if (c) c.destroy(); });
  revChart = prodChart = pieChart = monthChart = null;
}

function renderDashCharts() {
  const GRN  = '#1f4e3d', GRN2 = '#2e6d55';

  const dailyMap = {};
  sales.forEach(s => { const d = s.date.slice(0, 10); dailyMap[d] = (dailyMap[d] || 0) + s.total; });
  const days    = Object.keys(dailyMap).sort().slice(-14);
  const dayVals = days.map(d => dailyMap[d]);

  if (revChart) revChart.destroy();
  const ctx1 = document.getElementById('revenueChart');
  if (ctx1) revChart = new Chart(ctx1, {
    type: 'line',
    data: {
      labels: days.map(d => new Date(d).toLocaleDateString('en-KE', { day:'numeric', month:'short' })),
      datasets: [{ label:'Revenue', data:dayVals, borderColor:GRN, backgroundColor:'rgba(31,78,61,.08)',
        fill:true, tension:.35, pointRadius:3, pointBackgroundColor:GRN }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } },
      scales: {
        x: { grid:{ display:false }, ticks:{ font:{ size:11 } } },
        y: { grid:{ color:'rgba(0,0,0,.05)' }, ticks:{ callback:v=>'KES '+v.toLocaleString(), font:{ size:11 } } }
      }}
  });

  const byProd = {};
  sales.forEach(s => { byProd[s.product] = (byProd[s.product] || 0) + s.total; });
  const sorted = Object.entries(byProd).sort((a, b) => b[1] - a[1]).slice(0, 6);

  if (prodChart) prodChart.destroy();
  const ctx2 = document.getElementById('productChart');
  if (ctx2) prodChart = new Chart(ctx2, {
    type: 'bar',
    data: {
      labels: sorted.map(e => e[0]),
      datasets: [{ label:'Revenue', data:sorted.map(e=>e[1]),
        backgroundColor:[GRN,GRN2,'#0f6e56','#3d8a6e','#085041','#04342c'], borderRadius:5 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } },
      scales: {
        x: { grid:{ display:false }, ticks:{ font:{ size:11 } } },
        y: { grid:{ color:'rgba(0,0,0,.05)' }, ticks:{ callback:v=>'KES '+v.toLocaleString(), font:{ size:11 } } }
      }}
  });
}

/* ══ INVENTORY ══════════════════════════════════ */
function addInventory() {
  const n   = document.getElementById('itemName').value.trim();
  const q   = parseInt(document.getElementById('itemQty').value);
  const u   = document.getElementById('itemUnit').value;
  const thr = parseInt(document.getElementById('itemThreshold').value) || 10;

  if (!n || isNaN(q)) { showToast('⚠ Fill item name and quantity'); return; }

  const existing = inventory.find(i => i.name.toLowerCase() === n.toLowerCase());
  if (existing) { existing.qty += q; showToast('✓ Stock updated'); }
  else { inventory.push({ id:Date.now(), name:n, qty:q, unit:u, threshold:thr }); showToast('✓ Item added'); }

  saveData();
  renderInventory();

  document.getElementById('itemName').value      = '';
  document.getElementById('itemQty').value       = '';
  document.getElementById('itemThreshold').value = '';
}

function deleteInventory(id) {
  inventory = inventory.filter(i => i.id !== id);
  saveData();
  renderInventory();
  showToast('Item removed');
}

function renderInventory() {
  const g = document.getElementById('inventoryGrid');
  if (!g) return;

  if (!inventory.length) {
    g.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><i class="ti ti-package-off" style="font-size:36px;display:block;margin-bottom:8px"></i>No items yet.</div>';
    return;
  }
  g.innerHTML = inventory.map(i => {
    const low   = i.qty <= i.threshold;
    const badge = low
      ? '<span class="badge badge-red">⚠ Low stock</span>'
      : '<span class="badge badge-green">In stock</span>';
    return `<div class="inv-card">
      <div>
        <div class="inv-name">${i.name}</div>
        <div class="inv-qty">${i.qty} ${i.unit}</div>
        <div style="margin-top:6px">${badge}</div>
      </div>
      <button class="btn btn-danger btn-sm" onclick="deleteInventory(${i.id})" aria-label="Delete ${i.name}">
        <i class="ti ti-trash"></i>
      </button>
    </div>`;
  }).join('');
}

/* ══ REPORTS ════════════════════════════════════ */
function renderReports() {
  const total = sales.reduce((a, s) => a + s.total, 0);
  const units = sales.reduce((a, s) => a + s.qty, 0);
  const prods = new Set(sales.map(s => s.product)).size;

  document.getElementById('avgSale').textContent    = fmt(sales.length ? total / sales.length : 0);
  document.getElementById('totalUnits').textContent = units.toLocaleString();
  document.getElementById('uniqueProds').textContent = prods;
  document.getElementById('grossProfit').textContent = fmt(total * 0.2);

  const byProd = {};
  sales.forEach(s => {
    if (!byProd[s.product]) byProd[s.product] = { qty:0, revenue:0 };
    byProd[s.product].qty     += s.qty;
    byProd[s.product].revenue += s.total;
  });
  const sorted = Object.entries(byProd).sort((a, b) => b[1].revenue - a[1].revenue);

  const rt = document.getElementById('reportTable');
  rt.innerHTML = sorted.length
    ? sorted.map(([p, d]) => `<tr>
        <td style="font-weight:500">${p}</td>
        <td>${d.qty}</td>
        <td class="mono">${fmt(d.revenue)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div style="height:6px;width:${Math.round(d.revenue/total*100)}px;max-width:80px;
              background:var(--green);border-radius:3px"></div>
            <span style="font-size:12px;color:var(--muted)">${Math.round(d.revenue/total*100)}%</span>
          </div>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="4" class="empty-state">No sales yet</td></tr>';

  const COLORS = ['#1f4e3d','#2e6d55','#0f6e56','#3d8a6e','#ba7517','#a32d2d'];

  if (pieChart) pieChart.destroy();
  const pc = document.getElementById('reportPieChart');
  if (pc) pieChart = new Chart(pc, {
    type: 'doughnut',
    data: { labels: sorted.map(e=>e[0]), datasets:[{ data:sorted.map(e=>e[1].revenue),
      backgroundColor:COLORS.slice(0,sorted.length), borderWidth:0, hoverOffset:6 }] },
    options: { responsive:true, maintainAspectRatio:false, cutout:'60%', plugins:{ legend:{ display:false } } }
  });

  const monthly = {};
  sales.forEach(s => { const m=s.date.slice(0,7); monthly[m]=(monthly[m]||0)+s.total; });
  const mkeys = Object.keys(monthly).sort();

  if (monthChart) monthChart.destroy();
  const mc = document.getElementById('monthlyChart');
  if (mc) monthChart = new Chart(mc, {
    type: 'bar',
    data: {
      labels: mkeys.map(m => { const[y,mo]=m.split('-'); return new Date(y,mo-1).toLocaleDateString('en-KE',{month:'short',year:'2-digit'}); }),
      datasets: [{ label:'Revenue', data:mkeys.map(m=>monthly[m]), backgroundColor:'#1f4e3d', borderRadius:5 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } },
      scales:{ x:{ grid:{ display:false } }, y:{ ticks:{ callback:v=>'KES '+v.toLocaleString(), font:{ size:11 } } } } }
  });
}

/* ══ CSV EXPORT ══════════════════════════════════ */
function exportCSV(type) {
  let rows, filename;
  if (type === 'sales') {
    rows = [['Product','Qty','Unit Price','Total','Date & Time'],
      ...sales.map(s=>[s.product,s.qty,s.price,s.total,new Date(s.date).toLocaleString()])];
    filename = 'agrosys_sales.csv';
  } else {
    rows = [['Item','Qty','Unit','Low Stock Threshold'],
      ...inventory.map(i=>[i.name,i.qty,i.unit,i.threshold])];
    filename = 'agrosys_inventory.csv';
  }
  const a = document.createElement('a');
  a.href  = 'data:text/csv;charset=utf-8,' + encodeURIComponent(rows.map(r=>r.join(',')).join('\n'));
  a.download = filename;
  a.click();
  showToast('✓ CSV exported');
}

/* ── Enter key on PIN field ───────────────────── */
document.getElementById('loginPin').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});