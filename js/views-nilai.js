// ============================================================
// views-nilai.js — Input nilai, tujuan pembelajaran, wali kelas, ekskul (optimistic UI + autosimpan)
// ============================================================
'use strict';
const SIKAP = [['', '—'], ['SB', 'Sangat Baik'], ['B', 'Baik'], ['C', 'Cukup'], ['K', 'Kurang']];
const opsiSikap = v => SIKAP.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');

/** Muat awal di latar belakang supaya klik menu terasa instan. */
App.prefetch = async function () {
  const m = me(); if (m.role !== 'guru' || !(m.mengajar || []).length) return;
  const ids = m.mengajar.filter(id => !S.nilai[id]).slice(0, 10); if (!ids.length) return;
  const r = await call('batch', { calls: ids.map(id => ({ action: 'nilai.get', data: { pembelajaran_id: id } })) }, { diam: true, senyap: true });
  if (r) r.forEach((x, i) => { if (x && x.success) S.nilai[ids[i]] = x.data; });
};

App.views.nilai = async function (el, arg) {
  const m = me(), staff = adaRole('admin', 'kepsek');
  const ids = staff ? urut(B().pembelajaran || [], p => namaPemb(p)).map(p => p.id) : (m.mengajar || []);
  if (!ids.length) { el.innerHTML = pageH('Input Nilai Rapor', 'Penilaian') + '<div class="card"><div class="empty">Anda belum memiliki pembelajaran. Hubungi administrator.</div></div>'; return; }
  let cur = ids.includes(arg) ? arg : (S.lastPemb && ids.includes(S.lastPemb) ? S.lastPemb : ids[0]);
  el.innerHTML = pageH('Input Nilai Rapor', 'Penilaian') + `<div class="card"><div class="bd">
    <div class="tools"><select id="n-p" style="min-width:220px">${ids.map(id => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(namaPemb(M.pemb[id]))}</option>`).join('')}</select>
    <span class="saved" id="n-st">Tersimpan ✓</span><span class="sp"></span><span id="n-info" class="crumb"></span>
    <button class="btn s" id="n-tp"><i class="fa-solid fa-list-check"></i> Tujuan Pembelajaran</button><button class="btn s" id="n-auto"><i class="fa-solid fa-wand-magic-sparkles"></i> Isi deskripsi otomatis</button><button class="btn s" id="n-xls"><i class="fa-solid fa-file-excel"></i> Excel</button></div>
    <div class="note info" style="margin-bottom:10px">Nilai tersimpan otomatis. Anda dapat menempel (paste) kolom nilai dari Excel. Nilai di bawah KKM tampil merah.</div>
    <div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th><th>Nilai</th><th>Sikap</th><th style="min-width:280px">Deskripsi Capaian</th></tr></thead><tbody id="n-body"></tbody></table></div></div></div>`;
  const badge = $('#n-st', el); let data = null, editable = false, saver = null;
  const gambar = () => {
    const p = M.pemb[cur], kkm = Number(p.kkm) || 75, ss = siswaRombel(p.rombel_id), v = (data && data.nilai) || {};
    $('#n-info', el).textContent = `KKM ${kkm} · ${ss.length} siswa` + (data && data.ringkas ? ` · terisi ${data.ringkas.terisi}/${ss.length} · rata-rata ${fmt(num(data.ringkas.rata))}` : '');
    $('#n-body', el).innerHTML = ss.map((s, i) => { const x = v[s.id] || {}, n = num(x.n); const d = editable ? '' : 'disabled';
      return `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td><input class="cell num ${n != null && n < kkm ? 'low' : ''}" data-f="n" inputmode="decimal" value="${esc(x.n || '')}" ${d}></td>
      <td><select class="cell sel" data-f="s" ${d}>${opsiSikap(x.s || '')}</select></td><td><textarea class="cell" data-f="d" rows="1" ${d}>${esc(x.d || '')}</textarea></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">Rombel ini belum memiliki siswa.</td></tr>';
  };
  async function buka() {
    S.lastPemb = cur; data = S.nilai[cur] || null; editable = data ? data.editable : false;
    if (data) gambar(); else $('#n-body', el).innerHTML = '<tr><td colspan="5"><div class="sk"></div><div class="sk"></div><div class="sk"></div></td></tr>';
    const r = await call('nilai.get', { pembelajaran_id: cur }, { diam: !!data }); if (!r) return;
    if (!saver || !saver.adaTertunda()) { S.nilai[cur] = r; data = r; editable = r.editable; gambar(); }   // jangan timpa ketikan yang belum terkirim
    saver = AutoSaver(async q => {
      const j = await call('nilai.simpan', { pembelajaran_id: cur, perubahan: q }, { diam: true, senyap: false });
      if (j) { data.ringkas = j.ringkas; $('#n-info', el).textContent = $('#n-info', el).textContent.replace(/ · terisi.*$/, '') + ` · terisi ${j.ringkas.terisi}/${siswaRombel(M.pemb[cur].rombel_id).length} · rata-rata ${fmt(num(j.ringkas.rata))}`; }
      return !!j;
    }, badge); App.saverAktif = saver;
  }
  await buka();
  const body = $('#n-body', el);
  body.addEventListener('input', e => {
    const t = e.target, tr = t.closest('tr'); if (!tr || !editable) return; const sid = tr.dataset.s, f = t.dataset.f;
    data.nilai = data.nilai || {}; data.nilai[sid] = data.nilai[sid] || {}; data.nilai[sid][f] = t.value;
    if (f === 'n') { const n = num(t.value), kkm = Number(M.pemb[cur].kkm) || 75; t.classList.toggle('low', n != null && n < kkm); }
    saver.ubah(sid, f, t.value);
  });
  body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f === 'n') { e.preventDefault(); const nx = e.target.closest('tr').nextElementSibling; if (nx) $('[data-f=n]', nx).focus(); } });
  body.addEventListener('paste', e => {
    if (!editable || e.target.dataset.f !== 'n') return;
    const baris = (e.clipboardData.getData('text') || '').split(/\r?\n/).filter(x => x !== '');
    if (baris.length < 2) return; e.preventDefault();
    let tr = e.target.closest('tr');
    baris.forEach(b => { if (!tr) return; const i = $('[data-f=n]', tr); i.value = b.split('\t')[0].trim(); i.dispatchEvent(new Event('input', { bubbles: true })); tr = tr.nextElementSibling; });
  });
  $('#n-p', el).onchange = async e => { if (saver && saver.adaTertunda()) await saver.flush(); cur = e.target.value; history.replaceState(null, '', '#nilai/' + cur); buka(); };
  $('#n-xls', el).onclick = () => { const p = M.pemb[cur], v = (data && data.nilai) || {}; unduhExcel('Nilai_' + namaPemb(p).replace(/\W+/g, '_'), ['No', 'Nama', 'NISN', 'Nilai', 'Sikap', 'Deskripsi'], siswaRombel(p.rombel_id).map((s, i) => [i + 1, s.nama, s.nisn, (v[s.id] || {}).n || '', (v[s.id] || {}).s || '', (v[s.id] || {}).d || ''])); };
  $('#n-tp', el).onclick = () => {
    const tp = (data && data.tp) || [];
    const dlg = modal(`<div class="hd"><span>Tujuan Pembelajaran — ${esc(namaPemb(M.pemb[cur]))}</span><button data-x>×</button></div><div class="bd"><p class="crumb">Satu tujuan pembelajaran per baris. Dipakai untuk membuat deskripsi capaian otomatis.</p><textarea id="tp-t" class="in" style="width:100%;min-height:200px" ${editable ? '' : 'readonly'}>${esc(tp.map(x => x.desk).join('\n'))}</textarea></div>${editable ? '<div class="ft"><button class="btn" data-x>Batal</button><button class="btn p" id="tp-s">Simpan</button></div>' : ''}`, { cls: 'lg' });
    if (editable) dlg.$('#tp-s').onclick = async () => { const list = dlg.$('#tp-t').value.split('\n').map(x => x.trim()).filter(Boolean).map((d, i) => ({ kode: String(i + 1), desk: d }));
      const r = await call('tp.simpan', { pembelajaran_id: cur, tp: list }); if (r) { data.tp = r.tp; dlg.close(); toast('Tujuan pembelajaran tersimpan.', 'ok'); } };
  };
  $('#n-auto', el).onclick = () => {
    if (!editable) return; const tp = (data.tp || []).map(x => x.desk); if (!tp.length) { toast('Isi Tujuan Pembelajaran terlebih dahulu.', 'err'); return; }
    const kkm = Number(M.pemb[cur].kkm) || 75; let n = 0;
    $$('tr[data-s]', body).forEach(tr => {
      const sid = tr.dataset.s, x = (data.nilai || {})[sid] || {}, v = num(x.n), ta = $('[data-f=d]', tr);
      if (v == null || (x.d || '').trim()) return;
      const teks = v >= kkm ? 'Menunjukkan penguasaan yang baik dalam ' + tp.slice(0, 2).join(' dan ').toLowerCase() + (tp[2] ? ', serta mulai berkembang pada ' + tp[2].toLowerCase() : '') + '.' : 'Perlu bimbingan lebih lanjut dalam ' + tp.slice(0, 2).join(' dan ').toLowerCase() + '.';
      ta.value = teks; ta.dispatchEvent(new Event('input', { bubbles: true })); n++;
    });
    toast(n ? n + ' deskripsi diisi (yang sudah ada tidak diubah).' : 'Tidak ada deskripsi kosong yang perlu diisi.', n ? 'ok' : '');
  };
};

