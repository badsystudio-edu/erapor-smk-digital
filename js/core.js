// ============================================================
// core.js — State, API (cache + dedupe), UI helper, tabel data, autosimpan
// ============================================================
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const App = { views: {}, menu: [], S: { token: '', user: '', periode: '', boot: null, nilai: {} } };
const S = App.S;
window.App = App;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan penuh/diblokir */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const GAS = () => (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
const gasSiap = () => GAS() && !/GANTI|XXXX/.test(GAS());

// ---------- Indikator & notifikasi ----------
let _busy = 0;
function busy(d) { _busy = Math.max(0, _busy + d); const p = $('#progressbar'); if (p) p.classList.toggle('on', _busy > 0); }
let _tt;
function toast(msg, tipe) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show ' + (tipe || ''); clearTimeout(_tt);
  _tt = setTimeout(() => t.classList.remove('show'), tipe === 'err' ? 4500 : 2600);
}
function modal(html, opt) {
  opt = opt || {};
  const m = document.createElement('div'); m.className = 'mask';
  m.innerHTML = `<div class="dlg ${opt.cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').appendChild(m);
  const close = () => { m.remove(); if (opt.onClose) opt.onClose(); };
  m.addEventListener('mousedown', e => { if (e.target === m && !opt.persist) close(); });
  $$('[data-x]', m).forEach(b => b.addEventListener('click', close));
  return { el: m, close, $: s => $(s, m), $$: s => $$(s, m) };
}
function konfirmasi(pesan, aksi, label) {
  const m = modal(`<div class="hd"><span>Konfirmasi</span><button data-x>×</button></div><div class="bd">${pesan}</div>
    <div class="ft"><button class="btn" data-x>Batal</button><button class="btn d" id="ok-k">${label || 'Ya, lanjutkan'}</button></div>`);
  m.$('#ok-k').onclick = () => { m.close(); aksi(); };
}

// ---------- API ----------
const READ = /^(boot|nilai\.get|wali\.get|laporan\.|pengguna\.daftar|backup\.daftar)/;
const _inflight = {}; let _epoch = 0;
const Perf = { log: [], table() { console.table(this.log.slice(-30)); } };
async function apiRaw(action, data) {
  if (!gasSiap()) return { success: false, message: 'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.' };
  const t0 = performance.now();
  try {
    const res = await fetch(GAS(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: S.token, data: data || {} }) });
    const j = await res.json();
    Perf.log.push({ action, total: Math.round(performance.now() - t0), server: j.ms, cache: !!j.cached });
    return j;
  } catch (e) { return { success: false, message: 'Tidak dapat terhubung ke server. Periksa koneksi internet.', code: 'NET' }; }
}
function api(action, data) {
  if (!READ.test(action)) { _epoch++; return apiRaw(action, data); }
  const k = _epoch + '|' + action + '|' + S.token + '|' + JSON.stringify(data || {});
  if (_inflight[k]) return _inflight[k];
  const p = apiRaw(action, data); _inflight[k] = p;
  p.then(() => delete _inflight[k], () => delete _inflight[k]);
  return p;
}
/** Panggil dan kembalikan data, atau null + toast bila gagal. Sesi habis → keluar otomatis. */
async function call(action, data, opt) {
  opt = opt || {};
  if (!opt.diam) busy(1);
  const j = await api(action, data);
  if (!opt.diam) busy(-1);
  if (j && j.success) return j.data === undefined ? {} : j.data;
  if (j && j.code === 'SESI' && action !== 'auth.login') { App.keluar(true, j.message); return null; }
  if (!opt.senyap) toast((j && j.message) || 'Terjadi kesalahan.', 'err');
  return null;
}

// ---------- Format & util ----------
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const fmt = (n, d) => n == null || isNaN(n) ? '-' : (Math.round(n * Math.pow(10, d == null ? 1 : d)) / Math.pow(10, d == null ? 1 : d)).toString().replace('.', ',');
const idx = (arr, k) => { const m = {}; (arr || []).forEach(r => m[r[k || 'id']] = r); return m; };
const urut = (arr, f) => arr.slice().sort((a, b) => String(f(a)).localeCompare(String(f(b)), 'id', { numeric: true }));
const debounce = (fn, ms) => { let t; return function () { const a = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(null, a), ms); }; };
const tglIndo = s => { if (!s) return ''; const d = new Date(s + 'T00:00:00'); if (isNaN(d)) return s; return d.getDate() + ' ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][d.getMonth()] + ' ' + d.getFullYear(); };
const jkTxt = j => j === 'L' ? 'Laki-laki' : j === 'P' ? 'Perempuan' : '';
const B = () => S.boot || {};
const M = {   // peta cepat dari data boot
  get guru() { return idx(B().guru); }, get siswa() { return idx(B().siswa); }, get rombel() { return idx(B().rombel); },
  get mapel() { return idx(B().mapel); }, get pemb() { return idx(B().pembelajaran); }, get ekskul() { return idx(B().ekskul); }
};
const siswaRombel = rid => urut((B().siswa || []).filter(s => s.rombel_id === rid && s.aktif !== '0'), s => s.nama);
const namaPemb = p => p ? `${(M.mapel[p.mapel_id] || {}).nama || '?'} — ${(M.rombel[p.rombel_id] || {}).nama || '?'}` : '';
const me = () => (B().me || {});
const adaRole = (...r) => r.indexOf(me().role) >= 0;

// ---------- Cetak via iframe (Simpan sebagai PDF dari dialog cetak) ----------
function cetakHtml(judul, html, landscape) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const css = Array.from(document.styleSheets).filter(s => s.href && /style\.css/.test(s.href)).map(s => `<link rel="stylesheet" href="${s.href}">`).join('');
  f.contentDocument.open();
  f.contentDocument.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(judul)}</title>${css}<style>@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:0}body{background:#fff}.paper{box-shadow:none;margin:0 auto}</style></head><body>${html}</body></html>`);
  f.contentDocument.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Gagal membuka dialog cetak.', 'err'); } setTimeout(() => f.remove(), 60000); }, 450);
}

