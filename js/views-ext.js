// ============================================================
// views-ext.js — Mapping mapel, group mapel, foto siswa, TTD, setelan cetak & publikasi, setelan SKL, kenaikan kelas
// ============================================================
'use strict';
const setelan = id => (B().setelan || {})[id] || {};
async function simpanSetelan(id, data) {
  const r = await call('setelan.simpan', { id, data }); if (!r) return false;
  B().setelan = B().setelan || {}; B().setelan[id] = data; simpanBoot(); return true;
}
const periodeList = () => (B().periode || {}).daftar || [];
const periodeAktif = () => (B().periode || {}).dipakai;

// ---------------- Group mapel ----------------
REF.GroupMapel = { ext: 1, judul: 'Group Mapel (gabungan mapel bernama sama)', fields: [['akhir_id', 'Mata pelajaran akhir (yang ditampilkan)', 'sel', 1, () => urut(B().mapel || [], m => m.nama).map(m => [m.id, m.nama])], ['asal', 'Mata pelajaran asal yang digabungkan', 'multi', 1, () => urut(B().mapel || [], m => m.nama).map(m => [m.id, m.nama]), 1]],
  cols: [{ t: 'Mapel Akhir', v: r => (M.mapel[r.akhir_id] || {}).nama || '' }, { t: 'Mapel Asal', v: r => String(r.asal || '').split(',').filter(Boolean).map(i => (M.mapel[i] || {}).nama).join('; ') }] };
daftarRef('GroupMapel');

// ---------------- Mapping mapel (rapor / transkrip / ijazah) ----------------
function mappingView(untuk, judul) {
  return async function (el) {
    el.innerHTML = pageH(judul, 'Pemetaan') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
    if (!(await ext(['KelompokMapel', 'MappingMapel']))) return;
    const tingkat = [...new Set((B().rombel || []).map(r => r.tingkat).filter(Boolean))].sort();
    let tk = tingkat[0] || '10';
    const kel = () => urut(X('KelompokMapel').filter(k => k.aktif !== '0'), k => String(k.urut).padStart(4, '0'));
    const gambar = () => {
      const pakai = new Set((B().pembelajaran || []).filter(p => (M.rombel[p.rombel_id] || {}).tingkat === tk).map(p => p.mapel_id));
      const daftar = urut((B().mapel || []).filter(m => pakai.has(m.id)), m => String(m.urutan || '999').padStart(4, '0') + m.nama);
      const map = {}; X('MappingMapel').forEach(m => { if (m.untuk === untuk && m.tingkat === tk) map[m.mapel_id] = m; });
      $('#mp-body', el).innerHTML = daftar.map(m => { const x = map[m.id] || {}; return `<tr data-m="${m.id}" data-id="${x.id || ''}"><td>${esc(m.nama)}</td><td><input class="cell" data-f="nama_lokal" value="${esc(x.nama_lokal || '')}" placeholder="${esc(m.nama)}"></td><td><select class="cell sel" data-f="kelompok_id">${sel(kel().map(k => [k.id, k.nama]), x.kelompok_id || '', null, '— umum —')}</select></td><td><input class="cell num" data-f="urut" value="${esc(x.urut || '')}" inputmode="numeric"></td><td>${x.id ? `<button class="btn s d" data-del="${x.id}"><i class="fa-solid fa-trash"></i></button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">Belum ada pembelajaran pada tingkat ini.</td></tr>';
    };
    el.innerHTML = pageH(judul, 'Pemetaan') + `<div class="card"><div class="bd"><div class="note info">Atur nama yang tampil, kelompok, dan urutan mata pelajaran per tingkat. Baris yang dikosongkan memakai data mata pelajaran asli. Kelompok diatur di menu <b>Kelompok Mapel</b>.</div><div class="tools"><select id="mp-t">${tingkat.map(t => `<option ${t === tk ? 'selected' : ''}>${esc(t)}</option>`).join('') || '<option>10</option>'}</select><span class="sp"></span><button class="btn p" id="mp-sv"><i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan</button></div><div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th><th>Nama Lokal</th><th>Kelompok</th><th>No Urut</th><th></th></tr></thead><tbody id="mp-body"></tbody></table></div></div></div>`;
    gambar();
    $('#mp-t', el).onchange = e => { tk = e.target.value; gambar(); };
    $('#mp-sv', el).onclick = async () => {
      const rows = $$('#mp-body tr[data-m]', el).map(tr => { const g = f => $(`[data-f=${f}]`, tr).value.trim(); return { id: tr.dataset.id || undefined, untuk, tingkat: tk, mapel_id: tr.dataset.m, nama_lokal: g('nama_lokal'), kelompok_id: g('kelompok_id'), urut: g('urut') }; }).filter(r => r.nama_lokal || r.kelompok_id || r.urut || r.id);
      if (!rows.length) { toast('Tidak ada perubahan.'); return; }
      const j = await call('ref.simpan', { tabel: 'MappingMapel', rows }); if (!j) return;
      const cur = S.ext.MappingMapel.rows; j.rows.forEach(r => { const i = cur.findIndex(x => x.id === r.id); if (i >= 0) cur[i] = r; else cur.push(r); }); extBasi('MappingMapel'); toast('Pemetaan tersimpan.', 'ok'); gambar();
    };
    el.addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) konfirmasi('Hapus pemetaan baris ini?', async () => { const j = await call('ref.hapus', { tabel: 'MappingMapel', ids: [d.dataset.del] }); if (!j) return; S.ext.MappingMapel.rows = S.ext.MappingMapel.rows.filter(x => x.id !== d.dataset.del); extBasi('MappingMapel'); gambar(); }, 'Hapus'); });
  };
}
App.views['mapping-rapor'] = mappingView('rapor', 'Mapping Mapel Rapor');
App.views['mapping-transkrip'] = mappingView('transkrip', 'Mapping Mapel Transkrip Nilai Rapor & Buku Induk');
App.views['mapping-ijazah'] = mappingView('ijazah', 'Mapping Mapel SKL & Transkrip Ijazah');

