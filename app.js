/* ============================================================
   SPPku - Madrasah Aliyah Darul Ma'arif
   Aplikasi pembayaran SPP (frontend)
   ============================================================ */
'use strict';

// ---------------------------------------------------------------- util
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = v => Number(v) || 0;
const rp = v => 'Rp ' + Math.round(N(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const nf = v => Math.round(N(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const periodeLabel = p => { const m = /^(\d{4})-(\d{2})$/.exec(p || ''); return m ? `${BULAN[+m[2] - 1]} ${m[1]}` : (p || '-'); };
const tgl = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${+m[3]} ${BULAN_S[+m[2] - 1]} ${m[1]}` : '-'; };
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const thisMonth = () => todayISO().slice(0, 7);
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const isWriter = () => App.me && (App.me.role === 'ADMIN' || App.me.role === 'SUPERADMIN');
const ROLE_LABEL = { SUPERADMIN: 'Super Admin', ADMIN: 'Admin / Bendahara', VIEWER: 'Hanya Lihat' };

const ICONS = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  layers: '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  card: '<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
  sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  x: '<path d="M18 6L6 18"/><path d="M6 6l12 12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M3 12h18"/><path d="M3 6h18"/><path d="M3 18h18"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  dollar: '<path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  school: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4"/><path d="M17 5h4"/>',
  refresh: '<path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="M4.93 4.93l14.14 14.14"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
};
const ic = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;

const LOGO_SVG = `<img src="assets/logo.png" alt="Logo MA Darul Ma'arif">`;

// ---------------------------------------------------------------- state & API
const App = { me: null, settings: {}, kelas: [], biaya: [], route: { path: '', params: {} }, user: null };

async function api(action, payload) {
  let res, text;
  try {
    res = await fetch('api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload: payload || {} }), credentials: 'same-origin' });
    text = await res.text();
  } catch (e) {
    throw new Error('Tidak dapat terhubung ke server. Pastikan Apache dan MySQL di XAMPP sudah berjalan.');
  }
  let out;
  try { out = JSON.parse(text); } catch (e) {
    throw new Error('Server memberi respons yang tidak valid. Pastikan install.php sudah dijalankan dan config.php benar.');
  }
  if (out && out.code === 'AUTH') { App.me = null; renderLogin('Sesi berakhir. Silakan login ulang.'); throw new Error(out.message); }
  return out;
}
// panggil API; jika gagal tampilkan toast & lempar
async function call(action, payload) {
  const out = await api(action, payload);
  if (!out.ok) { toast('Gagal', out.message || 'Terjadi kesalahan', 'err'); throw new Error(out.message || 'gagal'); }
  return out;
}

// ---------------------------------------------------------------- UI helpers
function toast(title, msg, type) {
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.innerHTML = `<div><b>${esc(title)}</b>${msg ? `<span class="muted">${esc(msg)}</span>` : ''}</div>`;
  $('#toastRoot').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '.3s'; setTimeout(() => el.remove(), 300); }, type === 'err' ? 6000 : 3500);
}

function modal(opts) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <div class="modal-h"><h3>${esc(opts.title)}</h3><button class="btn icon" data-x aria-label="Tutup">${ic('x')}</button></div>
    <div class="modal-b">${opts.body || ''}</div>
    ${opts.actions && opts.actions.length ? '<div class="modal-f"></div>' : ''}</div>`;
  const ctl = { el: back, body: $('.modal-b', back), close() { back.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); } };
  const onKey = e => { if (e.key === 'Escape') ctl.close(); };
  document.addEventListener('keydown', onKey);
  $('[data-x]', back).onclick = () => ctl.close();
  back.addEventListener('mousedown', e => { if (e.target === back && !opts.sticky) ctl.close(); });
  const foot = $('.modal-f', back);
  (opts.actions || []).forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || '');
    b.innerHTML = (a.icon ? ic(a.icon) : '') + esc(a.label);
    b.onclick = async () => {
      if (a.close !== false && !a.onClick) return ctl.close();
      b.disabled = true;
      try { const r = await a.onClick(ctl, b); if (r !== false && a.close !== false) ctl.close(); } catch (e) { /* ditangani pemanggil */ }
      b.disabled = false;
    };
    foot.appendChild(b);
  });
  $('#modalRoot').appendChild(back);
  const f = $('input:not([type=hidden]):not([type=file]), select', back); if (f && !opts.noFocus) f.focus();
  return ctl;
}

function confirmBox(title, message, okLabel, danger) {
  return new Promise(resolve => {
    let done = false;
    modal({
      title, body: `<p style="margin:0;line-height:1.6">${message}</p>`, onClose: () => { if (!done) resolve(false); },
      actions: [
        { label: 'Batal', onClick: c => { done = true; resolve(false); c.close(); return false; }, close: false },
        { label: okLabel || 'Ya, lanjutkan', cls: danger ? 'danger solid' : 'primary', onClick: c => { done = true; resolve(true); c.close(); return false; }, close: false },
      ],
    });
  });
}

function setLoading(el) { el.innerHTML = `<div class="grid g4">${'<div class="skel" style="height:96px"></div>'.repeat(4)}</div><div class="skel" style="height:300px;margin-top:18px"></div>`; }

function emptyState(icon, title, text) { return `<div class="empty">${ic(icon)}<b>${esc(title)}</b><div>${text || ''}</div></div>`; }

function fmtInputMoney(el) {
  const digits = el.value.replace(/\D/g, '');
  el.value = digits ? nf(digits) : '';
}
const unMoney = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;

