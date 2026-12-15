// ============================================================
// main.js — Menu, router, login, cache boot (instan), tema, pemanasan server
// ============================================================
'use strict';
const ic = (i, t) => ({ ic: i, t });
const MENU = [
  { id: 'dashboard', t: 'Dashboard', i: 'fa-gauge-high', r: ['admin', 'kepsek', 'guru', 'siswa'] },
  { g: 'Pengaturan', r: ['admin'] },
  { id: 'pengaturan', t: 'Data Sekolah', i: 'fa-school', r: ['admin'] },
  { id: 'pengguna', t: 'Data Pengguna', i: 'fa-users-gear', r: ['admin'] },
  { g: 'Data Referensi', r: ['admin', 'kepsek'] },
  { id: 'ref-Guru', t: 'Data Guru', i: 'fa-chalkboard-user', r: ['admin', 'kepsek'] },
  { id: 'ref-Siswa', t: 'Data Siswa', i: 'fa-user-graduate', r: ['admin', 'kepsek'] },
  { id: 'ref-Rombel', t: 'Rombongan Belajar', i: 'fa-people-roof', r: ['admin', 'kepsek'] },
  { id: 'ref-Mapel', t: 'Mata Pelajaran', i: 'fa-book', r: ['admin', 'kepsek'] },
  { id: 'ref-Pembelajaran', t: 'Pembelajaran', i: 'fa-diagram-project', r: ['admin', 'kepsek'] },
  { id: 'ref-Ekskul', t: 'Ekstrakurikuler', i: 'fa-futbol', r: ['admin', 'kepsek'] },
  { id: 'impor', t: 'Impor Excel', i: 'fa-file-import', r: ['admin'] },
  { g: 'Penilaian', r: ['guru', 'admin', 'kepsek', 'siswa'] },
  { id: 'nilai', t: 'Input Nilai Rapor', i: 'fa-pen-to-square', r: ['guru'], ada: () => (me().mengajar || []).length },
  { id: 'ekskul', t: 'Nilai Ekskul', i: 'fa-futbol', r: ['guru'], ada: () => (me().pembina || []).length },
  { id: 'wali', t: 'Data Wali Kelas', i: 'fa-user-check', r: ['guru'], ada: () => (me().wali || []).length },
  { id: 'nilaiku', t: 'Nilai Saya', i: 'fa-list-check', r: ['siswa'] },
  { id: 'status', t: 'Status Penilaian', i: 'fa-clipboard-check', r: ['admin', 'kepsek', 'guru'] },
  { id: 'perkembangan', t: 'Perkembangan Nilai', i: 'fa-chart-line', r: ['admin', 'kepsek', 'guru', 'siswa'] },
  { g: 'Laporan & Cetak', r: ['admin', 'kepsek', 'guru', 'siswa'] },
  { id: 'rapor', t: 'Cetak Rapor', i: 'fa-print', r: ['admin', 'kepsek', 'guru', 'siswa'], ada: () => me().role !== 'guru' || (me().wali || []).length },
  { id: 'leger', t: 'Leger Nilai', i: 'fa-table', r: ['admin', 'kepsek', 'guru'] },
  { id: 'induk', t: 'Buku Induk', i: 'fa-book-open-reader', r: ['admin', 'kepsek', 'guru'], ada: () => me().role !== 'guru' || (me().wali || []).length },
  { g: 'Sistem', r: ['admin'] },
  { id: 'backup', t: 'Backup & Restore', i: 'fa-cloud-arrow-up', r: ['admin'] }
];
const menuUntuk = () => MENU.filter(m => m.r.includes(me().role) && (!m.ada || m.ada()));
const judulMenu = id => { const m = MENU.find(x => x.id === id); return m ? m.t : id === 'profil' ? 'Profil' : id === 'info' ? 'Info Aplikasi' : ''; };