// ---------------- Foto siswa & tanda tangan ----------------
async function unggahGambar(id, lebar, tinggi, tipe, sesudah) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    if (!inp.files[0]) return;
    try { const d = await ubahGambarFile(inp.files[0], lebar, tinggi, tipe); const r = await call('gambar.simpan', { id, data: d }); if (!r) return; S.img[id] = d; toast('Gambar tersimpan.', 'ok'); if (sesudah) sesudah(); } catch (e) { toast(e.message, 'err'); }
  };
  inp.click();
}
async function hapusGambar(id, sesudah) { const r = await call('gambar.simpan', { id, data: '' }); if (r) { S.img[id] = ''; if (sesudah) sesudah(); } }
App.views.foto = async function (el) {
  const m = me(); const rl = adaRole('admin', 'kepsek') ? urut(B().rombel || [], r => r.nama) : (m.wali || []).map(id => M.rombel[id]).filter(Boolean);
  if (!rl.length) { el.innerHTML = pageH('Foto Siswa', 'Data Referensi') + '<div class="card"><div class="empty">Tidak ada rombel yang dapat Anda kelola.</div></div>'; return; }
  let rid = rl[0].id;
  el.innerHTML = pageH('Foto Siswa', 'Data Referensi') + `<div class="card"><div class="bd"><div class="note info">Foto diperkecil otomatis (±240×320 px) agar cepat dimuat. Format JPG atau PNG. Siswa juga dapat mengganti fotonya sendiri di menu Profil.</div><div class="tools"><select id="f-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select></div><div id="f-g"></div></div></div>`;
  const gambar = async () => {
    const ss = siswaRombel(rid); $('#f-g', el).innerHTML = '<div class="sk"></div>'; await muatGambar(ss.map(s => 'siswa:' + s.id));
    $('#f-g', el).innerHTML = `<div class="grid-foto">${ss.map(s => `<div class="it"><div class="ph">${S.img['siswa:' + s.id] ? `<img src="${S.img['siswa:' + s.id]}" alt="">` : 'Belum ada foto'}</div><div style="font-size:12px;margin-bottom:6px">${esc(s.nama)}</div><button class="btn s" data-up="${s.id}">Unggah</button> ${S.img['siswa:' + s.id] ? `<button class="btn s d" data-hp="${s.id}"><i class="fa-solid fa-trash"></i></button>` : ''}</div>`).join('') || '<div class="empty">Tidak ada siswa.</div>'}</div>`;
  };
  await gambar();
  $('#f-r', el).onchange = e => { rid = e.target.value; gambar(); };
  el.addEventListener('click', e => { const u = e.target.closest('[data-up]'), h = e.target.closest('[data-hp]'); if (u) unggahGambar('siswa:' + u.dataset.up, 240, 320, 'image/jpeg', gambar); if (h) hapusGambar('siswa:' + h.dataset.hp, gambar); });
};
App.views.ttd = async function (el) {
  const guru = urut(B().guru || [], g => g.nama).filter(g => g.aktif !== '0');
  el.innerHTML = pageH('Tanda Tangan Wali Kelas', 'Data Referensi') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
  await muatGambar(guru.map(g => 'guru:' + g.id));
  const wali = new Set((B().rombel || []).map(r => r.wali_id));
  const gambar = () => { $('#tt-t', el).innerHTML = guru.map(g => `<tr><td>${esc(g.nama)}${wali.has(g.id) ? ' <span class="badge b-ok">wali</span>' : ''}</td><td>${S.img['guru:' + g.id] ? `<img src="${S.img['guru:' + g.id]}" style="max-height:44px;background:#fff;border:1px solid var(--line)" alt="">` : '<small>belum ada</small>'}</td><td><button class="btn s" data-up="${g.id}">Unggah</button> ${S.img['guru:' + g.id] ? `<button class="btn s d" data-hp="${g.id}"><i class="fa-solid fa-trash"></i></button>` : ''}</td></tr>`).join(''); };
  el.innerHTML = pageH('Tanda Tangan Wali Kelas', 'Data Referensi') + `<div class="card"><div class="bd"><div class="note info">Gunakan PNG berlatar transparan (±320×180 px). Jika kosong, kolom tanda tangan pada rapor dibiarkan kosong untuk ditandatangani manual. Setiap guru juga dapat mengunggah tanda tangannya sendiri di menu Profil.</div><div class="tbl-wrap"><table class="t"><thead><tr><th>Guru</th><th>Tanda tangan</th><th>Aksi</th></tr></thead><tbody id="tt-t"></tbody></table></div></div></div>`;
  gambar();
  el.addEventListener('click', e => { const u = e.target.closest('[data-up]'), h = e.target.closest('[data-hp]'); if (u) unggahGambar('guru:' + u.dataset.up, 320, 180, 'image/png', gambar); if (h) hapusGambar('guru:' + h.dataset.hp, gambar); });
};

