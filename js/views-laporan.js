// ============================================================
// views-laporan.js — Status penilaian, grafik perkembangan, rapor, leger, buku induk, nilai siswa
// ============================================================
'use strict';
let _charts = [];
function gambarChart(canvas, cfg) { if (!canvas) return; if (!window.Chart) { canvas.parentNode.innerHTML = '<div class="empty">Pustaka grafik belum termuat.</div>'; return; } const c = new Chart(canvas, cfg); _charts.push(c); return c; }
function bersihChart() { _charts.forEach(c => { try { c.destroy(); } catch (e) { } }); _charts = []; }
const WARNA = ['#1c5bd6', '#e8890c', '#1f9d62', '#8e5bd9', '#e0407a', '#00a0b0', '#c9a400', '#6b7280'];
const lap = async (rid, semua) => call('laporan.data', { rombel_id: rid, semua: !!semua });
const rombelBoleh = (untukRapor) => {
  const m = me(); if (adaRole('admin', 'kepsek')) return urut(B().rombel || [], r => r.nama);
  if (m.role === 'siswa') return B().rombel || [];
  const w = (m.wali || []).map(id => M.rombel[id]).filter(Boolean); if (untukRapor) return w;
  const ids = {}; w.forEach(r => ids[r.id] = r); (m.mengajar || []).forEach(id => { const p = M.pemb[id]; if (p && M.rombel[p.rombel_id]) ids[p.rombel_id] = M.rombel[p.rombel_id]; });
  return urut(Object.values(ids), r => r.nama);
};

// ---------------- Status penilaian ----------------
App.views.status = async function (el) {
  bersihChart(); const per = (B().periode || {}).dipakai;
  el.innerHTML = pageH('Cek Status Penilaian', 'Periode ' + per) + `<div class="card"><div class="bd"><div id="dt"><div class="sk"></div><div class="sk"></div></div></div></div><div class="grid g2"><div class="card"><div class="hd">Rata-rata Nilai per Mata Pelajaran</div><div class="bd"><div class="chartbox"><canvas id="c1"></canvas></div></div></div><div class="card"><div class="hd">Kelengkapan Nilai per Rombel (%)</div><div class="bd"><div class="chartbox"><canvas id="c2"></canvas></div></div></div></div>`;
  const r = await call('laporan.status', {}); if (!r) return;
  const sm = idx(r.pembelajaran, 'pembelajaran_id'), tp = new Set(r.tp);
  const dasar = adaRole('admin', 'kepsek') ? (B().pembelajaran || []) : (B().pembelajaran || []).filter(p => sm[p.id] || (me().mengajar || []).includes(p.id) || (me().wali || []).includes(p.rombel_id));
  const baris = dasar.map(p => { const s = sm[p.id] || {}, tot = siswaRombel(p.rombel_id).length, ter = Number(s.terisi || 0);
    return { p, rombel: (M.rombel[p.rombel_id] || {}).nama || '', mapel: (M.mapel[p.mapel_id] || {}).nama || '', guru: (M.guru[p.guru_id] || {}).nama || '-', tot, ter, pct: tot ? Math.round(100 * ter / tot) : 0, rata: num(s.rata), min: num(s.min), max: num(s.max), tuntas: ter ? Math.round(100 * Number(s.tuntas || 0) / ter) : null, upd: (s.updated || '').replace('T', ' ').slice(0, 16), tp: tp.has(p.id) }; });
  DT($('#dt', el), { nama: 'Status_Penilaian', judul: 'Status Penilaian ' + per, size: 10, rows: () => baris,
    cols: [{ t: 'Rombel', k: 'rombel' }, { t: 'Mata Pelajaran', k: 'mapel' }, { t: 'Guru', k: 'guru' }, { t: 'Terisi', v: b => b.ter + '/' + b.tot, h: b => `<div class="bar ${b.pct >= 100 ? '' : b.pct > 0 ? 'w' : 'r'}"><i style="width:${b.pct}%"></i><span>${b.ter}/${b.tot}</span></div>` },
      { t: 'Rata-rata', v: b => fmt(b.rata) }, { t: 'Min', v: b => fmt(b.min, 0) }, { t: 'Maks', v: b => fmt(b.max, 0) }, { t: 'Tuntas', v: b => b.tuntas == null ? '-' : b.tuntas + '%' }, { t: 'TP', v: b => b.tp ? 'Ada' : 'Belum' }, { t: 'Update', k: 'upd' }] });
  const pm = {}; baris.forEach(b => { if (b.rata != null) { pm[b.mapel] = pm[b.mapel] || []; pm[b.mapel].push(b.rata); } });
  const ml = Object.keys(pm);
  gambarChart($('#c1', el), { type: 'bar', data: { labels: ml, datasets: [{ label: 'Rata-rata', data: ml.map(k => Math.round(10 * pm[k].reduce((a, b) => a + b, 0) / pm[k].length) / 10), backgroundColor: '#1c5bd6' }] }, options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { display: false } } } });
  const pr = {}; baris.forEach(b => { pr[b.rombel] = pr[b.rombel] || { t: 0, o: 0 }; pr[b.rombel].t += b.tot; pr[b.rombel].o += b.ter; });
  const rl = Object.keys(pr);
  gambarChart($('#c2', el), { type: 'bar', data: { labels: rl, datasets: [{ label: '% terisi', data: rl.map(k => pr[k].t ? Math.round(100 * pr[k].o / pr[k].t) : 0), backgroundColor: '#1f9d62' }] }, options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { display: false } } } });
};