function gambarMenu() {
  const ms = menuUntuk(); let h = '';
  ms.forEach((m, i) => { if (m.g) { const next = ms[i + 1]; if (next && !next.g) h += `<div class="grp">${esc(m.g)}</div>`; } else h += `<a href="#${m.id}" data-id="${m.id}"><i class="fa-solid ${m.i}"></i><span>${esc(m.t)}</span></a>`; });
  $('#menu').innerHTML = h;
}
const RENDER_AMAN = /^(dashboard|ref-)/;
let _tokRender = 0;
App.render = async function () {
  if (!S.boot) return;
  const [id0, arg] = (location.hash.replace('#', '') || 'dashboard').split('/'); let id = id0;
  if (me().wajibGanti) id = 'profil';
  const allowed = menuUntuk().some(m => m.id === id) || id === 'profil' || id === 'info';
  if (!allowed) id = 'dashboard';
  const tok = ++_tokRender;
  if (App.saverAktif && App.saverAktif.adaTertunda && App.saverAktif.adaTertunda()) { toast('Menyimpan perubahan…'); }
  App.saverAktif = null; bersihChart();
  $$('#menu a').forEach(a => a.classList.toggle('on', a.dataset.id === id));
  $('#ttl').textContent = 'Aplikasi e-Rapor | ' + ((B().periode || {}).dipakai || '') + ' — ' + judulMenu(id);
  document.body.classList.remove('buka');
  const wadah = $('#view'), el = document.createElement('div'); wadah.replaceChildren(el); window.scrollTo(0, 0);   // wadah baru tiap navigasi: tampilan lama yang terlambat tidak menimpa yang baru
  try { await App.views[id](el, arg); } catch (e) { if (tok === _tokRender) { el.innerHTML = '<div class="card"><div class="empty">Gagal menampilkan halaman. Muat ulang dengan menekan F5.</div></div>'; console.error(e); } }
  if (me().wajibGanti && tok === _tokRender) toast('Silakan ganti password awal Anda terlebih dahulu.', 'err');
};

// ---------- Data boot: cache lokal dulu (instan), validasi ke server di latar ----------
App.muatBoot = async function (paksa) {
  const r = await call('boot', paksa ? {} : { v: (S.boot && S.boot.ver) || '' }, { diam: !paksa && !!S.boot });
  if (!r) return false;
  if (r.unchanged) return true;
  S.boot = r; LS.set('erapor_boot_' + S.user, { ver: r.ver, d: r }); S.serverVer = r.v;
  gambarMenu(); $('#usr-nm').textContent = me().nama || S.user; $('#dd-nm').textContent = me().nama || S.user; $('#dd-role').textContent = ({ admin: 'Administrator', kepsek: 'Kepala Sekolah', guru: 'Guru', siswa: 'Siswa' })[me().role] || '';
  if (paksa) App.render();
  return true;
};

async function mulai() {
  $('#login-screen').hidden = true; $('#app').hidden = false;
  const cache = LS.get('erapor_boot_' + S.user, null);
  if (cache && cache.d) { S.boot = cache.d; gambarMenu(); $('#usr-nm').textContent = me().nama || S.user; $('#dd-nm').textContent = me().nama || ''; App.render(); }
  else $('#view').innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
  const ada = !!S.boot, ver0 = ada ? S.boot.ver : null;
  const ok = await call('boot', { v: '' }, { diam: ada });     // selalu segarkan sekali setelah login
  if (!ok) return;
  S.boot = ok; LS.set('erapor_boot_' + S.user, { ver: ok.ver, d: ok });
  gambarMenu(); $('#usr-nm').textContent = me().nama; $('#dd-nm').textContent = me().nama; $('#dd-role').textContent = ({ admin: 'Administrator', kepsek: 'Kepala Sekolah', guru: 'Guru', siswa: 'Siswa' })[me().role];
  if (!ada || ver0 !== ok.ver || RENDER_AMAN.test((location.hash || '#dashboard').slice(1))) App.render();
  if (me().role === 'guru') App.prefetch();
}
App.keluar = function (otomatis, pesan) {
  LS.del('erapor_sess'); LS.del('erapor_boot_' + S.user); S.token = ''; S.boot = null; S.nilai = {};
  $('#app').hidden = true; $('#login-screen').hidden = false; $('#lg-pass').value = ''; location.hash = '';
  $('#lg-msg').textContent = otomatis ? (pesan || 'Sesi berakhir, silakan masuk lagi.') : '';
  if (!otomatis) toast('Anda telah keluar.', 'ok');
};

