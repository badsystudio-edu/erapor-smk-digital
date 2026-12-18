// ============================================================
// core.js — State, API (cache + dedupe), UI helper, tabel data, autosimpan
// ============================================================
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const App = { views: {}, menu: [], S: { token: '', user: '', periode: '', boot: null, nilai: {}, ext: {}, img: {} } };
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

// ---------- Opsi cetak (ukuran kertas, margin, tanda tangan, nomor halaman) ----------
const KERTAS = { A4: [210, 297], F4: [215, 330], Letter: [216, 279], Legal: [216, 356] };
const OPSI_DEF = { kertas: 'A4', ml: 15, mr: 15, mt: 12, mb: 12, ttd: true, noawal: 1, posKs: 'kanan', namaWali: true };
const opsiCetak = () => Object.assign({}, OPSI_DEF, LS.get('erapor_cetak', {}));
function opsiBarHtml(o) {
  o = o || opsiCetak(); const n = (k, t) => `<label class="oc">${t}<input type="number" data-oc="${k}" value="${o[k]}" min="0" max="60" style="width:58px"></label>`;
  return `<div class="tools opsi-cetak"><label class="oc">Kertas<select data-oc="kertas">${Object.keys(KERTAS).map(k => `<option ${k === o.kertas ? 'selected' : ''}>${k}</option>`).join('')}</select></label>${n('ml', 'Kiri')}${n('mr', 'Kanan')}${n('mt', 'Atas')}${n('mb', 'Bawah')}
    <label class="oc"><input type="checkbox" data-oc="ttd" ${o.ttd ? 'checked' : ''}> Dengan tanda tangan</label><label class="oc">Posisi TTD KS<select data-oc="posKs"><option value="kanan" ${o.posKs === 'kanan' ? 'selected' : ''}>Kanan</option><option value="tengah" ${o.posKs === 'tengah' ? 'selected' : ''}>Tengah</option></select></label>
    <label class="oc"><input type="checkbox" data-oc="namaWali" ${o.namaWali ? 'checked' : ''}> Tampilkan nama wali</label><label class="oc">No. halaman awal<input type="number" data-oc="noawal" value="${o.noawal}" min="1" style="width:58px"></label></div>`;
}
function bacaOpsi(root) {
  const o = opsiCetak();
  $$('[data-oc]', root).forEach(i => { const k = i.dataset.oc; o[k] = i.type === 'checkbox' ? i.checked : (i.type === 'number' ? Number(i.value) : i.value); });
  LS.set('erapor_cetak', o); return o;
}
/** Susun dokumen cetak lengkap. Margin memakai @page agar berlaku di SETIAP halaman (rapor panjang bisa lebih dari satu halaman). */
function buatDokCetak(judul, html, landscape, op) {
  op = Object.assign({}, OPSI_DEF, op || {}); let w = KERTAS[op.kertas] || KERTAS.A4; if (landscape) w = [w[1], w[0]];
  let n = Number(op.noawal) || 1; html = html.replace(/<!--PG-->/g, () => `<div class="pgno">${n++}</div>`);
  const css = Array.from(document.styleSheets).filter(s => s.href && /style\.css/.test(s.href)).map(s => `<link rel="stylesheet" href="${s.href}">`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${w[0]}mm"><title>${esc(judul)}</title>${css}<style>
@page{size:${w[0]}mm ${w[1]}mm;margin:${op.mt}mm ${op.mr}mm ${op.mb}mm ${op.ml}mm}
html,body{margin:0;background:#fff}
.paper{box-shadow:none;margin:0;width:auto;min-height:0;max-width:none;padding:0;position:static;box-sizing:border-box;page-break-after:always;break-after:page}
.paper:last-child{page-break-after:auto;break-after:auto}
.paper.cert{padding:8mm}.paper tr,.paper .ttd,.paper .foto{page-break-inside:avoid;break-inside:avoid}.paper thead{display:table-header-group}
.paper .pgno{position:static;margin-top:6px}
</style></head><body>${html}</body></html>`;
}
function cetakHtml(judul, html, landscape, op) {
  const doc = buatDokCetak(judul, html, landscape, op);
  const win = window.open('', '_blank');   // tab baru: dialog cetak lebih andal di HP
  if (win) { win.document.open(); win.document.write(doc); win.document.close(); setTimeout(() => { try { win.focus(); win.print(); } catch (e) { toast('Gagal membuka dialog cetak.', 'err'); } }, 700); return; }
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f); f.contentDocument.open(); f.contentDocument.write(doc); f.contentDocument.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Gagal membuka dialog cetak.', 'err'); } setTimeout(() => f.remove(), 60000); }, 600);
}

// ---------- Referensi tambahan (dimuat sesuai kebutuhan, di-cache berversi) ----------
async function ext(names) {
  const need = {}; names.forEach(n => need[n] = (S.ext[n] || {}).ver || '');
  const r = await call('ext.get', { tables: need }, { diam: names.every(n => S.ext[n]) }); if (!r) return false;
  Object.keys(r).forEach(n => { if (!r[n].same) S.ext[n] = { ver: r[n].ver, rows: r[n].rows }; });
  return true;
}
const X = n => (S.ext[n] || {}).rows || [];
const Xi = n => idx(X(n));
const extBasi = n => { if (S.ext[n]) S.ext[n].ver = ''; };

// ---------- Gambar (foto siswa, TTD guru) ----------
const SKI = ['sekolah:logo', 'sekolah:ttd', 'sekolah:kop', 'sekolah:logo_pemda'];
async function muatGambar(ids) {
  const perlu = Array.from(new Set((ids || []).concat(SKI))).filter(i => S.img[i] === undefined);
  for (let i = 0; i < perlu.length; i += 80) {
    const bagian = perlu.slice(i, i + 80), r = await call('gambar.get', { ids: bagian }, { diam: true, senyap: true });
    bagian.forEach(id => { S.img[id] = (r && r.map[id]) || ''; });
  }
}
/** Gambar sekolah (logo, ttd, kop, logo_pemda): dari penyimpanan baru, atau salinan lama di data sekolah. */
const gbSekolah = k => S.img['sekolah:' + k] || ((B().sekolah || {})[k] || '');
const imgTag = (id, css) => S.img[id] ? `<img src="${S.img[id]}" style="${css || ''}" alt="">` : '';
/** Perkecil gambar sampai muat dalam batas panjang data URL (maksLen). JPEG: turunkan mutu dulu; PNG: kecilkan ukuran. */
function ubahGambarFile(file, lebar, tinggi, tipe, maksLen) {
  maksLen = maksLen || 43000;
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      let k = Math.min(1, lebar / img.width, (tinggi || 99999) / img.height), q = .85, d = '';
      for (let i = 0; i < 40; i++) {
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const x = c.getContext('2d'); if (tipe === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height);
        d = c.toDataURL(tipe, q); if (d.length <= maksLen) break;
        if (tipe === 'image/jpeg' && q > .45) q -= .1; else k *= .85;
        if (k < .08) break;
      }
      URL.revokeObjectURL(url); d.length <= maksLen ? res(d) : rej(new Error('Gambar terlalu besar. Pilih gambar yang lebih sederhana.'));
    };
    img.onerror = () => rej(new Error('Berkas bukan gambar yang valid (gunakan PNG atau JPG).')); img.src = url;
  });
}

// ---------- Dimensi Profil Lulusan (8 dimensi) ----------
const DPL = [['iman', 'Keimanan dan Ketakwaan terhadap Tuhan YME'], ['warga', 'Kewargaan'], ['nalar', 'Penalaran Kritis'], ['kreatif', 'Kreativitas'], ['kolab', 'Kolaborasi'], ['mandiri', 'Kemandirian'], ['sehat', 'Kesehatan'], ['komunikasi', 'Komunikasi']];
const dplNama = k => (DPL.find(x => x[0] === k) || [k, k])[1];
const PRED_KOKU = { '': '—', '1': 'Berkembang', '2': 'Cakap', '3': 'Mahir' };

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