function downloadBlob(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function toCsv(rows) {
  return '\uFEFF' + rows.map(r => r.map(c => { const s = String(c ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
}

function pagerHtml(total, page, limit, pages) {
  const from = total ? (page - 1) * limit + 1 : 0, to = Math.min(total, page * limit);
  return `<div class="pager"><span>Menampilkan <b>${from}–${to}</b> dari <b>${nf(total)}</b> data</span>
    <div class="btns"><button class="btn sm" data-pg="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹ Sebelumnya</button>
    <span>Hal. ${page} / ${pages}</span>
    <button class="btn sm" data-pg="${page + 1}" ${page >= pages ? 'disabled' : ''}>Berikutnya ›</button></div></div>`;
}

// ---------------------------------------------------------------- kwitansi PDF
async function kwitansi(id, mode) {
  let win = null;
  if (mode !== 'download') { try { win = window.open('', '_blank'); if (win) win.document.write('<p style="font-family:sans-serif;padding:24px">Menyiapkan kwitansi…</p>'); } catch (e) { win = null; } }
  try {
    const out = await api('bayar_get', { id });
    if (!out.ok) { if (win) win.close(); return toast('Gagal', out.message, 'err'); }
    const bytes = PDFKit.buildKwitansi(out);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const name = `Kwitansi-${out.pembayaran.no_kwitansi}-${String(out.pembayaran.nama_siswa).replace(/[^A-Za-z0-9]+/g, '_')}.pdf`;
    if (mode === 'download' || !win) {
      downloadBlob(name, blob);
      toast('Kwitansi diunduh', name, 'ok');
    } else {
      win.location.href = URL.createObjectURL(blob);
    }
  } catch (e) { if (win) win.close(); }
}

// ---------------------------------------------------------------- charts (SVG)
const PAL = { g: '#1a9a7b', g2: '#66c6a3', g3: '#a9e0c9', o: '#f0a03a', b: '#4f86f7', red: '#e0524a', grid: '#e7f0ec', txt: '#6a8479' };

function donut(segs, opt) {
  opt = opt || {};
  const size = opt.size || 190, th = opt.th || 22, r = (size - th) / 2, c = 2 * Math.PI * r;
  const total = segs.reduce((a, s) => a + s.value, 0) || 1;
  let off = 0, arcs = '';
  segs.forEach(s => {
    const len = (s.value / total) * c;
    if (len > 0) arcs += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${th}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${esc(s.label)}: ${nf(s.value)}</title></circle>`;
    off += len;
  });
  return `<svg class="chart" style="width:${size}px;height:${size}px" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#eef5f1" stroke-width="${th}"/>${arcs}
    <text x="50%" y="${size / 2 + (opt.sub ? 2 : 8)}" text-anchor="middle" font-size="${opt.fs || 28}" font-weight="700" fill="#16332a">${esc(opt.center || '')}</text>
    ${opt.sub ? `<text x="50%" y="${size / 2 + 22}" text-anchor="middle" font-size="12" fill="${PAL.txt}">${esc(opt.sub)}</text>` : ''}</svg>`;
}

function barChart(items) {
  const W = 540, H = 270, L = 40, B = 34, T = 24, R = 6;
  const max = Math.max(10, ...items.map(i => i.value));
  const step = niceStep(max / 4), top = step * Math.ceil(max / step);
  const iw = (W - L - R) / Math.max(1, items.length), bw = Math.min(34, iw * 0.55);
  let g = '', b = '';
  for (let v = 0; v <= top; v += step) {
    const y = T + (H - T - B) * (1 - v / top);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${PAL.grid}" ${v ? 'stroke-dasharray="3 4"' : ''}/><text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="${PAL.txt}">${nf(v)}</text>`;
  }
  items.forEach((it, i) => {
    const x = L + iw * i + (iw - bw) / 2, h = (H - T - B) * (it.value / top), y = H - B - h;
    b += `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(0, h)}" rx="6" fill="${it.color}"><title>${esc(it.label)}: ${nf(it.value)} siswa</title></rect>
      <text x="${x + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#16332a">${nf(it.value)}</text>
      <text x="${x + bw / 2}" y="${H - 14}" text-anchor="middle" font-size="11" fill="${PAL.txt}">${esc(it.label)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}${b}</svg>`;
}
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

function lineChart(series, keys) {
  const W = 720, H = 250, L = 54, B = 30, T = 16, R = 14;
  const all = series.flatMap(s => keys.map(k => s[k.key]));
  const max = Math.max(1000, ...all), step = niceStep(max / 4), top = step * Math.ceil(max / step);
  const x = i => L + (W - L - R) * (i / Math.max(1, series.length - 1));
  const y = v => T + (H - T - B) * (1 - v / top);
  let g = '';
  for (let v = 0; v <= top; v += step) {
    g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${PAL.grid}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${PAL.txt}">${v >= 1e6 ? (v / 1e6) + ' jt' : v >= 1e3 ? (v / 1e3) + ' rb' : v}</text>`;
  }
  series.forEach((s, i) => { g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${PAL.txt}">${BULAN_S[+s.bulan.slice(5) - 1]}</text>`; });
  let lines = '';
  keys.forEach(k => {
    const pts = series.map((s, i) => `${x(i)},${y(s[k.key])}`);
    if (k.area) lines += `<path d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(series.length - 1)},${y(0)} Z" fill="${k.color}" opacity=".10"/>`;
    lines += `<polyline points="${pts.join(' ')}" fill="none" stroke="${k.color}" stroke-width="2.6" ${k.dash ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    series.forEach((s, i) => { lines += `<circle cx="${x(i)}" cy="${y(s[k.key])}" r="3.6" fill="#fff" stroke="${k.color}" stroke-width="2"><title>${k.label} ${periodeLabel(s.bulan)}: ${rp(s[k.key])}</title></circle>`; });
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}${lines}</svg>`;
}

// ---------------------------------------------------------------- shell & routing
const NAV = [
  { title: 'Utama', items: [['dashboard', 'Dashboard', 'home']] },
  { title: 'Akademik', items: [['siswa', 'Data Siswa', 'users'], ['kelas', 'Kelas', 'layers']] },
  { title: 'Keuangan', items: [['bayar', 'Input Pembayaran', 'wallet'], ['tagihan', 'Tagihan SPP', 'file'], ['riwayat', 'Riwayat Pembayaran', 'clock'], ['biaya', 'Jenis Biaya', 'tag']] },
  { title: 'Administrasi', items: [['pengguna', 'Pengguna', 'key', 'SUPERADMIN'], ['pengaturan', 'Pengaturan', 'sliders']] },
];
const PAGES = {}; // diisi di bawah

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const params = {};
  if (qs) qs.split('&').forEach(kv => { const [k, v] = kv.split('='); if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
  return { path: path || 'dashboard', params };
}
function go(path, params) {
  const qs = params ? '?' + Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&') : '';
  const target = '#/' + path + (qs === '?' ? '' : qs);
  if (location.hash === target) route(); else location.hash = target;
}

function renderLogin(msg) {
  document.title = "SPPku - Masuk";
  $('#app').innerHTML = `<div class="login">
    <div class="login-art">
      <div class="brand"><div class="logo">${LOGO_SVG}</div><div><b style="color:#fff">SPPku</b><span style="color:rgba(255,255,255,.8)">Sistem Pembayaran SPP</span></div></div>
      <div>
        <h1>Pusat Sistem Pengelolaan Pembayaran Sekolah.</h1>
      </div>
      <div style="opacity:.8;font-size:13px">Madrasah Aliyah Darul Ma'arif</div>
    </div>
    <div class="login-form"><form id="fLogin">
      <h2>Selamat datang</h2><p class="muted" style="margin:0 0 22px">Masuk untuk mengelola pembayaran SPP.</p>
      ${msg ? `<div class="alert warn">${esc(msg)}</div>` : ''}
      <div class="field"><label>Username</label><input class="input" id="lgUser" autocomplete="username" autofocus placeholder="contoh: superadmin"></div>
      <div class="field"><label>Password</label><input class="input" id="lgPass" type="password" autocomplete="current-password" placeholder="••••••••"></div>
      <div id="lgErr" class="alert err hide"></div>
      <button class="btn primary lg block" id="lgBtn" type="submit">Masuk</button>
      <p class="muted" style="font-size:12.5px;margin-top:16px">Akun awal: <b>superadmin</b> / <b>12345678</b> (wajib diganti setelah masuk).</p>
    </form></div></div>`;
  $('#fLogin').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#lgBtn'), err = $('#lgErr'); err.classList.add('hide'); btn.disabled = true; btn.textContent = 'Memeriksa…';
    try {
      const out = await api('auth_login', { username: $('#lgUser').value, password: $('#lgPass').value });
      if (!out.ok) { err.textContent = out.message; err.classList.remove('hide'); btn.disabled = false; btn.textContent = 'Masuk'; return; }
      App.me = out.me; App.settings = out.settings || {};
      await startApp();
    } catch (ex) { err.textContent = ex.message; err.classList.remove('hide'); btn.disabled = false; btn.textContent = 'Masuk'; }
  };
}

async function loadKelas() { const o = await api('kelas_list'); if (o.ok) App.kelas = o.items; return App.kelas; }
async function loadBiaya() { const o = await api('biaya_list'); if (o.ok) App.biaya = o.items; return App.biaya; }

async function startApp() {
  await Promise.all([loadKelas().catch(() => {}), loadBiaya().catch(() => {})]);
  renderShell();
  if (App.me.must_change) forcePassword();
  route();
}

function renderShell() {
  const nav = NAV.map(sec => {
    const items = sec.items.filter(i => !i[3] || i[3] === App.me.role).map(i => `<a href="#/${i[0]}" data-nav="${i[0]}">${ic(i[2])}<span>${i[1]}</span></a>`).join('');
    return items ? `<div class="nav-title">${sec.title}</div>${items}` : '';
  }).join('');
  $('#app').innerHTML = `<div class="shell">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><div class="logo">${LOGO_SVG}</div><div><b>SPPku</b><span>Pembayaran SPP Sekolah</span></div></div>
      <nav class="nav">${nav}</nav>
      <div class="side-foot"><div class="promo"><b>Butuh bantuan?</b><p>Impor data siswa dari Excel agar tidak perlu mengetik satu per satu.</p>
        ${isWriter() ? '<button class="btn primary sm" id="btnQuickImport">' + ic('upload') + 'Impor Siswa</button>' : ''}</div></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="btn icon menu-btn" id="btnMenu" aria-label="Menu">${ic('menu')}</button>
        <div class="school"><b id="schoolName">${esc(App.settings.nama_sekolah || "Madrasah Aliyah Darul Ma'arif")}</b><span>Tahun Ajaran ${esc(App.settings.tahun_ajaran || '-')}</span></div>
        <div class="gsearch">${ic('search')}<input id="gSearch" placeholder="Cari siswa (nama / NIS) lalu langsung bayar…" autocomplete="off"><div class="dropdown hide" id="gDrop"></div></div>
        <div class="userbox"><button class="userbtn" id="btnUser"><div class="avatar">${esc(initials(App.me.nama || App.me.username))}</div>
          <div class="meta"><b>${esc(App.me.nama || App.me.username)}</b><span>${esc(ROLE_LABEL[App.me.role] || App.me.role)}</span></div>${ic('down')}</button>
          <div class="menu hide" id="userMenu"><button data-m="pass">${ic('lock')}Ganti Password</button><button data-m="out" class="danger">${ic('logout')}Keluar</button></div></div>
      </header>
      <main class="content" id="view"></main>
    </div></div>`;

  $('#btnMenu').onclick = () => {
    const sb = $('#sidebar'); sb.classList.toggle('open');
    let sc = $('.scrim'); if (sc) { sc.remove(); } else if (sb.classList.contains('open')) { sc = document.createElement('div'); sc.className = 'scrim'; sc.onclick = () => { sb.classList.remove('open'); sc.remove(); }; document.body.appendChild(sc); }
  };
  $('#btnUser').onclick = e => { e.stopPropagation(); $('#userMenu').classList.toggle('hide'); };
  document.addEventListener('click', () => { const m = $('#userMenu'); if (m) m.classList.add('hide'); const d = $('#gDrop'); if (d) d.classList.add('hide'); });
  $('#userMenu').onclick = async e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    if (b.dataset.m === 'pass') changePasswordModal(false);
    if (b.dataset.m === 'out') { await api('auth_logout').catch(() => {}); App.me = null; renderLogin(); }
  };
  const qi = $('#btnQuickImport'); if (qi) qi.onclick = () => importModal();
  setupGlobalSearch();
}

function setupGlobalSearch() {
  const inp = $('#gSearch'), drop = $('#gDrop'); let idx = -1, items = [];
  const doSearch = debounce(async () => {
    const q = inp.value.trim(); if (q.length < 2) { drop.classList.add('hide'); return; }
    const out = await api('siswa_search', { q, limit: 8 }).catch(() => null); if (!out || !out.ok) return;
    items = out.items; idx = -1;
    drop.innerHTML = items.length ? items.map((s, i) => `<div class="dd-item" data-i="${i}"><div class="avatar ${s.jk === 'P' ? 'p' : ''}">${esc(initials(s.nama))}</div><div class="grow" style="flex:1"><b>${esc(s.nama)}</b><div class="muted" style="font-size:12px">NIS ${esc(s.nis)} • ${esc(s.kelas_nama)}</div></div>${N(s.belum_count) ? `<span class="badge red">${s.belum_count} tagihan</span>` : '<span class="badge">Lunas</span>'}</div>`).join('') : '<div class="dd-empty">Siswa tidak ditemukan</div>';
    drop.classList.remove('hide');
  }, 250);
  const pick = i => { const s = items[i]; if (!s) return; drop.classList.add('hide'); inp.value = ''; go('bayar', { siswa: s.id }); };
  inp.addEventListener('input', doSearch);
  inp.addEventListener('click', e => e.stopPropagation());
  drop.addEventListener('click', e => { e.stopPropagation(); const it = e.target.closest('.dd-item'); if (it) pick(+it.dataset.i); });
  inp.addEventListener('keydown', e => {
    const els = $$('.dd-item', drop);
    if (e.key === 'ArrowDown') { idx = Math.min(els.length - 1, idx + 1); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); }
    else if (e.key === 'Enter') { if (idx >= 0) pick(idx); else if (items.length) pick(0); return; } else return;
    els.forEach((el, i) => el.classList.toggle('sel', i === idx)); e.preventDefault();
  });
}

function forcePassword() { changePasswordModal(true); }
function changePasswordModal(force) {
  modal({
    title: force ? 'Ganti password untuk keamanan' : 'Ganti Password', sticky: force,
    body: `${force ? '<div class="alert warn">Anda masih memakai password awal. Silakan buat password baru sebelum melanjutkan.</div>' : ''}
      <div class="field"><label>Password lama</label><input class="input" id="cpOld" type="password" autocomplete="current-password"></div>
      <div class="row2"><div class="field"><label>Password baru</label><input class="input" id="cpNew" type="password" autocomplete="new-password"><span class="hint">Minimal 6 karakter</span></div>
      <div class="field"><label>Ulangi password baru</label><input class="input" id="cpNew2" type="password" autocomplete="new-password"></div></div>`,
    actions: [force ? null : { label: 'Batal' }, {
      label: 'Simpan Password', cls: 'primary', onClick: async () => {
        const o = $('#cpOld').value, n = $('#cpNew').value, n2 = $('#cpNew2').value;
        if (n.length < 6) { toast('Periksa isian', 'Password baru minimal 6 karakter', 'warn'); return false; }
        if (n !== n2) { toast('Periksa isian', 'Ulangi password tidak sama', 'warn'); return false; }
        await call('auth_change_password', { old: o, new: n }); App.me.must_change = false; toast('Berhasil', 'Password berhasil diganti'); return true;
      }
    }].filter(Boolean),
  });
}

async function route() {
  if (!App.me) return;
  const r = parseHash(); App.route = r;
  const page = PAGES[r.path] || PAGES.dashboard;
  if (r.path === 'pengguna' && App.me.role !== 'SUPERADMIN') return go('dashboard');
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (PAGES[r.path] ? r.path : 'dashboard')));
  const sb = $('#sidebar'); if (sb) { sb.classList.remove('open'); const sc = $('.scrim'); if (sc) sc.remove(); }
  const view = $('#view'); if (!view) return;
  view.onclick = null; view.onchange = null; view.oninput = null;
  document.title = `${page.title} • SPPku`;
  window.scrollTo(0, 0);
  try { await page.render(view, r.params); } catch (e) { if (e.message) view.innerHTML = `<div class="card">${emptyState('alert', 'Terjadi kesalahan', esc(e.message))}</div>`; }
}
window.addEventListener('hashchange', route);

function biayaOptions(selected, allLabel) {
  let html = `<option value="">${allLabel || 'Semua jenis biaya'}</option>`;
  (App.biaya || []).forEach(b => {
    html += `<option value="${b.id}" ${String(selected) === String(b.id) ? 'selected' : ''}>${esc(b.nama)}${b.tingkat ? ' (' + esc(b.tingkat) + ')' : ''}</option>`;
  });
  return html;
}

function tagihanStatusBadge(status) {
  if (status === 'LUNAS') return '<span class="badge"><i class="dot" style="background:#1a9a7b"></i>LUNAS</span>';
  if (status === 'CICILAN') return '<span class="badge amber"><i class="dot" style="background:#e8a23a"></i>CICILAN</span>';
  return '<span class="badge red"><i class="dot" style="background:#e0524a"></i>BELUM BAYAR</span>';
}

async function cicilanHistoryModal(tagihanId) {
  const o = await call('tagihan_riwayat', { tagihan_id: tagihanId });
  const t = o.tagihan, list = t.cicilan || [];
  const rowsHtml = list.length ? list.map(c => `<tr class="${c.status === 'BATAL' ? 'muted' : ''}">
    <td>${tgl(c.tgl_bayar)}</td>
    <td><b>${esc(c.no_kwitansi)}</b>${c.status === 'BATAL' ? ' <span class="badge red">Batal</span>' : ''}</td>
    <td>${esc(c.metode)}</td>
    <td class="right" ${c.status === 'BATAL' ? 'style="text-decoration:line-through"' : ''}><b>${rp(c.nominal)}</b></td>
    <td class="right">${c.status === 'BATAL' ? '—' : rp(c.sisa)}</td>
    <td class="right"><button class="btn sm" data-mprint="${c.pembayaran_id}">${ic('printer')}Kwitansi</button></td>
  </tr>`).join('') : '<tr><td colspan="6" class="center muted">Belum ada transaksi pembayaran pada tagihan ini.</td></tr>';

  const m = modal({
    title: `Riwayat Cicilan • ${t.nama_biaya}`, wide: true,
    body: `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px">
        <div><b>${esc(t.nama_siswa)}</b> <span class="muted">(${esc(t.kelas_nama)} • NIS ${esc(t.nis)})</span>
          <div class="muted" style="font-size:12.5px">Periode: ${periodeLabel(t.periode)}</div></div>
        <div>${tagihanStatusBadge(t.status)}</div>
      </div>
      <div class="pay-mini-stats" style="margin-top:0;margin-bottom:14px;padding-top:0;border-top:0">
        <div class="pay-mini-stat"><span>Total Tagihan</span><b>${rp(t.nominal)}</b></div>
        <div class="pay-mini-stat"><span>Sudah Dibayar</span><b class="amount-g">${rp(t.terbayar)}</b></div>
        <div class="pay-mini-stat"><span>Sisa Tagihan</span><b class="${N(t.sisa) ? 'amount-red' : 'amount-g'}">${rp(t.sisa)}</b></div>
      </div>
      <div class="tbl-wrap"><table style="min-width:540px"><thead><tr><th>Tanggal</th><th>No. Kwitansi</th><th>Metode</th><th class="right">Pembayaran</th><th class="right">Sisa</th><th></th></tr></thead><tbody>${rowsHtml}</tbody></table></div>`,
    actions: [{ label: 'Tutup', cls: 'primary' }],
  });
  m.el.onclick = e => { const p = e.target.closest('[data-mprint]'); if (p) kwitansi(p.dataset.mprint); };
}

async function exportLaporanExcel(params, filename) {
  const o = await call('laporan_export', params || {});
  const feeNames = o.fee_names || [];
  const rekap = o.rekap || [];
  const details = o.details || [];
  const totals = o.totals || { tagihan: 0, dibayar: 0, sisa: 0, detail_dibayar: 0 };
  const f = o.filters || {};
  const school = (o.sekolah && o.sekolah.nama_sekolah) || App.settings.nama_sekolah || "Madrasah Aliyah Darul Ma'arif";
  const ta = (o.sekolah && o.sekolah.tahun_ajaran) || App.settings.tahun_ajaran || '-';

  const filterParts = [
    `Tahun Ajaran ${ta}`,
    f.kelas ? `Kelas: ${f.kelas}` : (f.tingkat ? `Tingkat: ${f.tingkat}` : 'Semua Kelas'),
    f.periode ? `Periode: ${periodeLabel(f.periode)}` : 'Semua Periode',
    f.biaya ? `Jenis Biaya: ${f.biaya}` : 'Semua Jenis Biaya',
  ];
  if (f.dari || f.sampai) filterParts.push(`Tanggal Bayar: ${f.dari || '...'} s/d ${f.sampai || '...'}`);
  if (f.status) filterParts.push(`Status: ${f.status}`);
  filterParts.push(`Dicetak: ${tgl(todayISO())}`);
  const subtitle = filterParts.join('  •  ');

  // ---------------- SHEET 1: REKAP SISWA (Horizontal: 1 baris = 1 siswa) ----------------
  const totalCols1 = 4 + feeNames.length * 3 + 4;
  const ccell = (v, s) => ({ v, s });
  const h1 = [ccell('No', 1), ccell('NIS', 1), ccell('Nama Siswa', 1), ccell('Kelas', 1)];
  const h2 = [ccell('', 1), ccell('', 1), ccell('', 1), ccell('', 1)];
  const merges1 = [
    { r1: 0, c1: 0, r2: 0, c2: totalCols1 - 1 },
    { r1: 1, c1: 0, r2: 1, c2: totalCols1 - 1 },
    { r1: 3, c1: 0, r2: 4, c2: 0 },
    { r1: 3, c1: 1, r2: 4, c2: 1 },
    { r1: 3, c1: 2, r2: 4, c2: 2 },
    { r1: 3, c1: 3, r2: 4, c2: 3 },
  ];

  feeNames.forEach((fn, idx) => {
    const startCol = 4 + idx * 3;
    h1.push(ccell(fn, 1), ccell('', 1), ccell('', 1));
    h2.push(ccell('Tagihan', 2), ccell('Dibayar', 2), ccell('Sisa', 2));
    merges1.push({ r1: 3, c1: startCol, r2: 3, c2: startCol + 2 });
  });

  const sumStart = 4 + feeNames.length * 3;
  h1.push(ccell('Total Tagihan', 1), ccell('Total Dibayar', 1), ccell('Sisa', 1), ccell('Status', 1));
  h2.push(ccell('', 1), ccell('', 1), ccell('', 1), ccell('', 1));
  for (let k = 0; k < 4; k++) merges1.push({ r1: 3, c1: sumStart + k, r2: 4, c2: sumStart + k });

  const feeTotals = feeNames.map(() => ({ tagihan: 0, dibayar: 0, sisa: 0 }));
  const rows1 = [
    [ccell(`LAPORAN REKAPITULASI PEMBAYARAN SISWA — ${school}`, 3)],
    [ccell(subtitle, 4)],
    [],
    h1,
    h2,
  ];

  rekap.forEach((st, idx) => {
    const zebra = idx % 2 === 1;
    const sTxt = zebra ? 14 : 5;
    const sCtr = zebra ? 15 : 6;
    const sCur = zebra ? 16 : 7;
    const row = [ccell(idx + 1, sCtr), ccell(st.nis || '', sCtr), ccell(st.nama || '', sTxt), ccell(st.kelas || '', sCtr)];
    feeNames.forEach((fn, fi) => {
      const b = (st.biaya && st.biaya[fn]) || { tagihan: 0, dibayar: 0, sisa: 0 };
      feeTotals[fi].tagihan += N(b.tagihan);
      feeTotals[fi].dibayar += N(b.dibayar);
      feeTotals[fi].sisa += N(b.sisa);
      row.push(ccell(N(b.tagihan), sCur), ccell(N(b.dibayar), sCur), ccell(N(b.sisa), sCur));
    });
    const stStyle = st.status === 'LUNAS' ? 10 : (st.status === 'CICILAN' ? 11 : (st.status === 'BELUM BAYAR' ? 12 : sCtr));
    row.push(ccell(N(st.total_tagihan), sCur), ccell(N(st.total_dibayar), sCur), ccell(N(st.total_sisa), sCur), ccell(st.status || '-', stStyle));
    rows1.push(row);
  });

  // Baris Total Keseluruhan
  const totRow1 = [ccell('', 8), ccell('', 8), ccell(`TOTAL KESELURUHAN (${rekap.length} Siswa)`, 8), ccell('', 8)];
  feeTotals.forEach(ft => totRow1.push(ccell(ft.tagihan, 9), ccell(ft.dibayar, 9), ccell(ft.sisa, 9)));
  totRow1.push(ccell(N(totals.tagihan), 9), ccell(N(totals.dibayar), 9), ccell(N(totals.sisa), 9), ccell('', 8));
  rows1.push(totRow1);

  const minWidths1 = { 0: 6, 1: 12, 2: 24, 3: 10 };
  for (let c = 4; c < totalCols1 - 1; c++) minWidths1[c] = 15;
  minWidths1[totalCols1 - 1] = 16;

  // ---------------- SHEET 2: DETAIL PEMBAYARAN ----------------
  const dHeaders = ['No', 'Tanggal', 'No. Kwitansi', 'NIS', 'Nama Siswa', 'Kelas', 'Jenis Biaya', 'Periode', 'Total Tagihan', 'Nominal Pembayaran', 'Sisa Tagihan', 'Status Tagihan', 'Metode', 'Petugas / Catatan'];
  const merges2 = [
    { r1: 0, c1: 0, r2: 0, c2: dHeaders.length - 1 },
    { r1: 1, c1: 0, r2: 1, c2: dHeaders.length - 1 },
  ];
  const rows2 = [
    [ccell(`DETAIL TRANSAKSI PEMBAYARAN & CICILAN — ${school}`, 3)],
    [ccell(subtitle, 4)],
    [],
    dHeaders.map(h => ccell(h, 1)),
  ];

  details.forEach((d, idx) => {
    const zebra = idx % 2 === 1;
    const sTxt = zebra ? 14 : 5;
    const sCtr = zebra ? 15 : 6;
    const sCur = zebra ? 16 : 7;
    const stStyle = d.status_tagihan === 'LUNAS' ? 10 : 11;
    const note = [d.dibuat_oleh, d.catatan].filter(Boolean).join(' — ');
    rows2.push([
      ccell(idx + 1, sCtr),
      ccell(tgl(d.tgl_bayar), sCtr),
      ccell(d.no_kwitansi || '', sCtr),
      ccell(d.nis || '', sCtr),
      ccell(d.nama_siswa || '', sTxt),
      ccell(d.kelas_nama || '', sCtr),
      ccell(d.nama_biaya || '', sTxt),
      ccell(periodeLabel(d.periode), sCtr),
      ccell(N(d.tagihan_nominal), sCur),
      ccell(N(d.bayar_nominal), sCur),
      ccell(N(d.sisa_tagihan), sCur),
      ccell(d.status_tagihan || '-', stStyle),
      ccell(d.metode || 'Tunai', sCtr),
      ccell(note, sTxt),
    ]);
  });

  const totRow2 = dHeaders.map((_, ci) => {
    if (ci === 4) return ccell(`TOTAL PEMBAYARAN DITERIMA (${details.length} Transaksi)`, 8);
    if (ci === 9) return ccell(N(totals.detail_dibayar), 9);
    return ccell('', 8);
  });
  rows2.push(totRow2);

  const minWidths2 = { 0: 6, 1: 14, 2: 18, 3: 12, 4: 24, 5: 10, 6: 18, 7: 15, 8: 16, 9: 18, 10: 16, 11: 15, 12: 12, 13: 22 };

  const blob = XlsxKit.buildWorkbook([
    { name: 'REKAP SISWA', rows: rows1, merges: merges1, freezeRows: 5, rowHeights: { 0: 24, 1: 18, 3: 22, 4: 20 }, minWidths: minWidths1, noDefaultHeaderStyle: true },
    { name: 'DETAIL PEMBAYARAN', rows: rows2, merges: merges2, freezeRows: 4, rowHeights: { 0: 24, 1: 18, 3: 24 }, minWidths: minWidths2, noDefaultHeaderStyle: true },
  ]);
  downloadBlob(filename || 'Laporan-Pembayaran-SPPku.xlsx', blob);
  toast('Ekspor Excel selesai', `${rekap.length} siswa • ${details.length} transaksi cicilan/lunas`);
}

// ---------------------------------------------------------------- opsi kelas (dropdown)
function kelasOptions(selected, opt) {
  opt = opt || {};
  const tk = opt.tingkat || '';
  let html = opt.all === false ? '' : `<option value="">${opt.allLabel || 'Semua Kelas'}</option>`;
  ['X', 'XI', 'XII'].forEach(t => {
    if (tk && tk !== t) return;
    const list = App.kelas.filter(k => k.tingkat === t && (opt.includeInactive || +k.aktif));
    if (!list.length) return;
    html += `<optgroup label="Kelas ${t}">${list.map(k => `<option value="${k.id}" ${String(selected) === String(k.id) ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}</optgroup>`;
  });
  return html;
}

// ================================================================
//  HALAMAN: DASHBOARD
// ================================================================
PAGES.dashboard = {
  title: 'Dashboard',
  async render(view) {
    setLoading(view);
    const d = await call('dash_summary');
    const t = d.tagihan, pct = N(t.nominal_total) ? Math.round(N(t.nominal_lunas) / N(t.nominal_total) * 100) : 0;
    const colorT = { X: '#1a9a7b', XI: '#4cbd98', XII: '#9adbc2' };
    const bars = d.per_kelas.map(k => ({ label: k.nama, value: N(k.total), color: colorT[k.tingkat] || PAL.g }));
    const tkMap = {}; d.tingkat.forEach(x => tkMap[x.tingkat] = N(x.total));
    const nama = esc(App.me.nama || App.me.username);
    view.innerHTML = `
    <div class="page-head"><div><h1>Dashboard Pembayaran SPP</h1><p>Halo, ${nama}. Ringkasan seluruh kelas X, XI, dan XII — ${esc(App.settings.nama_sekolah || '')}.</p></div>
      <div class="head-actions">${isWriter() ? `<button class="btn" id="dImport">${ic('upload')}Impor Siswa</button><a class="btn primary" href="#/bayar">${ic('wallet')}Input Pembayaran</a>` : ''}</div></div>

    <div class="grid g4">
      <div class="card stat"><div class="ico g">${ic('school')}</div><div><div class="n">${nf(d.siswa_total)}</div><div class="l">Siswa Aktif</div><div class="s">L ${nf(d.siswa_l)} • P ${nf(d.siswa_p)}</div></div></div>
      <div class="card stat"><div class="ico b">${ic('layers')}</div><div><div class="n">${nf(d.kelas_total)}</div><div class="l">Kelas</div><div class="s">X ${nf(tkMap.X || 0)} • XI ${nf(tkMap.XI || 0)} • XII ${nf(tkMap.XII || 0)} siswa</div></div></div>
      <div class="card stat"><div class="ico r">${ic('alert')}</div><div><div class="n">${nf(t.belum)}</div><div class="l">Tagihan Belum Lunas</div><div class="s">${rp(t.nominal_belum)}${N(t.cicilan) ? ` • ${nf(t.cicilan)} cicilan` : ''}</div></div></div>
      <div class="card stat"><div class="ico o">${ic('dollar')}</div><div><div class="n" style="font-size:22px">${rp(d.bulan_ini.terima)}</div><div class="l">Penerimaan ${BULAN[new Date().getMonth()]}</div><div class="s">${nf(d.bulan_ini.trx)} transaksi • hari ini ${rp(d.hari_ini.terima)}</div></div></div>
    </div>

    <div class="banner" style="margin:18px 0">${ic('spark')}<span>${d.menunggak_siswa ? `<b>${nf(d.menunggak_siswa)} siswa</b> masih memiliki tunggakan dengan total <b>${rp(t.nominal_belum)}</b>.` : 'Semua tagihan siswa sudah lunas. Alhamdulillah!'}</span><a href="#/siswa?status=belum">Lihat siswa menunggak →</a></div>

    <div class="grid dash-grid">
      <div class="stack">
        <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.9fr)">
          <div class="card"><div class="card-h"><h3>Jumlah Siswa</h3></div>
            <div class="donut-wrap">${donut([{ value: d.siswa_l, color: PAL.o, label: 'Laki-laki' }, { value: d.siswa_p, color: PAL.b, label: 'Perempuan' }], { center: nf(d.siswa_total), sub: 'Total Siswa', size: 180 })}</div>
            <div class="legend" style="justify-content:center;margin-top:12px"><span><i class="dot" style="background:${PAL.o}"></i>Laki-laki ${nf(d.siswa_l)}</span><span><i class="dot" style="background:${PAL.b}"></i>Perempuan ${nf(d.siswa_p)}</span></div></div>
          <div class="card"><div class="card-h"><h3>Siswa per Kelas</h3><a href="#/kelas">Lihat semua</a></div>
            <div class="legend">${['X', 'XI', 'XII'].map(k => `<span><i class="dot" style="background:${colorT[k]}"></i>Kelas ${k}</span>`).join('')}</div>
            ${bars.length ? barChart(bars) : emptyState('layers', 'Belum ada kelas', '')}</div>
        </div>
        <div class="card"><div class="card-h"><h3>Ringkasan Keuangan ${d.year}</h3><a href="#/riwayat">Lihat riwayat</a></div>
          <div class="legend"><span><i class="dot" style="background:${PAL.g}"></i>Diterima</span><span><i class="dot" style="background:${PAL.o}"></i>Ditagihkan</span></div>
          ${lineChart(d.series, [{ key: 'ditagih', color: PAL.o, label: 'Ditagihkan', dash: true }, { key: 'diterima', color: PAL.g, label: 'Diterima', area: true }])}</div>
      </div>

      <div class="stack">
        <div class="card"><div class="card-h"><h3>Penerimaan SPP</h3><a href="#/tagihan">Lihat tagihan</a></div>
          <div class="donut-wrap" style="justify-content:flex-start;gap:18px">${donut([{ value: N(t.nominal_lunas), color: PAL.g, label: 'Diterima' }, { value: N(t.nominal_belum), color: '#f0c27a', label: 'Belum' }], { size: 118, th: 16, center: pct + '%', fs: 20 })}
            <div style="flex:1;min-width:150px">
              <div class="list-row" style="padding:6px 0"><span class="dot" style="background:${PAL.g}"></span><span class="grow">Terkumpul</span><b class="amount-g">${rp(t.nominal_lunas)}</b></div>
              <div class="list-row" style="padding:6px 0"><span class="dot" style="background:#f0c27a"></span><span class="grow">Belum</span><b style="color:#c9831b">${rp(t.nominal_belum)}</b></div>
              <div class="list-row" style="padding:6px 0"><span class="grow muted">Total ditagihkan</span><b>${rp(t.nominal_total)}</b></div></div></div></div>

        <div class="card"><div class="card-h"><h3>Penunggak Terbesar</h3><a href="#/siswa?status=belum">Lihat semua</a></div>
          ${d.top.length ? d.top.map(s => `<div class="list-row"><div class="avatar">${esc(initials(s.nama))}</div><div class="grow"><b>${esc(s.nama)}</b><span class="muted" style="font-size:12px">${esc(s.kelas_nama)} • ${nf(s.belum_count)} tagihan</span></div><span class="amount-red">${rp(s.belum_total)}</span>${isWriter() ? `<a class="btn sm primary" href="#/bayar?siswa=${s.id}">Bayar</a>` : ''}</div>`).join('') : emptyState('check', 'Tidak ada tunggakan', '')}</div>

        <div class="card"><div class="card-h"><h3>Pembayaran Terbaru</h3><a href="#/riwayat">Lihat semua</a></div>
          ${d.recent.length ? d.recent.map(r => `<div class="list-row"><div class="ico g" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--g100);color:var(--g600)">${ic('file')}</div><div class="grow"><b>${esc(r.nama_siswa)}</b><span class="muted" style="font-size:12px">${esc(r.no_kwitansi)} • ${tgl(r.tgl_bayar)}</span></div><b class="amount-g">${rp(r.total)}</b><button class="btn icon sm" data-print="${r.id}" title="Cetak kwitansi">${ic('printer')}</button></div>`).join('') : emptyState('file', 'Belum ada pembayaran', '')}</div>
      </div>
    </div>`;
    const di = $('#dImport'); if (di) di.onclick = () => importModal();
    view.onclick = e => { const p = e.target.closest('[data-print]'); if (p) kwitansi(p.dataset.print); };
  },
};

// ================================================================
//  HALAMAN: DATA SISWA
// ================================================================
const SS = { q: '', tingkat: '', kelas: '', status: '', periode: '', page: 1, limit: 25 };

function periodeOptions(selected, allLabel) {
  const now = new Date(); let html = `<option value="">${allLabel || 'Semua periode'}</option>`;
  for (let i = -12; i <= 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    html += `<option value="${v}" ${v === selected ? 'selected' : ''}>${periodeLabel(v)}</option>`;
  }
  return html;
}

function statusBadge(s) {
  if (!N(s.total_tagihan)) return '<span class="badge gray">Belum ada tagihan</span>';
  if (N(s.belum_count) === 0) return '<span class="badge"><i class="dot" style="background:#1a9a7b"></i>LUNAS</span>';
  if (N(s.terbayar_total) > 0) return `<span class="badge amber"><i class="dot" style="background:#e8a23a"></i>CICILAN (${nf(s.belum_count)} tagihan)</span>`;
  return `<span class="badge red"><i class="dot" style="background:#e0524a"></i>BELUM BAYAR (${nf(s.belum_count)} tagihan)</span>`;
}

PAGES.siswa = {
  title: 'Data Siswa',
  async render(view, params) {
    if (params.kelas !== undefined || params.status !== undefined || params.tingkat !== undefined || params.periode !== undefined) {
      Object.assign(SS, { q: '', tingkat: params.tingkat || '', kelas: params.kelas || '', status: params.status || '', periode: params.periode || '', page: 1 });
      history.replaceState(null, '', '#/siswa');
    }
    await loadKelas();
    view.innerHTML = `
      <div class="page-head"><div><h1>Data Siswa</h1><p>Lihat seluruh siswa atau saring per kelas dan status pembayaran.</p></div>
        <div class="head-actions"><button class="btn" id="sExportRekap">${ic('download')}Rekap Excel Horizontal</button><button class="btn" id="sExport">${ic('download')}Ekspor Data Siswa</button>
        ${isWriter() ? `<button class="btn" id="sImport">${ic('upload')}Impor Excel</button><button class="btn primary" id="sAdd">${ic('plus')}Tambah Siswa</button>` : ''}</div></div>
      <div class="card flat">
        <div class="toolbar">
          <div class="chips" id="sChips">${[['', 'Semua Kelas'], ['X', 'Kelas X'], ['XI', 'Kelas XI'], ['XII', 'Kelas XII']].map(([v, l]) => `<button class="chip ${SS.tingkat === v ? 'on' : ''}" data-tk="${v}">${l}</button>`).join('')}</div>
          <select class="select" id="sKelas"></select>
          <select class="select" id="sStatus"><option value="">Semua status bayar</option><option value="belum">Belum lunas (menunggak)</option><option value="belum_bayar">Belum bayar sama sekali</option><option value="cicilan">Sedang cicilan</option><option value="lunas">Sudah bayar (lunas)</option><option value="tanpa">Belum ada tagihan</option></select>
          <select class="select" id="sPeriode"></select>
        </div>
        <div class="toolbar"><div class="grow">${ic('search')}<input class="input" id="sQ" placeholder="Cari nama siswa, NIS, atau orang tua…" value="${esc(SS.q)}"></div>
          <button class="btn" id="sReset">${ic('refresh')}Reset</button></div>
        <div id="sTable"></div>
      </div>`;
    const fillKelas = () => { $('#sKelas').innerHTML = kelasOptions(SS.kelas, { tingkat: SS.tingkat }); };
    fillKelas(); $('#sStatus').value = SS.status; $('#sPeriode').innerHTML = periodeOptions(SS.periode, 'Semua periode');

    const load = async () => {
      const box = $('#sTable'); box.innerHTML = '<div class="skel" style="height:320px"></div>';
      const o = await call('siswa_list', { q: SS.q, tingkat: SS.tingkat, kelas_id: SS.kelas, status: SS.status, periode: SS.periode, page: SS.page, limit: SS.limit });
      if (!o.items.length && o.total > 0 && SS.page > 1) { SS.page = 1; return load(); }
      const rows = o.items.map(s => `<tr>
        <td><div class="who"><div class="avatar ${s.jk === 'P' ? 'p' : ''}">${esc(initials(s.nama))}</div><div><div class="name">${esc(s.nama)}</div><div class="sub">NIS ${esc(s.nis)}</div></div></div></td>
        <td><b>${esc(s.kelas_nama)}</b></td><td>${s.jk === 'L' ? 'L' : s.jk === 'P' ? 'P' : '-'}</td>
        <td><div>${esc(s.nama_ortu || '-')}</div><div class="sub">${esc(s.hp_ortu || '')}</div></td>
        <td>${statusBadge(s)}${+s.aktif ? '' : ' <span class="badge gray">Nonaktif</span>'}</td>
        <td class="right ${N(s.belum_total) ? 'amount-red' : 'muted'}">${N(s.belum_total) ? rp(s.belum_total) : '—'}</td>
        <td><div class="acts">${isWriter() ? `<a class="btn sm primary" href="#/bayar?siswa=${s.id}">${ic('wallet')}Bayar</a><button class="btn sm icon" data-edit="${s.id}" title="Ubah">${ic('edit')}</button><button class="btn sm icon danger" data-del="${s.id}" title="Hapus">${ic('trash')}</button>` : `<a class="btn sm" href="#/bayar?siswa=${s.id}">Detail</a>`}</div></td></tr>`).join('');
      box.innerHTML = o.items.length ? `<div class="tbl-wrap"><table><thead><tr><th>Siswa</th><th>Kelas</th><th>L/P</th><th>Orang Tua / Wali</th><th>Status Bayar</th><th class="right">Tunggakan</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${pagerHtml(o.total, o.page, o.limit, o.pages)}`
        : emptyState('users', 'Tidak ada siswa', 'Ubah filter pencarian, atau tambahkan siswa baru / impor dari Excel.');
      box._items = o.items;
    };
    this.reload = load;

    $('#sChips').onclick = e => { const b = e.target.closest('[data-tk]'); if (!b) return; SS.tingkat = b.dataset.tk; SS.kelas = ''; SS.page = 1; $$('#sChips .chip').forEach(c => c.classList.toggle('on', c === b)); fillKelas(); load(); };
    $('#sKelas').onchange = e => { SS.kelas = e.target.value; SS.page = 1; load(); };
    $('#sStatus').onchange = e => { SS.status = e.target.value; SS.page = 1; load(); };
    $('#sPeriode').onchange = e => { SS.periode = e.target.value; SS.page = 1; load(); };
    $('#sQ').oninput = debounce(e => { SS.q = e.target.value.trim(); SS.page = 1; load(); }, 300);
    $('#sReset').onclick = () => { Object.assign(SS, { q: '', tingkat: '', kelas: '', status: '', periode: '', page: 1 }); PAGES.siswa.render(view, {}); };
    $('#sTable').onclick = async e => {
      const pg = e.target.closest('[data-pg]'); if (pg && !pg.disabled) { SS.page = +pg.dataset.pg; return load(); }
      const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
      const find = id => ($('#sTable')._items || []).find(s => String(s.id) === String(id));
      if (ed) siswaForm(find(ed.dataset.edit), load);
      if (dl) {
        const s = find(dl.dataset.del);
        if (await confirmBox('Hapus siswa?', `Hapus <b>${esc(s.nama)}</b> (${esc(s.kelas_nama)})? Tagihan yang belum lunas ikut terhapus. Jika sudah punya riwayat pembayaran, siswa hanya dinonaktifkan.`, 'Ya, hapus', true)) {
          const o = await call('siswa_delete', { id: s.id }); toast(o.nonaktif ? 'Siswa dinonaktifkan' : 'Siswa dihapus', o.message || ''); await loadKelas(); load();
        }
      }
    };
    const add = $('#sAdd'); if (add) add.onclick = () => siswaForm(null, load);
    const imp = $('#sImport'); if (imp) imp.onclick = () => importModal(load);
    $('#sExport').onclick = async () => {
      const o = await call('siswa_list', { q: SS.q, tingkat: SS.tingkat, kelas_id: SS.kelas, status: SS.status, periode: SS.periode, page: 1, limit: 5000 });
      const rows = [['NIS', 'Nama Lengkap', 'Kelas', 'Jenis Kelamin', 'Nama Orang Tua', 'No HP', 'Total Tagihan (Rp)', 'Sudah Dibayar (Rp)', 'Sisa Tunggakan (Rp)', 'Status']]
        .concat(o.items.map(s => {
          const st = !N(s.total_tagihan) ? 'Belum ada tagihan' : (N(s.belum_count) === 0 ? 'LUNAS' : (N(s.terbayar_total) > 0 ? 'CICILAN' : 'BELUM BAYAR'));
          return [s.nis, s.nama, s.kelas_nama, s.jk === 'L' ? 'Laki-laki' : s.jk === 'P' ? 'Perempuan' : '', s.nama_ortu, s.hp_ortu, N(s.nominal_total), N(s.terbayar_total), N(s.belum_total), st];
        }));
      downloadBlob('Data-Siswa.xlsx', XlsxKit.buildXlsx(rows, 'Siswa'));
      toast('Ekspor selesai', `${o.items.length} siswa diekspor`);
    };
    $('#sExportRekap').onclick = () => {
      const stMap = { belum: 'BELUM_LUNAS', belum_bayar: 'BELUM', cicilan: 'CICILAN', lunas: 'LUNAS', tanpa: 'TANPA' };
      exportLaporanExcel({ q: SS.q, tingkat: SS.tingkat, kelas_id: SS.kelas, status: stMap[SS.status] || '', periode: SS.periode, source: 'siswa' }, 'Laporan-Rekap-Siswa-SPPku.xlsx');
    };
    await load();
  },
};

function siswaForm(s, done) {
  const edit = !!s; s = s || { nis: '', nama: '', kelas_id: SS.kelas || '', jk: '', nama_ortu: '', hp_ortu: '', aktif: 1 };
  modal({
    title: edit ? 'Ubah Data Siswa' : 'Tambah Siswa',
    body: `<div class="row2"><div class="field"><label>NIS *</label><input class="input" id="fNis" value="${esc(s.nis)}"></div>
      <div class="field"><label>Kelas *</label><select class="select" id="fKelas">${kelasOptions(s.kelas_id, { allLabel: 'Pilih kelas…', includeInactive: true })}</select></div></div>
      <div class="field"><label>Nama Lengkap *</label><input class="input" id="fNama" value="${esc(s.nama)}"></div>
      <div class="row2"><div class="field"><label>Jenis Kelamin</label><select class="select" id="fJk"><option value="">-</option><option value="L" ${s.jk === 'L' ? 'selected' : ''}>Laki-laki</option><option value="P" ${s.jk === 'P' ? 'selected' : ''}>Perempuan</option></select></div>
      <div class="field"><label>Status</label><select class="select" id="fAktif"><option value="1" ${+s.aktif ? 'selected' : ''}>Aktif</option><option value="0" ${+s.aktif ? '' : 'selected'}>Nonaktif</option></select></div></div>
      <div class="row2"><div class="field"><label>Nama Orang Tua / Wali</label><input class="input" id="fOrtu" value="${esc(s.nama_ortu)}"></div>
      <div class="field"><label>No. HP Orang Tua</label><input class="input" id="fHp" value="${esc(s.hp_ortu)}" inputmode="tel"></div></div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Simpan', cls: 'primary', icon: 'check', onClick: async () => {
        const p = { id: s.id || 0, nis: $('#fNis').value, nama: $('#fNama').value, kelas_id: $('#fKelas').value, jk: $('#fJk').value, nama_ortu: $('#fOrtu').value, hp_ortu: $('#fHp').value, aktif: $('#fAktif').value };
        if (!p.nis.trim() || !p.nama.trim() || !p.kelas_id) { toast('Periksa isian', 'NIS, nama, dan kelas wajib diisi', 'warn'); return false; }
        await call('siswa_save', p); toast('Tersimpan', edit ? 'Data siswa diperbarui' : 'Siswa baru ditambahkan'); await loadKelas(); if (done) done(); return true;
      }
    }],
  });
}

// ---------------------------------------------------------------- impor Excel
function importModal(done) {
  let parsed = null;
  const tpl = () => downloadBlob('Template-Data-Siswa.xlsx', XlsxKit.buildXlsx([
    ['NIS', 'Nama Lengkap', 'Kelas', 'Jenis Kelamin', 'Nama Orang Tua', 'No HP'],
    ['20260001', 'Ahmad Fauzi', 'X-1', 'L', 'Bpk. Hasan', '081234567890'],
    ['20260002', 'Siti Aisyah', 'XI-2', 'P', 'Ibu Fatimah', '081298765432'],
    ['20260003', 'Muhammad Rizki', 'XII-3', 'L', 'Bpk. Yusuf', ''],
  ], 'Data Siswa'));
  const ctl = modal({
    title: 'Impor Data Siswa dari Excel', wide: true, noFocus: true,
    body: `<div id="impStep1">
        <p style="margin-top:0">Unggah file <b>.xlsx</b> atau <b>.csv</b> dari sekolah. Kolom yang dikenali: <b>NIS, Nama, Kelas, Jenis Kelamin, Nama Orang Tua, No HP</b>. Baris pertama adalah judul kolom.</p>
        <div class="drop" id="impDrop">${ic('upload')}<div style="font-weight:600;margin-top:6px">Klik di sini atau seret file Excel ke sini</div><div class="muted" style="font-size:12.5px">.xlsx / .csv — kelas contoh: X-1, XI-2, XII-3</div></div>
        <input type="file" id="impFile" accept=".xlsx,.xlsm,.csv,.txt,.tsv" class="hide">
        <p style="margin:12px 0 0"><a href="#" id="impTpl">${'Unduh template Excel'}</a> • Siswa dengan NIS yang sama akan diperbarui (bukan dobel).</p>
      </div><div id="impPreview" class="hide"></div>`,
    actions: [{ label: 'Tutup' }, {
      label: 'Mulai Impor', cls: 'primary', icon: 'upload', close: false, onClick: async (c, btn) => {
        if (btn.dataset.done) { c.close(); return false; }
        if (!parsed || !parsed.rows.length) { toast('Pilih file dulu', 'Unggah file Excel terlebih dahulu', 'warn'); return false; }
        const buat = $('#impBuat').checked, upd = $('#impUpd').checked;
        const box = $('#impPreview'); const rows = parsed.rows; let tot = { ditambah: 0, diperbarui: 0, dilewati: 0 }, errs = [];
        box.innerHTML = `<div class="alert ok"><span class="spinner"></span> Mengimpor <span id="impProg">0</span> / ${rows.length} baris…</div>`;
        for (let i = 0; i < rows.length; i += 200) {
          const o = await api('siswa_import', { rows: rows.slice(i, i + 200), buat_kelas: buat, update: upd });
          if (!o.ok) { box.innerHTML = `<div class="alert err">${esc(o.message)}</div>`; return false; }
          tot.ditambah += o.ditambah; tot.diperbarui += o.diperbarui; tot.dilewati += o.dilewati; errs = errs.concat(o.errors || []);
          $('#impProg').textContent = Math.min(rows.length, i + 200);
        }
        await loadKelas();
        box.innerHTML = `<div class="success"><div class="tick">${ic('check')}</div><h3 style="margin:0 0 6px">Impor selesai</h3>
          <p class="muted" style="margin:0 0 12px"><b>${nf(tot.ditambah)}</b> siswa baru • <b>${nf(tot.diperbarui)}</b> diperbarui • <b>${nf(tot.dilewati)}</b> dilewati</p></div>
          ${errs.length ? `<div class="alert warn"><b>Baris bermasalah:</b><br>${errs.slice(0, 12).map(e => `Baris ${e.baris}: ${esc(e.pesan)}`).join('<br>')}${errs.length > 12 ? `<br>…dan ${errs.length - 12} lainnya` : ''}</div>` : ''}`;
        $('#impStep1').classList.add('hide'); btn.textContent = 'Selesai'; btn.dataset.done = '1'; if (done) done();
        return false;
      }
    }],
  });
  const handle = async file => {
    if (!file) return;
    const box = $('#impPreview'); box.classList.remove('hide'); box.innerHTML = '<div class="alert ok"><span class="spinner"></span> Membaca file…</div>';
    try {
      const matrix = await XlsxKit.readFile(file); parsed = XlsxKit.mapRows(matrix);
      const rows = parsed.rows, valid = rows.filter(r => r.nis && r.nama && r.kelas);
      const known = new Set(App.kelas.map(k => k.nama.toUpperCase()));
      const newK = [...new Set(valid.map(r => r.kelas.toUpperCase().replace(/\s+/g, ' ')))].filter(k => !known.has(k));
      box.innerHTML = `<div class="alert ${valid.length ? 'ok' : 'err'}"><b>${esc(file.name)}</b> — ${nf(rows.length)} baris terbaca, <b>${nf(valid.length)}</b> siap diimpor${rows.length - valid.length ? `, ${rows.length - valid.length} baris tidak lengkap (NIS/Nama/Kelas kosong) akan dilewati` : ''}.${parsed.headerFound ? '' : ' (Judul kolom tidak ditemukan, dianggap urutan: NIS, Nama, Kelas, JK, Orang Tua, HP)'}</div>
        ${newK.length ? `<div class="alert warn">Kelas baru yang akan dibuat: <b>${newK.map(esc).join(', ')}</b></div>` : ''}
        <div class="tbl-wrap" style="max-height:230px"><table style="min-width:560px"><thead><tr><th>Baris</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>L/P</th><th>Orang Tua</th><th>HP</th></tr></thead><tbody>${rows.slice(0, 8).map(r => `<tr><td>${r.baris}</td><td>${esc(r.nis)}</td><td>${esc(r.nama)}</td><td>${esc(r.kelas)}</td><td>${esc(r.jk)}</td><td>${esc(r.nama_ortu)}</td><td>${esc(r.hp_ortu)}</td></tr>`).join('')}</tbody></table></div>
        ${rows.length > 8 ? `<div class="muted" style="font-size:12px;margin-top:6px">Menampilkan 8 dari ${nf(rows.length)} baris.</div>` : ''}
        <div style="margin-top:14px;display:grid;gap:8px"><label class="check"><input type="checkbox" id="impBuat" checked> Buat kelas otomatis bila belum ada</label><label class="check"><input type="checkbox" id="impUpd" checked> Perbarui data siswa bila NIS sudah ada</label></div>`;
    } catch (e) { parsed = null; box.innerHTML = `<div class="alert err">${esc(e.message)}</div>`; }
  };
  $('#impTpl').onclick = e => { e.preventDefault(); tpl(); };
  const drop = $('#impDrop'), file = $('#impFile');
  drop.onclick = () => file.click();
  file.onchange = () => handle(file.files[0]);
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => handle(e.dataTransfer.files[0]));
}

// ================================================================
//  HALAMAN: KELAS
// ================================================================
PAGES.kelas = {
  title: 'Kelas',
  async render(view) {
    setLoading(view);
    const o = await call('kelas_list'); App.kelas = o.items;
    const sec = tk => {
      const list = o.items.filter(k => k.tingkat === tk);
      return `<div class="kelas-sec"><h2>Kelas ${tk} <span class="badge">${list.length} rombel • ${nf(list.reduce((a, k) => a + N(k.jumlah_siswa), 0))} siswa</span></h2>
      ${list.length ? `<div class="grid g4">${list.map(k => {
        const jml = N(k.jumlah_siswa), tg = N(k.menunggak), pct = jml ? Math.round((jml - tg) / jml * 100) : 0;
        return `<div class="card kelas-card"><div class="top"><div><div class="nm">${esc(k.nama)}</div><div class="muted" style="font-size:12.5px">${k.wali ? 'Wali: ' + esc(k.wali) : 'Wali kelas belum diisi'}</div></div>${+k.aktif ? '' : '<span class="badge gray">Nonaktif</span>'}</div>
          <div style="display:flex;justify-content:space-between"><span><b>${nf(jml)}</b> <span class="muted">siswa</span></span><span class="${tg ? 'amount-red' : 'amount-g'}">${tg ? nf(tg) + ' menunggak' : 'Lunas semua'}</span></div>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="muted" style="font-size:12px">Tunggakan: <b>${rp(k.total_belum)}</b></div>
          <div style="display:flex;gap:6px;margin-top:2px"><a class="btn sm primary" href="#/siswa?kelas=${k.id}" style="flex:1">Lihat Siswa</a>${isWriter() ? `<button class="btn sm icon" data-edit="${k.id}" title="Ubah">${ic('edit')}</button><button class="btn sm icon danger" data-del="${k.id}" title="Hapus">${ic('trash')}</button>` : ''}</div></div>`;
      }).join('')}</div>` : '<div class="card flat muted">Belum ada rombel untuk tingkat ini.</div>'}</div>`;
    };
    view.innerHTML = `<div class="page-head"><div><h1>Kelas</h1><p>Rombongan belajar kelas X, XI, dan XII beserta ringkasan pembayarannya.</p></div>
      <div class="head-actions">${isWriter() ? `<button class="btn primary" id="kAdd">${ic('plus')}Tambah Kelas</button>` : ''}</div></div>${sec('X')}${sec('XI')}${sec('XII')}`;
    const reload = () => PAGES.kelas.render(view);
    const add = $('#kAdd'); if (add) add.onclick = () => kelasForm(null, reload);
    view.onclick = async e => {
      const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
      if (ed) kelasForm(o.items.find(k => String(k.id) === ed.dataset.edit), reload);
      if (dl) { const k = o.items.find(x => String(x.id) === dl.dataset.del); if (await confirmBox('Hapus kelas?', `Hapus kelas <b>${esc(k.nama)}</b>? Kelas hanya bisa dihapus bila tidak punya siswa.`, 'Ya, hapus', true)) { await call('kelas_delete', { id: k.id }); toast('Kelas dihapus'); reload(); } }
    };
  },
};
function kelasForm(k, done) {
  const edit = !!k; k = k || { nama: '', tingkat: 'X', wali: '', aktif: 1 };
  modal({
    title: edit ? 'Ubah Kelas' : 'Tambah Kelas',
    body: `<div class="row2"><div class="field"><label>Nama Kelas *</label><input class="input" id="kNama" value="${esc(k.nama)}" placeholder="contoh: X-5"><span class="hint">Contoh: X-1, XI-2, XII-3</span></div>
      <div class="field"><label>Tingkat *</label><select class="select" id="kTk">${['X', 'XI', 'XII'].map(t => `<option ${k.tingkat === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="field"><label>Wali Kelas</label><input class="input" id="kWali" value="${esc(k.wali)}"></div>
      <div class="field"><label>Status</label><select class="select" id="kAktif"><option value="1" ${+k.aktif ? 'selected' : ''}>Aktif</option><option value="0" ${+k.aktif ? '' : 'selected'}>Nonaktif</option></select></div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Simpan', cls: 'primary', icon: 'check', onClick: async () => {
        const nama = $('#kNama').value.trim(); if (!nama) { toast('Periksa isian', 'Nama kelas wajib diisi', 'warn'); return false; }
        await call('kelas_save', { id: k.id || 0, nama, tingkat: $('#kTk').value, wali: $('#kWali').value, aktif: $('#kAktif').value }); toast('Tersimpan', 'Data kelas disimpan'); if (done) done(); return true;
      }
    }],
  });
}

// ================================================================
//  HALAMAN: INPUT PEMBAYARAN (MENDUKUNG LUNAS & CICILAN)
// ================================================================
const BY = {
  siswa: null, tagihan: [], belum: [], riwayat: [],
  summary: { total_tagihan: 0, total_terbayar: 0, total_sisa: 0 },
  sel: new Set(), amounts: new Map(), openHist: new Set(),
  touched: false, kelas: '',
};

PAGES.bayar = {
  title: 'Input Pembayaran',
  async render(view, params) {
    await loadKelas();
    view.innerHTML = `
      <div class="page-head"><div><h1>Input Pembayaran</h1><p>Cari siswa, lihat rincian tagihan & riwayat cicilan, lalu masukkan nominal yang dibayar (cicilan maupun lunas).</p></div></div>
      <div class="card flat" style="margin-bottom:18px">
        <div class="toolbar" style="margin:0">
          <select class="select" id="bKelas" style="min-width:170px">${kelasOptions(BY.kelas)}</select>
          <div class="grow" style="position:relative">${ic('search')}<input class="input" id="bQ" placeholder="Ketik nama atau NIS siswa…" autocomplete="off"><div class="dropdown hide" id="bDrop"></div></div>
        </div></div>
      <div id="payBody"></div>`;
    const inp = $('#bQ'), drop = $('#bDrop'); let items = [];
    const search = debounce(async () => {
      BY.kelas = $('#bKelas').value; const q = inp.value.trim();
      if (!q && !BY.kelas) { drop.classList.add('hide'); return; }
      const o = await api('siswa_search', { q, kelas_id: BY.kelas, limit: 12 }); if (!o.ok) return; items = o.items;
      drop.innerHTML = items.length ? items.map((s, i) => `<div class="dd-item" data-i="${i}"><div class="avatar ${s.jk === 'P' ? 'p' : ''}">${esc(initials(s.nama))}</div><div style="flex:1"><b>${esc(s.nama)}</b><div class="muted" style="font-size:12px">NIS ${esc(s.nis)} • ${esc(s.kelas_nama)}</div></div>${N(s.belum_count) ? `<span class="badge red">${s.belum_count} tagihan • ${rp(s.belum_total)}</span>` : '<span class="badge">Lunas</span>'}</div>`).join('') : '<div class="dd-empty">Siswa tidak ditemukan</div>';
      drop.classList.remove('hide');
    }, 220);
    inp.oninput = search; inp.onfocus = search; $('#bKelas').onchange = () => { inp.value = ''; search(); inp.focus(); };
    inp.onclick = e => e.stopPropagation();
    drop.onclick = e => { e.stopPropagation(); const it = e.target.closest('.dd-item'); if (it) { drop.classList.add('hide'); inp.value = ''; selectSiswa(items[+it.dataset.i].id); } };
    inp.onkeydown = e => { if (e.key === 'Enter' && items.length) { drop.classList.add('hide'); inp.value = ''; selectSiswa(items[0].id); } };
    if (params.siswa) await selectSiswa(params.siswa, params.tagihan);
    else if (BY.siswa) await selectSiswa(BY.siswa.id);
    else await renderEmptyPay();
  },
};

async function renderEmptyPay() {
  BY.siswa = null;
  const box = $('#payBody'); if (!box) return;
  box.innerHTML = '<div class="skel" style="height:200px"></div>';
  const o = await api('siswa_list', { status: 'belum', limit: 8, page: 1 });
  const list = o.ok ? o.items : [];
  box.innerHTML = `<div class="pay-empty">${ic('wallet')}<h3 style="margin:0 0 4px;color:var(--ink)">Belum ada siswa dipilih</h3><div>Ketik nama atau NIS pada kolom pencarian di atas untuk mulai mencatat pembayaran atau cicilan.</div></div>
    ${list.length ? `<div class="card" style="margin-top:18px"><div class="card-h"><h3>Siswa yang masih menunggak</h3><a href="#/siswa?status=belum">Lihat semua</a></div>${list.map(s => `<div class="list-row"><div class="avatar ${s.jk === 'P' ? 'p' : ''}">${esc(initials(s.nama))}</div><div class="grow"><b>${esc(s.nama)}</b><span class="muted" style="font-size:12px">${esc(s.kelas_nama)} • NIS ${esc(s.nis)} • ${nf(s.belum_count)} tagihan</span></div><span class="amount-red">${rp(s.belum_total)}</span>${isWriter() ? `<button class="btn sm primary" data-pick="${s.id}">Bayar</button>` : ''}</div>`).join('')}</div>` : ''}`;
  box.onclick = e => { const b = e.target.closest('[data-pick]'); if (b) selectSiswa(b.dataset.pick); };
}

async function selectSiswa(id, tagihanId) {
  const box = $('#payBody'); if (!box) return;
  box.innerHTML = '<div class="skel" style="height:260px"></div>';
  const o = await api('siswa_tagihan', { siswa_id: id });
  if (!o.ok) { toast('Gagal', o.message, 'err'); return renderEmptyPay(); }
  BY.siswa = o.siswa;
  BY.tagihan = o.tagihan || [];
  BY.belum = o.belum || [];
  BY.riwayat = o.riwayat || [];
  BY.summary = o.summary || { total_tagihan: 0, total_terbayar: 0, total_sisa: 0 };
  BY.touched = false;
  BY.sel = new Set();
  BY.amounts = new Map();
  BY.openHist = new Set();

  if (BY.belum.length) {
    if (tagihanId && BY.belum.some(t => String(t.id) === String(tagihanId))) {
      const t = BY.belum.find(x => String(x.id) === String(tagihanId));
      BY.sel.add(+t.id);
      BY.amounts.set(+t.id, N(t.sisa));
    }
  }
  BY.tagihan.forEach(t => {
    if (t.cicilan && t.cicilan.length && N(t.sisa) > 0) BY.openHist.add(+t.id);
  });

  history.replaceState(null, '', '#/bayar?siswa=' + id);
  renderPay();
}

function renderCicilanMiniTable(t) {
  const list = t.cicilan || [];
  if (!list.length) return '<div class="muted" style="font-size:12px">Belum ada transaksi pembayaran pada tagihan ini.</div>';
  return `<div class="hist-box">
    <div class="hist-box-h"><b>Riwayat Cicilan: ${esc(t.nama_biaya)} (${periodeLabel(t.periode)}) — Total ${rp(t.nominal)}</b><span class="muted">Sudah dibayar: <b>${rp(t.terbayar)}</b> • Sisa: <b>${rp(t.sisa)}</b></span></div>
    <table style="min-width:440px"><thead><tr><th>Tanggal</th><th>No. Kwitansi</th><th>Metode</th><th class="right">Pembayaran</th><th class="right">Sisa</th><th></th></tr></thead><tbody>
      ${list.map(c => `<tr class="${c.status === 'BATAL' ? 'muted' : ''}">
        <td>${tgl(c.tgl_bayar)}</td>
        <td><b>${esc(c.no_kwitansi)}</b>${c.status === 'BATAL' ? ' <span class="badge red">Batal</span>' : ''}</td>
        <td>${esc(c.metode)}</td>
        <td class="right" ${c.status === 'BATAL' ? 'style="text-decoration:line-through"' : ''}><b>${rp(c.nominal)}</b></td>
        <td class="right">${c.status === 'BATAL' ? '—' : rp(c.sisa)}</td>
        <td class="right"><button type="button" class="btn sm" data-print="${c.pembayaran_id}">${ic('printer')}Kwitansi</button></td>
      </tr>`).join('')}
    </tbody></table>
  </div>`;
}

function renderPay() {
  const s = BY.siswa, box = $('#payBody'); if (!box || !s) return;
  const writer = isWriter();
  const sum = BY.summary;

  const billRows = BY.tagihan.map(t => {
    const tid = +t.id;
    const sisa = N(t.sisa);
    const hasDue = sisa > 0;
    const isSel = hasDue && BY.sel.has(tid);
    const val = BY.amounts.has(tid) ? BY.amounts.get(tid) : 0;
    const isOver = isSel && val > sisa;
    const histCount = (t.cicilan || []).length;
    const isOpen = BY.openHist.has(tid);

    return `<tr class="${isSel ? 'pay-row-on' : ''}" data-bill-row="${tid}">
      <td><input type="checkbox" data-t="${tid}" ${isSel ? 'checked' : ''} ${hasDue && writer ? '' : 'disabled'} style="width:18px;height:18px;accent-color:var(--g600)"></td>
      <td>
        <div class="name">${esc(t.nama_biaya)}</div>
        <div class="sub">${periodeLabel(t.periode)}${t.jatuh_tempo ? ' • JT ' + tgl(t.jatuh_tempo) : ''}
          ${histCount ? ` • <a href="#" data-toggle-hist="${tid}">${isOpen ? 'Tutup riwayat' : `Riwayat (${histCount})`}</a>` : ''}
        </div>
      </td>
      <td class="right">${rp(t.nominal)}</td>
      <td class="right amount-g">${rp(t.terbayar)}</td>
      <td class="right ${hasDue ? 'amount-red' : 'muted'}"><b>${rp(sisa)}</b></td>
      <td>${tagihanStatusBadge(t.status)}</td>
      <td class="right">
        ${hasDue && writer ? `<div class="amt-box">
          <input type="text" class="amt-input ${isOver ? 'invalid' : ''}" data-amt="${tid}" inputmode="numeric" placeholder="0" value="${val ? nf(val) : ''}">
          <button type="button" class="btn sm" data-full="${tid}" title="Isi penuh sisa tagihan">Lunas</button>
        </div><div class="amt-err ${isOver ? '' : 'hide'}" data-err="${tid}">Maks. ${rp(sisa)}</div>` : (hasDue ? `<span class="muted">Rp 0</span>` : `<span class="badge">Lunas</span>`)}
      </td>
    </tr>` + (isOpen && histCount ? `<tr class="hist-subrow"><td colspan="7">${renderCicilanMiniTable(t)}</td></tr>` : '');
  }).join('');

  const withHistory = BY.tagihan.filter(t => (t.cicilan || []).length > 0);

  box.innerHTML = `<div class="pay-grid">
    <div class="stack">
      <div class="card">
        <div class="student-card">
          <div class="avatar lg ${s.jk === 'P' ? 'p' : ''}">${esc(initials(s.nama))}</div>
          <div style="flex:1;min-width:0">
            <h2>${esc(s.nama)}</h2>
            <div class="muted">NIS ${esc(s.nis)} • Kelas <b>${esc(s.kelas_nama)}</b> • ${s.jk === 'L' ? 'Laki-laki' : s.jk === 'P' ? 'Perempuan' : '-'}</div>
            <div class="muted" style="font-size:12.5px">Orang tua: ${esc(s.nama_ortu || '-')} ${s.hp_ortu ? '• ' + esc(s.hp_ortu) : ''}</div>
          </div>
          <button class="btn icon" id="pClear" title="Ganti siswa">${ic('x')}</button>
        </div>
        <div class="pay-mini-stats">
          <div class="pay-mini-stat"><span>Total Seluruh Tagihan</span><b>${rp(sum.total_tagihan)}</b></div>
          <div class="pay-mini-stat"><span>Total Sudah Dibayar</span><b class="amount-g">${rp(sum.total_terbayar)}</b></div>
          <div class="pay-mini-stat"><span>Total Sisa Tunggakan</span><b class="${N(sum.total_sisa) ? 'amount-red' : 'amount-g'}">${rp(sum.total_sisa)}</b></div>
        </div>
      </div>

      <div class="card">
        <div class="card-h">
          <h3>Daftar Tagihan Siswa (Lunas & Cicilan)</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${BY.belum.length && writer ? '<button class="btn sm" id="pAll">Lunasi semua sisa</button><button class="btn sm" id="pNone">Kosongkan</button>' : ''}
            ${writer ? `<button class="btn sm primary" id="pAddBill">${ic('plus')}Tambah tagihan</button>` : ''}
          </div>
        </div>
        ${BY.tagihan.length ? `<div class="tbl-wrap"><table style="min-width:740px">
          <thead><tr><th style="width:36px"></th><th>Jenis Tagihan</th><th class="right">Total Tagihan</th><th class="right">Sudah Dibayar</th><th class="right">Sisa</th><th>Status</th><th class="right">Nominal Bayar (Rp)</th></tr></thead>
          <tbody>${billRows}</tbody>
        </table></div>`
          : emptyState('check', 'Belum ada tagihan', writer ? 'Siswa ini belum memiliki tagihan. Klik “Tambah tagihan” untuk membuat tagihan baru.' : '')}
      </div>

      ${withHistory.length ? `<div class="card"><div class="card-h"><h3>Rincian Riwayat Cicilan per Jenis Tagihan</h3></div>
        <div class="stack" style="gap:12px">${withHistory.map(t => renderCicilanMiniTable(t)).join('')}</div></div>` : ''}

      <div class="card"><div class="card-h"><h3>Riwayat Transaksi (Kwitansi)</h3></div>
        ${BY.riwayat.length ? `<div class="tbl-wrap"><table style="min-width:520px"><thead><tr><th>No. Kwitansi</th><th>Tanggal</th><th>Rincian</th><th class="right">Dibayar</th><th></th></tr></thead><tbody>${BY.riwayat.map(r => `<tr><td><b>${esc(r.no_kwitansi)}</b> ${r.status === 'BATAL' ? '<span class="badge red">Batal</span>' : ''}</td><td>${tgl(r.tgl_bayar)} <span class="muted">• ${esc(r.metode)}</span></td><td><span class="sub">${esc(r.rincian || '-')}</span></td><td class="right" ${r.status === 'BATAL' ? 'style="text-decoration:line-through"' : ''}><b>${rp(r.total)}</b></td><td class="right"><button class="btn sm" data-print="${r.id}">${ic('printer')}Kwitansi</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="muted">Belum ada riwayat pembayaran.</div>'}
      </div>
    </div>

    <div class="card" id="sumCard">
      <div class="card-h"><h3>Ringkasan Pembayaran</h3><span class="badge" id="sumCount">0 tagihan</span></div>
      <div class="sum-row"><span>Total Seluruh Tagihan</span><b>${rp(sum.total_tagihan)}</b></div>
      <div class="sum-row"><span>Sudah Dibayar Sebelumnya</span><b class="amount-g">${rp(sum.total_terbayar)}</b></div>
      <div class="sum-row"><span>Total Sisa Tunggakan</span><b class="${N(sum.total_sisa) ? 'amount-red' : 'amount-g'}">${rp(sum.total_sisa)}</b></div>
      <div class="sum-total"><span style="font-weight:600">Total Pembayaran Saat Ini</span><b id="sumTotal">Rp 0</b></div>
      <div class="sum-row" style="margin-bottom:10px"><span>Sisa Tunggakan Setelah Bayar</span><b id="sumAfter">${rp(sum.total_sisa)}</b></div>
      <div class="row2"><div class="field"><label>Tanggal Bayar</label><input type="date" class="input" id="payDate" value="${todayISO()}" max="${todayISO()}"></div>
        <div class="field"><label>Metode</label><select class="select" id="payMetode"><option>Tunai</option><option>Transfer</option><option>Lainnya</option></select></div></div>
      <div class="field"><label>Uang Diterima (Rp)</label><input class="input" id="payRecv" inputmode="numeric" placeholder="0"><span class="hint" id="payChange"></span></div>
      <div class="field"><label>Catatan (opsional)</label><input class="input" id="payNote" maxlength="200" placeholder="mis. cicilan ke-1 oleh orang tua"></div>
      ${writer ? `<button class="btn primary lg block" id="payGo">${ic('check')}Catat Pembayaran & Cetak Kwitansi</button>` : '<div class="alert warn">Akun Anda hanya dapat melihat data.</div>'}
    </div></div>`;

  $('#pClear').onclick = () => { BY.siswa = null; history.replaceState(null, '', '#/bayar'); renderEmptyPay(); };
  box.onclick = e => {
    const p = e.target.closest('[data-print]'); if (p) return kwitansi(p.dataset.print);
    const th = e.target.closest('[data-toggle-hist]');
    if (th) {
      e.preventDefault();
      const tid = +th.dataset.toggleHist;
      if (BY.openHist.has(tid)) BY.openHist.delete(tid); else BY.openHist.add(tid);
      renderPay();
      return;
    }
    const full = e.target.closest('[data-full]');
    if (full) {
      const tid = +full.dataset.full;
      const t = BY.belum.find(x => +x.id === tid);
      if (!t) return;
      BY.sel.add(tid);
      BY.amounts.set(tid, N(t.sisa));
      const cb = box.querySelector(`[data-t="${tid}"]`); if (cb) cb.checked = true;
      const inpAmt = box.querySelector(`[data-amt="${tid}"]`); if (inpAmt) { inpAmt.value = nf(t.sisa); inpAmt.classList.remove('invalid'); }
      const err = box.querySelector(`[data-err="${tid}"]`); if (err) err.classList.add('hide');
      const rowEl = box.querySelector(`[data-bill-row="${tid}"]`); if (rowEl) rowEl.classList.add('pay-row-on');
      BY.touched = false;
      recalc(true);
    }
  };

  box.onchange = e => {
    const c = e.target.closest('[data-t]'); if (!c) return;
    const tid = +c.dataset.t;
    const t = BY.belum.find(x => +x.id === tid);
    const inpAmt = box.querySelector(`[data-amt="${tid}"]`);
    const recv = $('#payRecv');
    const hasManualRecv = BY.touched && recv && unMoney(recv.value) > 0;
    if (c.checked) {
      BY.sel.add(tid);
      if (hasManualRecv) {
        allocateReceived(unMoney(recv.value));
      } else {
        let cur = unMoney(inpAmt ? inpAmt.value : 0);
        if (cur <= 0 && t) cur = N(t.sisa);
        BY.amounts.set(tid, cur);
        if (inpAmt) {
          inpAmt.value = cur ? nf(cur) : '';
          inpAmt.classList.toggle('invalid', t ? cur > N(t.sisa) : false);
        }
        const err = box.querySelector(`[data-err="${tid}"]`);
        if (err) err.classList.toggle('hide', !(t && cur > N(t.sisa)));
        recalc(true);
      }
    } else {
      BY.sel.delete(tid);
      BY.amounts.set(tid, 0);
      if (inpAmt) { inpAmt.value = ''; inpAmt.classList.remove('invalid'); }
      const err = box.querySelector(`[data-err="${tid}"]`); if (err) err.classList.add('hide');
      if (hasManualRecv && BY.sel.size > 0) allocateReceived(unMoney(recv.value));
      else recalc(!BY.touched);
    }
    const rowEl = box.querySelector(`[data-bill-row="${tid}"]`); if (rowEl) rowEl.classList.toggle('pay-row-on', c.checked);
  };

  box.oninput = e => {
    const inpAmt = e.target.closest('[data-amt]');
    if (!inpAmt) return;
    fmtInputMoney(inpAmt);
    const tid = +inpAmt.dataset.amt;
    const t = BY.belum.find(x => +x.id === tid);
    const val = unMoney(inpAmt.value);
    const sisa = t ? N(t.sisa) : 0;
    const cb = box.querySelector(`[data-t="${tid}"]`);
    const rowEl = box.querySelector(`[data-bill-row="${tid}"]`);
    const err = box.querySelector(`[data-err="${tid}"]`);

    if (val > 0) {
      BY.sel.add(tid);
      BY.amounts.set(tid, val);
      if (cb) cb.checked = true;
      if (rowEl) rowEl.classList.add('pay-row-on');
    } else {
      BY.sel.delete(tid);
      BY.amounts.set(tid, 0);
      if (cb) cb.checked = false;
      if (rowEl) rowEl.classList.remove('pay-row-on');
    }

    const over = val > sisa;
    inpAmt.classList.toggle('invalid', over);
    if (err) err.classList.toggle('hide', !over);
    recalc(!BY.touched);
  };

  const all = $('#pAll'), none = $('#pNone');
  if (all) all.onclick = () => { BY.belum.forEach(t => { BY.sel.add(+t.id); BY.amounts.set(+t.id, N(t.sisa)); }); BY.touched = false; renderPay(); };
  if (none) none.onclick = () => { BY.sel.clear(); BY.amounts.clear(); BY.touched = false; renderPay(); };
  const add = $('#pAddBill'); if (add) add.onclick = () => addBillModal(s);
  const recv = $('#payRecv');
  recv.oninput = () => {
    fmtInputMoney(recv);
    const received = unMoney(recv.value);
    BY.touched = received > 0;
    const selectedCount = BY.sel.size;
    if (selectedCount === 0) {
      recalc(false);
      return;
    }
    if (received > 0) allocateReceived(received);
    else recalc(false);
  };
  const go_ = $('#payGo'); if (go_) go_.onclick = submitPay;
  recalc(!BY.touched);
}

function selectedItems() {
  const out = [];
  let hasInvalid = false;
  BY.belum.forEach(t => {
    const tid = +t.id;
    if (!BY.sel.has(tid)) return;
    const amt = N(BY.amounts.get(tid));
    const sisa = N(t.sisa);
    if (amt > sisa) hasInvalid = true;
    if (amt > 0) out.push({ tagihan: t, tagihan_id: tid, nominal: amt, sisa });
  });
  return { items: out, hasInvalid };
}

function selectedTotal() {
  return selectedItems().items.reduce((a, x) => a + x.nominal, 0);
}

function allocateReceived(received) {
  let remaining = Math.max(0, N(received));
  const box = $('#payBody');

  BY.belum.forEach(t => {
    const tid = +t.id;
    if (!BY.sel.has(tid)) return;
    const sisa = N(t.sisa);
    const amount = Math.min(remaining, sisa);
    remaining -= amount;
    BY.amounts.set(tid, amount);

    if (box) {
      const inp = box.querySelector(`[data-amt="${tid}"]`);
      if (inp) {
        inp.value = amount > 0 ? nf(amount) : '';
        inp.classList.remove('invalid');
      }
      const err = box.querySelector(`[data-err="${tid}"]`);
      if (err) err.classList.add('hide');
    }
  });

  if (remaining > 0) {
    const hint = $('#payChange');
    if (hint) {
      hint.textContent = `Nominal melebihi total sisa tagihan yang dipilih (${rp(received - remaining)})`;
      hint.style.color = '#c2362e';
    }
  }
  recalc(false);
}

function recalc(resetRecv) {
  const { items, hasInvalid } = selectedItems();
  const total = items.reduce((a, x) => a + x.nominal, 0);
  const n = items.length;
  $('#sumCount').textContent = n + ' tagihan';
  $('#sumTotal').textContent = rp(total);
  const after = Math.max(0, N(BY.summary.total_sisa) - total);
  const sa = $('#sumAfter'); if (sa) sa.textContent = rp(after);

  const recv = $('#payRecv');
  if (resetRecv && !BY.touched) recv.value = total ? nf(total) : '';
  const got = unMoney(recv.value), ch = got - total;
  const hint = $('#payChange');
  if (!n && got > 0) {
    hint.textContent = 'Centang terlebih dahulu tagihan yang ingin dibayar';
    hint.style.color = '#c2362e';
  }
  else if (!total) hint.textContent = '';
  else if (hasInvalid) { hint.textContent = 'Ada nominal pembayaran yang melebihi sisa tagihan'; hint.style.color = '#c2362e'; }
  else if (ch < 0) { hint.textContent = `Kurang ${rp(-ch)} dari total pembayaran`; hint.style.color = '#c2362e'; }
  else { hint.textContent = ch > 0 ? `Kembalian: ${rp(ch)}` : 'Pas'; hint.style.color = ''; }
  const btn = $('#payGo'); if (btn) btn.disabled = !(total > 0 && !hasInvalid && got >= total);
}

async function submitPay() {
  const s = BY.siswa;
  const { items, hasInvalid } = selectedItems();
  const total = items.reduce((a, x) => a + x.nominal, 0);
  const got = unMoney($('#payRecv').value);
  if (!items.length || hasInvalid || got < total) {
    if (hasInvalid) toast('Periksa nominal', 'Nominal pembayaran tidak boleh melebihi sisa tagihan.', 'warn');
    return;
  }
  const lunasCount = items.filter(x => x.nominal === x.sisa).length;
  const cicilCount = items.length - lunasCount;
  const statusDesc = cicilCount && lunasCount
    ? `${lunasCount} lunas & ${cicilCount} cicilan`
    : (cicilCount ? `${cicilCount} cicilan` : `${lunasCount} lunas`);

  const ok = await confirmBox(
    'Catat pembayaran?',
    `Terima pembayaran <b>${rp(total)}</b> dari <b>${esc(s.nama)}</b> (${esc(s.kelas_nama)}) untuk ${items.length} tagihan (${statusDesc})?`,
    'Ya, simpan pembayaran'
  );
  if (!ok) return;
  const btn = $('#payGo'); btn.disabled = true;
  try {
    const payloadItems = items.map(x => ({ tagihan_id: x.tagihan_id, nominal: x.nominal }));
    const o = await call('bayar_create', {
      siswa_id: s.id,
      items: payloadItems,
      tgl_bayar: $('#payDate').value,
      metode: $('#payMetode').value,
      diterima: got,
      catatan: $('#payNote').value,
    });
    const m = modal({
      title: 'Pembayaran tercatat', sticky: true, noFocus: true,
      body: `<div class="success"><div class="tick">${ic('check')}</div><h3 style="margin:0 0 4px">${cicilCount && !lunasCount ? 'Cicilan Tercatat' : 'Pembayaran Tercatat'} • ${rp(o.total)}</h3><p class="muted" style="margin:0 0 14px">No. kwitansi <b>${esc(o.no_kwitansi)}</b><br>${esc(s.nama)} (${esc(s.kelas_nama)})</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn primary lg" id="rcPrint">${ic('printer')}Cetak Kwitansi (PDF)</button><button class="btn lg" id="rcDl">${ic('download')}Unduh PDF</button></div></div>`,
      actions: [{ label: 'Selesai', cls: '' }], onClose: () => selectSiswa(s.id),
    });
    $('#rcPrint', m.el).onclick = () => kwitansi(o.id);
    $('#rcDl', m.el).onclick = () => kwitansi(o.id, 'download');
  } catch (e) { btn.disabled = false; }
}

async function addBillModal(s) {
  const b = await call('biaya_list');
  const list = b.items.filter(x => +x.aktif && (!x.tingkat || x.tingkat === s.tingkat));
  if (!list.length) { toast('Belum ada jenis biaya', 'Tambahkan dulu di menu Jenis Biaya', 'warn'); return; }
  modal({
    title: 'Tambah Tagihan untuk ' + s.nama,
    body: `<div class="field"><label>Jenis biaya</label>${list.map((x, i) => `<label class="sel-row"><input type="checkbox" data-b="${x.id}" ${i === 0 ? 'checked' : ''}><div class="grow"><b>${esc(x.nama)}</b></div><b>${rp(x.nominal)}</b></label>`).join('')}</div>
      <div class="field"><label>Periode (bulan)</label><select class="select" id="abPer">${periodeOptions(thisMonth(), '').replace('<option value="">', '<option value="" hidden>')}</select></div>
      <div class="field"><label>Jatuh tempo (opsional)</label><input type="date" class="input" id="abJt"></div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Buat Tagihan', cls: 'primary', onClick: async () => {
        const ids = $$('[data-b]:checked').map(c => +c.dataset.b); if (!ids.length) { toast('Pilih biaya', '', 'warn'); return false; }
        const o = await call('tagihan_generate', { scope: 'siswa', siswa_id: s.id, periode: $('#abPer').value, biaya_ids: ids, jatuh_tempo: $('#abJt').value });
        toast(o.dibuat ? 'Tagihan dibuat' : 'Tidak ada tagihan baru', o.dilewati ? `${o.dilewati} tagihan sudah ada sebelumnya` : ''); selectSiswa(s.id); return true;
      }
    }],
  });
}

// ================================================================
//  HALAMAN: TAGIHAN
// ================================================================
const TS = { q: '', tingkat: '', kelas: '', status: '', periode: '', biaya: '', page: 1, limit: 25 };
PAGES.tagihan = {
  title: 'Tagihan SPP',
  async render(view, params) {
    if (params.status !== undefined || params.kelas !== undefined) { Object.assign(TS, { q: '', tingkat: '', kelas: params.kelas || '', status: params.status || '', periode: params.periode || '', biaya: params.biaya || '', page: 1 }); history.replaceState(null, '', '#/tagihan'); }
    await Promise.all([loadKelas(), loadBiaya()]);
    view.innerHTML = `<div class="page-head"><div><h1>Tagihan & Tunggakan</h1><p>Buat tagihan untuk semua jenis biaya, pantau cicilan, dan ekspor rekap Excel horizontal.</p></div>
      <div class="head-actions"><button class="btn" id="tExport">${ic('download')}Ekspor Excel</button>${isWriter() ? `<button class="btn primary" id="tGen">${ic('plus')}Buat Tagihan</button>` : ''}</div></div>
      <div id="tSum" class="grid g3" style="margin-bottom:18px"></div>
      <div class="card flat"><div class="toolbar">
        <div class="chips" id="tChips">${[['', 'Semua'], ['X', 'X'], ['XI', 'XI'], ['XII', 'XII']].map(([v, l]) => `<button class="chip ${TS.tingkat === v ? 'on' : ''}" data-tk="${v}">${l}</button>`).join('')}</div>
        <select class="select" id="tKelas"></select>
        <select class="select" id="tStatus"><option value="">Semua status</option><option value="BELUM_LUNAS">Belum lunas (Semua tunggakan)</option><option value="BELUM">BELUM BAYAR</option><option value="CICILAN">CICILAN</option><option value="LUNAS">LUNAS</option></select>
        <select class="select" id="tPeriode"></select>
        <select class="select" id="tBiaya"></select></div>
        <div class="toolbar"><div class="grow">${ic('search')}<input class="input" id="tQ" placeholder="Cari nama siswa, NIS, atau jenis biaya…" value="${esc(TS.q)}"></div></div>
        <div id="tTable"></div></div>`;
    const fillK = () => { $('#tKelas').innerHTML = kelasOptions(TS.kelas, { tingkat: TS.tingkat }); };
    fillK(); $('#tStatus').value = TS.status; $('#tPeriode').innerHTML = periodeOptions(TS.periode); $('#tBiaya').innerHTML = biayaOptions(TS.biaya);
    const load = async () => {
      const box = $('#tTable'); box.innerHTML = '<div class="skel" style="height:300px"></div>';
      // Ambil seluruh rincian yang cocok agar tagihan siswa tidak terpisah antar halaman.
      const o = await call('tagihan_list', { q: TS.q, tingkat: TS.tingkat, kelas_id: TS.kelas, status: TS.status, periode: TS.periode, biaya_id: TS.biaya, page: 1, limit: 5000 });
      const r = o.ringkasan;
      $('#tSum').innerHTML = `<div class="card stat"><div class="ico b">${ic('file')}</div><div><div class="n">${nf(o.total)}</div><div class="l">Total Tagihan</div><div class="s">${rp(r.nominal)}</div></div></div>
        <div class="card stat"><div class="ico r">${ic('alert')}</div><div><div class="n" style="font-size:22px">${rp(r.belum_nominal)}</div><div class="l">Sisa Tunggakan</div></div></div>
        <div class="card stat"><div class="ico g">${ic('check')}</div><div><div class="n" style="font-size:22px">${rp(r.lunas_nominal)}</div><div class="l">Sudah Dibayar</div></div></div>`;
      box._items = o.items;
      const byStudent = new Map();
      o.items.forEach(t => {
        const key = String(t.siswa_id);
        if (!byStudent.has(key)) byStudent.set(key, { id: t.siswa_id, nama: t.nama_siswa, nis: t.nis, kelas: t.kelas_nama, items: [] });
        byStudent.get(key).items.push(t);
      });
      const groups = [...byStudent.values()];
      const groupPages = Math.max(1, Math.ceil(groups.length / TS.limit));
      const visibleGroups = groups.slice((TS.page - 1) * TS.limit, TS.page * TS.limit);
      box.innerHTML = groups.length ? `<div class="tbl-wrap"><table><thead><tr><th>Siswa</th><th>Kelas</th><th>Rincian biaya</th><th>Periode</th><th class="right">Tagihan</th><th class="right">Dibayar</th><th class="right">Sisa</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${visibleGroups.map(g => {
        const totalSiswa = g.items.reduce((a, t) => a + N(t.nominal), 0);
        const totalDibayar = g.items.reduce((a, t) => a + N(t.terbayar), 0);
        const totalSisa = g.items.reduce((a, t) => a + N(t.sisa), 0);
        const belum = g.items.filter(t => N(t.sisa) > 0);
        return g.items.map((t, i) => `<tr>
          <td>${i === 0 ? `<div class="name">${esc(g.nama)}</div><div class="sub">NIS ${esc(g.nis)}</div>` : '<span class="muted">↳</span>'}</td>
          <td>${i === 0 ? `<b>${esc(g.kelas)}</b>` : ''}</td>
          <td>${esc(t.nama_biaya)}</td><td>${periodeLabel(t.periode)}</td>
          <td class="right">${rp(t.nominal)}</td>
          <td class="right amount-g">${rp(t.terbayar)}</td>
          <td class="right ${N(t.sisa) ? 'amount-red' : 'muted'}"><b>${rp(t.sisa)}</b></td>
          <td>${tagihanStatusBadge(t.status)}${t.status === 'LUNAS' && t.paid_at ? `<div class="sub">${tgl(t.paid_at)}</div>` : ''}</td>
          <td><div class="acts">
            ${N(t.terbayar) > 0 ? `<button class="btn sm" data-hist="${t.id}" title="Lihat riwayat cicilan">${ic('clock')}Riwayat</button>` : ''}
            ${N(t.sisa) > 0 && isWriter() ? `<a class="btn sm primary" href="#/bayar?siswa=${t.siswa_id}&tagihan=${t.id}">${ic('wallet')}Bayar</a>` : ''}
            ${N(t.terbayar) === 0 && isWriter() ? `<button class="btn sm icon danger" data-del="${t.id}" title="Hapus tagihan">${ic('trash')}</button>` : ''}
          </div></td></tr>`).join('') + `<tr class="group-total"><td colspan="4" class="right"><b>Total ${esc(g.nama)} (${g.items.length} biaya)</b></td><td class="right"><b>${rp(totalSiswa)}</b></td><td class="right amount-g"><b>${rp(totalDibayar)}</b></td><td class="right ${totalSisa ? 'amount-red' : 'amount-g'}"><b>${rp(totalSisa)}</b></td><td colspan="2">${belum.length && isWriter() ? `<a class="btn sm primary" href="#/bayar?siswa=${g.id}">${ic('wallet')}Bayar / Cicil</a>` : (belum.length ? `<span class="badge amber">${belum.length} belum lunas</span>` : '<span class="badge">LUNAS SEMUA</span>')}</td></tr>`;
      }).join('')}</tbody></table></div>${pagerHtml(groups.length, TS.page, TS.limit, groupPages)}` : emptyState('file', 'Tidak ada tagihan', isWriter() ? 'Klik “Buat Tagihan” untuk membuat tagihan bagi seluruh siswa.' : '');
    };
    $('#tChips').onclick = e => { const b = e.target.closest('[data-tk]'); if (!b) return; TS.tingkat = b.dataset.tk; TS.kelas = ''; TS.page = 1; $$('#tChips .chip').forEach(c => c.classList.toggle('on', c === b)); fillK(); load(); };
    $('#tKelas').onchange = e => { TS.kelas = e.target.value; TS.page = 1; load(); };
    $('#tStatus').onchange = e => { TS.status = e.target.value; TS.page = 1; load(); };
    $('#tPeriode').onchange = e => { TS.periode = e.target.value; TS.page = 1; load(); };
    $('#tBiaya').onchange = e => { TS.biaya = e.target.value; TS.page = 1; load(); };
    $('#tQ').oninput = debounce(e => { TS.q = e.target.value.trim(); TS.page = 1; load(); }, 300);
    view.onclick = async e => {
      const pg = e.target.closest('[data-pg]'); if (pg && !pg.disabled) { TS.page = +pg.dataset.pg; return load(); }
      const pr = e.target.closest('[data-print]'); if (pr) return kwitansi(pr.dataset.print);
      const hs = e.target.closest('[data-hist]'); if (hs) return cicilanHistoryModal(hs.dataset.hist);
      const dl = e.target.closest('[data-del]');
      if (dl) { const t = $('#tTable')._items.find(x => String(x.id) === dl.dataset.del); if (await confirmBox('Hapus tagihan?', `Hapus tagihan <b>${esc(t.nama_biaya)} ${periodeLabel(t.periode)}</b> milik <b>${esc(t.nama_siswa)}</b>?`, 'Ya, hapus', true)) { await call('tagihan_delete', { id: t.id }); toast('Tagihan dihapus'); load(); } }
    };
    const gen = $('#tGen'); if (gen) gen.onclick = () => generateModal(load);
    $('#tExport').onclick = () => exportLaporanExcel(
      { q: TS.q, tingkat: TS.tingkat, kelas_id: TS.kelas, status: TS.status, periode: TS.periode, biaya_id: TS.biaya, source: 'tagihan' },
      'Laporan-Tagihan-Rekap-Siswa.xlsx'
    );
    await load();
  },
};

async function generateModal(done) {
  const b = await call('biaya_list'); const biaya = b.items.filter(x => +x.aktif);
  if (!biaya.length) { toast('Belum ada jenis biaya aktif', 'Tambahkan di menu Jenis Biaya', 'warn'); return; }
  const m = modal({
    title: 'Buat Tagihan',
    body: `<div class="alert ok" style="margin-top:0">Tagihan dibuat otomatis dari data siswa aktif. Tagihan yang sudah ada tidak akan dobel.</div>
      <div class="row2"><div class="field"><label>Periode (bulan)</label><select class="select" id="gPer">${periodeOptions(thisMonth(), '').replace('<option value="">', '<option value="" hidden>')}</select></div>
      <div class="field"><label>Jatuh tempo (opsional)</label><input type="date" class="input" id="gJt"></div></div>
      <div class="row2"><div class="field"><label>Untuk siapa?</label><select class="select" id="gScope"><option value="semua">Semua siswa aktif</option><option value="tingkat">Satu tingkat (X / XI / XII)</option><option value="kelas">Satu kelas</option></select></div>
      <div class="field" id="gTargetBox"><label>Pilihan</label><select class="select" id="gTarget"></select></div></div>
      <div class="field"><label>Jenis biaya</label>${biaya.map((x, i) => `<label class="sel-row"><input type="checkbox" data-b="${x.id}" ${i === 0 ? 'checked' : ''}><div class="grow"><b>${esc(x.nama)}</b>${x.tingkat ? `<div class="muted" style="font-size:12px">Khusus kelas ${x.tingkat}</div>` : ''}</div><b>${rp(x.nominal)}</b></label>`).join('')}</div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Buat Tagihan', cls: 'primary', icon: 'check', onClick: async () => {
        const scope = $('#gScope').value, target = $('#gTarget').value, ids = $$('[data-b]:checked').map(c => +c.dataset.b);
        if (!ids.length) { toast('Pilih jenis biaya', '', 'warn'); return false; }
        if (scope !== 'semua' && !target) { toast('Pilih tujuan tagihan', '', 'warn'); return false; }
        const o = await call('tagihan_generate', { periode: $('#gPer').value, jatuh_tempo: $('#gJt').value, scope, tingkat: scope === 'tingkat' ? target : '', kelas_id: scope === 'kelas' ? target : '', biaya_ids: ids });
        toast('Tagihan dibuat', `${nf(o.dibuat)} tagihan baru${o.dilewati ? `, ${nf(o.dilewati)} sudah ada` : ''}`); if (done) done(); return true;
      }
    }],
  });
  const fill = () => {
    const sc = $('#gScope').value, box = $('#gTargetBox'), t = $('#gTarget');
    box.classList.toggle('hide', sc === 'semua');
    t.innerHTML = sc === 'tingkat' ? '<option value="X">Kelas X</option><option value="XI">Kelas XI</option><option value="XII">Kelas XII</option>' : sc === 'kelas' ? kelasOptions('', { all: false }) : '';
  };
  $('#gScope').onchange = fill; fill();
}

