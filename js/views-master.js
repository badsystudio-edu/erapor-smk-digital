// ============================================================
// views-master.js — Dashboard, data referensi, impor, pengguna, pengaturan, backup, profil
// ============================================================
'use strict';
const BOOTKEY = { Guru: 'guru', Siswa: 'siswa', Rombel: 'rombel', Mapel: 'mapel', Pembelajaran: 'pembelajaran', Ekskul: 'ekskul', Sekolah: 'sekolah' };
function simpanBoot() { if (S.boot) { S.boot.ver = ''; LS.set('erapor_boot_' + S.user, { ver: '', d: S.boot }); } }
const pageH = (judul, crumb, extra) => `<div class="page-h"><h1>${esc(judul)}</h1>${extra || ''}<span class="crumb">${esc(crumb || '')}</span></div>`;
const adm = () => me().role === 'admin';

// ---------------- Dashboard ----------------
App.views.dashboard = function (el) {
  const b = B(), m = me(), nama = m.nama || '';
  const welcome = `<div class="welcome"><i class="fa-solid fa-shield-halved"></i><div><b>Selamat Datang di Halaman ${esc(({ admin: 'Admin', kepsek: 'Kepala Sekolah', guru: 'Guru', siswa: 'Siswa' })[m.role])}, ${esc(nama)}</b><small>Anda sedang login sebagai ${esc(m.role)} pada ${esc((b.sekolah || {}).nama || '')}, Periode ${esc((b.periode || {}).dipakai || '')}</small></div></div>`;
  let h = pageH('Dashboard', 'Beranda') + welcome + '<div style="height:14px"></div>';
  const stat = (c, ic, n, t) => `<div class="stat ${c}"><div><b>${n}</b><small>${t}</small></div><i class="fa-solid ${ic}"></i></div>`;
  if (m.role === 'admin') {
    const r = b.rekap || {};
    h += `<div class="card"><div class="hd">REKAP DATA</div><div class="bd"><div class="grid g3">${stat('c-ungu', 'fa-users', r.pengguna, 'Pengguna')}${stat('c-biru', 'fa-chalkboard-user', r.guru, 'Guru &amp; KS')}${stat('c-oren', 'fa-user-graduate', r.siswa, 'Siswa')}${stat('c-pink', 'fa-people-roof', r.rombel, 'Rombel')}${stat('c-biru', 'fa-book-open', r.pembelajaran, 'Pembelajaran')}${stat('c-hijau', 'fa-futbol', r.ekskul, 'Ekstrakurikuler')}</div></div></div>
    <div class="card"><div class="hd biru" style="background:var(--pri-d);color:#fff">STATUS KERJA ADMINISTRATOR</div><div class="bd"><div id="dt-status"></div></div></div>`;
  } else if (m.role === 'guru') {
    const pm = (m.mengajar || []).map(id => M.pemb[id]).filter(Boolean);
    h += `<div class="grid g3">${stat('c-biru', 'fa-book', pm.length, 'Pembelajaran diampu')}${stat('c-ungu', 'fa-people-roof', (m.wali || []).length, 'Rombel wali kelas')}${stat('c-oren', 'fa-futbol', (m.pembina || []).length, 'Ekskul dibina')}</div>
    <div class="card" style="margin-top:14px"><div class="hd">Mata Pelajaran yang Anda Ampu</div><div class="bd"><div id="dt-mengajar"></div></div></div>`;
  } else if (m.role === 'kepsek') {
    h += `<div class="grid g3">${stat('c-oren', 'fa-user-graduate', (b.siswa || []).length, 'Siswa')}${stat('c-biru', 'fa-chalkboard-user', (b.guru || []).length, 'Guru')}${stat('c-pink', 'fa-people-roof', (b.rombel || []).length, 'Rombel')}</div>
    <div class="note info" style="margin-top:14px">Buka menu <b>Status Penilaian</b> untuk memantau kelengkapan nilai tiap kelas dan <b>Perkembangan Nilai</b> untuk grafik.</div>`;
  } else {
    const s = (b.siswa || [])[0] || {}, r = M.rombel[s.rombel_id] || {};
    h += `<div class="card"><div class="hd">Data Siswa</div><div class="bd"><div class="frm"><div><label>Nama</label><b>${esc(s.nama)}</b></div><div><label>NISN / NIS</label>${esc(s.nisn)} / ${esc(s.nis)}</div><div><label>Rombel</label>${esc(r.nama)}</div><div><label>Kompetensi Keahlian</label>${esc(r.jurusan)}</div></div></div></div>
    <div class="note info">Lihat nilai di menu <b>Nilai Saya</b> dan unduh rapor di menu <b>Rapor Saya</b>.</div>`;
  }
  el.innerHTML = h;
  if (m.role === 'admin') DT($('#dt-status'), { nama: 'Status_Kerja_Administrator', judul: 'Status Kerja Administrator', size: 15, rows: () => b.status || [],
    cols: [{ t: 'Jenis Kegiatan Administrator', k: 'kegiatan' }, { t: 'Status Pekerjaan', k: 'status', h: r => `<span class="badge ${r.progres >= 100 ? 'b-ok' : 'b-bad'}">${r.progres >= 100 ? '✓' : '✗'} ${esc(r.status)}</span>` }, { t: 'Progres', k: 'progres', h: r => `<div class="bar ${r.progres >= 100 ? '' : r.progres > 0 ? 'w' : 'r'}"><i style="width:${r.progres}%"></i><span>${r.progres}%</span></div>` }] });
  if (m.role === 'guru') DT($('#dt-mengajar'), { nama: 'Pembelajaran_Diampu', rows: () => (m.mengajar || []).map(id => M.pemb[id]).filter(Boolean),
    cols: [{ t: 'Mata Pelajaran', v: p => (M.mapel[p.mapel_id] || {}).nama }, { t: 'Rombel', v: p => (M.rombel[p.rombel_id] || {}).nama }, { t: 'KKM', k: 'kkm' }],
    aksi: p => `<a class="btn s p" href="#nilai/${p.id}">Input Nilai</a>` });
};

