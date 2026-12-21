// ============================================================
// views-ext2.js — Kokurikuler, profil lulusan (DPL), skill passport, UKK
// ============================================================
'use strict';
const rombelKelola = () => adaRole('siswa') ? (B().rombel || []) : adaRole('admin', 'kepsek') ? urut(B().rombel || [], r => r.nama) : (me().wali || []).map(id => M.rombel[id]).filter(Boolean);
const tdy = () => new Date().toISOString().slice(0, 10);
const kosongView = (el, judul, crumb, pesan) => { el.innerHTML = pageH(judul, crumb) + `<div class="card"><div class="empty">${pesan}</div></div>`; };
const siswaIds = csvs => String(csvs || '').split(',').filter(Boolean).map(i => M.siswa[i]).filter(Boolean);

// ---------------- Nilai Kokurikuler (koordinator) ----------------
App.views.koku = async function (el, arg) {
  if (!(await ext(['KelompokKoku', 'KegiatanKoku', 'TemaKoku']))) return;
  const kl = X('KelompokKoku').filter(k => adaRole('admin', 'kepsek') || k.koordinator_id === me().ref);
  if (!kl.length) { kosongView(el, 'Nilai Kokurikuler', 'Penilaian', 'Anda belum ditugaskan sebagai koordinator kelompok kokurikuler.'); return; }
  let kid = kl.find(k => k.id === arg) ? arg : kl[0].id, tab = 'nilai', data = { capaian: {}, desk: {} }, kg = '', saver = null;
  el.innerHTML = pageH('Nilai Kokurikuler', 'Penilaian') + `<div class="card"><div class="bd"><div class="tools"><select id="k-k">${kl.map(k => `<option value="${k.id}" ${k.id === kid ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}</select><select id="k-g"></select><span class="saved" id="k-st">Tersimpan ✓</span></div>
  <div class="tabs" id="k-tabs"><button data-t="nilai" class="on">Capaian Dimensi</button><button data-t="desk">Deskripsi Kokurikuler</button></div><div id="k-body"><div class="sk"></div></div></div></div>`;
  const kelompok = () => kl.find(k => k.id === kid), kegs = () => String(kelompok().kegiatan || '').split(',').filter(Boolean).map(i => Xi('KegiatanKoku')[i]).filter(Boolean);
  const gambar = () => {
    const ss = siswaIds(kelompok().anggota), g = Xi('KegiatanKoku')[kg];
    if (tab === 'nilai') {
      if (!g) { $('#k-body', el).innerHTML = '<div class="empty">Kelompok ini belum memiliki kegiatan. Admin dapat menambahkannya di Data Referensi → Kelompok Kokurikuler.</div>'; return; }
      const dims = String(g.dimensi || '').split(',').filter(Boolean), dd = dims.length ? dims : DPL.map(d => d[0]), cap = data.capaian[kg] || {};
      $('#k-body', el).innerHTML = `<p class="crumb"><b>${esc(g.nama)}</b> — tujuan: ${esc(g.tujuan || '-')}</p><div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th>${dd.map(d => `<th>${esc(dplNama(d))}</th>`).join('')}</tr></thead><tbody>${ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td>${dd.map(d => `<td><select class="cell sel" data-d="${d}">${Object.keys(PRED_KOKU).map(v => `<option value="${v}" ${v === ((cap[s.id] || {})[d] || '') ? 'selected' : ''}>${PRED_KOKU[v]}</option>`).join('')}</select></td>`).join('')}</tr>`).join('') || `<tr><td colspan="9" class="empty">Belum ada anggota kelompok.</td></tr>`}</tbody></table></div>`;
    } else {
      $('#k-body', el).innerHTML = `<div class="tools"><button class="btn s" id="k-auto"><i class="fa-solid fa-wand-magic-sparkles"></i> Isi deskripsi otomatis</button></div><div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th><th style="min-width:340px">Deskripsi Capaian Profil Lulusan</th></tr></thead><tbody>${ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td><textarea class="cell" rows="2" data-f="desk">${esc(data.desk[s.id] || '')}</textarea></td></tr>`).join('')}</tbody></table></div>`;
    }
  };
  async function muat() {
    const k = kelompok(); kg = kegs()[0] ? kegs()[0].id : ''; $('#k-g', el).innerHTML = kegs().map(g => `<option value="${g.id}">${esc(g.nama)}</option>`).join('') || '<option value="">(belum ada kegiatan)</option>';
    const r = await call('koku.get', { kelompok_id: k.id }); if (!r) return; data = r;
    saver = AutoSaver(async q => {
      if (tab === 'nilai') return !!(await call('koku.simpan', { kelompok_id: kid, kegiatan_id: kg, perubahan: q }, { diam: true }));
      const p = {}; Object.keys(q).forEach(s => p[s] = q[s].desk); return !!(await call('koku.deskSimpan', { kelompok_id: kid, perubahan: p }, { diam: true }));
    }, $('#k-st', el)); App.saverAktif = saver; gambar();
  }
  await muat();
  $('#k-k', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); kid = e.target.value; await muat(); };
  $('#k-g', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); kg = e.target.value; gambar(); };
  $('#k-tabs', el).onclick = async e => { const b = e.target.closest('[data-t]'); if (!b) return; if (saver.adaTertunda()) await saver.flush(); tab = b.dataset.t; $$('#k-tabs button', el).forEach(x => x.classList.toggle('on', x === b)); gambar(); };
  $('#k-body', el).addEventListener('input', e => {
    const t = e.target, tr = t.closest('tr'); if (!tr) return; const sid = tr.dataset.s;
    if (tab === 'nilai') { const c = (data.capaian[kg] = data.capaian[kg] || {}); c[sid] = Object.assign(c[sid] || {}, { [t.dataset.d]: t.value }); saver.ubah(sid, t.dataset.d, t.value); }
    else { data.desk[sid] = t.value; saver.ubah(sid, 'desk', t.value); }
  });
  $('#k-body', el).addEventListener('click', e => {
    if (!e.target.closest('#k-auto')) return; let n = 0;
    siswaIds(kelompok().anggota).forEach(s => {
      if ((data.desk[s.id] || '').trim()) return;
      const hasil = []; kegs().forEach(g => { const c = (data.capaian[g.id] || {})[s.id] || {}; Object.keys(c).forEach(d => { if (c[d]) hasil.push({ g, d, v: Number(c[d]) }); }); });
      if (!hasil.length) return; hasil.sort((a, b) => b.v - a.v);
      const atas = hasil.filter(h => h.v === hasil[0].v).slice(0, 3), g0 = atas[0].g;
      const teks = `Ananda ${s.nama} berada pada tingkat ${PRED_KOKU[String(hasil[0].v)].toLowerCase()} pada dimensi ${atas.map(h => dplNama(h.d).toLowerCase()).join(', ')} melalui kegiatan ${g0.nama.toLowerCase()}${g0.tujuan ? ', yang bertujuan ' + g0.tujuan : ''}.`;
      data.desk[s.id] = teks; saver.ubah(s.id, 'desk', teks); n++;
    });
    gambar(); toast(n ? n + ' deskripsi diisi.' : 'Tidak ada deskripsi kosong yang dapat dibuat (isi capaian dulu).', n ? 'ok' : '');
  });
};

// ---------------- Dimensi Profil Lulusan per mapel (guru) ----------------
App.views.dpl = async function (el) {
  const ids = adaRole('guru') ? (me().mengajar || []) : [];
  if (!ids.length) { kosongView(el, 'Nilai Profil Lulusan', 'Penilaian', 'Menu ini untuk guru mata pelajaran.'); return; }
  let cur = ids[0], data = { data: {} }, saver = null;
  el.innerHTML = pageH('Nilai Dimensi Profil Lulusan', 'Penilaian') + `<div class="card"><div class="bd"><div class="note info">Pilih hanya dimensi yang Anda kuatkan selama satu semester, lalu tandai tiap siswa: <b>Optimal</b> (sudah dicapai optimal) atau <b>Perlu penguatan</b>. Hasilnya menjadi bahan wali kelas menyusun deskripsi sikap.</div>
  <div class="tools"><select id="d-p">${ids.map(id => `<option value="${id}">${esc(namaPemb(M.pemb[id]))}</option>`).join('')}</select><span class="saved" id="d-st">Tersimpan ✓</span></div><div class="chk" id="d-t"></div><div id="d-b" style="margin-top:10px"></div></div></div>`;
  const dt = () => data.data || {};
  const gambar = () => {
    const tg = dt()._t || [], ss = siswaRombel(M.pemb[cur].rombel_id);
    $('#d-t', el).innerHTML = DPL.map(([k, n]) => `<label><input type="checkbox" data-t="${k}" ${tg.includes(k) ? 'checked' : ''}> ${esc(n)}</label>`).join('');
    $('#d-b', el).innerHTML = tg.length ? `<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th>${tg.map(k => `<th>${esc(dplNama(k))}</th>`).join('')}</tr></thead><tbody>${ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td>${tg.map(k => `<td><select class="cell sel" data-d="${k}">${[['', '—'], ['2', 'Optimal'], ['1', 'Perlu penguatan']].map(([v, t]) => `<option value="${v}" ${v === ((dt()[s.id] || {})[k] || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Centang dimensi yang akan dinilai.</div>';
  };
  async function muat() { const r = await call('dpl.get', { pembelajaran_id: cur }); if (!r) return; data = r; saver = AutoSaver(async q => !!(await call('dpl.simpan', { pembelajaran_id: cur, perubahan: q }, { diam: true })), $('#d-st', el)); App.saverAktif = saver; gambar(); }
  await muat();
  $('#d-p', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); cur = e.target.value; await muat(); };
  $('#d-t', el).onchange = async () => { const tg = $$('#d-t input:checked', el).map(i => i.dataset.t); data.data._t = tg; await call('dpl.simpan', { pembelajaran_id: cur, target: tg, perubahan: {} }, { diam: true }); gambar(); };
  $('#d-b', el).addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr) return; const sid = tr.dataset.s; data.data[sid] = Object.assign(data.data[sid] || {}, { [t.dataset.d]: t.value }); saver.ubah(sid, t.dataset.d, t.value); });
};
App.views.dplrekap = async function (el) {
  const rl = rombelKelola(); if (!rl.length) { kosongView(el, 'Rekap Profil Lulusan', 'Wali Kelas', 'Menu ini untuk wali kelas.'); return; }
  let rid = rl[0].id;
  el.innerHTML = pageH('Rekap Dimensi Profil Lulusan', 'Wali Kelas') + `<div class="card"><div class="bd"><div class="note info">Rekap penilaian guru mapel: <b>optimal / perlu penguatan</b> per dimensi. Gunakan sebagai bahan deskripsi sikap di rapor.</div><div class="tools"><select id="r-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select></div><div id="r-b"><div class="sk"></div></div></div></div>`;
  const muat = async () => { const r = await call('dpl.rekap', { rombel_id: rid }); if (!r) return; const ss = siswaRombel(rid);
    $('#r-b', el).innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>No</th><th>Nama</th>${DPL.map(d => `<th>${esc(d[1])}</th>`).join('')}</tr></thead><tbody>${ss.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.nama)}</td>${DPL.map(([k]) => { const x = (r.rekap[s.id] || {})[k]; return `<td>${x ? `<span class="badge b-ok">${x.o}</span> / <span class="badge b-warn">${x.p}</span>` : '-'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; };
  await muat(); $('#r-r', el).onchange = e => { rid = e.target.value; muat(); };
};

// ---------------- Skill Passport ----------------
App.views.passport = async function (el) {
  if (!(await ext(['Skkni', 'Dudi']))) return;
  const rl = rombelKelola().filter(() => adaRole('admin') || adaRole('guru')); const sk = urut(X('Skkni'), s => s.kode);
  if (!rl.length || !sk.length) { kosongView(el, 'Input Skill Passport', 'Nilai Skill Passport', !rl.length ? 'Menu ini untuk admin dan wali kelas.' : 'Belum ada data SKKNI. Admin mengisinya di Ref. Skill Passport & UKK.'); return; }
  let rid = rl[0].id, sid = sk[0].id, data = {}, saver = null;
  el.innerHTML = pageH('Input Skill Passport', 'Nilai Skill Passport') + `<div class="card"><div class="bd"><div class="tools"><select id="p-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><select id="p-s">${sk.map(s => `<option value="${s.id}">${esc(s.kode + ' — ' + s.judul)}</option>`).join('')}</select><span class="saved" id="p-st">Tersimpan ✓</span></div><div class="chk" id="p-k"></div><div id="p-b" style="margin-top:10px"></div></div></div>`;
  const gambar = () => {
    const k = jsonArr(Xi('Skkni')[sid].kuk), pil = data._k || [], ss = siswaRombel(rid);
    $('#p-k', el).innerHTML = k.map((t, i) => `<label><input type="checkbox" data-i="${i}" ${pil.includes(i) ? 'checked' : ''}> ${i + 1}. ${esc(t)}</label>`).join('') || '<small>SKKNI ini belum memiliki kriteria unjuk kerja.</small>';
    const op = v => [['', '—'], ['K', 'Kompeten'], ['BK', 'Belum Kompeten']].map(([a, b]) => `<option value="${a}" ${a === (v || '') ? 'selected' : ''}>${b}</option>`).join('');
    $('#p-b', el).innerHTML = pil.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th rowspan="2">Nama Siswa</th>${pil.map(i => `<th colspan="2">KUK ${i + 1}</th>`).join('')}</tr><tr>${pil.map(() => '<th>Diri</th><th>Guru</th>').join('')}</tr></thead><tbody>${ss.map(s => `<tr data-s="${s.id}"><td>${esc(s.nama)}</td>${pil.map(i => { const x = ((data[s.id] || {})[i]) || {}; return `<td><select class="cell sel" data-i="${i}" data-f="d">${op(x.d)}</select></td><td><select class="cell sel" data-i="${i}" data-f="g">${op(x.g)}</select></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Centang kriteria unjuk kerja yang akan dinilai.</div>';
  };
  async function muat() { const r = await call('sp.get', { rombel_id: rid, skkni_id: sid }); if (!r) return; data = r.data || {}; saver = AutoSaver(async q => { const p = {}; Object.keys(q).forEach(k => { const [s, i, f] = k.split('|'); p[s] = p[s] || {}; p[s][i] = Object.assign(p[s][i] || {}, { [f]: q[k].v }); }); return !!(await call('sp.simpan', { rombel_id: rid, skkni_id: sid, perubahan: p }, { diam: true })); }, $('#p-st', el)); App.saverAktif = saver; gambar(); }
  await muat();
  $('#p-r', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); rid = e.target.value; await muat(); };
  $('#p-s', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); sid = e.target.value; await muat(); };
  $('#p-k', el).onchange = async () => { data._k = $$('#p-k input:checked', el).map(i => Number(i.dataset.i)); await call('sp.simpan', { rombel_id: rid, skkni_id: sid, kuk: data._k, perubahan: {} }, { diam: true }); gambar(); };
  $('#p-b', el).addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr) return; const s = tr.dataset.s, i = t.dataset.i; data[s] = data[s] || {}; data[s][i] = Object.assign(data[s][i] || {}, { [t.dataset.f]: t.value }); saver.ubah(s + '|' + i + '|' + t.dataset.f, 'v', t.value); });
};
function passportHtml(sw, rid, all, op) {
  const sk = Xi('Skkni'), rb = M.rombel[rid] || {};
  const blok = Object.keys(all).map(skid => { const s = sk[skid]; if (!s) return ''; const d = all[skid], kuk = jsonArr(s.kuk), pil = d._k || [], x = d[sw.id] || {};
    return `<table><thead><tr><th colspan="4" style="text-align:left">${esc(s.kode)} — ${esc(s.judul)}</th></tr><tr><th class="c" width="6%">No</th><th>Kriteria Unjuk Kerja</th><th class="c" width="14%">Penilaian Diri</th><th class="c" width="14%">Penilaian Guru</th></tr></thead><tbody>${pil.map((i, n) => `<tr><td class="c">${n + 1}</td><td>${esc(kuk[i])}</td><td class="c">${esc(((x[i] || {}).d) || '')}</td><td class="c">${esc(((x[i] || {}).g) || '')}</td></tr>`).join('')}</tbody></table>`; }).join('');
  return `<div class="paper">${kopHtml(B().sekolah || {})}<h2>SKILL PASSPORT</h2><table class="id"><tr><td width="22%">Nama</td><td width="3%">:</td><td><b>${esc(sw.nama)}</b></td></tr><tr><td>NISN</td><td>:</td><td>${esc(sw.nisn)}</td></tr><tr><td>Kelas</td><td>:</td><td>${esc(rb.nama)} — ${esc(rb.jurusan)}</td></tr></table>${blok || '<p>Belum ada data skill passport.</p>'}${ttdBlok(rid, op)}<!--PG--></div>`;
}