// ================================================================
//  HALAMAN: RIWAYAT PEMBAYARAN
// ================================================================
const RS = { q: '', dari: '', sampai: '', tingkat: '', kelas: '', periode: '', biaya: '', page: 1, limit: 25 };
PAGES.riwayat = {
  title: 'Riwayat Pembayaran',
  async render(view) {
    await Promise.all([loadKelas(), loadBiaya()]);
    view.innerHTML = `<div class="page-head"><div><h1>Riwayat Pembayaran</h1><p>Semua transaksi cicilan & pelunasan beserta ekspor laporan Excel horizontal (2 sheet).</p></div>
      <div class="head-actions"><button class="btn primary" id="rExport">${ic('download')}Ekspor Laporan Excel</button></div></div>
      <div class="card flat"><div class="toolbar">
        <div class="grow">${ic('search')}<input class="input" id="rQ" placeholder="Cari nama siswa, NIS, atau no. kwitansi…" value="${esc(RS.q)}"></div>
        <select class="select" id="rKelas">${kelasOptions(RS.kelas)}</select>
        <select class="select" id="rPeriode">${periodeOptions(RS.periode)}</select>
        <select class="select" id="rBiaya">${biayaOptions(RS.biaya)}</select>
        <input type="date" class="input" id="rDari" style="width:auto" value="${RS.dari}" title="Dari tanggal"><span class="muted">s/d</span><input type="date" class="input" id="rSampai" style="width:auto" value="${RS.sampai}" title="Sampai tanggal">
        <button class="btn" id="rReset">${ic('refresh')}Reset</button></div>
        <div id="rSum" style="margin-bottom:14px"></div><div id="rTable"></div></div>`;
    const load = async () => {
      const box = $('#rTable'); box.innerHTML = '<div class="skel" style="height:300px"></div>';
      const o = await call('bayar_list', { q: RS.q, dari: RS.dari, sampai: RS.sampai, kelas_id: RS.kelas, periode: RS.periode, biaya_id: RS.biaya, page: RS.page, limit: RS.limit });
      $('#rSum').innerHTML = `<div class="banner">${ic('dollar')}<span>Total penerimaan pada filter ini: <b>${rp(o.jumlah_total)}</b> dari <b>${nf(o.total)}</b> transaksi.</span></div>`;
      box._items = o.items;
      box.innerHTML = o.items.length ? `<div class="tbl-wrap"><table><thead><tr><th>No. Kwitansi</th><th>Tanggal</th><th>Siswa</th><th>Rincian</th><th class="right">Dibayar</th><th>Metode</th><th></th></tr></thead><tbody>${o.items.map(b => `<tr>
        <td><b>${esc(b.no_kwitansi)}</b>${b.status === 'BATAL' ? '<div><span class="badge red">Dibatalkan</span></div>' : ''}</td><td>${tgl(b.tgl_bayar)}</td>
        <td><div class="name">${esc(b.nama_siswa)}</div><div class="sub">${esc(b.kelas_nama)} • NIS ${esc(b.nis)}</div></td><td style="max-width:260px"><span class="sub">${esc(b.rincian || '-')}</span></td>
        <td class="right ${b.status === 'BATAL' ? 'muted' : 'amount-g'}" ${b.status === 'BATAL' ? 'style="text-decoration:line-through"' : ''}>${rp(b.total)}</td><td>${esc(b.metode)}<div class="sub">${esc(b.dibuat_oleh)}</div></td>
        <td><div class="acts"><button class="btn sm primary" data-print="${b.id}">${ic('printer')}Cetak</button><button class="btn sm icon" data-dl="${b.id}" title="Unduh PDF">${ic('download')}</button>${isWriter() && b.status !== 'BATAL' ? `<button class="btn sm icon danger" data-void="${b.id}" title="Batalkan pembayaran">${ic('ban')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>${pagerHtml(o.total, o.page, o.limit, o.pages)}` : emptyState('file', 'Belum ada pembayaran', 'Pembayaran yang dicatat akan muncul di sini.');
    };
    $('#rQ').oninput = debounce(e => { RS.q = e.target.value.trim(); RS.page = 1; load(); }, 300);
    $('#rKelas').onchange = e => { RS.kelas = e.target.value; RS.page = 1; load(); };
    $('#rPeriode').onchange = e => { RS.periode = e.target.value; RS.page = 1; load(); };
    $('#rBiaya').onchange = e => { RS.biaya = e.target.value; RS.page = 1; load(); };
    $('#rDari').onchange = e => { RS.dari = e.target.value; RS.page = 1; load(); };
    $('#rSampai').onchange = e => { RS.sampai = e.target.value; RS.page = 1; load(); };
    $('#rReset').onclick = () => { Object.assign(RS, { q: '', dari: '', sampai: '', kelas: '', periode: '', biaya: '', page: 1 }); PAGES.riwayat.render(view); };
    view.onclick = async e => {
      const pg = e.target.closest('[data-pg]'); if (pg && !pg.disabled) { RS.page = +pg.dataset.pg; return load(); }
      const pr = e.target.closest('[data-print]'); if (pr) return kwitansi(pr.dataset.print);
      const dl = e.target.closest('[data-dl]'); if (dl) return kwitansi(dl.dataset.dl, 'download');
      const vd = e.target.closest('[data-void]');
      if (vd) { const b = $('#rTable')._items.find(x => String(x.id) === vd.dataset.void);
        if (await confirmBox('Batalkan pembayaran?', `Kwitansi <b>${esc(b.no_kwitansi)}</b> (${rp(b.total)}) milik <b>${esc(b.nama_siswa)}</b> akan dibatalkan (riwayat tetap tersimpan) dan sisa tagihan terkait akan dihitung ulang secara otomatis.`, 'Ya, batalkan', true)) { await call('bayar_batal', { id: b.id }); toast('Pembayaran dibatalkan', 'Saldo tagihan telah dihitung ulang.'); load(); } }
    };
    $('#rExport').onclick = () => exportLaporanExcel(
      { q: RS.q, dari: RS.dari, sampai: RS.sampai, kelas_id: RS.kelas, periode: RS.periode, biaya_id: RS.biaya, source: 'riwayat' },
      'Laporan-Pembayaran-Rekap-Siswa.xlsx'
    );
    await load();
  },
};

// ================================================================
//  HALAMAN: JENIS BIAYA
// ================================================================
PAGES.biaya = {
  title: 'Jenis Biaya',
  async render(view) {
    setLoading(view);
    const o = await call('biaya_list');
    view.innerHTML = `<div class="page-head"><div><h1>Jenis Biaya</h1><p>Atur komponen biaya (SPP bulanan, kegiatan, dll). Dipakai saat membuat tagihan.</p></div>
      <div class="head-actions">${isWriter() ? `<button class="btn primary" id="bAdd">${ic('plus')}Tambah Biaya</button>` : ''}</div></div>
      <div class="card flat">${o.items.length ? `<div class="tbl-wrap"><table style="min-width:560px"><thead><tr><th>Nama Biaya</th><th class="right">Nominal</th><th>Berlaku untuk</th><th>Status</th><th></th></tr></thead><tbody>${o.items.map(b => `<tr><td><b>${esc(b.nama)}</b><div class="sub">${nf(b.dipakai)} tagihan dibuat</div></td><td class="right"><b>${rp(b.nominal)}</b></td><td>${b.tingkat ? 'Kelas ' + b.tingkat : 'Semua kelas'}</td><td>${+b.aktif ? '<span class="badge">Aktif</span>' : '<span class="badge gray">Nonaktif</span>'}</td>
        <td><div class="acts">${isWriter() ? `<button class="btn sm icon" data-edit="${b.id}">${ic('edit')}</button><button class="btn sm icon danger" data-del="${b.id}">${ic('trash')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>` : emptyState('tag', 'Belum ada jenis biaya', '')}</div>`;
    const reload = () => PAGES.biaya.render(view);
    const add = $('#bAdd'); if (add) add.onclick = () => biayaForm(null, reload);
    view.onclick = async e => {
      const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
      if (ed) biayaForm(o.items.find(b => String(b.id) === ed.dataset.edit), reload);
      if (dl) { const b = o.items.find(x => String(x.id) === dl.dataset.del); if (await confirmBox('Hapus jenis biaya?', `Hapus <b>${esc(b.nama)}</b>? Bila sudah dipakai pada tagihan, nonaktifkan saja.`, 'Ya, hapus', true)) { await call('biaya_delete', { id: b.id }); toast('Biaya dihapus'); await loadBiaya(); reload(); } }
    };
  },
};
function biayaForm(b, done) {
  const edit = !!b; b = b || { nama: '', nominal: '', tingkat: '', aktif: 1 };
  modal({
    title: edit ? 'Ubah Jenis Biaya' : 'Tambah Jenis Biaya',
    body: `<div class="field"><label>Nama Biaya *</label><input class="input" id="bNama" value="${esc(b.nama)}" placeholder="contoh: SPP Bulanan"></div>
      <div class="row2"><div class="field"><label>Nominal (Rp) *</label><input class="input" id="bNom" inputmode="numeric" value="${b.nominal ? nf(b.nominal) : ''}"></div>
      <div class="field"><label>Berlaku untuk</label><select class="select" id="bTk"><option value="">Semua kelas</option>${['X', 'XI', 'XII'].map(t => `<option value="${t}" ${b.tingkat === t ? 'selected' : ''}>Kelas ${t}</option>`).join('')}</select></div></div>
      <div class="field"><label>Status</label><select class="select" id="bAk"><option value="1" ${+b.aktif ? 'selected' : ''}>Aktif</option><option value="0" ${+b.aktif ? '' : 'selected'}>Nonaktif</option></select></div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Simpan', cls: 'primary', icon: 'check', onClick: async () => {
        const nominal = unMoney($('#bNom').value), nama = $('#bNama').value.trim();
        if (!nama || nominal <= 0) { toast('Periksa isian', 'Nama dan nominal wajib diisi', 'warn'); return false; }
        await call('biaya_save', { id: b.id || 0, nama, nominal, tingkat: $('#bTk').value, aktif: $('#bAk').value }); toast('Tersimpan'); await loadBiaya(); if (done) done(); return true;
      }
    }],
  });
  $('#bNom').oninput = e => fmtInputMoney(e.target);
}

// ================================================================
//  HALAMAN: PENGGUNA (SUPERADMIN)
// ================================================================
PAGES.pengguna = {
  title: 'Pengguna',
  async render(view) {
    setLoading(view);
    const o = await call('user_list');
    view.innerHTML = `<div class="page-head"><div><h1>Pengguna</h1><p>Kelola akun yang boleh masuk ke aplikasi.</p></div><div class="head-actions"><button class="btn primary" id="uAdd">${ic('plus')}Tambah Pengguna</button></div></div>
      <div class="card flat"><div class="tbl-wrap"><table style="min-width:560px"><thead><tr><th>Pengguna</th><th>Peran</th><th>Status</th><th></th></tr></thead><tbody>${o.items.map(u => `<tr><td><div class="who"><div class="avatar">${esc(initials(u.nama || u.username))}</div><div><div class="name">${esc(u.nama || u.username)}</div><div class="sub">@${esc(u.username)}</div></div></div></td>
        <td>${esc(ROLE_LABEL[u.role] || u.role)}</td><td>${+u.aktif ? '<span class="badge">Aktif</span>' : '<span class="badge gray">Nonaktif</span>'}${+u.must_change ? ' <span class="badge amber">Wajib ganti password</span>' : ''}</td>
        <td><div class="acts"><button class="btn sm" data-reset="${u.id}">${ic('key')}Reset</button><button class="btn sm icon" data-edit="${u.id}">${ic('edit')}</button><button class="btn sm icon danger" data-del="${u.id}">${ic('trash')}</button></div></td></tr>`).join('')}</tbody></table></div></div>`;
    const reload = () => PAGES.pengguna.render(view);
    $('#uAdd').onclick = () => userForm(null, reload);
    view.onclick = async e => {
      const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]'), rs = e.target.closest('[data-reset]');
      const find = id => o.items.find(u => String(u.id) === String(id));
      if (ed) userForm(find(ed.dataset.edit), reload);
      if (rs) { const u = find(rs.dataset.reset); if (await confirmBox('Reset password?', `Buat password sementara untuk <b>${esc(u.username)}</b>?`, 'Ya, reset')) { const r = await call('user_reset', { id: u.id }); modal({ title: 'Password sementara', body: `<p>Berikan password ini kepada <b>${esc(u.username)}</b>. Pengguna wajib menggantinya saat login.</p><div style="font-size:30px;font-weight:700;letter-spacing:4px;text-align:center;padding:18px;background:var(--g100);border-radius:14px">${esc(r.password_sementara)}</div>`, actions: [{ label: 'Selesai', cls: 'primary' }] }); reload(); } }
      if (dl) { const u = find(dl.dataset.del); if (await confirmBox('Hapus pengguna?', `Hapus akun <b>${esc(u.username)}</b>?`, 'Ya, hapus', true)) { await call('user_delete', { id: u.id }); toast('Pengguna dihapus'); reload(); } }
    };
  },
};
function userForm(u, done) {
  const edit = !!u; u = u || { username: '', nama: '', role: 'ADMIN', aktif: 1 };
  modal({
    title: edit ? 'Ubah Pengguna' : 'Tambah Pengguna',
    body: `<div class="row2"><div class="field"><label>Username *</label><input class="input" id="uUser" value="${esc(u.username)}" autocomplete="off"></div><div class="field"><label>Nama Lengkap</label><input class="input" id="uNama" value="${esc(u.nama)}"></div></div>
      <div class="row2"><div class="field"><label>Peran</label><select class="select" id="uRole">${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>Status</label><select class="select" id="uAktif"><option value="1" ${+u.aktif ? 'selected' : ''}>Aktif</option><option value="0" ${+u.aktif ? '' : 'selected'}>Nonaktif</option></select></div></div>
      <div class="field"><label>${edit ? 'Password baru (kosongkan bila tidak diganti)' : 'Password awal *'}</label><input class="input" id="uPass" type="password" autocomplete="new-password"><span class="hint">Minimal 6 karakter. Pengguna wajib menggantinya saat login pertama.</span></div>`,
    actions: [{ label: 'Batal' }, {
      label: 'Simpan', cls: 'primary', icon: 'check', onClick: async () => {
        await call('user_save', { id: u.id || 0, username: $('#uUser').value, nama: $('#uNama').value, role: $('#uRole').value, aktif: $('#uAktif').value, password: $('#uPass').value }); toast('Tersimpan'); if (done) done(); return true;
      }
    }],
  });
}

// ================================================================
//  HALAMAN: PENGATURAN
// ================================================================
PAGES.pengaturan = {
  title: 'Pengaturan',
  async render(view) {
    const s = App.settings;
    const f = (k, label, ph, full) => `<div class="field" ${full ? 'style="grid-column:1/-1"' : ''}><label>${label}</label><input class="input" id="st_${k}" value="${esc(s[k] || '')}" placeholder="${ph || ''}" ${isWriter() ? '' : 'disabled'}></div>`;
    view.innerHTML = `<div class="page-head"><div><h1>Pengaturan</h1><p>Identitas sekolah ini akan tercetak pada kop kwitansi.</p></div></div>
      <div class="grid g2" style="align-items:start"><div class="card"><div class="card-h"><h3>Identitas Sekolah & Kwitansi</h3></div>
        <div class="row2">${f('nama_sekolah', 'Nama Sekolah', '', true)}${f('alamat', 'Alamat', 'Jl. …, Kec. …, Kab. …', true)}${f('telepon', 'Telepon', '(0251) …')}${f('kota', 'Kota (untuk tanda tangan)', 'mis. Bogor')}${f('tahun_ajaran', 'Tahun Ajaran', '2026/2027')}${f('bendahara', 'Nama Bendahara (tanda tangan)', '')}${f('kepala', 'Kepala Madrasah', '')}</div>
        ${isWriter() ? `<button class="btn primary" id="stSave">${ic('check')}Simpan Pengaturan</button>` : ''}</div>
        <div class="card"><div class="card-h"><h3>Akun Saya</h3></div><div class="who" style="margin-bottom:16px"><div class="avatar lg">${esc(initials(App.me.nama || App.me.username))}</div><div><b style="font-size:16px">${esc(App.me.nama || App.me.username)}</b><div class="muted">@${esc(App.me.username)} • ${esc(ROLE_LABEL[App.me.role])}</div></div></div>
        <button class="btn" id="stPass">${ic('lock')}Ganti Password</button></div></div>`;
    $('#stPass').onclick = () => changePasswordModal(false);
    const sv = $('#stSave');
    if (sv) sv.onclick = async () => {
      const p = {}; ['nama_sekolah', 'alamat', 'telepon', 'kota', 'tahun_ajaran', 'bendahara', 'kepala'].forEach(k => p[k] = $('#st_' + k).value);
      const o = await call('setting_save', p); App.settings = o.settings; const sn = $('#schoolName'); if (sn) sn.textContent = App.settings.nama_sekolah; toast('Tersimpan', 'Pengaturan diperbarui');
    };
  },
};

// ---------------------------------------------------------------- boot
(async function boot() {
  $('#app').innerHTML = '<div style="display:grid;place-items:center;height:100vh"><span class="spinner" style="width:34px;height:34px"></span></div>';
  try {
    const o = await api('auth_me');
    if (o.ok && o.me) { App.me = o.me; App.settings = o.settings || {}; await startApp(); } else renderLogin();
  } catch (e) {
    $('#app').innerHTML = `<div style="display:grid;place-items:center;height:100vh;padding:20px"><div class="card" style="max-width:520px">${emptyState('alert', 'Tidak dapat memulai aplikasi', esc(e.message))}<p class="center"><button class="btn primary" onclick="location.reload()">Muat ulang</button></p></div></div>`;
  }
})();