// ---------------- Data referensi (CRUD generik, termasuk tabel tambahan) ----------------
const sel = (arr, v, f, kosong) => `<option value="">${kosong || '— pilih —'}</option>` + arr.map(x => `<option value="${esc(x[0])}" ${x[0] === v ? 'selected' : ''}>${esc(x[1])}</option>`).join('');
const gOpts = () => urut(B().guru || [], g => g.nama).map(g => [g.id, g.nama]);
const rOpts = () => urut(B().rombel || [], r => r.nama).map(r => [r.id, r.nama]);
const AKTIF = () => [['1', 'Aktif'], ['0', 'Tidak aktif']];
const jsonArr = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const REF = {
  Guru: { judul: 'Data Guru', fields: [['nama', 'Nama lengkap', 'text', 1], ['nip', 'NIP / NUPTK'], ['email', 'Email', 'email'], ['jk', 'Jenis kelamin', 'sel', 0, () => [['L', 'Laki-laki'], ['P', 'Perempuan']]], ['aktif', 'Status', 'sel', 0, AKTIF]],
    cols: [{ t: 'Nama', k: 'nama' }, { t: 'NIP', k: 'nip' }, { t: 'JK', k: 'jk' }, { t: 'Email', k: 'email' }, { t: 'Status', v: r => r.aktif === '0' ? 'Nonaktif' : 'Aktif' }] },
  Siswa: { judul: 'Data Siswa', fields: [['nama', 'Nama lengkap', 'text', 1], ['nisn', 'NISN'], ['nis', 'NIS'], ['jk', 'Jenis kelamin', 'sel', 0, () => [['L', 'Laki-laki'], ['P', 'Perempuan']]], ['tempat_lahir', 'Tempat lahir'], ['tanggal_lahir', 'Tanggal lahir', 'date'], ['agama', 'Agama'], ['rombel_id', 'Rombel', 'sel', 0, rOpts], ['nama_ayah', 'Nama ayah'], ['nama_ibu', 'Nama ibu'], ['alamat', 'Alamat', 'text', 0, null, 1], ['aktif', 'Status', 'sel', 0, AKTIF]],
    cols: [{ t: 'Nama', k: 'nama' }, { t: 'NISN', k: 'nisn' }, { t: 'NIS', k: 'nis' }, { t: 'JK', k: 'jk' }, { t: 'Rombel', v: r => (M.rombel[r.rombel_id] || {}).nama || '' }, { t: 'Status', v: r => r.aktif === '0' ? 'Nonaktif' : 'Aktif' }] },
  Rombel: { judul: 'Rombongan Belajar', fields: [['nama', 'Nama rombel', 'text', 1], ['tingkat', 'Tingkat (10/11/12/13)'], ['jurusan', 'Kompetensi keahlian'], ['wali_id', 'Wali kelas', 'sel', 0, gOpts]],
    cols: [{ t: 'Rombel', k: 'nama' }, { t: 'Tingkat', k: 'tingkat' }, { t: 'Kompetensi Keahlian', k: 'jurusan' }, { t: 'Wali Kelas', v: r => (M.guru[r.wali_id] || {}).nama || '' }, { t: 'Jml Siswa', v: r => (B().siswa || []).filter(s => s.rombel_id === r.id).length }] },
  Mapel: { judul: 'Mata Pelajaran', fields: [['nama', 'Nama mata pelajaran', 'text', 1], ['ringkas', 'Nama ringkas (header leger)'], ['kelompok', 'Kelompok (cadangan bila belum di-mapping)'], ['urutan', 'Urutan tampil', 'number']],
    cols: [{ t: 'Urutan', k: 'urutan' }, { t: 'Mata Pelajaran', k: 'nama' }, { t: 'Ringkas', k: 'ringkas' }, { t: 'Kelompok', k: 'kelompok' }] },
  Pembelajaran: { judul: 'Pembelajaran', fields: [['rombel_id', 'Rombel', 'sel', 1, rOpts], ['mapel_id', 'Mata pelajaran', 'sel', 1, () => urut(B().mapel || [], r => r.nama).map(r => [r.id, r.nama])], ['guru_id', 'Guru pengampu', 'sel', 0, gOpts], ['kkm', 'KKM', 'number']],
    cols: [{ t: 'Rombel', v: r => (M.rombel[r.rombel_id] || {}).nama || '' }, { t: 'Mata Pelajaran', v: r => (M.mapel[r.mapel_id] || {}).nama || '' }, { t: 'Guru Pengampu', v: r => (M.guru[r.guru_id] || {}).nama || '' }, { t: 'KKM', k: 'kkm' }] },
  Ekskul: { judul: 'Ekstrakurikuler', fields: [['nama', 'Nama ekskul', 'text', 1], ['pembina_id', 'Pembina', 'sel', 0, gOpts]],
    cols: [{ t: 'Ekstrakurikuler', k: 'nama' }, { t: 'Pembina', v: r => (M.guru[r.pembina_id] || {}).nama || '' }] },
  // ---- tabel tambahan (dimuat lewat ext) ----
  KelompokMapel: { ext: 1, judul: 'Kelompok Mata Pelajaran', fields: [['nama', 'Nama kelompok (tampil di rapor)', 'text', 1], ['urut', 'Nomor urut', 'number'], ['aktif', 'Status', 'sel', 0, AKTIF]],
    cols: [{ t: 'No Urut', k: 'urut' }, { t: 'Nama Kelompok', k: 'nama' }, { t: 'Status', v: r => r.aktif === '0' ? 'Tidak aktif' : 'Aktif' }] },
  Dudi: { ext: 1, judul: 'Data DUDI', import: 1, fields: [['nama', 'Nama DUDI', 'text', 1], ['bidang', 'Bidang usaha'], ['pimpinan', 'Pimpinan'], ['kontak', 'Telepon / kontak'], ['alamat', 'Alamat', 'text', 0, null, 1]],
    cols: [{ t: 'Nama DUDI', k: 'nama' }, { t: 'Bidang', k: 'bidang' }, { t: 'Pimpinan', k: 'pimpinan' }, { t: 'Kontak', k: 'kontak' }, { t: 'Alamat', k: 'alamat' }] },
  Asesor: { ext: 1, deps: ['Dudi'], judul: 'Asesor / Instruktur / Penguji Eksternal', import: 1, fields: [['nama', 'Nama', 'text', 1], ['jenis', 'Jenis', 'sel', 0, () => ['Asesor', 'Instruktur', 'Penguji Eksternal'].map(x => [x, x])], ['dudi_id', 'DUDI', 'sel', 0, () => urut(X('Dudi'), d => d.nama).map(d => [d.id, d.nama])], ['instansi', 'Instansi'], ['jabatan', 'Jabatan'], ['kontak', 'Kontak']],
    cols: [{ t: 'Nama', k: 'nama' }, { t: 'Jenis', k: 'jenis' }, { t: 'DUDI', v: r => (Xi('Dudi')[r.dudi_id] || {}).nama || '' }, { t: 'Jabatan', k: 'jabatan' }, { t: 'Kontak', k: 'kontak' }] },
  Skkni: { ext: 1, judul: 'SKKNI & Kriteria Unjuk Kerja', import: 1, fields: [['kode', 'Kode SKKNI', 'text', 1], ['judul', 'Judul / unit kompetensi', 'text', 1], ['kompetensi', 'Kompetensi keahlian'], ['kuk', 'Kriteria Unjuk Kerja (satu per baris)', 'lines', 0, null, 1]],
    cols: [{ t: 'Kode', k: 'kode' }, { t: 'Judul', k: 'judul' }, { t: 'Kompetensi Keahlian', k: 'kompetensi' }, { t: 'Jml KUK', v: r => jsonArr(r.kuk).length }] },
  PaketUkk: { ext: 1, judul: 'Paket Kompetensi UKK', import: 1, fields: [['nama', 'Nama paket', 'text', 1], ['kode', 'Kode paket'], ['kompetensi', 'Kompetensi keahlian'], ['unit', 'Unit kompetensi (satu per baris: kode|nama)', 'units', 0, null, 1]],
    cols: [{ t: 'Paket', k: 'nama' }, { t: 'Kode', k: 'kode' }, { t: 'Kompetensi Keahlian', k: 'kompetensi' }, { t: 'Jml Unit', v: r => jsonArr(r.unit).length }] },
  TemaKoku: { ext: 1, judul: 'Tema Kokurikuler', fields: [['nama', 'Tema kegiatan kokurikuler', 'text', 1], ['aktif', 'Status', 'sel', 0, AKTIF]],
    cols: [{ t: 'Tema', k: 'nama' }, { t: 'Status', v: r => r.aktif === '0' ? 'Tidak aktif' : 'Aktif' }] },
  KegiatanKoku: { ext: 1, deps: ['TemaKoku'], judul: 'Kegiatan Kokurikuler', fields: [['tema_id', 'Tema', 'sel', 1, () => X('TemaKoku').filter(t => t.aktif !== '0').map(t => [t.id, t.nama])], ['fase', 'Fase', 'sel', 1, () => [['E', 'Fase E (kelas 10)'], ['F', 'Fase F (kelas 11–12/13)']]], ['no', 'Nomor urut', 'number'], ['nama', 'Nama kegiatan', 'text', 1], ['tujuan', 'Tujuan akhir kegiatan (diawali huruf kecil)', 'text', 0, null, 1], ['dimensi', 'Dimensi profil lulusan yang dikuatkan', 'multi', 0, () => DPL, 1]],
    cols: [{ t: 'Tema', v: r => (Xi('TemaKoku')[r.tema_id] || {}).nama || '' }, { t: 'Fase', k: 'fase' }, { t: 'No', k: 'no' }, { t: 'Kegiatan', k: 'nama' }, { t: 'Dimensi', v: r => String(r.dimensi || '').split(',').filter(Boolean).map(dplNama).join(', ') }] },
  KelompokKoku: { ext: 1, deps: ['KegiatanKoku', 'TemaKoku'], judul: 'Kelompok Kokurikuler', anggota: 1, fields: [['nama', 'Nama kelompok', 'text', 1], ['tingkat', 'Tingkat (10/11/12/13)'], ['fase', 'Fase', 'sel', 0, () => [['E', 'Fase E'], ['F', 'Fase F']]], ['koordinator_id', 'Koordinator', 'sel', 0, gOpts], ['kegiatan', 'Kegiatan kokurikuler yang diambil', 'multi', 0, () => X('KegiatanKoku').map(k => [k.id, k.nama + ' (Fase ' + k.fase + ')']), 1]],
    cols: [{ t: 'Kelompok', k: 'nama' }, { t: 'Tingkat', k: 'tingkat' }, { t: 'Koordinator', v: r => (M.guru[r.koordinator_id] || {}).nama || '' }, { t: 'Kegiatan', v: r => String(r.kegiatan || '').split(',').filter(Boolean).map(i => (Xi('KegiatanKoku')[i] || {}).nama).join('; ') }, { t: 'Anggota', v: r => String(r.anggota || '').split(',').filter(Boolean).length }] },
  ElemenPkl: { ext: 1, judul: 'Elemen Capaian PKL', fields: [['nama', 'Nama elemen', 'text', 1], ['urut', 'Nomor urut', 'number']], cols: [{ t: 'No', k: 'urut' }, { t: 'Elemen', k: 'nama' }] },
  TujuanPkl: { ext: 1, deps: ['ElemenPkl'], judul: 'Tujuan Pembelajaran PKL', fields: [['elemen_id', 'Elemen', 'sel', 1, () => urut(X('ElemenPkl'), e => String(e.urut).padStart(4, '0')).map(e => [e.id, e.nama])], ['no', 'Nomor urut', 'number'], ['deskripsi', 'Tujuan pembelajaran', 'text', 1, null, 1]],
    cols: [{ t: 'Elemen', v: r => (Xi('ElemenPkl')[r.elemen_id] || {}).nama || '' }, { t: 'No', k: 'no' }, { t: 'Tujuan Pembelajaran', k: 'deskripsi' }] },
  KelompokPkl: { ext: 1, deps: ['Asesor', 'Dudi'], judul: 'Kelompok PKL', anggota: 1, fields: [['nama', 'Nama kelompok (maks. 30 karakter)', 'text', 1], ['tingkat', 'Tingkat kelas'], ['program', 'Program keahlian'], ['konsentrasi', 'Konsentrasi keahlian'], ['pembimbing_id', 'Pembimbing internal (guru)', 'sel', 0, gOpts], ['instruktur_id', 'Instruktur DUDI', 'sel', 0, () => X('Asesor').map(a => [a.id, a.nama])]],
    cols: [{ t: 'Kelompok', k: 'nama' }, { t: 'Tingkat', k: 'tingkat' }, { t: 'Pembimbing', v: r => (M.guru[r.pembimbing_id] || {}).nama || '' }, { t: 'Instruktur', v: r => (Xi('Asesor')[r.instruktur_id] || {}).nama || '' }, { t: 'Anggota', v: r => String(r.anggota || '').split(',').filter(Boolean).length }] }
};
const dataRef = t => REF[t].ext ? X(t) : (B()[BOOTKEY[t]] || []);
function formRef(tabel, row, sesudah) {
  const D = REF[tabel], baru = !row; row = row || {};
  const f = D.fields.map(([k, t, tp, req, opts, full]) => {
    let v = row[k] === undefined ? (k === 'aktif' ? '1' : k === 'kkm' ? '75' : '') : row[k], inp;
    if (tp === 'sel') inp = `<select name="${k}">${sel(opts(), v)}</select>`;
    else if (tp === 'multi') { const set = String(v).split(','); inp = `<div class="chk" data-multi="${k}">${opts().map(([id, nm]) => `<label><input type="checkbox" value="${esc(id)}" ${set.includes(id) ? 'checked' : ''}> ${esc(nm)}</label>`).join('') || '<small>Belum ada pilihan.</small>'}</div>`; }
    else if (tp === 'lines') inp = `<textarea name="${k}" rows="6">${esc(jsonArr(v).join('\n'))}</textarea>`;
    else if (tp === 'units') inp = `<textarea name="${k}" rows="6">${esc(jsonArr(v).map(u => (u.kode ? u.kode + '|' : '') + u.nama).join('\n'))}</textarea>`;
    else inp = `<input name="${k}" type="${tp || 'text'}" value="${esc(v)}" ${k === 'nisn' || k === 'nis' || k === 'nip' ? 'inputmode="numeric"' : ''}>`;
    return `<div class="${full ? 'full' : ''}"><label>${esc(t)}${req ? ' *' : ''}</label>${inp}</div>`;
  }).join('');
  const m = modal(`<div class="hd"><span>${baru ? 'Tambah' : 'Ubah'} ${esc(D.judul)}</span><button data-x>×</button></div><div class="bd"><div class="frm">${f}</div></div><div class="ft"><button class="btn" data-x>Batal</button><button class="btn p" id="sv">Simpan</button></div>`, { cls: 'lg' });
  m.$('#sv').onclick = async () => {
    const o = baru ? {} : { id: row.id };
    m.$$('[name]').forEach(i => o[i.name] = i.value);
    m.$$('[data-multi]').forEach(c => o[c.dataset.multi] = $$('input:checked', c).map(i => i.value).join(','));
    D.fields.forEach(([k, , tp]) => { if (tp === 'lines') o[k] = JSON.stringify(String(o[k] || '').split('\n').map(x => x.trim()).filter(Boolean)); if (tp === 'units') o[k] = JSON.stringify(String(o[k] || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const p = x.split('|'); return { kode: p[1] !== undefined ? p[0].trim() : '', nama: (p[1] !== undefined ? p[1] : p[0]).trim() }; })); });
    for (const [k, t, , req] of D.fields) if (req && !o[k]) { toast(t + ' wajib diisi.', 'err'); return; }
    m.$('#sv').disabled = true;
    const j = await call('ref.simpan', { tabel, rows: [o] });
    if (!j) { m.$('#sv').disabled = false; return; }
    const r = j.rows[0];
    if (D.ext) { const arr = (S.ext[tabel] = S.ext[tabel] || { rows: [] }).rows, i = arr.findIndex(x => x.id === r.id); if (i >= 0) arr[i] = Object.assign(arr[i], r); else arr.push(r); extBasi(tabel); }
    else { const arr = B()[BOOTKEY[tabel]], i = arr.findIndex(x => x.id === r.id); if (i >= 0) arr[i] = Object.assign(arr[i], r); else arr.push(r); simpanBoot(); }
    m.close(); toast('Data tersimpan.', 'ok'); if (sesudah) sesudah(r); else App.render();
  };
}
/** Editor anggota (kelompok kokurikuler / PKL): tambah dari rombel, hapus, tambah semua. */
function editAnggota(tabel, row) {
  let ang = String(row.anggota || '').split(',').filter(Boolean), rid = urut(B().rombel || [], r => r.nama)[0] ? urut(B().rombel, r => r.nama)[0].id : '';
  const m = modal(`<div class="hd"><span>Anggota — ${esc(row.nama)}</span><button data-x>×</button></div><div class="bd"><div id="ag-cur"></div><hr style="border:0;border-top:1px solid var(--line);margin:12px 0"><div class="tools"><select id="ag-r">${rOpts().map(([id, nm]) => `<option value="${id}">${esc(nm)}</option>`).join('')}</select><button class="btn s" id="ag-all">Tambahkan semua anggota kelas</button></div><div class="chk" id="ag-list" style="max-height:220px"></div><button class="btn s" id="ag-add" style="margin-top:8px">Tambahkan yang dicentang</button></div><div class="ft"><button class="btn" data-x>Tutup</button><button class="btn p" id="ag-sv">Simpan anggota</button></div>`, { cls: 'lg' });
  const gambar = () => { m.$('#ag-cur').innerHTML = `<b>${ang.length} anggota</b><div>` + (ang.map(id => `<span class="chip">${esc((M.siswa[id] || {}).nama || id)} <button data-rm="${id}">×</button></span>`).join('') || ' belum ada') + '</div>'; const ss = siswaRombel(rid).filter(s => !ang.includes(s.id)); m.$('#ag-list').innerHTML = ss.map(s => `<label><input type="checkbox" value="${s.id}"> ${esc(s.nama)}</label>`).join('') || '<small>Semua siswa kelas ini sudah menjadi anggota.</small>'; };
  gambar();
  m.el.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { ang = ang.filter(x => x !== r.dataset.rm); gambar(); } });
  m.$('#ag-r').onchange = e => { rid = e.target.value; gambar(); };
  m.$('#ag-all').onclick = () => { siswaRombel(rid).forEach(s => { if (!ang.includes(s.id)) ang.push(s.id); }); gambar(); };
  m.$('#ag-add').onclick = () => { $$('#ag-list input:checked', m.el).forEach(i => ang.push(i.value)); gambar(); };
  m.$('#ag-sv').onclick = async () => { const j = await call('ref.simpan', { tabel, rows: [{ id: row.id, anggota: ang.join(',') }] }); if (!j) return; const r = (S.ext[tabel].rows || []).find(x => x.id === row.id); if (r) r.anggota = ang.join(','); extBasi(tabel); m.close(); toast('Anggota tersimpan.', 'ok'); App.render(); };
}
function daftarRef(tabel) {
  App.views['ref-' + tabel] = async function (el) {
    const D = REF[tabel], edit = adm();
    if (D.ext) { el.innerHTML = pageH(D.judul, 'Data Referensi') + '<div class="card"><div class="bd"><div class="sk"></div><div class="sk"></div></div></div>'; if (!(await ext([tabel].concat(D.deps || [])))) return; }
    el.innerHTML = pageH(D.judul, 'Data Referensi') + `<div class="card"><div class="bd"><div id="dt"></div></div></div>`;
    DT($('#dt', el), {
      nama: D.judul, judul: D.judul, cols: D.cols, rows: () => dataRef(tabel), kosong: edit ? 'Belum ada data. Klik “Tambah”' + (D.import ? ' atau gunakan menu Impor Excel.' : '.') : 'Belum ada data.',
      tambah: edit ? '<button class="btn p s" data-t="tambah"><i class="fa-solid fa-plus"></i> Tambah</button>' + (D.import ? ' <a class="btn s" href="#impor/' + tabel + '"><i class="fa-solid fa-file-import"></i> Impor Excel</a>' : '') : '',
      aksi: edit ? r => (D.anggota ? `<button class="btn s" data-a2="${r.id}" title="Anggota"><i class="fa-solid fa-users"></i></button> ` : '') + `<button class="btn s" data-e="${r.id}" title="Ubah"><i class="fa-solid fa-pen"></i></button> <button class="btn s d" data-h="${r.id}" title="Hapus"><i class="fa-solid fa-trash"></i></button>` : null
    });
    el.addEventListener('click', e => {
      if (e.target.closest('[data-t=tambah]')) formRef(tabel);
      const ed = e.target.closest('[data-e]'), hp = e.target.closest('[data-h]'), ag = e.target.closest('[data-a2]');
      if (ed) formRef(tabel, dataRef(tabel).find(x => x.id === ed.dataset.e));
      if (ag) editAnggota(tabel, dataRef(tabel).find(x => x.id === ag.dataset.a2));
      if (hp) konfirmasi('Hapus data ini? Tindakan tidak dapat dibatalkan.', async () => {
        const j = await call('ref.hapus', { tabel, ids: [hp.dataset.h] }); if (!j) return;
        if (D.ext) { S.ext[tabel].rows = S.ext[tabel].rows.filter(x => x.id !== hp.dataset.h); extBasi(tabel); } else { B()[BOOTKEY[tabel]] = dataRef(tabel).filter(x => x.id !== hp.dataset.h); simpanBoot(); }
        toast('Data dihapus.', 'ok'); App.render();
      }, 'Hapus');
    });
  };
}
Object.keys(REF).forEach(daftarRef);