// ---------- Ekspor ----------
function unduhExcel(nama, kepala, baris) {
  const data = [kepala].concat(baris);
  if (window.XLSX) {
    const ws = XLSX.utils.aoa_to_sheet(data), wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data'.slice(0, 31)); XLSX.writeFile(wb, nama + '.xlsx');
  } else {
    const csv = data.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = nama + '.csv'; a.click();
  }
}

// ---------- Tabel data (gaya DataTables: Copy, Excel, PDF, Print, cari, urut, halaman) ----------
function DT(el, o) {
  const st = { q: '', page: 1, size: o.size || 10, sort: -1, dir: 1 };
  const cols = o.cols;
  const nilaiSel = (r, c) => c.v ? c.v(r) : r[c.k];
  const teks = (r, c) => String(nilaiSel(r, c) == null ? '' : nilaiSel(r, c));
  el.innerHTML = `<div class="tools"><button class="btn s" data-a="copy">Copy</button><button class="btn s" data-a="xls">Excel</button><button class="btn s" data-a="pdf">PDF</button><button class="btn s" data-a="prn">Print</button>
    <select data-a="size">${[10, 25, 50, 100].map(n => `<option ${n === st.size ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="sp"></span>${o.tambah || ''}<input type="search" placeholder="Cari…" data-a="q" aria-label="Cari"></div>
    <div class="tbl-wrap"><table class="t"><thead></thead><tbody></tbody></table></div><div class="pg"></div>`;
  const thead = $('thead', el), tbody = $('tbody', el), pg = $('.pg', el);
  const hasil = () => {
    let r = o.rows();
    if (st.q) { const q = st.q.toLowerCase(); r = r.filter(x => cols.some(c => teks(x, c).toLowerCase().includes(q))); }
    if (st.sort >= 0) { const c = cols[st.sort]; r = r.slice().sort((a, b) => st.dir * teks(a, c).localeCompare(teks(b, c), 'id', { numeric: true })); }
    return r;
  };
  function gambar() {
    const r = hasil(), tot = r.length, hal = Math.max(1, Math.ceil(tot / st.size));
    if (st.page > hal) st.page = hal;
    const mulai = (st.page - 1) * st.size, tampil = r.slice(mulai, mulai + st.size);
    thead.innerHTML = '<tr><th>No</th>' + cols.map((c, i) => `<th class="sortable" data-s="${i}">${esc(c.t)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + (o.aksi ? '<th>Aksi</th>' : '') + '</tr>';
    tbody.innerHTML = tampil.length ? tampil.map((x, i) => `<tr data-i="${mulai + i}"><td>${mulai + i + 1}</td>` + cols.map(c => `<td>${c.h ? c.h(x) : esc(teks(x, c))}</td>`).join('') + (o.aksi ? `<td style="white-space:nowrap">${o.aksi(x)}</td>` : '') + '</tr>').join('')
      : `<tr><td colspan="${cols.length + 2}" class="empty">${o.kosong || 'Belum ada data.'}</td></tr>`;
    const btn = [];
    for (let p = Math.max(1, st.page - 2); p <= Math.min(hal, st.page + 2); p++) btn.push(`<button data-p="${p}" class="${p === st.page ? 'on' : ''}">${p}</button>`);
    pg.innerHTML = `<span>Menampilkan ${tot ? mulai + 1 : 0}–${Math.min(mulai + st.size, tot)} dari ${tot} data</span><div class="btns"><button data-p="${st.page - 1}" ${st.page <= 1 ? 'disabled' : ''}>Prev</button>${btn.join('')}<button data-p="${st.page + 1}" ${st.page >= hal ? 'disabled' : ''}>Next</button></div>`;
    el._hasil = tampil;
  }
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'), p = e.target.closest('[data-p]'), s = e.target.closest('[data-s]');
    if (p && !p.disabled) { st.page = +p.dataset.p; gambar(); return; }
    if (s) { const i = +s.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; gambar(); return; }
    if (!a) return;
    const r = hasil(), kepala = ['No'].concat(cols.map(c => c.t)), baris = r.map((x, i) => [i + 1].concat(cols.map(c => teks(x, c))));
    const nama = (o.nama || 'data').replace(/\s+/g, '_');
    if (a.dataset.a === 'copy') { navigator.clipboard && navigator.clipboard.writeText([kepala].concat(baris).map(x => x.join('\t')).join('\n')).then(() => toast('Tersalin ke clipboard.', 'ok'), () => toast('Gagal menyalin.', 'err')); }
    else if (a.dataset.a === 'xls') unduhExcel(nama, kepala, baris);
    else if (a.dataset.a === 'pdf' || a.dataset.a === 'prn') cetakHtml(o.nama || 'Data', `<div class="paper"><h2>${esc(o.judul || o.nama || 'Data')}</h2><table><thead><tr>${kepala.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${baris.map(b => '<tr>' + b.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('')}</tbody></table></div>`, kepala.length > 7);
  });
  $('[data-a=q]', el).addEventListener('input', debounce(e => { st.q = e.target.value; st.page = 1; gambar(); }, 180));
  $('[data-a=size]', el).addEventListener('change', e => { st.size = +e.target.value; st.page = 1; gambar(); });
  gambar();
  return { gambar, refresh: gambar, hasil: () => el._hasil };
}