// ---------------- UKK ----------------
const ukkNilaiAkhir = (u, n) => { const v = Object.keys(u || {}).filter(k => k < n).map(k => num(u[k])).filter(x => x != null); const v2 = Array.from({ length: n }, (_, i) => num((u || {})[i])).filter(x => x != null); return v2.length ? v2.reduce((a, b) => a + b, 0) / v2.length : null; };
App.views.ukk = async function (el) {
  if (!(await ext(['PaketUkk', 'Asesor']))) return;
  const rl = rombelKelola().filter(() => adaRole('admin') || adaRole('guru'));
  if (!rl.length) { kosongView(el, 'Input Nilai UKK', 'Nilai UKK', 'Menu ini untuk admin dan wali kelas.'); return; }
  let rid = rl[0].id, data = { meta: {}, siswa: {} }, saver = null; const min = () => Number(setelan('ukk').min) || 70;
  el.innerHTML = pageH('Input Nilai UKK', 'Nilai UKK') + `<div class="card"><div class="bd"><div class="tools"><select id="u-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><span class="saved" id="u-st">Tersimpan ✓</span></div><div class="frm" id="u-m"></div><button class="btn p" id="u-sm" style="margin:10px 0">Simpan Data Ujian</button><div id="u-b"></div></div></div>`;
  const paket = () => Xi('PaketUkk')[data.meta.paket_id], units = () => paket() ? jsonArr(paket().unit) : [];
  const gambarMeta = () => { const m = data.meta || {}; $('#u-m', el).innerHTML = `<div><label>Paket kompetensi</label><select id="m-p">${sel(X('PaketUkk').map(p => [p.id, p.nama]), m.paket_id)}</select></div><div><label>Penguji eksternal</label><select id="m-e">${sel(X('Asesor').map(a => [a.id, a.nama]), m.penguji_id)}</select></div><div><label>Tempat terbit sertifikat</label><input id="m-t" value="${esc(m.tempat || '')}"></div><div><label>Tanggal sertifikat</label><input id="m-d" type="date" value="${esc(m.tanggal || '')}"></div><div><label>Masa berlaku</label><input id="m-b" value="${esc(m.berlaku || '')}" placeholder="mis. 3 (tiga) tahun"></div>`; };
  const gambar = () => { const un = units(), ss = siswaRombel(rid);
    $('#u-b', el).innerHTML = un.length ? `<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th>${un.map(u => `<th title="${esc(u.nama)}">${esc(u.kode || u.nama)}</th>`).join('')}<th>Nilai Akhir</th><th>Status</th></tr></thead><tbody>${ss.map((s, i) => { const u = (data.siswa[s.id] || {}).u || {}, a = ukkNilaiAkhir(u, un.length); return `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td>${un.map((_, k) => `<td><input class="cell num" data-k="${k}" inputmode="decimal" value="${esc(u[k] || '')}"></td>`).join('')}<td class="na"><b>${a == null ? '-' : fmt(a)}</b></td><td class="st">${a == null ? '-' : a >= min() ? '<span class="badge b-ok">Kompeten</span>' : '<span class="badge b-bad">Belum Kompeten</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="note">Pilih paket kompetensi lalu klik <b>Simpan Data Ujian</b> untuk menampilkan unit kompetensi.</div>'; };
  async function muat() { const r = await call('ukk.get', { rombel_id: rid }); if (!r) return; data = r; data.meta = r.meta || {}; saver = AutoSaver(async q => { const p = {}; Object.keys(q).forEach(k => { const [s, i] = k.split('|'); p[s] = p[s] || { u: {} }; p[s].u[i] = q[k].v; }); return !!(await call('ukk.simpan', { rombel_id: rid, perubahan: p }, { diam: true })); }, $('#u-st', el)); App.saverAktif = saver; gambarMeta(); gambar(); }
  await muat();
  $('#u-r', el).onchange = async e => { if (saver.adaTertunda()) await saver.flush(); rid = e.target.value; await muat(); };
  $('#u-sm', el).onclick = async () => { const meta = { paket_id: $('#m-p', el).value, penguji_id: $('#m-e', el).value, tempat: $('#m-t', el).value, tanggal: $('#m-d', el).value, berlaku: $('#m-b', el).value }; const r = await call('ukk.simpan', { rombel_id: rid, meta, perubahan: {} }); if (r) { data.meta = meta; toast('Data ujian tersimpan.', 'ok'); gambar(); } };
  $('#u-b', el).addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr || t.dataset.k === undefined) return; const s = tr.dataset.s; data.siswa[s] = data.siswa[s] || { u: {} }; data.siswa[s].u = data.siswa[s].u || {}; data.siswa[s].u[t.dataset.k] = t.value; saver.ubah(s + '|' + t.dataset.k, 'v', t.value);
    const a = ukkNilaiAkhir(data.siswa[s].u, units().length); $('.na', tr).innerHTML = `<b>${a == null ? '-' : fmt(a)}</b>`; $('.st', tr).innerHTML = a == null ? '-' : a >= min() ? '<span class="badge b-ok">Kompeten</span>' : '<span class="badge b-bad">Belum Kompeten</span>'; });
};
function sertifikatUkk(sw, rid, d, op) {
  const s = B().sekolah || {}, rb = M.rombel[rid] || {}, m = d.meta || {}, pk = Xi('PaketUkk')[m.paket_id] || {}, un = jsonArr(pk.unit), u = ((d.siswa || {})[sw.id] || {}).u || {}, a = ukkNilaiAkhir(u, un.length), ps = Xi('Asesor')[m.penguji_id] || {}, min = Number(setelan('ukk').min) || 70;
  return `<div class="paper cert">${kopHtml(s)}<h1>SERTIFIKAT UJI KOMPETENSI KEAHLIAN</h1><p style="text-align:center">diberikan kepada</p><h2 style="font-size:20px">${esc(sw.nama)}</h2><p style="text-align:center">NISN ${esc(sw.nisn)} — ${esc(rb.nama)}<br>Kompetensi Keahlian: ${esc(pk.kompetensi || rb.jurusan || '')}</p><p style="text-align:center">telah mengikuti UKK Paket <b>${esc(pk.nama || '')}</b> dengan hasil <b>${a == null ? '-' : fmt(a)}</b> — <b>${a == null ? '-' : a >= min ? 'KOMPETEN' : 'BELUM KOMPETEN'}</b></p>
  <table><thead><tr><th class="c" width="8%">No</th><th>Unit Kompetensi</th><th class="c" width="14%">Nilai</th></tr></thead><tbody>${un.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc((x.kode ? x.kode + ' — ' : '') + x.nama)}</td><td class="c">${esc(u[i] || '')}</td></tr>`).join('')}</tbody></table>
  <p>Masa berlaku: ${esc(m.berlaku || '-')}</p><div class="ttd"><div>Penguji Eksternal<div class="gap"></div><b><u>${esc(ps.nama || '')}</u></b><br>${esc(ps.instansi || '')}</div><div></div><div>${esc(m.tempat || s.kota || '')}, ${esc(tglIndo(m.tanggal))}<br>Kepala Sekolah${op && op.ttd && gbSekolah('ttd') ? `<div class="sig"><img src="${gbSekolah('ttd')}" alt=""></div>` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b></div></div><!--PG--></div>`;
}