// ---------------- Impor Excel ----------------
const IMPOR = {
  Guru: ['nama', 'nip', 'email', 'jk'], Siswa: ['nisn', 'nis', 'nama', 'jk', 'tempat_lahir', 'tanggal_lahir', 'agama', 'nama_ayah', 'nama_ibu', 'alamat', 'rombel'],
  Rombel: ['nama', 'tingkat', 'jurusan', 'wali'], Mapel: ['nama', 'ringkas', 'kelompok', 'urutan'], Pembelajaran: ['rombel', 'mapel', 'guru', 'nip_guru', 'kkm'], Ekskul: ['nama', 'pembina'],
  Dudi: ['nama', 'bidang', 'pimpinan', 'kontak', 'alamat'], Asesor: ['nama', 'jenis', 'dudi', 'instansi', 'jabatan', 'kontak'], Skkni: ['kode', 'judul', 'kompetensi', 'kuk'], PaketUkk: ['nama', 'kode', 'kompetensi', 'unit']
};
App.views.impor = function (el, arg) {
  let rows = [];
  el.innerHTML = pageH('Impor Data dari Excel', 'Data Referensi') + `<div class="card"><div class="bd">
    <div class="note info">Urutan impor yang disarankan: <b>Guru → Rombel → Mapel → Siswa → Pembelajaran → Ekskul</b>. Untuk SKKNI isi kolom <code>kuk</code> dipisah titik koma; untuk Paket UKK isi kolom <code>unit</code> dengan <code>kode|nama;kode|nama</code>. Impor aman diulang: data yang sama diperbarui, bukan digandakan. Selalu jalankan <b>Pindai</b> dulu.</div>
    <div class="tools"><select id="im-t">${Object.keys(IMPOR).map(k => `<option>${k}</option>`).join('')}</select><button class="btn" id="im-tpl"><i class="fa-solid fa-download"></i> Unduh template</button>
    <input type="file" id="im-f" accept=".xlsx,.xls,.csv"></div><div id="im-pv"></div><div class="tools"><button class="btn" id="im-scan" disabled>1. Pindai (tanpa menyimpan)</button><button class="btn p" id="im-run" disabled>2. Jalankan Impor</button></div><div id="im-rep"></div></div></div>`;
  if (arg && IMPOR[arg]) $('#im-t', el).value = arg;
  const tabel = () => $('#im-t', el).value;
  $('#im-t', el).onchange = () => { $('#im-pv', el).innerHTML = ''; $('#im-rep', el).innerHTML = ''; };
  $('#im-tpl', el).onclick = () => unduhExcel('template_' + tabel().toLowerCase(), IMPOR[tabel()], []);
  $('#im-f', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!window.XLSX) { toast('Pustaka Excel belum termuat. Coba lagi sesaat lagi.', 'err'); return; }
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: false });
    const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
    rows = raw.map(r => { const o = {}; Object.keys(r).forEach(k => o[String(k).trim().toLowerCase().replace(/\s+/g, '_')] = String(r[k]).trim()); return o; }).filter(o => Object.values(o).some(v => v));
    $('#im-pv', el).innerHTML = `<p><b>${rows.length}</b> baris terbaca. Pratinjau 5 baris pertama:</p><div class="tbl-wrap"><table class="t"><thead><tr>${Object.keys(rows[0] || {}).map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 5).map(r => '<tr>' + Object.values(r).map(v => `<td>${esc(v)}</td>`).join('') + '</tr>').join('')}</tbody></table></div>`;
    $('#im-scan', el).disabled = !rows.length; $('#im-run', el).disabled = true; $('#im-rep', el).innerHTML = '';
  };
  const lapor = (r, dry) => { $('#im-rep', el).innerHTML = `<div class="note ${r.peringatan.length ? '' : 'info'}"><b>${dry ? 'Hasil pindai' : 'Hasil impor'} ${esc(r.tabel)}:</b> ${r.sumber} baris sumber · <b>${r.baru}</b> baru · <b>${r.diperbarui}</b> diperbarui · <b>${r.dilewati}</b> dilewati${r.peringatan.length ? '<ul>' + r.peringatan.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>' : ''}</div>`; };
  $('#im-scan', el).onclick = async () => { const r = await call('import.jalankan', { tabel: tabel(), rows, dryRun: true }); if (r) { lapor(r, true); $('#im-run', el).disabled = !(r.baru + r.diperbarui); } };
  $('#im-run', el).onclick = () => konfirmasi('Jalankan impor sekarang? Data yang cocok akan diperbarui.', async () => {
    const r = await call('import.jalankan', { tabel: tabel(), rows, dryRun: false }); if (!r) return;
    lapor(r, false); toast('Impor selesai.', 'ok'); $('#im-run', el).disabled = true; await App.muatBoot(true); ['Dudi', 'Asesor', 'Skkni', 'PaketUkk'].forEach(extBasi);
  }, 'Jalankan');
};