// ---------------- Wali kelas ----------------
App.views.wali = async function (el, arg) {
  const m = me(), rombel = (m.wali || []).map(id => M.rombel[id]).filter(Boolean);
  if (!rombel.length) { el.innerHTML = pageH('Wali Kelas', 'Data Wali Kelas') + '<div class="card"><div class="empty">Anda bukan wali kelas.</div></div>'; return; }
  let rid = rombel[0].id, tab = arg || 'hadir', data = {}, ekskul = {}, saver = null, saverE = null;
  el.innerHTML = pageH('Data Wali Kelas', 'Wali Kelas') + `<div class="card"><div class="bd"><div class="tools"><select id="w-r">${rombel.map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><span class="saved" id="w-st">Tersimpan ✓</span><span class="sp"></span></div>
    <div class="tabs" id="w-tabs">${[['hadir', 'Kehadiran'], ['catat', 'Catatan Wali'], ['naik', 'Kenaikan Kelas'], ['eks', 'Nilai Ekskul']].map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div><div id="w-body"><div class="sk"></div><div class="sk"></div></div></div></div>`;
  const badge = $('#w-st', el);
  const gambar = () => {
    const ss = siswaRombel(rid), w = x => data[x] || {}, ek = Object.keys(ekskul).length ? (B().ekskul || []) : (B().ekskul || []);
    let h = '<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th>';
    if (tab === 'hadir') h += '<th>Sakit</th><th>Izin</th><th>Tanpa Keterangan</th></tr></thead><tbody>' + ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td>${['s', 'i', 'a'].map(f => `<td><input class="cell num" data-f="${f}" inputmode="numeric" value="${esc(w(s.id)[f] || '')}"></td>`).join('')}</tr>`).join('');
    if (tab === 'catat') h += '<th style="min-width:300px">Catatan Wali Kelas</th></tr></thead><tbody>' + ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td><textarea class="cell" rows="1" data-f="cat">${esc(w(s.id).cat || '')}</textarea></td></tr>`).join('');
    if (tab === 'naik') h += '<th>Status</th><th>Ke Kelas / Keterangan</th></tr></thead><tbody>' + ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td><select class="cell sel" data-f="k">${['', 'Naik', 'Tidak Naik', 'Lulus', 'Tidak Lulus'].map(k => `<option ${k === (w(s.id).k || '') ? 'selected' : ''} value="${k}">${k || '—'}</option>`).join('')}</select></td><td><input class="cell" data-f="kk" value="${esc(w(s.id).kk || '')}" placeholder="mis. XI TKJ 1"></td></tr>`).join('');
    if (tab === 'eks') h += ek.map(e => `<th>${esc(e.nama)}</th>`).join('') + '</tr></thead><tbody>' + ss.map((s, i) => `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td>${ek.map(e => `<td><select class="cell sel" data-e="${e.id}">${opsiSikap(((ekskul[e.id] || {})[s.id] || {}).p || '')}</select></td>`).join('')}</tr>`).join('');
    $('#w-body', el).innerHTML = h + '</tbody></table></div>' + (tab === 'eks' && !ek.length ? '<div class="empty">Belum ada ekstrakurikuler. Admin dapat menambahkannya di Data Referensi.</div>' : '');
  };
  async function muat() {
    const r = await call('wali.get', { rombel_id: rid }); if (!r) return; data = r.wali || {}; ekskul = r.ekskul || {}; gambar();
    saver = AutoSaver(async q => !!(await call('wali.simpan', { rombel_id: rid, perubahan: q }, { diam: true })), badge);
    saverE = AutoSaver(async q => {
      const per = {}; Object.keys(q).forEach(k => { const [e, s] = k.split('|'); per[e] = per[e] || {}; per[e][s] = q[k]; });
      for (const e in per) if (!(await call('ekskul.simpan', { ekskul_id: e, perubahan: per[e] }, { diam: true }))) return false; return true;
    }, badge);
    App.saverAktif = { adaTertunda: () => saver.adaTertunda() || saverE.adaTertunda() };
  }
  await muat();
  $('#w-r', el).onchange = async e => { rid = e.target.value; $('#w-body', el).innerHTML = '<div class="sk"></div>'; await muat(); };
  $('#w-tabs', el).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; $$('#w-tabs button', el).forEach(x => x.classList.toggle('on', x === b)); gambar(); };
  $('#w-body', el).addEventListener('input', e => {
    const t = e.target, tr = t.closest('tr'); if (!tr) return; const sid = tr.dataset.s;
    if (t.dataset.e) { ekskul[t.dataset.e] = ekskul[t.dataset.e] || {}; ekskul[t.dataset.e][sid] = Object.assign(ekskul[t.dataset.e][sid] || {}, { p: t.value }); saverE.ubah(t.dataset.e + '|' + sid, 'p', t.value); return; }
    if (t.dataset.f === 's' || t.dataset.f === 'i' || t.dataset.f === 'a') t.value = t.value.replace(/\D/g, '').slice(0, 3);
    data[sid] = Object.assign(data[sid] || {}, { [t.dataset.f]: t.value }); saver.ubah(sid, t.dataset.f, t.value);
  });
};

// ---------------- Nilai ekskul untuk pembina ----------------
App.views.ekskul = async function (el) {
  const m = me(), list = (m.pembina || []).map(id => M.ekskul[id]).filter(Boolean);
  if (!list.length) { el.innerHTML = pageH('Nilai Ekstrakurikuler', 'Penilaian') + '<div class="card"><div class="empty">Anda bukan pembina ekstrakurikuler.</div></div>'; return; }
  let eid = list[0].id, rid = (B().rombel || [])[0] ? urut(B().rombel, r => r.nama)[0].id : '', data = {}, saver = null;
  el.innerHTML = pageH('Nilai Ekstrakurikuler', 'Penilaian') + `<div class="card"><div class="bd"><div class="tools"><select id="e-e">${list.map(e => `<option value="${e.id}">${esc(e.nama)}</option>`).join('')}</select><select id="e-r">${urut(B().rombel || [], r => r.nama).map(r => `<option value="${r.id}">${esc(r.nama)}</option>`).join('')}</select><span class="saved" id="e-st">Tersimpan ✓</span></div><div id="e-body"><div class="sk"></div></div></div></div>`;
  const gambar = () => { const ss = siswaRombel(rid); $('#e-body', el).innerHTML = `<div class="tbl-wrap"><table class="t resp"><thead><tr><th>No</th><th>Nama Siswa</th><th>Predikat</th><th>Keterangan</th></tr></thead><tbody>${ss.map((s, i) => { const x = data[s.id] || {}; return `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(s.nama)}</td><td><select class="cell sel" data-f="p">${opsiSikap(x.p || '')}</select></td><td><input class="cell" data-f="k" value="${esc(x.k || '')}"></td></tr>`; }).join('') || '<tr><td colspan="4" class="empty">Tidak ada siswa.</td></tr>'}</tbody></table></div>`; };
  async function muat() { const r = await call('ekskul.get', { ekskul_id: eid }); if (!r) return; data = r.data || {}; gambar();
    saver = AutoSaver(async q => !!(await call('ekskul.simpan', { ekskul_id: eid, perubahan: q }, { diam: true })), $('#e-st', el)); App.saverAktif = saver; }
  await muat();
  $('#e-e', el).onchange = async e => { eid = e.target.value; await muat(); }; $('#e-r', el).onchange = e => { rid = e.target.value; gambar(); };
  $('#e-body', el).addEventListener('input', e => { const t = e.target, tr = t.closest('tr'); if (!tr) return; data[tr.dataset.s] = Object.assign(data[tr.dataset.s] || {}, { [t.dataset.f]: t.value }); saver.ubah(tr.dataset.s, t.dataset.f, t.value); });
};
