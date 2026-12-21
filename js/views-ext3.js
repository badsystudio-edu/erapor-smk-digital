// ============================================================
// views-ext3.js — PKL, SKL & transkrip ijazah
// ============================================================
'use strict';
const PKL_EXT = ['KelompokPkl', 'RencanaPkl', 'TujuanPkl', 'ElemenPkl', 'Dudi', 'Asesor'];
const tpPklUrut = () => { const el = Xi('ElemenPkl'); return urut(X('TujuanPkl'), t => String((el[t.elemen_id] || {}).urut || 0).padStart(4, '0') + String(t.no || 0).padStart(4, '0')); };
const kelompokPklSaya = () => X('KelompokPkl').filter(k => adaRole('admin', 'kepsek') || k.pembimbing_id === me().ref);

App.views.pkl = async function (el) {
  el.innerHTML = pageH('Input Perencanaan & Nilai PKL', 'Nilai PKL') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
  if (!(await ext(PKL_EXT))) return;
  const kl = kelompokPklSaya();
  if (!kl.length) { kosongView(el, 'Input Perencanaan & Nilai PKL', 'Nilai PKL', 'Anda belum ditugaskan sebagai pembimbing kelompok PKL.'); return; }
  let kid = kl[0].id, rid = '', data = {}, saver = null; const per = periodeAktif(), editable = () => adaRole('admin') || adaRole('guru');
  const kel = () => kl.find(k => k.id === kid), rencana = () => X('RencanaPkl').filter(r => r.kelompok_id === kid && r.periode === per);
  const gbRencana = () => {
    el.innerHTML = pageH('Input Perencanaan & Nilai PKL', 'Nilai PKL') + `<div class="card"><div class="bd"><div class="tools"><select id="pk-k">${kl.map(k => `<option value="${k.id}" ${k.id === kid ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}</select><span class="sp"></span><button class="btn p" id="pk-add"><i class="fa-solid fa-plus"></i> Tambah Rencana</button></div><div class="note info">Langkah: 1) susun rencana penilaian, 2) klik <b>Input Nilai</b> pada rencana tersebut. Periode ${esc(per)}.</div><div id="pk-dt"></div></div></div>`;
    DT($('#pk-dt', el), { nama: 'Rencana_PKL', rows: rencana, cols: [{ t: 'Rencana ke', k: 'ke' }, { t: 'SK Penugasan', k: 'sk' }, { t: 'Tempat PKL', k: 'tempat' }, { t: 'Pekerjaan/Proyek', k: 'pekerjaan' }, { t: 'Mulai', k: 'mulai' }, { t: 'Selesai', k: 'selesai' }, { t: 'Pembimbing DUDI', k: 'pembimbing_dudi' }],
      aksi: r => `<button class="btn s p" data-n="${r.id}">Input Nilai</button> <button class="btn s" data-e="${r.id}"><i class="fa-solid fa-pen"></i></button> <button class="btn s d" data-h="${r.id}"><i class="fa-solid fa-trash"></i></button>` });
    $('#pk-k', el).onchange = e => { kid = e.target.value; gbRencana(); };
    $('#pk-add', el).onclick = () => formRencana();
  };
  function formRencana(row) {
    row = row || { ke: String(rencana().length + 1), pembimbing_dudi: (Xi('Asesor')[kel().instruktur_id] || {}).nama || '' };
    const f = [['ke', 'Rencana ke', 'number'], ['sk', 'SK penugasan'], ['tempat', 'Tempat PKL (DUDI / alamat)'], ['pekerjaan', 'Pekerjaan atau proyek yang diobservasi'], ['mulai', 'Tanggal mulai', 'date'], ['selesai', 'Tanggal selesai', 'date'], ['pembimbing_dudi', 'Pembimbing DUDI (penandatangan)']];
    const m = modal(`<div class="hd"><span>${row.id ? 'Ubah' : 'Tambah'} Rencana PKL</span><button data-x>×</button></div><div class="bd"><div class="frm">${f.map(([k, t, tp]) => `<div class="${k === 'pekerjaan' ? 'full' : ''}"><label>${t}</label><input name="${k}" type="${tp || 'text'}" value="${esc(row[k] || '')}" ${k === 'tempat' ? 'list="dl-dudi"' : ''}></div>`).join('')}</div><datalist id="dl-dudi">${X('Dudi').map(d => `<option value="${esc(d.nama)}">`).join('')}</datalist></div><div class="ft"><button class="btn" data-x>Batal</button><button class="btn p" id="rc-sv">Simpan</button></div>`);
    m.$('#rc-sv').onclick = async () => { const o = { id: row.id, kelompok_id: kid }; m.$$('[name]').forEach(i => o[i.name] = i.value); const j = await call('pkl.rencanaSimpan', { row: o }); if (!j) return; const rows = S.ext.RencanaPkl.rows, i = rows.findIndex(x => x.id === j.row.id); if (i >= 0) rows[i] = j.row; else rows.push(j.row); extBasi('RencanaPkl'); m.close(); toast('Rencana tersimpan.', 'ok'); gbRencana(); };
  }
  async function editorNilai(id) {
    rid = id; const r = X('RencanaPkl').find(x => x.id === id), tps = tpPklUrut(), ss = siswaIds(kel().anggota);
    el.innerHTML = pageH('Nilai PKL — ' + kel().nama, 'Nilai PKL') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
    const g = await call('pkl.nilaiGet', { rencana_id: id }); if (!g) return; data = g.data || {};
    const sv = () => $('#pn-st', el);
    el.innerHTML = pageH('Nilai PKL — ' + kel().nama, 'Nilai PKL') + `<div class="card"><div class="bd"><div class="tools"><button class="btn" id="pn-back"><i class="fa-solid fa-arrow-left"></i> Kembali</button><span class="saved" id="pn-st">Tersimpan ✓</span><span class="sp"></span><button class="btn s" id="pn-fmt"><i class="fa-solid fa-download"></i> Format Nilai PKL</button><label class="btn s" style="cursor:pointer"><i class="fa-solid fa-file-import"></i> Import Nilai<input type="file" id="pn-imp" accept=".xlsx,.xls,.csv" hidden></label></div><p class="crumb">${esc(r.tempat)} · ${esc(r.mulai)} s.d. ${esc(r.selesai)} · nilai 0–100</p>
    ${tps.length ? '' : '<div class="note">Belum ada tujuan pembelajaran PKL. Admin mengisinya di PKL → Tujuan Pembelajaran PKL.</div>'}
    <div class="tbl-wrap"><table class="t resp"><thead><tr><th>Nama</th>${tps.map((t, i) => `<th title="${esc(t.deskripsi)}">TP ${i + 1}</th>`).join('')}<th>S</th><th>I</th><th>A</th><th style="min-width:220px">Catatan</th><th>Deskripsi</th></tr></thead><tbody>${ss.map(s => { const x = data[s.id] || {}; return `<tr data-s="${s.id}"><td>${esc(s.nama)}</td>${tps.map(t => `<td><input class="cell num" data-k="tp|${t.id}|n" inputmode="decimal" value="${esc((((x.tp || {})[t.id]) || {}).n || '')}"></td>`).join('')}${['s', 'i', 'a'].map(f => `<td><input class="cell num" style="width:50px" data-k="${f}" inputmode="numeric" value="${esc(x[f] || '')}"></td>`).join('')}<td><textarea class="cell" rows="1" data-k="cat">${esc(x.cat || '')}</textarea></td><td><button class="btn s" data-d="${s.id}">Deskripsi TP</button></td></tr>`; }).join('')}</tbody></table></div></div></div>`;
    saver = AutoSaver(async q => { const p = {}; Object.keys(q).forEach(k => { const a = k.split('|'), s = a[0]; p[s] = p[s] || {}; if (a[1] === 'tp') { p[s].tp = p[s].tp || {}; p[s].tp[a[2]] = Object.assign(p[s].tp[a[2]] || {}, { [a[3]]: q[k].v }); } else p[s][a[1]] = q[k].v; }); return !!(await call('pkl.nilaiSimpan', { rencana_id: id, perubahan: p }, { diam: true })); }, sv()); App.saverAktif = saver;
    $('#pn-back', el).onclick = async () => { await saver.flush(); gbRencana(); };
    el.addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr || !t.dataset.k) return; const s = tr.dataset.s, a = t.dataset.k.split('|'); data[s] = data[s] || {}; if (a[0] === 'tp') { data[s].tp = data[s].tp || {}; data[s].tp[a[1]] = Object.assign(data[s].tp[a[1]] || {}, { [a[2]]: t.value }); } else data[s][a[0]] = t.value; saver.ubah(s + '|' + t.dataset.k, 'v', t.value); });
    el.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const s = b.dataset.d, x = data[s] || {};
      const m = modal(`<div class="hd"><span>Deskripsi ketercapaian — ${esc((M.siswa[s] || {}).nama)}</span><button data-x>×</button></div><div class="bd"><div class="frm">${tps.map((t, i) => `<div class="full"><label>TP ${i + 1}: ${esc(t.deskripsi)}</label><textarea data-t="${t.id}" rows="2">${esc((((x.tp || {})[t.id]) || {}).d || '')}</textarea></div>`).join('')}</div></div><div class="ft"><button class="btn" data-x>Tutup</button><button class="btn p" id="ds-sv">Simpan</button></div>`, { cls: 'lg' });
      m.$('#ds-sv').onclick = () => { m.$$('[data-t]').forEach(t => { data[s] = data[s] || {}; data[s].tp = data[s].tp || {}; data[s].tp[t.dataset.t] = Object.assign(data[s].tp[t.dataset.t] || {}, { d: t.value }); saver.ubah(s + '|tp|' + t.dataset.t + '|d', 'v', t.value); }); m.close(); saver.flush(); }; });
    $('#pn-fmt', el).onclick = () => unduhExcel('format_nilai_pkl', ['NISN', 'Nama'].concat(tps.map((_, i) => 'TP' + (i + 1)), ['Sakit', 'Izin', 'Alpa', 'Catatan']), ss.map(s => [s.nisn, s.nama]));
    $('#pn-imp', el).onchange = async e => {
      const f = e.target.files[0]; if (!f || !window.XLSX) return; const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false }), byN = {}; ss.forEach(s => byN[s.nisn] = s.id); const p = {}; let n = 0;
      rows.forEach(rw => { const id = byN[String(rw.NISN || rw.nisn || '').trim()]; if (!id) return; p[id] = { tp: {} }; tps.forEach((t, i) => { const v = rw['TP' + (i + 1)]; if (v !== undefined && String(v).trim() !== '') p[id].tp[t.id] = { n: String(v).trim() }; }); ['Sakit:s', 'Izin:i', 'Alpa:a', 'Catatan:cat'].forEach(c => { const [k, f2] = c.split(':'); if (rw[k] !== undefined && String(rw[k]).trim() !== '') p[id][f2] = String(rw[k]).trim(); }); n++; });
      if (!n) { toast('Tidak ada NISN yang cocok dengan anggota kelompok.', 'err'); return; }
      const j = await call('pkl.nilaiSimpan', { rencana_id: id, perubahan: p }); if (j) { toast(n + ' siswa diimpor.', 'ok'); editorNilai(id); }
    };
  }
  gbRencana();
  el.addEventListener('click', e => {
    const n = e.target.closest('[data-n]'), ed = e.target.closest('[data-e]'), h = e.target.closest('[data-h]');
    if (n) editorNilai(n.dataset.n); if (ed) formRencana(X('RencanaPkl').find(x => x.id === ed.dataset.e));
    if (h) konfirmasi('Hapus rencana ini? Hanya rencana yang belum bernilai yang dapat dihapus.', async () => { const j = await call('pkl.rencanaHapus', { id: h.dataset.h }); if (!j) return; S.ext.RencanaPkl.rows = S.ext.RencanaPkl.rows.filter(x => x.id !== h.dataset.h); extBasi('RencanaPkl'); gbRencana(); }, 'Hapus');
  });
};

function pklRaporHtml(sw, r, kel, data, op) {
  const s = B().sekolah || {}, tps = tpPklUrut(), x = data[sw.id] || {}, elm = Xi('ElemenPkl'); let g = '';
  const rows = tps.map((t, i) => { const nm = (elm[t.elemen_id] || {}).nama || '', h = nm !== g ? (g = nm, `<tr class="grp"><td colspan="4">${esc(nm)}</td></tr>`) : '', v = ((x.tp || {})[t.id]) || {}; return h + `<tr><td class="c">${i + 1}</td><td>${esc(t.deskripsi)}</td><td class="c">${esc(v.n || '')}</td><td>${esc(v.d || '')}</td></tr>`; }).join('');
  const ins = Xi('Asesor')[kel.instruktur_id] || {};
  return `<div class="paper">${kopHtml(s)}<h2>LAPORAN PRAKTIK KERJA LAPANGAN (PKL)</h2><table class="id"><tr><td width="24%">Nama</td><td width="3%">:</td><td><b>${esc(sw.nama)}</b></td></tr><tr><td>NISN</td><td>:</td><td>${esc(sw.nisn)}</td></tr><tr><td>Program / Konsentrasi</td><td>:</td><td>${esc(kel.program)} / ${esc(kel.konsentrasi)}</td></tr><tr><td>Tempat PKL</td><td>:</td><td>${esc(r.tempat)}</td></tr><tr><td>Pekerjaan / Proyek</td><td>:</td><td>${esc(r.pekerjaan)}</td></tr><tr><td>Waktu</td><td>:</td><td>${esc(tglIndo(r.mulai))} s.d. ${esc(tglIndo(r.selesai))}</td></tr></table>
  <table><thead><tr><th class="c" width="6%">No</th><th>Tujuan Pembelajaran</th><th class="c" width="9%">Nilai</th><th width="34%">Deskripsi</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="c">Belum ada tujuan pembelajaran</td></tr>'}</tbody></table>
  <table><thead><tr><th>Catatan Pembimbing</th></tr></thead><tbody><tr><td style="height:36px">${esc(x.cat || '')}</td></tr></tbody></table><table style="width:46%"><thead><tr><th colspan="2">Ketidakhadiran</th></tr></thead><tbody><tr><td>Sakit</td><td class="c">${esc(x.s || '0')} hari</td></tr><tr><td>Izin</td><td class="c">${esc(x.i || '0')} hari</td></tr><tr><td>Tanpa keterangan</td><td class="c">${esc(x.a || '0')} hari</td></tr></tbody></table>
  <div class="ttd"><div>Pembimbing DUDI<div class="gap"></div><b><u>${esc(r.pembimbing_dudi || ins.nama || '')}</u></b></div><div>Pembimbing Sekolah<div class="gap"></div><b><u>${esc((M.guru[kel.pembimbing_id] || {}).nama || '')}</u></b></div><div>${esc(s.kota || '')}<br>Kepala Sekolah${op && op.ttd && gbSekolah('ttd') ? `<div class="sig"><img src="${gbSekolah('ttd')}" alt=""></div>` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b></div></div><!--PG--></div>`;
}
App.views['pkl-cetak'] = async function (el) {
  el.innerHTML = pageH('Cetak Rapor PKL', 'Nilai PKL') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>';
  if (!(await ext(PKL_EXT))) return; const kl = kelompokPklSaya();
  if (!kl.length) { kosongView(el, 'Cetak Rapor PKL', 'Nilai PKL', 'Anda belum ditugaskan sebagai pembimbing kelompok PKL.'); return; }
  let kid = kl[0].id, html = '', per = periodeAktif();
  el.innerHTML = pageH('Cetak Rapor PKL', 'Nilai PKL') + `<div class="card"><div class="bd">${opsiBarHtml()}<div class="tools"><select id="c-k">${kl.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('')}</select><select id="c-r"></select><select id="c-s"></select><span class="sp"></span><button class="btn p" id="c-p"><i class="fa-solid fa-print"></i> Cetak / Simpan PDF</button></div><div id="c-pv"></div></div></div>`;
  const rcn = () => X('RencanaPkl').filter(r => r.kelompok_id === kid && r.periode === per);
  const isi = () => { $('#c-r', el).innerHTML = rcn().map(r => `<option value="${r.id}">Rencana ${esc(r.ke)} — ${esc(r.tempat)}</option>`).join('') || '<option value="">(belum ada rencana)</option>'; const k = kl.find(x => x.id === kid); $('#c-s', el).innerHTML = '<option value="*">Semua siswa</option>' + siswaIds(k.anggota).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); };
  const muat = async () => { await muatGambar([]); const rid = $('#c-r', el).value; if (!rid) { $('#c-pv', el).innerHTML = '<div class="empty">Belum ada rencana PKL.</div>'; html = ''; return; } const g = await call('pkl.nilaiGet', { rencana_id: rid }); if (!g) return; const r = X('RencanaPkl').find(x => x.id === rid), k = kl.find(x => x.id === kid), sv = $('#c-s', el).value, ss = siswaIds(k.anggota).filter(s => sv === '*' || s.id === sv), op = bacaOpsi(el);
    html = ss.map(s => pklRaporHtml(s, r, k, g.data || {}, op)).join(''); $('#c-pv', el).innerHTML = `<div class="pv">${html}</div>`; };
  isi(); await muat();
  $('#c-k', el).onchange = e => { kid = e.target.value; isi(); muat(); }; $('#c-r', el).onchange = muat; $('#c-s', el).onchange = muat; $$('[data-oc]', el).forEach(i => i.onchange = muat);
  $('#c-p', el).onclick = () => html ? cetakHtml('Rapor PKL', html, false, bacaOpsi(el)) : toast('Belum ada yang dicetak.', 'err');
};

// ---------------- SKL & transkrip ijazah ----------------
const kelulusan = (ij, wali, sid) => (ij.siswa[sid] || {}).status || ((wali || {})[sid] || {}).k === 'Lulus' && 'Lulus' || '';
App.views['ijazah-nomor'] = async function (el) {
  const rl = rombelKelola(); if (!rl.length) { kosongView(el, 'Nomor SKL & Ijazah', 'SKL & Transkrip Ijazah', 'Menu ini untuk admin dan wali kelas.'); return; }
  let rid = rl[0].id, ij = { siswa: {} }, saver = null; const adm1 = adaRole('admin');
  el.innerHTML = pageH('Nomor SKL, Ijazah & Kelulusan', 'SKL & Transkrip Ijazah') + `<div class="card"><div class="bd"><div class="tools"><select id="i-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><span class="saved" id="i-st">Tersimpan ✓</span><span class="sp"></span>${adm1 ? '<button class="btn s" id="i-fmt"><i class="fa-solid fa-download"></i> Format Import</button><label class="btn s" style="cursor:pointer"><i class="fa-solid fa-file-import"></i> Import Nomor<input type="file" id="i-imp" accept=".xlsx,.xls,.csv" hidden></label>' : ''}</div>${adm1 ? '' : '<div class="note">Wali kelas menetapkan kelulusan lewat Kenaikan Kelas (status Lulus). Pengisian nomor dilakukan admin.</div>'}<div id="i-b"><div class="sk"></div></div></div></div>`;
  const gambar = () => { const ss = siswaRombel(rid), d = adm1 ? '' : 'disabled'; $('#i-b', el).innerHTML = `<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama</th><th>NISN</th><th>Status</th><th>Tgl Lulus</th><th>No. SKL</th><th>No. Ijazah</th><th>No. Transkrip</th></tr></thead><tbody>${ss.map((s, i) => { const x = ij.siswa[s.id] || {}; return `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td>${esc(s.nisn)}</td><td><select class="cell sel" data-f="status" ${d}>${['', 'Lulus', 'Tidak Lulus'].map(v => `<option ${v === (x.status || '') ? 'selected' : ''} value="${v}">${v || '—'}</option>`).join('')}</select></td><td><input class="cell" type="date" data-f="tgl" value="${esc(x.tgl || '')}" ${d}></td>${['no_skl', 'no_ijazah', 'no_transkrip'].map(f => `<td><input class="cell" data-f="${f}" value="${esc(x[f] || '')}" ${d}></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`; };
  const muat = async () => { const r = await call('ijazah.get', { rombel_id: rid }); if (!r) return; ij = r; gambar(); saver = AutoSaver(async q => !!(await call('ijazah.simpanNomor', { perubahan: q }, { diam: true })), $('#i-st', el)); App.saverAktif = saver; };
  await muat(); $('#i-r', el).onchange = async e => { if (saver && saver.adaTertunda()) await saver.flush(); rid = e.target.value; await muat(); };
  $('#i-b', el).addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr || !adm1) return; ij.siswa[tr.dataset.s] = Object.assign(ij.siswa[tr.dataset.s] || {}, { [t.dataset.f]: t.value }); saver.ubah(tr.dataset.s, t.dataset.f, t.value); });
  if (adm1) {
    $('#i-fmt', el).onclick = () => unduhExcel('format_nomor_skl_ijazah', ['NISN', 'Nama', 'Nomor SKL', 'Nomor Ijazah', 'Nomor Transkrip'], siswaRombel(rid).map(s => [s.nisn, s.nama, '', '', '']));
    $('#i-imp', el).onchange = async e => { const f = e.target.files[0]; if (!f || !window.XLSX) return; const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false }), byN = {}; (B().siswa || []).forEach(s => byN[s.nisn] = s.id); const p = {}; let n = 0;
      rows.forEach(rw => { const id = byN[String(rw.NISN || rw.nisn || '').trim()]; if (!id) return; const o = {}; [['Nomor SKL', 'no_skl'], ['Nomor Ijazah', 'no_ijazah'], ['Nomor Transkrip', 'no_transkrip']].forEach(([a, b]) => { const v = String(rw[a] === undefined ? '' : rw[a]).trim(); if (v) o[b] = v; }); if (Object.keys(o).length) { p[id] = o; n++; } });
      if (!n) { toast('Tidak ada baris yang cocok (cek kolom NISN).', 'err'); return; }
      const ids = Object.keys(p); for (let i = 0; i < ids.length; i += 40) { const c = {}; ids.slice(i, i + 40).forEach(k => c[k] = p[k]); if (!(await call('ijazah.simpanNomor', { perubahan: c }))) return; } toast(n + ' nomor diimpor.', 'ok'); muat(); };
  }
};
App.views['ijazah-nilai'] = async function (el) {
  const rl = rombelKelola().filter(() => adaRole('admin') || adaRole('guru')); if (!rl.length) { kosongView(el, 'Nilai Transkrip Ijazah', 'SKL & Transkrip Ijazah', 'Menu ini untuk admin dan wali kelas.'); return; }
  let rid = rl[0].id, ij = { nilai: {}, mapel: [] }, mid = '', saver = null;
  el.innerHTML = pageH('Input Nilai Transkrip Ijazah', 'SKL & Transkrip Ijazah') + `<div class="card"><div class="bd"><div class="tools"><select id="n-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><select id="n-m"></select><span class="saved" id="n-st">Tersimpan ✓</span><span class="sp"></span><button class="btn s" id="n-fmt"><i class="fa-solid fa-download"></i> Format Import</button><label class="btn s" style="cursor:pointer"><i class="fa-solid fa-file-import"></i> Import Nilai<input type="file" id="n-imp" accept=".xlsx,.xls,.csv" hidden></label></div><div id="n-b"><div class="sk"></div></div></div></div>`;
  const gambar = () => { const v = ij.nilai[mid] || {}, ss = siswaRombel(rid); $('#n-b', el).innerHTML = `<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama</th><th>NISN</th><th>Nilai (0–100)</th></tr></thead><tbody>${ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td>${esc(s.nisn)}</td><td><input class="cell num" inputmode="decimal" value="${esc(v[s.id] || '')}"></td></tr>`).join('')}</tbody></table></div>`; };
  const muat = async () => { const r = await call('ijazah.get', { rombel_id: rid }); if (!r) return; ij = r; mid = ij.mapel.includes(mid) ? mid : (ij.mapel[0] || ''); $('#n-m', el).innerHTML = ij.mapel.map(m => `<option value="${m}" ${m === mid ? 'selected' : ''}>${esc((M.mapel[m] || {}).nama)}</option>`).join(''); gambar(); };
  const mkSaver = () => { saver = AutoSaver(async q => { const p = {}; Object.keys(q).forEach(s => p[s] = q[s].n); return !!(await call('ijazah.simpanNilai', { rombel_id: rid, mapel_id: mid, perubahan: p }, { diam: true })); }, $('#n-st', el)); App.saverAktif = saver; };
  mkSaver(); await muat();
  const ganti = async () => { if (saver.adaTertunda()) await saver.flush(); };
  $('#n-r', el).onchange = async e => { await ganti(); rid = e.target.value; mid = ''; await muat(); }; $('#n-m', el).onchange = async e => { await ganti(); mid = e.target.value; gambar(); };
  $('#n-b', el).addEventListener('input', e => { const tr = e.target.closest('tr'); if (!tr) return; ij.nilai[mid] = ij.nilai[mid] || {}; ij.nilai[mid][tr.dataset.s] = e.target.value; saver.ubah(tr.dataset.s, 'n', e.target.value); });
  $('#n-fmt', el).onclick = () => unduhExcel('format_nilai_ijazah_' + ((M.mapel[mid] || {}).nama || '').replace(/\W+/g, '_'), ['NISN', 'Nama', 'Nilai'], siswaRombel(rid).map(s => [s.nisn, s.nama, '']));
  $('#n-imp', el).onchange = async e => { const f = e.target.files[0]; if (!f || !window.XLSX || !mid) return; const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false }), byN = {}; siswaRombel(rid).forEach(s => byN[s.nisn] = s.id); const p = {}; let n = 0; rows.forEach(rw => { const id = byN[String(rw.NISN || rw.nisn || '').trim()], v = String(rw.Nilai === undefined ? rw.nilai : rw.Nilai || '').trim(); if (id && v !== '') { p[id] = v; n++; } });
    if (!n) { toast('Tidak ada baris yang cocok.', 'err'); return; } const j = await call('ijazah.simpanNilai', { rombel_id: rid, mapel_id: mid, perubahan: p }); if (j) { toast(n + ' nilai diimpor.', 'ok'); muat(); } };
};
const sklHtml = (sw, rid, ij, status, op) => {
  const s = B().sekolah || {}, set = sklSetelan(), x = ij.siswa[sw.id] || {}, rb = M.rombel[rid] || {}, lulus = status === 'Lulus', rp = (setelan('rapor') || {})[periodeAktif()] || {};
  const ID = { nama: ['Nama', sw.nama], ttl: ['Tempat, tanggal lahir', [sw.tempat_lahir, tglIndo(sw.tanggal_lahir)].filter(Boolean).join(', ')], nisn: ['NISN', sw.nisn], nis: ['NIS', sw.nis], kompetensi: ['Kompetensi keahlian', rb.jurusan], ortu: ['Nama orang tua', [sw.nama_ayah, sw.nama_ibu].filter(Boolean).join(' / ')] };
  return `<div class="paper">${kopHtml(s, true)}<h2 style="text-decoration:underline">SURAT KETERANGAN LULUS</h2><p style="text-align:center">Nomor: ${esc(x.no_skl || '..............')}</p><p>${esc(set.teks1).replace('{sekolah}', esc(s.nama))}</p><table class="id">${set.identitas.map(k => ID[k] ? `<tr><td width="30%">${ID[k][0]}</td><td width="3%">:</td><td>${k === 'nama' ? '<b>' + esc(ID[k][1]) + '</b>' : esc(ID[k][1])}</td></tr>` : '').join('')}</table><p>${esc(set.teks2)}</p><h2 style="font-size:20px;letter-spacing:3px">${esc(lulus ? set.lulus : set.tidak)}</h2><p>${esc(set.teks3)}</p><p>${esc(set.teks4)}</p>
  <div class="ttd"><div></div><div></div><div>${esc(rp.tempat || s.kota || '')}, ${esc(tglIndo(x.tgl || rp.tanggal || s.tanggal_rapor))}<br>${esc(rp.tulis_ks || 'Kepala Sekolah')}${op && op.ttd && gbSekolah('ttd') ? `<div class="sig"><img src="${gbSekolah('ttd')}" alt=""></div>` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b><br>${esc(rp.nip || 'NIP')}. ${esc(s.nip_kepsek || '')}</div></div><!--PG--></div>`;
};
const transkripIjazahHtml = (sw, rid, ij, op) => {
  const s = B().sekolah || {}, rb = M.rombel[rid] || {}, x = ij.siswa[sw.id] || {}, rp = (setelan('rapor') || {})[periodeAktif()] || {}; let g = '', tot = 0, n = 0;
  const baris = urut(ij.mapel.map(m => ({ m, i: infoMapel(m, rb.tingkat, 'ijazah') })), o => String(o.i.kUrut).padStart(5, '0') + String(o.i.urut).padStart(5, '0')).map((o, k) => { const v = (ij.nilai[o.m] || {})[sw.id], nv = num(v); if (nv != null) { tot += nv; n++; } const h = o.i.kelompok !== g ? (g = o.i.kelompok, o.i.kelompok ? `<tr class="grp"><td colspan="3">${esc(o.i.kelompok)}</td></tr>` : '') : ''; return h + `<tr><td class="c">${k + 1}</td><td>${esc(o.i.nama)}</td><td class="c">${v === undefined ? '' : esc(v)}</td></tr>`; }).join('');
  return `<div class="paper">${kopHtml(s, true)}<h2>TRANSKRIP NILAI</h2><table class="id"><tr><td width="28%">Nomor Transkrip</td><td width="3%">:</td><td>${esc(x.no_transkrip || '')}</td></tr><tr><td>Nomor Ijazah</td><td>:</td><td>${esc(x.no_ijazah || '')}</td></tr><tr><td>Nama</td><td>:</td><td><b>${esc(sw.nama)}</b></td></tr><tr><td>Tempat, tanggal lahir</td><td>:</td><td>${esc([sw.tempat_lahir, tglIndo(sw.tanggal_lahir)].filter(Boolean).join(', '))}</td></tr><tr><td>NISN / NIS</td><td>:</td><td>${esc(sw.nisn)} / ${esc(sw.nis)}</td></tr><tr><td>Kompetensi keahlian</td><td>:</td><td>${esc(rb.jurusan)}</td></tr></table>
  <table><thead><tr><th class="c" width="8%">No</th><th>Mata Pelajaran</th><th class="c" width="16%">Nilai</th></tr></thead><tbody>${baris}<tr><td colspan="2" class="c"><b>Rata-rata</b></td><td class="c"><b>${n ? fmt(tot / n, 2) : '-'}</b></td></tr></tbody></table>
  <div class="ttd"><div></div><div></div><div>${esc(rp.tempat || s.kota || '')}, ${esc(tglIndo(x.tgl || rp.tanggal || s.tanggal_rapor))}<br>${esc(rp.tulis_ks || 'Kepala Sekolah')}${op && op.ttd && gbSekolah('ttd') ? `<div class="sig"><img src="${gbSekolah('ttd')}" alt=""></div>` : '<div class="gap"></div>'}<b><u>${esc(s.kepsek || '')}</u></b><br>${esc(rp.nip || 'NIP')}. ${esc(s.nip_kepsek || '')}</div></div><!--PG--></div>`;
};
function cetakIjazahView(jenis) {
  return async function (el) {
    const judul = jenis === 'skl' ? 'Cetak SKL' : 'Cetak Transkrip Nilai Ijazah', rl = rombelKelola();
    if (!rl.length) { kosongView(el, judul, 'SKL & Transkrip Ijazah', 'Tidak ada rombel yang dapat Anda cetak.'); return; }
    el.innerHTML = pageH(judul, 'SKL & Transkrip Ijazah') + '<div class="card"><div class="bd"><div class="sk"></div></div></div>'; if (!(await ext(['KelompokMapel', 'MappingMapel']))) return;
    let rid = rl[0].id, html = '', ij = null;
    el.innerHTML = pageH(judul, 'SKL & Transkrip Ijazah') + `<div class="card"><div class="bd">${opsiBarHtml()}<div class="tools"><select id="c-r">${rl.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><select id="c-s"></select><span class="sp"></span><button class="btn p" id="c-p"><i class="fa-solid fa-print"></i> Cetak / Simpan PDF</button></div><div id="c-pv"></div></div></div>`;
    const gambar = () => { if (!ij) return; const sv = $('#c-s', el).value, ss = siswaRombel(rid).filter(s => sv === '*' || s.id === sv), op = bacaOpsi(el);
      const stat = id => (ij.siswa[id] || {}).status || (((ij.wali || {})[id] || {}).k === 'Lulus' ? 'Lulus' : '');
      const sel2 = jenis === 'skl' ? ss.filter(s => stat(s.id)) : ss.filter(s => stat(s.id) === 'Lulus');
      html = sel2.map(s => jenis === 'skl' ? sklHtml(s, rid, ij, stat(s.id), op) : transkripIjazahHtml(s, rid, ij, op)).join(''); $('#c-pv', el).innerHTML = html ? `<div class="pv">${html}</div>` : '<div class="note">Belum ada siswa dengan status kelulusan. Isi di menu Nomor SKL, Ijazah & Kelulusan atau lewat Kenaikan Kelas (wali).</div>'; };
    const muat = async () => { await muatGambar(['guru:' + ((M.rombel[rid] || {}).wali_id || '')]); $('#c-s', el).innerHTML = '<option value="*">Semua siswa</option>' + siswaRombel(rid).map(s => `<option value="${s.id}">${esc(s.nama)}</option>`).join(''); const [a, b] = await Promise.all([call('ijazah.get', { rombel_id: rid }), call('wali.get', { rombel_id: rid }, { diam: true, senyap: true })]); if (!a) return; ij = a; ij.wali = b ? b.wali : {}; gambar(); };
    await muat(); $('#c-r', el).onchange = e => { rid = e.target.value; muat(); }; $('#c-s', el).onchange = gambar; $$('[data-oc]', el).forEach(i => i.onchange = gambar);
    $('#c-p', el).onclick = () => html ? cetakHtml(judul, html, false, bacaOpsi(el)) : toast('Belum ada yang dicetak.', 'err');
  };
}
App.views['cetak-skl'] = cetakIjazahView('skl'); App.views['cetak-ijazah'] = cetakIjazahView('ijazah');
