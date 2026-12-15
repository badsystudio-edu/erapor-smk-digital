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
const pembRombel = rid => urut((B().pembelajaran || []).filter(p => p.rombel_id === rid), p => String((M.mapel[p.mapel_id] || {}).urutan || '999').padStart(4, '0') + ((M.mapel[p.mapel_id] || {}).nama || ''));
const opsiRombel = (l, v) => l.map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(r.nama)}</option>`).join('');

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

// ---------------- Perkembangan nilai ----------------
App.views.perkembangan = async function (el) {
  bersihChart(); const rl = rombelBoleh(false);
  if (!rl.length) { el.innerHTML = pageH('Perkembangan Nilai', 'Laporan') + '<div class="card"><div class="empty">Tidak ada rombel.</div></div>'; return; }
  let rid = rl[0].id;
  el.innerHTML = pageH('Perkembangan Nilai', 'Laporan') + `<div class="card"><div class="bd"><div class="tools"><select id="p-r">${opsiRombel(rl, rid)}</select><select id="p-s"></select></div><div class="chartbox"><canvas id="c"></canvas></div><div id="p-t" style="margin-top:14px"></div></div></div>`;
  let L = null;
  const isiSiswa = () => { const ss = siswaRombel(rid); $('#p-s', el).innerHTML = ss.map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); };
  async function muat() { isiSiswa(); L = await lap(rid, true); if (L) gambar(); }
  function gambar() {
    bersihChart(); const sid = $('#p-s', el).value, pp = pembRombel(rid).filter(p => Object.keys(L.nilai).some(k => k.endsWith('|' + p.id)));
    const ds = pp.map((p, i) => ({ label: (M.mapel[p.mapel_id] || {}).nama, data: L.periodes.map(pr => { const x = ((L.nilai[pr + '|' + p.id] || {})[sid] || {}).n; return x === undefined || x === '' ? null : Number(x); }), borderColor: WARNA[i % WARNA.length], backgroundColor: WARNA[i % WARNA.length], spanGaps: true, tension: .25 }));
    const rata = L.periodes.map((pr, j) => { const v = ds.map(d => d.data[j]).filter(x => x != null); return v.length ? Math.round(10 * v.reduce((a, b) => a + b, 0) / v.length) / 10 : null; });
    ds.push({ label: 'Rata-rata', data: rata, borderColor: '#000', borderDash: [6, 4], backgroundColor: '#000', spanGaps: true });
    gambarChart($('#c', el), { type: 'line', data: { labels: L.periodes, datasets: ds }, options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } } } });
    $('#p-t', el).innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th>${L.periodes.map(p => `<th>${esc(p)}</th>`).join('')}</tr></thead><tbody>${ds.map(d => `<tr><td>${esc(d.label)}</td>${d.data.map(v => `<td>${v == null ? '-' : fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  $('#p-r', el).onchange = e => { rid = e.target.value; muat(); }; $('#p-s', el).onchange = () => L && gambar(); await muat();
};

// ---------------- Cetak: rapor, leger, buku induk ----------------
const kopHtml = s => s.kop ? `<div class="kop"><img src="${s.kop}" alt=""></div>` : `<div class="kop">${s.logo ? `<img src="${s.logo}" style="float:left;max-height:70px" alt="">` : ''}<b style="font-size:16px">${esc((s.nama || '').toUpperCase())}</b><br>${esc(s.alamat || '')}${s.npsn ? '<br>NPSN: ' + esc(s.npsn) : ''}</div>`;
function raporHtml(sw, L, rid) {
  const s = B().sekolah || {}, per = (B().periode || {}).dipakai, rb = M.rombel[rid] || {}, w = (L.wali[per + '|' + rid] || {})[sw.id] || {};
  const pp = pembRombel(rid); let no = 0, grup = '';
  const baris = pp.map(p => { const mp = M.mapel[p.mapel_id] || {}, x = (L.nilai[per + '|' + p.id] || {})[sw.id] || {}; let g = '';
    if ((mp.kelompok || '') !== grup) { grup = mp.kelompok || ''; g = grup ? `<tr class="grp"><td colspan="5">${esc(grup)}</td></tr>` : ''; }
    return g + `<tr><td class="c">${++no}</td><td>${esc(mp.nama)}</td><td class="c">${esc(x.n || '')}</td><td class="c">${esc(x.s || '')}</td><td>${esc(x.d || '')}</td></tr>`; }).join('');
  const eks = (B().ekskul || []).map(e => { const x = ((L.ekskul[per + '|' + e.id] || {})[sw.id]) || {}; return x.p ? `<tr><td>${esc(e.nama)}</td><td class="c">${esc(x.p)}</td><td>${esc(x.k || '')}</td></tr>` : ''; }).join('');
  return `<div class="paper">${kopHtml(s)}<h2>LAPORAN HASIL BELAJAR (RAPOR)</h2>
  <table class="id"><tr><td width="22%">Nama Peserta Didik</td><td width="3%">:</td><td><b>${esc(sw.nama)}</b></td><td width="18%">Kelas</td><td width="3%">:</td><td>${esc(rb.nama)}</td></tr>
  <tr><td>NISN / NIS</td><td>:</td><td>${esc(sw.nisn)} / ${esc(sw.nis)}</td><td>Periode</td><td>:</td><td>${esc(per)}</td></tr>
  <tr><td>Sekolah</td><td>:</td><td>${esc(s.nama)}</td><td>Kompetensi Keahlian</td><td>:</td><td>${esc(rb.jurusan)}</td></tr></table>
  <table><thead><tr><th class="c" width="5%">No</th><th width="26%">Mata Pelajaran</th><th class="c" width="9%">Nilai</th><th class="c" width="9%">Sikap</th><th>Capaian Kompetensi</th></tr></thead><tbody>${baris || '<tr><td colspan="5" class="c">Belum ada nilai</td></tr>'}</tbody></table>
  ${eks ? `<table><thead><tr><th>Ekstrakurikuler</th><th class="c" width="12%">Predikat</th><th>Keterangan</th></tr></thead><tbody>${eks}</tbody></table>` : ''}
  <table style="width:45%"><thead><tr><th colspan="2">Ketidakhadiran</th></tr></thead><tbody><tr><td>Sakit</td><td class="c">${esc(w.s || '0')} hari</td></tr><tr><td>Izin</td><td class="c">${esc(w.i || '0')} hari</td></tr><tr><td>Tanpa keterangan</td><td class="c">${esc(w.a || '0')} hari</td></tr></tbody></table>
  <table><thead><tr><th>Catatan Wali Kelas</th></tr></thead><tbody><tr><td style="height:40px">${esc(w.cat || '')}</td></tr></tbody></table>
  ${w.k ? `<table><tbody><tr><td><b>Keputusan:</b> ${esc(w.k)} ${esc(w.kk || '')}</td></tr></tbody></table>` : ''}
  <div class="ttd"><div>Orang Tua/Wali<div class="gap"></div>( ................ )</div><div>${esc(s.kota || '')}, ${esc(tglIndo(s.tanggal_rapor))}<br>Wali Kelas<div class="gap"></div><b><u>${esc((M.guru[rb.wali_id] || {}).nama || '')}</u></b></div><div><br>Kepala Sekolah${s.ttd ? `<br><img src="${s.ttd}" alt="">` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b><br>NIP. ${esc(s.nip_kepsek || '')}</div></div></div>`;
}
function legerData(rid, L) {
  const per = (B().periode || {}).dipakai, pp = pembRombel(rid), ss = siswaRombel(rid);
  const baris = ss.map(sw => { const v = pp.map(p => num(((L.nilai[per + '|' + p.id] || {})[sw.id] || {}).n)), isi = v.filter(x => x != null), jml = isi.reduce((a, b) => a + b, 0); return { sw, v, jml, rata: isi.length ? jml / isi.length : null }; });
  const urutan = baris.filter(b => b.rata != null).sort((a, b) => b.jml - a.jml); baris.forEach(b => b.rank = b.rata == null ? '' : urutan.indexOf(b) + 1);
  return { pp, baris };
}
function legerHtml(rid, L) {
  const s = B().sekolah || {}, per = (B().periode || {}).dipakai, { pp, baris } = legerData(rid, L);
  return `<div class="paper land">${kopHtml(s)}<h2>LEGER NILAI — ${esc((M.rombel[rid] || {}).nama)} — ${esc(per)}</h2><table><thead><tr><th>No</th><th>Nama</th>${pp.map(p => `<th class="c">${esc((M.mapel[p.mapel_id] || {}).nama)}</th>`).join('')}<th class="c">Jumlah</th><th class="c">Rata</th><th class="c">Rank</th></tr></thead><tbody>${baris.map((b, i) => `<tr><td class="c">${i + 1}</td><td>${esc(b.sw.nama)}</td>${b.v.map((x, j) => `<td class="c" ${x != null && x < (Number(pp[j].kkm) || 75) ? 'style="color:#c00"' : ''}>${x == null ? '' : fmt(x, 0)}</td>`).join('')}<td class="c">${b.rata == null ? '' : fmt(b.jml, 0)}</td><td class="c">${fmt(b.rata)}</td><td class="c">${b.rank}</td></tr>`).join('')}</tbody></table></div>`;
}
function indukHtml(sw, L, rid) {
  const s = B().sekolah || {}, pp = pembRombel(rid), rb = M.rombel[rid] || {};
  const riwayat = L.periodes.map(pr => { const w = (L.wali[pr + '|' + rid] || {})[sw.id]; return w && w.k ? `<tr><td>${esc(pr)}</td><td>${esc(rb.nama)}</td><td>${esc(w.k)} ${esc(w.kk || '')}</td><td class="c">${esc(w.s || 0)}/${esc(w.i || 0)}/${esc(w.a || 0)}</td></tr>` : ''; }).join('');
  return `<div class="paper">${kopHtml(s)}<h2>BUKU INDUK PESERTA DIDIK</h2><table class="id">${[['Nama Lengkap', sw.nama], ['NISN / NIS', sw.nisn + ' / ' + sw.nis], ['Jenis Kelamin', jkTxt(sw.jk)], ['Tempat, Tanggal Lahir', (sw.tempat_lahir || '') + ', ' + tglIndo(sw.tanggal_lahir)], ['Agama', sw.agama], ['Nama Ayah', sw.nama_ayah], ['Nama Ibu', sw.nama_ibu], ['Alamat', sw.alamat], ['Rombel Saat Ini', rb.nama], ['Kompetensi Keahlian', rb.jurusan]].map(([k, v]) => `<tr><td width="30%">${k}</td><td width="3%">:</td><td>${esc(v || '')}</td></tr>`).join('')}</table>
  <table><thead><tr><th>Mata Pelajaran</th>${L.periodes.map(p => `<th class="c">${esc(p)}</th>`).join('')}</tr></thead><tbody>${pp.map(p => `<tr><td>${esc((M.mapel[p.mapel_id] || {}).nama)}</td>${L.periodes.map(pr => `<td class="c">${esc(((L.nilai[pr + '|' + p.id] || {})[sw.id] || {}).n || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>
  ${riwayat ? `<table><thead><tr><th>Periode</th><th>Rombel</th><th>Keputusan</th><th class="c">S/I/A</th></tr></thead><tbody>${riwayat}</tbody></table>` : ''}
  <div class="ttd"><div></div><div></div><div>${esc(s.kota || '')}, ${esc(tglIndo(s.tanggal_rapor))}<br>Kepala Sekolah${s.ttd ? `<br><img src="${s.ttd}" alt="">` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b></div></div></div>`;
}
function cetakView(jenis) {
  return async function (el) {
    const judul = { rapor: 'Cetak Rapor', leger: 'Leger Nilai', induk: 'Buku Induk' }[jenis], rl = rombelBoleh(jenis !== 'leger');
    if (!rl.length) { el.innerHTML = pageH(judul, 'Cetak') + '<div class="card"><div class="empty">Tidak ada rombel yang dapat Anda cetak. Rapor dan buku induk hanya untuk wali kelas.</div></div>'; return; }
    let rid = rl[0].id, L = null;
    el.innerHTML = pageH(judul, 'Cetak') + `<div class="card"><div class="bd"><div class="tools"><select id="c-r">${opsiRombel(rl, rid)}</select>${jenis !== 'leger' && me().role !== 'siswa' ? '<select id="c-s"></select>' : ''}<span class="sp"></span>${jenis === 'leger' ? '<button class="btn" id="c-x"><i class="fa-solid fa-file-excel"></i> Excel</button>' : ''}<button class="btn p" id="c-p"><i class="fa-solid fa-print"></i> Cetak / Simpan PDF</button></div><div class="note info">Klik <b>Cetak / Simpan PDF</b>, lalu pilih “Simpan sebagai PDF” pada dialog cetak. Atur logo, kop, tanda tangan, dan tanggal di menu Pengaturan Sekolah.</div><div id="c-pv"><div class="sk"></div></div></div></div>`;
    const sSel = $('#c-s', el); let html = '';
    const isiSiswa = () => { if (sSel) sSel.innerHTML = '<option value="*">Semua siswa</option>' + siswaRombel(rid).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); };
    const gambar = () => {
      if (!L) return; const ss = me().role === 'siswa' ? (B().siswa || []) : (sSel && sSel.value !== '*' ? siswaRombel(rid).filter(s => s.id === sSel.value) : siswaRombel(rid));
      html = jenis === 'leger' ? legerHtml(rid, L) : ss.map(s => jenis === 'rapor' ? raporHtml(s, L, rid) : indukHtml(s, L, rid)).join('');
      $('#c-pv', el).innerHTML = `<div style="max-height:70vh;overflow:auto;background:#cfd5e3;padding:10px;border-radius:6px">${html || '<div class="empty">Tidak ada data.</div>'}</div>`;
    };
    async function muat() { isiSiswa(); $('#c-pv', el).innerHTML = '<div class="sk"></div>'; L = await lap(rid, jenis === 'induk'); gambar(); }
    $('#c-r', el).onchange = e => { rid = e.target.value; muat(); }; if (sSel) sSel.onchange = gambar;
    $('#c-p', el).onclick = () => html ? cetakHtml(judul, html, jenis === 'leger') : toast('Belum ada yang dicetak.', 'err');
    if (jenis === 'leger') $('#c-x', el).onclick = () => { if (!L) return; const { pp, baris } = legerData(rid, L); unduhExcel('Leger_' + (M.rombel[rid] || {}).nama, ['No', 'Nama'].concat(pp.map(p => (M.mapel[p.mapel_id] || {}).nama), ['Jumlah', 'Rata-rata', 'Rank']), baris.map((b, i) => [i + 1, b.sw.nama].concat(b.v.map(x => x == null ? '' : x), [b.rata == null ? '' : b.jml, b.rata == null ? '' : Math.round(b.rata * 10) / 10, b.rank]))); };
    await muat();
  };
}
App.views.rapor = cetakView('rapor'); App.views.leger = cetakView('leger'); App.views.induk = cetakView('induk');

// ---------------- Nilai saya (siswa) ----------------
App.views.nilaiku = async function (el) {
  const s = (B().siswa || [])[0]; if (!s) { el.innerHTML = '<div class="empty">Data siswa tidak ditemukan.</div>'; return; }
  el.innerHTML = pageH('Nilai Saya', 'Periode ' + (B().periode || {}).dipakai) + '<div class="card"><div class="bd"><div class="sk"></div><div class="sk"></div></div></div>';
  const L = await lap(s.rombel_id, false); if (!L) return; const per = (B().periode || {}).dipakai;
  el.innerHTML = pageH('Nilai Saya', 'Periode ' + per) + `<div class="card"><div class="bd"><div class="tbl-wrap"><table class="t"><thead><tr><th>Mata Pelajaran</th><th>Nilai</th><th>KKM</th><th>Sikap</th><th>Capaian</th></tr></thead><tbody>${pembRombel(s.rombel_id).map(p => { const x = ((L.nilai[per + '|' + p.id] || {})[s.id]) || {}, n = num(x.n); return `<tr><td>${esc((M.mapel[p.mapel_id] || {}).nama)}</td><td><b style="color:${n != null && n < (Number(p.kkm) || 75) ? 'var(--bad)' : 'inherit'}">${esc(x.n || '-')}</b></td><td>${esc(p.kkm)}</td><td>${esc(x.s || '-')}</td><td>${esc(x.d || '')}</td></tr>`; }).join('')}</tbody></table></div></div></div>`;
};