// ---------------- Perkembangan nilai (grafik + deskripsi) ----------------
App.views.perkembangan = async function (el) {
  bersihChart(); const rl = adaRole('siswa') ? (B().rombel || []) : rombelBoleh(false);
  if (!rl.length) { el.innerHTML = pageH('Perkembangan Nilai', 'Laporan') + '<div class="card"><div class="empty">Tidak ada rombel.</div></div>'; return; }
  el.innerHTML = pageH('Perkembangan Nilai', 'Laporan') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>'; await ext(['KelompokMapel', 'MappingMapel', 'GroupMapel']);
  let rid = rl[0].id, R = null;
  el.innerHTML = pageH('Perkembangan Nilai', 'Laporan') + `<div class="card"><div class="bd"><div class="tools"><select id="p-r">${opsiRombel(rl, rid)}</select>${adaRole('siswa') ? '' : '<select id="p-s"></select>'}<button class="btn s" id="p-d">Perkembangan deskripsi</button></div><div class="chartbox"><canvas id="c"></canvas></div><div id="p-t" style="margin-top:14px"></div><div id="p-desk" style="margin-top:14px"></div></div></div>`;
  const sSel = $('#p-s', el), sid = () => adaRole('siswa') ? (B().siswa[0] || {}).id : sSel.value;
  async function ambil() {   // wali/staf/siswa: riwayat lintas rombel; guru mapel: hanya rombel yang diajar
    const boleh = adaRole('admin', 'kepsek', 'siswa') || (me().wali || []).includes(rid);
    if (boleh) return await call('laporan.riwayat', { rombel_id: rid });
    const L = await lap(rid, true); if (!L) return null; const out = { periodes: L.periodes, siswa: {} };
    siswaRombel(rid).forEach(s => { out.siswa[s.id] = { nilai: {} }; L.periodes.forEach(p => { out.siswa[s.id].nilai[p] = {}; pembRombel(rid).forEach(pb => { const x = ((L.nilai[p + '|' + pb.id] || {})[s.id] || {}).n; if (x !== undefined && x !== '') out.siswa[s.id].nilai[p][pb.mapel_id] = x; }); }); });
    return out;
  }
  async function muat() { if (sSel) sSel.innerHTML = siswaRombel(rid).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); $('#p-desk', el).innerHTML = ''; R = await ambil(); if (R) gambar(); }
  function gambar() {
    bersihChart(); const id = sid(), o = (R.siswa || {})[id]; if (!o) { $('#p-t', el).innerHTML = '<div class="empty">Tidak ada data.</div>'; return; }
    const tk = (M.rombel[rid] || {}).tingkat, mids = []; R.periodes.forEach(p => Object.keys(o.nilai[p] || {}).forEach(m => { const a = grupAkhir(m); if (!mids.includes(a)) mids.push(a); }));
    const lst = rapiMapel(mids.map(m => ({ m, i: infoMapel(m, tk, 'rapor') })), x => x.i);
    const ds = lst.map((x, i) => ({ label: x.i.nama, data: R.periodes.map(p => { const k = Object.keys(o.nilai[p] || {}).filter(m => grupAkhir(m) === x.m)[0], v = k ? num(o.nilai[p][k]) : null; return v; }), borderColor: WARNA[i % WARNA.length], backgroundColor: WARNA[i % WARNA.length], spanGaps: true, tension: .25 }));
    const rata = R.periodes.map((pr, j) => { const v = ds.map(d => d.data[j]).filter(x => x != null); return v.length ? Math.round(10 * v.reduce((a, b) => a + b, 0) / v.length) / 10 : null; });
    ds.push({ label: 'Rata-rata', data: rata, borderColor: '#000', borderDash: [6, 4], backgroundColor: '#000', spanGaps: true });
    gambarChart($('#c', el), { type: 'line', data: { labels: R.periodes, datasets: ds }, options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } } } });
    $('#p-t', el).innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th>${R.periodes.map(p => `<th>${esc(p)}</th>`).join('')}</tr></thead><tbody>${ds.map(d => `<tr><td>${esc(d.label)}</td>${d.data.map(v => `<td>${v == null ? '-' : fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  $('#p-d', el).onclick = async () => {
    const id = sid(); const D = await call('laporan.riwayat', { rombel_id: rid, siswa_id: id, deskripsi: true }); if (!D) { return; } const o = D.siswa[id]; if (!o) { toast('Tidak ada data.', 'err'); return; }
    const tk = (M.rombel[rid] || {}).tingkat, mids = []; D.periodes.forEach(p => Object.keys(o.desk[p] || {}).forEach(m => { if (!mids.includes(m)) mids.push(m); }));
    $('#p-desk', el).innerHTML = `<h3 style="margin:0 0 6px">Perkembangan Deskripsi Ketercapaian</h3><div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th>${D.periodes.map(p => `<th>${esc(p)}</th>`).join('')}</tr></thead><tbody>${mids.map(m => `<tr><td>${esc(infoMapel(m, tk, 'rapor').nama)}</td>${D.periodes.map(p => `<td>${esc((o.desk[p] || {})[m] || '')}</td>`).join('')}</tr>`).join('') || '<tr><td class="empty">Belum ada deskripsi.</td></tr>'}</tbody></table></div>`;
  };
  $('#p-r', el).onchange = e => { rid = e.target.value; muat(); }; if (sSel) sSel.onchange = () => R && gambar(); await muat();
};

// ---------------- Cetak: rapor, pelengkap, leger, buku induk, transkrip ----------------
function infoMapel(mid, tingkat, untuk) {
  const m = M.mapel[mid] || {}, mp = X('MappingMapel').find(x => x.untuk === untuk && x.tingkat === tingkat && x.mapel_id === mid), kel = Xi('KelompokMapel');
  const kid = mp && mp.kelompok_id, k = kid && kel[kid];
  return { nama: (mp && mp.nama_lokal) || m.nama || '?', kelompok: k ? k.nama : (mp ? '' : (m.kelompok || '')), kUrut: k ? (Number(k.urut) || 999) : 999, urut: mp && mp.urut !== '' && mp.urut !== undefined ? Number(mp.urut) : (Number(m.urutan) || 999), ringkas: m.ringkas || m.nama || '?' };
}
const grupAkhir = mid => { const g = X('GroupMapel').find(x => String(x.asal || '').split(',').includes(mid)); return g ? g.akhir_id : mid; };
const rapiMapel = (arr, ft) => arr.sort((a, b) => (ft(a).kUrut - ft(b).kUrut) || (ft(a).urut - ft(b).urut) || ft(a).nama.localeCompare(ft(b).nama));
const pembRombel = rid => { const tk = (M.rombel[rid] || {}).tingkat; return rapiMapel((B().pembelajaran || []).filter(p => p.rombel_id === rid), p => infoMapel(p.mapel_id, tk, 'rapor')); };
const opsiRombel = (l, v) => l.map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(r.nama)}</option>`).join('');
function kopHtml(s, polos) {
  if (gbSekolah('kop')) return `<div class="kop penuh"><img src="${gbSekolah('kop')}" alt=""></div>`;
  return `<div class="kop" style="overflow:hidden">${gbSekolah('logo') ? `<img src="${gbSekolah('logo')}" style="float:left;max-height:70px" alt="">` : ''}${gbSekolah('logo_pemda') && !polos ? `<img src="${gbSekolah('logo_pemda')}" style="float:right;max-height:70px" alt="">` : ''}<b style="font-size:16px">${esc((s.nama || '').toUpperCase())}</b><br>${esc(s.alamat || '')}${s.npsn ? '<br>NPSN: ' + esc(s.npsn) : ''}</div>`;
}
function ttdBlok(rid, op) {
  const s = B().sekolah || {}, rp = (setelan('rapor') || {})[periodeAktif()] || {}, rb = M.rombel[rid] || {}, wali = M.guru[rb.wali_id] || {}; op = Object.assign({}, OPSI_DEF, op || {});
  const gKs = op.ttd && gbSekolah('ttd') ? `<div class="sig"><img src="${gbSekolah('ttd')}" alt=""></div>` : '<div class="gap"></div>', gW = op.ttd && S.img['guru:' + rb.wali_id] ? `<div class="sig"><img src="${S.img['guru:' + rb.wali_id]}" alt=""></div>` : '<div class="gap"></div>';
  const ortu = '<div>Orang Tua/Wali<div class="gap"></div>( ................ )</div>', w = `<div>Wali Kelas${gW}${op.namaWali ? `<b><u>${esc(wali.nama || '')}</u></b>` : '( ................ )'}</div>`;
  const ks = `<div>${esc(rp.tempat || s.kota || '')}, ${esc(tglIndo(rp.tanggal || s.tanggal_rapor))}<br>${esc(rp.tulis_ks || 'Kepala Sekolah')}${gKs}<b><u>${esc(s.kepsek || '')}</u></b><br>${esc(rp.nip || 'NIP')}. ${esc(s.nip_kepsek || '')}</div>`;
  return `<div class="ttd">${op.posKs === 'tengah' ? ortu + ks + w : ortu + w + ks}</div>`;
}
function raporHtml(sw, L, rid, op) {
  const s = B().sekolah || {}, per = periodeAktif(), rb = M.rombel[rid] || {}, w = (L.wali[per + '|' + rid] || {})[sw.id] || {};
  const pp = pembRombel(rid); let no = 0, grup = null;
  const baris = pp.map(p => { const im = infoMapel(p.mapel_id, rb.tingkat, 'rapor'), x = (L.nilai[per + '|' + p.id] || {})[sw.id] || {}; let g = '';
    if (im.kelompok !== grup) { grup = im.kelompok; g = grup ? `<tr class="grp"><td colspan="5">${esc(grup)}</td></tr>` : ''; }
    return g + `<tr><td class="c">${++no}</td><td>${esc(im.nama)}</td><td class="c">${esc(x.n || '')}</td><td class="c">${esc(x.s || '')}</td><td>${esc(x.d || '')}</td></tr>`; }).join('');
  const eks = (B().ekskul || []).map(e => { const x = ((L.ekskul[per + '|' + e.id] || {})[sw.id]) || {}; return x.p ? `<tr><td>${esc(e.nama)}</td><td class="c">${esc(x.p)}</td><td>${esc(x.k || '')}</td></tr>` : ''; }).join('');
  const kk = ((L.koku || {})[sw.id] || []).map(k => `<tr><td width="26%">${esc(k.kelompok)}</td><td>${esc(k.desk)}</td></tr>`).join('');
  return `<div class="paper">${kopHtml(s)}<h2>LAPORAN HASIL BELAJAR (RAPOR)</h2>
  <table class="id rapor">
  <tr><td class="lb">Nama Peserta Didik</td><td class="cl">:</td><td class="nm"${sw.nama.length > 46 ? ' style="font-size:10px"' : sw.nama.length > 36 ? ' style="font-size:11px"' : ''}><b>${esc(sw.nama)}</b></td><td class="sp"></td><td class="lb">Kompetensi Keahlian</td><td class="cl">:</td><td>${esc(rb.jurusan)}</td></tr>
  <tr><td class="lb">NISN / NIS</td><td class="cl">:</td><td>${esc(sw.nisn)} / ${esc(sw.nis)}</td><td class="sp"></td><td class="lb">Kelas</td><td class="cl">:</td><td class="nw">${esc(rb.nama)}</td></tr>
  <tr><td class="lb">Sekolah</td><td class="cl">:</td><td>${esc(s.nama)}</td><td class="sp"></td><td class="lb">Periode</td><td class="cl">:</td><td class="nw">${esc(per)}</td></tr></table>
  <table><thead><tr><th class="c" width="5%">No</th><th width="26%">Mata Pelajaran</th><th class="c" width="9%">Nilai</th><th class="c" width="9%">Sikap</th><th>Capaian Kompetensi</th></tr></thead><tbody>${baris || '<tr><td colspan="5" class="c">Belum ada nilai</td></tr>'}</tbody></table>
  ${kk ? `<table><thead><tr><th colspan="2">Kokurikuler</th></tr></thead><tbody>${kk}</tbody></table>` : ''}
  ${eks ? `<table><thead><tr><th>Ekstrakurikuler</th><th class="c" width="12%">Predikat</th><th>Keterangan</th></tr></thead><tbody>${eks}</tbody></table>` : ''}
  <table style="width:45%"><thead><tr><th colspan="2">Ketidakhadiran</th></tr></thead><tbody><tr><td>Sakit</td><td class="c">${esc(w.s || '0')} hari</td></tr><tr><td>Izin</td><td class="c">${esc(w.i || '0')} hari</td></tr><tr><td>Tanpa keterangan</td><td class="c">${esc(w.a || '0')} hari</td></tr></tbody></table>
  <table><thead><tr><th>Catatan Wali Kelas</th></tr></thead><tbody><tr><td style="height:40px">${esc(w.cat || '')}</td></tr></tbody></table>
  ${w.k ? `<table><tbody><tr><td><b>Keputusan:</b> ${esc(w.k)} ${esc(w.kk || '')}</td></tr></tbody></table>` : ''}${ttdBlok(rid, op)}<!--PG--></div>`;
}
function pelengkapHtml(sw, rid, op) {
  const s = B().sekolah || {}, rb = M.rombel[rid] || {}, tr = (k, v) => `<tr><td width="34%">${k}</td><td width="3%">:</td><td>${esc(v || '')}</td></tr>`;
  const cover = `<div class="paper"><div class="cover">${gbSekolah('logo_pemda') ? `<img src="${gbSekolah('logo_pemda')}" alt=""> ` : ''}${gbSekolah('logo') ? `<img src="${gbSekolah('logo')}" alt="">` : ''}<h1>LAPORAN HASIL BELAJAR<br>PESERTA DIDIK</h1><p>SEKOLAH MENENGAH KEJURUAN</p><div class="nm">${esc(sw.nama)}</div><p>NISN / NIS<br><b>${esc(sw.nisn)} / ${esc(sw.nis)}</b></p><h2 style="margin-top:30mm">${esc((s.nama || '').toUpperCase())}</h2><p>${esc(s.alamat || '')}</p></div><!--PG--></div>`;
  const ident = `<div class="paper"><h2>IDENTITAS SEKOLAH</h2><table class="id">${tr('Nama Sekolah', s.nama)}${tr('NPSN', s.npsn)}${tr('Alamat', s.alamat)}${tr('Kota / Kabupaten', s.kota)}${tr('Kepala Sekolah', s.kepsek)}</table><h2 style="margin-top:14px">IDENTITAS PESERTA DIDIK</h2><div class="foto">${imgTag('siswa:' + sw.id) || 'Foto 3×4'}</div><table class="id">${tr('Nama Lengkap', sw.nama)}${tr('NISN / NIS', sw.nisn + ' / ' + sw.nis)}${tr('Tempat, Tanggal Lahir', [sw.tempat_lahir, tglIndo(sw.tanggal_lahir)].filter(Boolean).join(', '))}${tr('Jenis Kelamin', jkTxt(sw.jk))}${tr('Agama', sw.agama)}${tr('Kelas', rb.nama)}${tr('Kompetensi Keahlian', rb.jurusan)}${tr('Nama Ayah', sw.nama_ayah)}${tr('Nama Ibu', sw.nama_ibu)}${tr('Alamat', sw.alamat)}</table>${ttdBlok(rid, op)}<!--PG--></div>`;
  return cover + ident;
}
function legerData(rid, L) {
  const per = periodeAktif(), pp = pembRombel(rid), ss = siswaRombel(rid);
  const baris = ss.map(sw => { const v = pp.map(p => num(((L.nilai[per + '|' + p.id] || {})[sw.id] || {}).n)), isi = v.filter(x => x != null), jml = isi.reduce((a, b) => a + b, 0); return { sw, v, jml, rata: isi.length ? jml / isi.length : null }; });
  const urutan = baris.filter(b => b.rata != null).sort((a, b) => b.jml - a.jml); baris.forEach(b => b.rank = b.rata == null ? '' : urutan.indexOf(b) + 1);
  return { pp, baris };
}
function legerHtml(rid, L) {
  const s = B().sekolah || {}, per = periodeAktif(), { pp, baris } = legerData(rid, L), tk = (M.rombel[rid] || {}).tingkat;
  return `<div class="paper land">${kopHtml(s)}<h2>LEGER NILAI — ${esc((M.rombel[rid] || {}).nama)} — ${esc(per)}</h2><table><thead><tr><th>No</th><th>Nama</th>${pp.map(p => `<th class="c">${esc(infoMapel(p.mapel_id, tk, 'rapor').ringkas)}</th>`).join('')}<th class="c">Jumlah</th><th class="c">Rata</th><th class="c">Rank</th></tr></thead><tbody>${baris.map((b, i) => `<tr><td class="c">${i + 1}</td><td>${esc(b.sw.nama)}</td>${b.v.map((x, j) => `<td class="c" ${x != null && x < (Number(pp[j].kkm) || 75) ? 'style="color:#c00"' : ''}>${x == null ? '' : fmt(x, 0)}</td>`).join('')}<td class="c">${b.rata == null ? '' : fmt(b.jml, 0)}</td><td class="c">${fmt(b.rata)}</td><td class="c">${b.rank}</td></tr>`).join('')}</tbody></table><!--PG--></div>`;
}
/** Tabel nilai lintas periode untuk satu siswa dari data riwayat (mapel digabung lewat group mapel, nama lewat mapping). */
function tabelRiwayat(sw, R, untuk) {
  const o = R.siswa[sw.id], rb = M.rombel[sw.rombel_id] || {}, mids = {};
  R.periodes.forEach(p => Object.keys(o.nilai[p] || {}).forEach(m => mids[grupAkhir(m)] = 1));
  const lst = rapiMapel(Object.keys(mids).map(m => ({ m, i: infoMapel(m, rb.tingkat, untuk) })), x => x.i);
  const pakai = R.periodes.filter(p => Object.keys(o.nilai[p] || {}).length); let g = null, tot = {};
  const baris = lst.map((x, k) => { let h = ''; if (x.i.kelompok !== g) { g = x.i.kelompok; h = g ? `<tr class="grp"><td colspan="${pakai.length + 2}">${esc(g)}</td></tr>` : ''; }
    return h + `<tr><td class="c">${k + 1}</td><td>${esc(x.i.nama)}</td>${pakai.map(p => { const v = Object.keys(o.nilai[p] || {}).filter(m => grupAkhir(m) === x.m).map(m => o.nilai[p][m])[0]; const nv = num(v); if (nv != null) { (tot[p] = tot[p] || []).push(nv); } return `<td class="c">${v === undefined ? '' : esc(v)}</td>`; }).join('')}</tr>`; }).join('');
  const rata = `<tr><td colspan="2" class="c"><b>Rata-rata</b></td>${pakai.map(p => `<td class="c"><b>${tot[p] ? fmt(tot[p].reduce((a, b) => a + b, 0) / tot[p].length) : ''}</b></td>`).join('')}</tr>`;
  return `<table><thead><tr><th class="c" width="6%">No</th><th>Mata Pelajaran</th>${pakai.map(p => `<th class="c">${esc(p)}</th>`).join('')}</tr></thead><tbody>${baris || `<tr><td colspan="${pakai.length + 2}" class="c">Belum ada nilai</td></tr>`}${baris ? rata : ''}</tbody></table>`;
}
function indukHtml(sw, R, rid, op) {
  const s = B().sekolah || {}, rb = M.rombel[sw.rombel_id] || M.rombel[rid] || {}, o = R.siswa[sw.id];
  const kehadiran = R.periodes.map(p => { const w = o.wali[p] || {}; return (w.s || w.i || w.a || w.k) ? `<tr><td>${esc(p)}</td><td>${esc((M.rombel[o.rombel[p]] || {}).nama || '')}</td><td class="c">${esc(w.s || 0)}/${esc(w.i || 0)}/${esc(w.a || 0)}</td><td>${esc(w.k || '')} ${esc(w.kk || '')}</td></tr>` : ''; }).join('');
  const tr = (k, v) => `<tr><td width="30%">${k}</td><td width="3%">:</td><td>${esc(v || '')}</td></tr>`;
  return `<div class="paper">${kopHtml(s)}<h2>BUKU INDUK PESERTA DIDIK</h2><div class="foto">${imgTag('siswa:' + sw.id) || 'Foto 3×4'}</div><table class="id">${tr('Nama Lengkap', sw.nama)}${tr('NISN / NIS', sw.nisn + ' / ' + sw.nis)}${tr('Jenis Kelamin', jkTxt(sw.jk))}${tr('Tempat, Tanggal Lahir', [sw.tempat_lahir, tglIndo(sw.tanggal_lahir)].filter(Boolean).join(', '))}${tr('Agama', sw.agama)}${tr('Nama Ayah', sw.nama_ayah)}${tr('Nama Ibu', sw.nama_ibu)}${tr('Alamat', sw.alamat)}${tr('Rombel Saat Ini', rb.nama)}${tr('Kompetensi Keahlian', rb.jurusan)}</table>
  <h3 style="margin:10px 0 2px">Rekap Nilai Rapor</h3>${tabelRiwayat(sw, R, 'transkrip')}${kehadiran ? `<table><thead><tr><th>Periode</th><th>Rombel</th><th class="c">S/I/A</th><th>Keputusan</th></tr></thead><tbody>${kehadiran}</tbody></table>` : ''}${ttdBlok(rb.id || rid, op)}<!--PG--></div>`;
}
function transkripRaporHtml(sw, R, rid, op) {
  const s = B().sekolah || {}, rb = M.rombel[sw.rombel_id] || M.rombel[rid] || {};
  return `<div class="paper">${kopHtml(s)}<h2>TRANSKRIP NILAI RAPOR</h2><table class="id"><tr><td width="26%">Nama</td><td width="3%">:</td><td><b>${esc(sw.nama)}</b></td></tr><tr><td>NISN / NIS</td><td>:</td><td>${esc(sw.nisn)} / ${esc(sw.nis)}</td></tr><tr><td>Kompetensi Keahlian</td><td>:</td><td>${esc(rb.jurusan)}</td></tr></table>${tabelRiwayat(sw, R, 'transkrip')}${ttdBlok(rb.id || rid, op)}<!--PG--></div>`;
}
const JENIS = { rapor: ['Cetak Rapor', 'rapor', 1], pelengkap: ['Pelengkap Rapor', 'pelengkap', 1], leger: ['Leger Nilai', null, 0], induk: ['Buku Induk', 'induk', 1], transkrip: ['Transkrip Nilai Rapor', 'transkrip', 1] };
function cetakView(jenis) {
  return async function (el) {
    const [judul, , tulis] = JENIS[jenis], untukWali = jenis !== 'leger', rl = (adaRole('siswa') ? (B().rombel || []) : (untukWali ? rombelKelola() : rombelBoleh(false)));
    if (!rl.length) { kosongView(el, judul, 'Cetak', 'Tidak ada rombel yang dapat Anda cetak. Rapor, buku induk, dan transkrip hanya untuk wali kelas.'); return; }
    el.innerHTML = pageH(judul, 'Cetak') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
    if (!(await ext(['KelompokMapel', 'MappingMapel', 'GroupMapel']))) return;
    let rid = rl[0].id, D = null, html = '';
    const land = jenis === 'leger', siswaSendiri = adaRole('siswa');
    el.innerHTML = pageH(judul, 'Cetak') + `<div class="card"><div class="bd">${opsiBarHtml()}<div class="tools"><select id="c-r">${opsiRombel(rl, rid)}</select>${siswaSendiri || land ? '' : '<select id="c-s"></select>'}<span class="sp"></span>${jenis === 'leger' ? '<button class="btn" id="c-x"><i class="fa-solid fa-file-excel"></i> Excel</button><button class="btn" id="c-xa" title="Semua semester dalam satu berkas"><i class="fa-solid fa-layer-group"></i> Leger Semua Semester</button>' : ''}<button class="btn p" id="c-p"><i class="fa-solid fa-print"></i> Cetak / Simpan PDF</button></div><div class="note info">Klik <b>Cetak / Simpan PDF</b>, lalu pilih “Simpan sebagai PDF”. Logo, kop, tanda tangan, dan tanggal diatur di menu Pengaturan.</div><div id="c-pv"><div class="sk"></div></div></div></div>`;
    const sSel = $('#c-s', el);
    const pilihSiswa = () => siswaSendiri ? (B().siswa || []) : (sSel && sSel.value !== '*' ? siswaRombel(rid).filter(s => s.id === sSel.value) : siswaRombel(rid));
    const gambar = () => { if (!D) return; const op = bacaOpsi(el), ss = pilihSiswa();
      if (jenis === 'rapor') html = ss.map(s => raporHtml(s, D, rid, op)).join(''); else if (jenis === 'pelengkap') html = ss.map(s => pelengkapHtml(s, rid, op)).join('');
      else if (jenis === 'leger') html = legerHtml(rid, D); else if (jenis === 'induk') html = ss.map(s => D.siswa[s.id] ? indukHtml(s, D, rid, op) : '').join(''); else html = ss.map(s => D.siswa[s.id] ? transkripRaporHtml(s, D, rid, op) : '').join('');
      $('#c-pv', el).innerHTML = `<div class="pv">${html || '<div class="empty">Tidak ada data.</div>'}</div>`; };
    async function muat() {
      if (sSel) sSel.innerHTML = '<option value="*">Semua siswa</option>' + siswaRombel(rid).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join('');
      $('#c-pv', el).innerHTML = '<div class="sk"></div>';
      const ss = siswaSendiri ? (B().siswa || []) : siswaRombel(rid);
      await muatGambar(ss.map(s => 'siswa:' + s.id).concat(['guru:' + ((M.rombel[rid] || {}).wali_id || '')]));
      D = (jenis === 'induk' || jenis === 'transkrip') ? await call('laporan.riwayat', { rombel_id: rid }) : await call('laporan.data', { rombel_id: rid, untuk: JENIS[jenis][1] });
      gambar();
    }
    $('#c-r', el).onchange = e => { rid = e.target.value; muat(); }; if (sSel) sSel.onchange = gambar; $$('[data-oc]', el).forEach(i => i.onchange = gambar);
    $('#c-p', el).onclick = () => html ? cetakHtml(judul, html, land, bacaOpsi(el)) : toast('Belum ada yang dicetak.', 'err');
    if (jenis === 'leger') {
      $('#c-x', el).onclick = () => { if (!D) return; const { pp, baris } = legerData(rid, D), tk = (M.rombel[rid] || {}).tingkat; unduhExcel('Leger_' + (M.rombel[rid] || {}).nama, ['No', 'Nama'].concat(pp.map(p => infoMapel(p.mapel_id, tk, 'rapor').ringkas), ['Jumlah', 'Rata-rata', 'Rank']), baris.map((b, i) => [i + 1, b.sw.nama].concat(b.v.map(x => x == null ? '' : x), [b.rata == null ? '' : b.jml, b.rata == null ? '' : Math.round(b.rata * 10) / 10, b.rank]))); };
      $('#c-xa', el).onclick = async () => { const R = await call('laporan.riwayat', { rombel_id: rid }); if (!R || !window.XLSX) return; const wb = XLSX.utils.book_new(), tk = (M.rombel[rid] || {}).tingkat;
        R.periodes.forEach(p => { const mids = []; Object.keys(R.siswa).forEach(sid => Object.keys(R.siswa[sid].nilai[p] || {}).forEach(m => { const a = grupAkhir(m); if (!mids.includes(a)) mids.push(a); })); if (!mids.length) return; const lst = rapiMapel(mids.map(m => ({ m, i: infoMapel(m, tk, 'rapor') })), x => x.i);
          const rows = siswaRombel(rid).map((s, i) => { const nl = (R.siswa[s.id] || { nilai: {} }).nilai[p] || {}; return [i + 1, s.nama].concat(lst.map(x => { const k = Object.keys(nl).filter(m => grupAkhir(m) === x.m)[0]; return k ? nl[k] : ''; })); });
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['No', 'Nama'].concat(lst.map(x => x.i.ringkas))].concat(rows)), p.replace(/[\\/?*[\]:]/g, '-').slice(0, 31)); });
        if (!wb.SheetNames.length) { toast('Belum ada nilai pada periode mana pun.', 'err'); return; } XLSX.writeFile(wb, 'Leger_Semua_Semester_' + (M.rombel[rid] || {}).nama + '.xlsx'); };
    }
    await muat();
  };
}
['rapor', 'pelengkap', 'leger', 'induk', 'transkrip'].forEach(j => App.views[j] = cetakView(j));

/** Cetak dokumen berbasis rombel (skill passport, sertifikat UKK) */
function cetakDokView(jenis) {
  return async function (el) {
    const judul = jenis === 'ukk' ? 'Cetak Sertifikat UKK' : 'Cetak Skill Passport', rl = adaRole('siswa') ? (B().rombel || []) : rombelKelola();
    if (!rl.length) { kosongView(el, judul, 'Cetak', 'Tidak ada rombel yang dapat Anda cetak.'); return; }
    el.innerHTML = pageH(judul, 'Cetak') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>'; if (!(await ext(['Skkni', 'PaketUkk', 'Asesor']))) return;
    let rid = rl[0].id, D = null, html = ''; const siswaSendiri = adaRole('siswa');
    el.innerHTML = pageH(judul, 'Cetak') + `<div class="card"><div class="bd">${opsiBarHtml()}<div class="tools"><select id="c-r">${opsiRombel(rl, rid)}</select>${siswaSendiri ? '' : '<select id="c-s"></select>'}<span class="sp"></span><button class="btn p" id="c-p"><i class="fa-solid fa-print"></i> Cetak / Simpan PDF</button></div><div id="c-pv"><div class="sk"></div></div></div></div>`;
    const sSel = $('#c-s', el), gambar = () => { if (!D) return; const op = bacaOpsi(el), ss = siswaSendiri ? (B().siswa || []) : (sSel.value !== '*' ? siswaRombel(rid).filter(s => s.id === sSel.value) : siswaRombel(rid));
      html = ss.map(s => jenis === 'ukk' ? sertifikatUkk(s, rid, D, op) : passportHtml(s, rid, D, op)).join(''); $('#c-pv', el).innerHTML = `<div class="pv">${html || '<div class="empty">Tidak ada data.</div>'}</div>`; };
    async function muat() { if (sSel) sSel.innerHTML = '<option value="*">Semua siswa</option>' + siswaRombel(rid).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); await muatGambar(['guru:' + ((M.rombel[rid] || {}).wali_id || '')]);
      const r = jenis === 'ukk' ? await call('ukk.get', { rombel_id: rid }) : await call('sp.rombel', { rombel_id: rid }); if (!r) { $('#c-pv', el).innerHTML = ''; return; } D = jenis === 'ukk' ? r : r.data; gambar(); }
    await muat(); $('#c-r', el).onchange = e => { rid = e.target.value; muat(); }; if (sSel) sSel.onchange = gambar; $$('[data-oc]', el).forEach(i => i.onchange = gambar);
    $('#c-p', el).onclick = () => html ? cetakHtml(judul, html, jenis === 'ukk', bacaOpsi(el)) : toast('Belum ada yang dicetak.', 'err');
  };
}
App.views['ukk-cetak'] = cetakDokView('ukk'); App.views['passport-cetak'] = cetakDokView('passport');

// ---------------- Nilai saya (siswa) ----------------
App.views.nilaiku = async function (el) {
  const s = (B().siswa || [])[0]; if (!s) { el.innerHTML = '<div class="empty">Data siswa tidak ditemukan.</div>'; return; }
  el.innerHTML = pageH('Nilai Saya', 'Periode ' + (B().periode || {}).dipakai) + '<div class="card"><div class="bd"><div class="sk"></div><div class="sk"></div></div></div>';
  const L = await lap(s.rombel_id, false); if (!L) return; const per = (B().periode || {}).dipakai;
  el.innerHTML = pageH('Nilai Saya', 'Periode ' + per) + `<div class="card"><div class="bd"><div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th><th>Nilai</th><th>KKM</th><th>Sikap</th><th>Capaian</th></tr></thead><tbody>${pembRombel(s.rombel_id).map(p => { const x = ((L.nilai[per + '|' + p.id] || {})[s.id]) || {}, n = num(x.n); return `<tr><td>${esc((M.mapel[p.mapel_id] || {}).nama)}</td><td><b style="color:${n != null && n < (Number(p.kkm) || 75) ? 'var(--bad)' : 'inherit'}">${esc(x.n || '-')}</b></td><td>${esc(p.kkm)}</td><td>${esc(x.s || '-')}</td><td>${esc(x.d || '')}</td></tr>`; }).join('')}</tbody></table></div></div></div>`;
};