// ---------- Penyimpan otomatis (antrean perubahan + debounce + coba ulang) ----------
function AutoSaver(kirim, lencana, jeda) {
  let q = {}, timer = null, jalan = false;
  const set = (t, c) => { if (lencana) { lencana.className = 'saved ' + c; lencana.textContent = t; } };
  async function flush() {
    clearTimeout(timer); if (jalan) { timer = setTimeout(flush, 400); return; }
    const kirimSekarang = q; if (!Object.keys(kirimSekarang).length) return;
    q = {}; jalan = true; set('Menyimpan…', 'run');
    const ok = await kirim(kirimSekarang);
    jalan = false;
    if (ok) { set(Object.keys(q).length ? 'Menyimpan…' : 'Tersimpan ✓', Object.keys(q).length ? 'run' : ''); if (Object.keys(q).length) timer = setTimeout(flush, 300); }
    else { Object.keys(kirimSekarang).forEach(k => { q[k] = Object.assign({}, kirimSekarang[k], q[k] || {}); }); set('Gagal menyimpan — mencoba lagi', 'err'); timer = setTimeout(flush, 5000); }
  }
  return {
    ubah(id, f, v) { q[id] = q[id] || {}; q[id][f] = v; set('Menyimpan…', 'run'); clearTimeout(timer); timer = setTimeout(flush, jeda || 700); },
    flush, adaTertunda: () => jalan || Object.keys(q).length > 0
  };
}
window.addEventListener('beforeunload', e => { if (App.saverAktif && App.saverAktif.adaTertunda()) { e.preventDefault(); e.returnValue = ''; } });