// ---------------- Pengguna ----------------
App.views.pengguna = async function (el) {
  el.innerHTML = pageH('Data Pengguna', 'Manajemen Pengguna') + `<div class="card"><div class="bd"><div class="note info">Akun dibuat otomatis dari data guru dan siswa. Password awal dibuat <b>acak per akun</b> dan hanya ditampilkan sekali saat generate/reset; pengguna wajib menggantinya saat login pertama. Kepala sekolah: ubah peran akun guru yang bersangkutan menjadi <b>kepsek</b>.</div>
    <div class="tools"><button class="btn p" id="g-guru"><i class="fa-solid fa-user-plus"></i> Generate akun guru</button><button class="btn p" id="g-siswa"><i class="fa-solid fa-user-plus"></i> Generate akun siswa</button><span class="sp"></span><span id="g-st"></span></div><div id="dt"><div class="sk"></div><div class="sk"></div></div></div></div>`;
  let list = [];
  const muat = async () => { const r = await call('pengguna.daftar', {}); if (!r) return; list = r; tabel(); };
  const tabel = () => { DT($('#dt', el), { nama: 'Pengguna', rows: () => list, cols: [{ t: 'Username', k: 'username' }, { t: 'Nama', k: 'nama' }, { t: 'Peran', k: 'role' }, { t: 'Status', v: u => u.aktif === '0' ? 'Nonaktif' : 'Aktif' }, { t: 'Wajib ganti sandi', v: u => u.wajib_ganti === '1' ? 'Ya' : 'Tidak' }],
    aksi: u => `<button class="btn s" data-r="${esc(u.username)}">Reset sandi</button> <button class="btn s" data-p="${esc(u.username)}">Peran/Status</button>` }); };
  await muat();
  async function generate(jenis) {
    const hasil = []; $('#g-st', el).textContent = 'Membuat akun…';
    for (let i = 0; i < 80; i++) {
      const r = await call('pengguna.generate', { jenis }); if (!r) break;
      hasil.push(...r.dibuat); $('#g-st', el).textContent = `Dibuat ${hasil.length} akun, sisa ${r.sisa}…`;
      if (!r.sisa) break;
    }
    $('#g-st', el).textContent = '';
    if (!hasil.length) { toast('Semua ' + jenis + ' sudah punya akun.', 'ok'); return; }
    const m = modal(`<div class="hd"><span>${hasil.length} akun dibuat</span><button data-x>×</button></div><div class="bd"><div class="note">Unduh daftar ini <b>sekarang</b>. Password tidak akan ditampilkan lagi.</div><button class="btn p" id="dl"><i class="fa-solid fa-file-excel"></i> Unduh daftar akun (Excel)</button></div>`, { persist: true });
    m.$('#dl').onclick = () => unduhExcel('akun_' + jenis, ['Nama', 'Username', 'Password awal'], hasil.map(h => [h.nama, h.username, h.password]));
    await App.muatBoot(true); muat();
  }
  $('#g-guru', el).onclick = () => generate('guru'); $('#g-siswa', el).onclick = () => generate('siswa');
  el.addEventListener('click', e => {
    const r = e.target.closest('[data-r]'), p = e.target.closest('[data-p]');
    if (r) konfirmasi('Reset password pengguna ini? Password lama langsung tidak berlaku.', async () => {
      const x = await call('pengguna.reset', { username: r.dataset.r }); if (!x) return;
      modal(`<div class="hd"><span>Password baru</span><button data-x>×</button></div><div class="bd">Username <b>${esc(x.username)}</b><br>Password: <b class="mono">${esc(x.password)}</b><br><small>Sampaikan kepada pengguna. Tidak akan ditampilkan lagi.</small></div>`, { persist: true });
    }, 'Reset');
    if (p) { const u = list.find(x => x.username === p.dataset.p);
      const m = modal(`<div class="hd"><span>${esc(u.username)}</span><button data-x>×</button></div><div class="bd"><div class="frm"><div><label>Peran</label><select id="u-r">${['admin', 'kepsek', 'guru', 'siswa'].map(x => `<option ${x === u.role ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Status</label><select id="u-a"><option value="1" ${u.aktif !== '0' ? 'selected' : ''}>Aktif</option><option value="0" ${u.aktif === '0' ? 'selected' : ''}>Nonaktif</option></select></div></div></div><div class="ft"><button class="btn" data-x>Batal</button><button class="btn p" id="u-s">Simpan</button></div>`);
      m.$('#u-s').onclick = async () => { const x = await call('pengguna.ubah', { username: u.username, role: m.$('#u-r').value, aktif: m.$('#u-a').value }); if (x) { m.close(); toast('Tersimpan.', 'ok'); muat(); } };
    }
  });
};

// ---------------- Pengaturan sekolah ----------------
const GAMBAR_SEKOLAH = [['logo', 'Logo sekolah', 300, 'image/png'], ['logo_pemda', 'Logo pemda / dinas (opsional)', 300, 'image/png'], ['ttd', 'Tanda tangan kepala sekolah (PNG transparan)', 400, 'image/png'], ['kop', 'Kop surat penuh (opsional, melebar sampai tepi kiri-kanan isi rapor)', 1500, 'image/jpeg']];
App.views.pengaturan = async function (el) {
  const s = Object.assign({}, B().sekolah || {}); GAMBAR_SEKOLAH.forEach(([k]) => delete s[k]);   // gambar disimpan terpisah
  const F = (k, t, tp) => `<div><label>${t}</label><input data-k="${k}" type="${tp || 'text'}" value="${esc(s[k] || '')}"></div>`;
  const gb = ([k, t]) => `<div class="card" style="margin:0"><div class="hd">${esc(t)}</div><div class="bd"><div id="pv-${k}" style="min-height:56px;margin-bottom:8px"></div><div class="tools"><label class="btn s p" style="cursor:pointer"><i class="fa-solid fa-upload"></i> Unggah<input type="file" accept="image/*" data-g="${k}" hidden></label><button class="btn s d" data-hp="${k}"><i class="fa-solid fa-trash"></i> Hapus</button><span class="crumb" id="st-${k}"></span></div></div></div>`;
  el.innerHTML = pageH('Pengaturan Sekolah', 'Pengaturan') + `<div class="card"><div class="hd">Data Sekolah</div><div class="bd"><div class="frm">${F('nama', 'Nama sekolah')}${F('npsn', 'NPSN')}${F('alamat', 'Alamat')}${F('kota', 'Kota/Kabupaten (untuk tanda tangan rapor)')}${F('kepsek', 'Nama kepala sekolah')}${F('nip_kepsek', 'NIP kepala sekolah')}
    <div class="full"><label>Daftar periode (pisahkan koma, contoh: 2026/2027 Ganjil,2026/2027 Genap)</label><input data-k="daftar_periode" value="${esc(s.daftar_periode || '')}"></div>
    <div><label>Periode aktif</label><input data-k="periode_aktif" value="${esc(s.periode_aktif || '')}" placeholder="2026/2027 Ganjil"></div>${F('tanggal_rapor', 'Tanggal rapor', 'date')}</div>
    <div class="tools" style="margin-top:14px"><button class="btn p" id="sv"><i class="fa-solid fa-floppy-disk"></i> Simpan Data Sekolah</button></div></div></div>
    <div class="card"><div class="hd">Logo, Kop, dan Tanda Tangan</div><div class="bd"><div class="note info">Gambar diperkecil otomatis dan <b>tersimpan langsung</b> saat dipilih (tidak perlu menekan Simpan). Format PNG atau JPG. Untuk TTD gunakan PNG berlatar transparan.</div><div class="grid g2">${GAMBAR_SEKOLAH.map(gb).join('')}</div></div></div>`;
  const tampil = k => { const v = gbSekolah(k); $('#pv-' + k, el).innerHTML = v ? `<img src="${v}" style="max-height:80px;max-width:100%;background:#fff;border:1px solid var(--line)" alt="">` : '<small>Belum ada gambar.</small>'; };
  await muatGambar([]); GAMBAR_SEKOLAH.forEach(([k]) => tampil(k));
  $$('[data-g]', el).forEach(i => i.onchange = async () => {
    const f = i.files[0], k = i.dataset.g, [, , w, tp] = GAMBAR_SEKOLAH.find(x => x[0] === k); i.value = ''; if (!f) return;
    const st = $('#st-' + k, el); st.textContent = 'Memproses…';
    try {
      const d = await ubahGambarFile(f, w, 0, tp, 450000); st.textContent = 'Menyimpan…';
      const r = await call('gambar.simpan', { id: 'sekolah:' + k, data: d }); if (!r) { st.textContent = 'Gagal menyimpan.'; return; }
      S.img['sekolah:' + k] = d; if (B().sekolah) { B().sekolah[k] = ''; simpanBoot(); } tampil(k); st.textContent = 'Tersimpan ✓'; toast('Gambar tersimpan.', 'ok');
    } catch (e) { st.textContent = ''; toast(e.message, 'err'); }
  });
  el.addEventListener('click', e => { const h = e.target.closest('[data-hp]'); if (!h) return; konfirmasi('Hapus gambar ini?', async () => { const r = await call('gambar.simpan', { id: 'sekolah:' + h.dataset.hp, data: '' }); if (r) { S.img['sekolah:' + h.dataset.hp] = ''; if (B().sekolah) B().sekolah[h.dataset.hp] = ''; tampil(h.dataset.hp); toast('Gambar dihapus.', 'ok'); } }, 'Hapus'); });
  $('#sv', el).onclick = async () => {
    $$('[data-k]', el).forEach(i => s[i.dataset.k] = i.value.trim());
    const j = await call('ref.simpan', { tabel: 'Sekolah', rows: [s] }); if (!j) return;
    B().sekolah = Object.assign(B().sekolah || {}, j.rows[0]); toast('Data sekolah tersimpan.', 'ok'); simpanBoot(); await App.muatBoot(true);
  };
};

// ---------------- Backup & restore ----------------
App.views.backup = async function (el) {
  el.innerHTML = pageH('Backup &amp; Restore', 'Pengaturan') + `<div class="card"><div class="bd"><div class="note info">Backup otomatis dibuat tiap Minggu dini hari (8 terbaru disimpan di Google Drive). Restore memulihkan data referensi, nilai, dan data wali; akun pengguna dan log tidak ditimpa. Sebelum restore, sistem otomatis membuat backup pengaman.</div>
    <div class="tools"><button class="btn p" id="bk"><i class="fa-solid fa-cloud-arrow-up"></i> Buat backup sekarang</button></div><div id="dt"><div class="sk"></div></div></div></div>`;
  let list = [];
  const muat = async () => { const r = await call('backup.daftar', {}); if (!r) return; list = r;
    DT($('#dt', el), { nama: 'Backup', rows: () => list, cols: [{ t: 'Nama berkas', k: 'nama' }, { t: 'Dibuat', v: b => new Date(b.t).toLocaleString('id-ID') }], aksi: b => `<button class="btn s d" data-rs="${b.id}">Restore</button>` }); };
  await muat();
  $('#bk', el).onclick = async () => { const r = await call('backup.buat', {}); if (r) { toast('Backup dibuat.', 'ok'); muat(); } };
  el.addEventListener('click', e => { const r = e.target.closest('[data-rs]'); if (r) konfirmasi('Pulihkan data dari backup ini? Data saat ini akan diganti (backup pengaman dibuat otomatis).', async () => { const x = await call('backup.restore', { id: r.dataset.rs }); if (x) { toast('Data dipulihkan.', 'ok'); S.nilai = {}; await App.muatBoot(true); muat(); } }, 'Pulihkan'); });
};

// ---------------- Profil & Info ----------------
App.views.profil = function (el) {
  const m = me();
  el.innerHTML = pageH('Profil', 'Akun') + `<div class="grid g2"><div class="card"><div class="hd">Data Akun</div><div class="bd"><div class="frm"><div><label>Nama</label><b>${esc(m.nama)}</b></div><div><label>Username</label>${esc(m.username)}</div><div><label>Peran</label>${esc(m.role)}</div><div><label>Periode</label>${esc((B().periode || {}).dipakai)}</div></div></div></div>
  <div class="card"><div class="hd">Ubah Password</div><div class="bd">${m.wajibGanti ? '<div class="note">Anda wajib mengganti password awal sebelum melanjutkan.</div>' : ''}<div class="frm"><div class="full"><label>Password lama</label><input id="p-l" type="password" autocomplete="current-password"></div><div class="full"><label>Password baru (min. 8 karakter, huruf + angka)</label><input id="p-b" type="password" autocomplete="new-password"></div><div class="full"><label>Ulangi password baru</label><input id="p-u" type="password" autocomplete="new-password"></div></div><div class="tools" style="margin-top:12px"><button class="btn p" id="p-s">Simpan Password</button></div></div></div></div>`;
  const m2 = me(), idg = m2.role === 'siswa' ? 'siswa:' + m2.ref : (m2.ref && m2.role !== 'admin' ? 'guru:' + m2.ref : '');
  if (idg) { const kartu = document.createElement('div'); kartu.className = 'card'; kartu.innerHTML = `<div class="hd">${m2.role === 'siswa' ? 'Foto Profil' : 'Tanda Tangan Saya'}</div><div class="bd"><div id="pg-v" style="min-height:60px"></div><div class="tools" style="margin-top:8px"><button class="btn s" id="pg-up">Unggah</button><button class="btn s d" id="pg-hp">Hapus</button></div><small>${m2.role === 'siswa' ? 'Foto diperkecil otomatis.' : 'PNG berlatar transparan, tampil di rapor jika dipilih \u201cDengan tanda tangan\u201d.'}</small></div>`; el.appendChild(kartu);
    const gb = async () => { await muatGambar([idg]); $('#pg-v', el).innerHTML = S.img[idg] ? `<img src="${S.img[idg]}" style="max-height:120px;background:#fff;border:1px solid var(--line)" alt="">` : '<small>Belum ada.</small>'; }; gb();
    $('#pg-up', el).onclick = () => unggahGambar(idg, m2.role === 'siswa' ? 240 : 320, m2.role === 'siswa' ? 320 : 180, m2.role === 'siswa' ? 'image/jpeg' : 'image/png', gb); $('#pg-hp', el).onclick = () => hapusGambar(idg, gb); }
  $('#p-s', el).onclick = async () => {
    if ($('#p-b', el).value !== $('#p-u', el).value) { toast('Ulangi password belum sama.', 'err'); return; }
    const r = await call('auth.ubahSandi', { lama: $('#p-l', el).value, baru: $('#p-b', el).value }); if (!r) return;
    S.token = r.token; LS.set('erapor_sess', { token: S.token, user: S.user, periode: S.periode }); toast('Password berhasil diubah.', 'ok'); await App.muatBoot(true); location.hash = '#dashboard';
  };
};
App.views.info = function (el) {
  el.innerHTML = pageH('Info Aplikasi', 'Akun') + `<div class="card"><div class="bd"><p><b>e-Rapor SMK Digital</b> — By Badsy Studio</p><p>Mengacu pada Panduan Aplikasi e-Rapor SMK Versi 2025.1. Frontend statis (GitHub Pages) + REST API Google Apps Script + database Google Sheets.</p>
  <p>Server: v<span id="sv-v">${esc(S.serverVer || '-')}</span>. Untuk mengukur kecepatan, buka Console browser lalu ketik <code>Perf.table()</code>.</p></div></div>`;
};