// ---------------- Setelan cetak rapor, publikasi, UKK ----------------
const TAMPIL = [['rapor', 'Rapor'], ['pelengkap', 'Pelengkap rapor'], ['transkrip', 'Transkrip nilai rapor'], ['skl', 'SKL'], ['ijazah', 'Transkrip ijazah'], ['ukk', 'Sertifikat UKK'], ['passport', 'Skill passport']];
App.views.setelancetak = function (el) {
  const rp = setelan('rapor'), tp = setelan('tampil'), uk = setelan('ukk'); let per = periodeAktif();
  el.innerHTML = pageH('Pengaturan Cetak & Publikasi', 'Pengaturan') + `<div class="card"><div class="bd"><div class="tools"><b>Periode:</b><select id="sc-p">${periodeList().map(p => `<option ${p === per ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
  <h3 style="margin:8px 0">Tanggal & tanda tangan rapor</h3><div class="frm">
   <div><label>Tempat tanda tangan (kota/kecamatan)</label><input id="sc-tempat"></div><div><label>Tanggal rapor dibagikan</label><input id="sc-tgl" type="date"></div>
   <div><label>Tulisan Kepala Sekolah</label><input id="sc-ks" placeholder="Kepala Sekolah / Plt. Kepala Sekolah"></div><div><label>Tampilan nomor pegawai</label><select id="sc-nip"><option>NIP</option><option>NIY</option></select></div>
   <div><label>Tanda tangan validasi tiap halaman</label><select id="sc-val"><option value="0">Tanpa TTD validasi</option><option value="1">Isi TTD validasi</option></select></div></div>
  <button class="btn p" id="sc-sv1" style="margin:10px 0"><i class="fa-solid fa-floppy-disk"></i> Simpan tanggal & tampilan</button>
  <h3 style="margin:14px 0 6px">Dokumen yang dapat dilihat siswa (periode ini)</h3><div class="chk" id="sc-tm">${TAMPIL.map(([k, t]) => `<label><input type="checkbox" data-k="${k}"> ${esc(t)}</label>`).join('')}</div>
  <button class="btn p" id="sc-sv2" style="margin:10px 0"><i class="fa-solid fa-floppy-disk"></i> Simpan publikasi</button>
  <h3 style="margin:14px 0 6px">Ketuntasan UKK</h3><div class="frm"><div><label>Nilai minimal dinyatakan kompeten</label><input id="sc-uk" type="number" min="0" max="100"></div></div>
  <button class="btn p" id="sc-sv3" style="margin-top:10px"><i class="fa-solid fa-floppy-disk"></i> Simpan UKK</button></div></div>`;
  const isi = () => { const r = (setelan('rapor') || {})[per] || {}, t = (setelan('tampil') || {})[per] || {};
    $('#sc-tempat', el).value = r.tempat || (B().sekolah || {}).kota || ''; $('#sc-tgl', el).value = r.tanggal || (B().sekolah || {}).tanggal_rapor || ''; $('#sc-ks', el).value = r.tulis_ks || 'Kepala Sekolah'; $('#sc-nip', el).value = r.nip || 'NIP'; $('#sc-val', el).value = r.validasi ? '1' : '0';
    $$('#sc-tm input', el).forEach(i => i.checked = !!t[i.dataset.k]); $('#sc-uk', el).value = uk.min || 70; };
  isi(); $('#sc-p', el).onchange = e => { per = e.target.value; isi(); };
  $('#sc-sv1', el).onclick = async () => { const all = Object.assign({}, setelan('rapor')); all[per] = { tempat: $('#sc-tempat', el).value.trim(), tanggal: $('#sc-tgl', el).value, tulis_ks: $('#sc-ks', el).value.trim(), nip: $('#sc-nip', el).value, validasi: $('#sc-val', el).value === '1' }; if (await simpanSetelan('rapor', all)) toast('Tersimpan.', 'ok'); };
  $('#sc-sv2', el).onclick = async () => { const all = Object.assign({}, setelan('tampil')); all[per] = {}; $$('#sc-tm input', el).forEach(i => all[per][i.dataset.k] = i.checked); if (await simpanSetelan('tampil', all)) toast('Publikasi tersimpan.', 'ok'); };
  $('#sc-sv3', el).onclick = async () => { if (await simpanSetelan('ukk', { min: Number($('#sc-uk', el).value) || 70 })) toast('Tersimpan.', 'ok'); };
};

// ---------------- Setelan SKL ----------------
const SKL_DEF = { teks1: 'Yang bertanda tangan di bawah ini, Kepala {sekolah}, menerangkan bahwa:', teks2: 'adalah benar peserta didik pada satuan pendidikan ini dan dinyatakan:', teks3: 'dengan nilai terlampir pada transkrip nilai.', teks4: 'Surat Keterangan Lulus ini berlaku sampai dengan diterbitkannya ijazah.', lulus: 'LULUS', tidak: 'TIDAK LULUS', identitas: ['nama', 'ttl', 'nisn', 'nis', 'kompetensi'] };
const IDENT = [['nama', 'Nama'], ['ttl', 'Tempat, tanggal lahir'], ['nisn', 'NISN'], ['nis', 'NIS'], ['kompetensi', 'Kompetensi keahlian'], ['ortu', 'Nama orang tua']];
const sklSetelan = () => Object.assign({}, SKL_DEF, setelan('skl'));
App.views.sklsetting = function (el) {
  const s = sklSetelan();
  el.innerHTML = pageH('Setting SKL & Transkrip Ijazah', 'SKL & Transkrip Ijazah') + `<div class="card"><div class="bd"><div class="note info">Gunakan <code>{sekolah}</code> untuk nama sekolah. Kop sekolah diunggah di menu Data Sekolah.</div><div class="frm">${['teks1', 'teks2', 'teks3', 'teks4'].map((k, i) => `<div class="full"><label>Teks ${i + 1}</label><textarea data-k="${k}" rows="2">${esc(s[k])}</textarea></div>`).join('')}<div><label>Tulisan status lulus</label><input data-k="lulus" value="${esc(s.lulus)}"></div><div><label>Tulisan status tidak lulus</label><input data-k="tidak" value="${esc(s.tidak)}"></div>
  <div class="full"><label>Identitas yang ditampilkan di SKL</label><div class="chk" id="sk-id">${IDENT.map(([k, t]) => `<label><input type="checkbox" data-i="${k}" ${s.identitas.includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</div></div></div>
  <button class="btn p" id="sk-sv" style="margin-top:12px"><i class="fa-solid fa-floppy-disk"></i> Simpan</button></div></div>`;
  $('#sk-sv', el).onclick = async () => { const d = {}; $$('[data-k]', el).forEach(i => d[i.dataset.k] = i.value); d.identitas = $$('#sk-id input:checked', el).map(i => i.dataset.i); if (await simpanSetelan('skl', d)) toast('Setelan SKL tersimpan.', 'ok'); };
};

// ---------------- Proses kenaikan kelas ----------------
App.views.kenaikan = function (el) {
  const per = periodeAktif();
  el.innerHTML = pageH('Proses Kenaikan Kelas', 'Pengaturan') + `<div class="card"><div class="bd"><div class="note">Memindahkan siswa ke rombel tujuan berdasarkan keputusan wali kelas pada periode <b>${esc(per)}</b> (status <i>Naik</i> dengan nama rombel tujuan terisi). Riwayat rombel disimpan agar buku induk dan transkrip tetap utuh. Aman diulang: siswa yang sudah diproses dilewati. Jalankan <b>setelah</b> semua rapor periode ini dicetak.</div><div class="tools"><button class="btn" id="kn-scan">1. Pindai</button><button class="btn p" id="kn-run" disabled>2. Proses Kenaikan</button></div><div id="kn-rep"></div></div></div>`;
  const lap = (r) => { $('#kn-rep', el).innerHTML = `<div class="note ${r.peringatan.length ? '' : 'info'}"><b>${r.dryRun ? 'Hasil pindai' : 'Hasil proses'}:</b> ${r.jumlah} siswa · naik ${r.naik} · tidak naik ${r.tetap} · lulus ${r.lulus}${r.peringatan.length ? '<ul>' + r.peringatan.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>' : ''}</div>`; };
  $('#kn-scan', el).onclick = async () => { const r = await call('kenaikan.proses', { dryRun: true }); if (r) { lap(r); $('#kn-run', el).disabled = !r.jumlah; } };
  $('#kn-run', el).onclick = () => konfirmasi('Proses kenaikan kelas sekarang?', async () => { const r = await call('kenaikan.proses', { dryRun: false }); if (r) { lap(r); toast('Kenaikan kelas diproses.', 'ok'); $('#kn-run', el).disabled = true; await App.muatBoot(true); } }, 'Proses');
};