// ---------- Login ----------
function isiLogin(info) {
  if (!info) return;
  $('#lg-sekolah').innerHTML = `<option>${esc(info.nama)}</option>`;
  $('#lg-periode').innerHTML = (info.daftar || []).map(p => `<option ${p === info.aktif ? 'selected' : ''}>${esc(p)}</option>`).join('') || '<option value="">Pilih Semester</option>';
  if (info.logo) $('#login-logo').innerHTML = `<img src="${info.logo}" alt="Logo">`;
}
async function siapLogin() {
  isiLogin(LS.get('erapor_pub', null));
  if (!gasSiap()) { $('#lg-msg').textContent = 'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.'; return; }
  try { const r = await (await fetch(GAS() + '?action=publik.info')).json(); if (r.success) { LS.set('erapor_pub', r.data); isiLogin(r.data); } } catch (e) { /* offline: pakai cache */ }
}
async function masuk() {
  const u = $('#lg-user').value.trim(), p = $('#lg-pass').value; if (!u || !p) { $('#lg-msg').textContent = 'Username dan password wajib diisi.'; return; }
  const btn = $('#lg-btn'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memeriksa…'; $('#lg-msg').textContent = '';
  const j = await api('auth.login', { username: u, password: p, periode: $('#lg-periode').value });
  btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-lock-open"></i> Masuk';
  if (!j.success) { $('#lg-msg').textContent = j.message || 'Gagal masuk.'; return; }
  S.token = j.data.token; S.user = u.toLowerCase(); S.periode = $('#lg-periode').value;
  LS.set('erapor_sess', { token: S.token, user: S.user, periode: S.periode });
  if (j.data.wajibGanti) location.hash = '#profil';
  const m = modal(`<div class="bd"><div class="ck"><i class="fa-regular fa-circle-check"></i></div><h2>Sukses</h2><p class="crumb">Login Sukses, Silahkan klik OK untuk menuju ke halaman depan e-Rapor.</p><button class="btn p" id="ok-l" style="min-width:90px">OK</button></div>`, { cls: 'ok-dlg', persist: true });
  m.$('#ok-l').onclick = () => { m.close(); mulai(); }; m.$('#ok-l').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  const tema = LS.get('erapor_tema', 'terang'); document.documentElement.dataset.tema = tema;
  if (LS.get('erapor_ciut', false)) document.body.classList.add('ciut');
  $('#lg-btn').onclick = masuk;
  ['lg-user', 'lg-pass'].forEach(i => $('#' + i).addEventListener('keydown', e => { if (e.key === 'Enter') masuk(); }));
  $('#lg-eye').onclick = () => { const p = $('#lg-pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
  ['lnk-lupa', 'lnk-reset'].forEach(i => $('#' + i).addEventListener('click', e => { e.preventDefault(); toast('Hubungi administrator sekolah untuk mereset password Anda.'); }));
  $('#lnk-panduan').addEventListener('click', e => { e.preventDefault(); toast('Panduan: masuk dengan akun yang dibuat administrator, lalu ganti password awal.'); });
  $('#btn-burger').onclick = () => document.body.classList.toggle('buka'); $('#scrim').onclick = () => document.body.classList.remove('buka');
  $('#btn-collapse').onclick = () => { document.body.classList.toggle('ciut'); LS.set('erapor_ciut', document.body.classList.contains('ciut')); };
  $('#usr-btn').onclick = e => { e.stopPropagation(); $('#usr-dd').hidden = !$('#usr-dd').hidden; };
  document.addEventListener('click', () => { $('#usr-dd').hidden = true; });
  $('#dd-keluar').onclick = async () => { if (App.saverAktif && App.saverAktif.flush) await App.saverAktif.flush(); App.keluar(false); };
  $('#dd-tema').onclick = () => { const t = document.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'; document.documentElement.dataset.tema = t; LS.set('erapor_tema', t); };
  $$('[data-go]').forEach(a => a.onclick = () => { location.hash = '#' + a.dataset.go; });
  window.addEventListener('hashchange', () => { if (S.boot) App.render(); });
  const sess = LS.get('erapor_sess', null);
  if (sess && sess.token) { S.token = sess.token; S.user = sess.user; S.periode = sess.periode; mulai(); } else siapLogin();
  if (gasSiap()) fetch(GAS() + '?w=1').catch(() => { });          // bangunkan server selagi pengguna mengetik
  window.Perf = Perf;
});
