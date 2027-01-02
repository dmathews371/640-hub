/* ===== Settings › Integrity: find records that don't add up, and fix them on the database hub =====
   Finds: the same person on People twice, attendance or Driver Issues entered twice, and blank attendance rows
   before someone's hire date or after their last day.
   Fixing is two steps: open the side-by-side, then type CONTINUE. Nothing is ever deleted: merged and extra
   records are hidden, and every change goes in the Change Log.
   Fixes only run on the database hub (test link now, live after move-in). The sheet hub only shows what's found. */
const IG = {heads:null, busy:false, sel:{}};
/* pairs Dave or Erik said are two different people (same phone in a household, say): kept in this browser */
/* pairs Dave or Erik said are two different people: saved in Settings ("Integrity not same") so everyone sees it, plus this browser as a fallback */
function igNot(){ let a = [], b = []; try { a = JSON.parse((S.cfg && S.cfg['integrity not same']) || '[]'); } catch (e) {} try { b = JSON.parse(localStorage.getItem('igNotSame') || '[]'); } catch (e) {} return [...new Set([...(Array.isArray(a) ? a : []), ...b])]; }
async function igNotAdd(k){ let a = []; try { a = JSON.parse((S.cfg && S.cfg['integrity not same']) || '[]'); } catch (e) {} if (!Array.isArray(a)) a = []; if (!a.includes(k)) a.push(k);
  try { localStorage.setItem('igNotSame', JSON.stringify([...new Set([...igNot(), k])])); } catch (e) {}
  try { await setCfg('Integrity not same', JSON.stringify(a)); toast('Saved: two different people.'); } catch (e) { toast('Saved on this computer only: ' + e.message); } }
const igPairKey = (a, b) => [a.id || a.name, b.id || b.name].sort().join('|');
const igDB = () => typeof DBC !== 'undefined' && typeof dbHit === 'function';
const igNm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const igDig = s => String(s ?? '').replace(/\D/g, '');

function igFind(){
  const out = {people:[], att:[], iss:[], blank:[]};
  if (!S.people || !S.att) return out;
  /* same person twice: same name, employee ID, email or phone */
  const ppl = S.people.filter(p => p.status !== 'Removed'), pairs = {};
  const by = (key, why) => { const g = {}; ppl.forEach(p => { const k = key(p); if (k) (g[k] = g[k] || []).push(p); });
    Object.values(g).filter(x => x.length > 1).forEach(x => { for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) {
      const [a, b] = [x[i], x[j]].sort((m, n) => m.row - n.row), k = a.row + '|' + b.row;
      (pairs[k] = pairs[k] || {a, b, why:[]}).why.includes(why) || pairs[k].why.push(why); } }); };
  by(p => igNm(p.name), 'same name');
  by(p => String(p.empId || '').trim(), 'same employee ID');
  by(p => igNm(p.email).includes('@') ? igNm(p.email) : '', 'same email');
  by(p => igDig(p.phone).length >= 10 ? igDig(p.phone).slice(-10) : '', 'same phone');
  const no = igNot(); out.people = Object.values(pairs).filter(x => !no.includes(igPairKey(x.a, x.b)));
  /* attendance entered twice (same person, same day) */
  const ga = {}; S.att.forEach(a => { if (a.name && a.date) (ga[igNm(a.name) + '|' + a.date] = ga[igNm(a.name) + '|' + a.date] || []).push(a); });
  out.att = Object.values(ga).filter(x => x.length > 1);
  /* Driver Issue entered twice */
  const gi = {}; (S.issues || []).forEach(i => { const k = [igNm(i.name), i.date, i.type, i.action || '', igNm(i.what)].join('|'); (gi[k] = gi[k] || []).push(i); });
  out.iss = Object.values(gi).filter(x => x.length > 1);
  /* blank attendance rows that shouldn't be there */
  S.att.forEach(a => { if (a.code || String(a.note || '').trim()) return; const p = person(a.name); if (!p) return;
    const d = pd(a.date), h = pd(p.hire), t = pd(p.term);
    if (d && h && d < h) out.blank.push({a, why:'before hire date ' + p.hire});
    else if (d && t && d > t) out.blank.push({a, why:'after last day ' + p.term}); });
  out.blank.sort((x, y) => (x.a.name > y.a.name ? 1 : -1) || pd(x.a.date) - pd(y.a.date));
  return out;
}

function igCard(){
  if (!isAdmin()) return '';
  const f = igFind(), db = igDB(), n = f.people.length + f.att.length + f.iss.length + f.blank.length;
  const fixBtn = (attr, label) => db ? `<button class="btn red sm" data-act="ig" ${attr}>${label}</button>` : '';
  const sec = (title, help, list) => `<h3 style="margin:16px 0 4px">${esc(title)} <span class="sub">(${list.length ? list.length : 'none'})</span></h3>${list.length ? `<p class="sub" style="margin:0 0 6px">${help}</p>` : ''}`;
  const peopleRows = f.people.map((x, i) => `<tr><td><b>${esc(x.a.name)}</b> <span class="sub">${esc(x.a.id || '')} · ${esc(x.a.status || '')}</span></td><td><b>${esc(x.b.name)}</b> <span class="sub">${esc(x.b.id || '')} · ${esc(x.b.status || '')}</span></td><td>${esc(x.why.join(', '))}</td><td style="white-space:nowrap">${fixBtn(`data-ig="pp" data-i="${i}"`, 'Compare')} <button class="btn ghost sm" data-act="ig" data-ig="notsame" data-i="${i}">Not the same person</button></td></tr>`).join('');
  const dupRows = (list, kind) => list.map((x, i) => `<tr><td><b>${esc(x[0].name)}</b></td><td>${esc(x[0].date)}</td><td>${esc(x.map(r => kind === 'att' ? (r.code || 'blank') + (r.arch ? ' (archive)' : '') : (r.action || r.type || '')).join(' / '))}</td><td>${fixBtn(`data-ig="${kind}" data-i="${i}"`, 'Compare')}</td></tr>`).join('');
  const sel = IG.sel, blankRows = f.blank.map((x, i) => { const k = attKey(x.a); return `<tr><td>${db ? `<input type="checkbox" data-igb="${esc(k)}" ${sel[k] ? 'checked' : ''}>` : ''}</td><td><b>${esc(x.a.name)}</b></td><td>${esc(x.a.date)}</td><td>${esc(x.why)}</td></tr>`; }).join('');
  const nSel = f.blank.filter(x => sel[attKey(x.a)]).length;
  return `<div class="card spad" id="sInteg"><h2 class="sh">Integrity check</h2>
  <p class="sub" style="margin:0 0 6px">Records that don't add up. ${db ? 'Open one to see both side by side, pick what to keep, then type CONTINUE to make the change. Nothing is deleted: extras are hidden, and every change goes in the Change Log.' : 'Fixing these opens on the new database hub (the test link now, this hub after move-in night). Until then this list is for reading only.'}</p>
  ${n ? '' : '<p class="ok" style="margin:6px 0 0">Nothing found.</p>'}
  ${f.people.length ? sec('Same person on People twice', 'Compare shows both records side by side. Merge keeps one, fills in what you pick, moves their attendance, issues and check-ins over, and hides the other.', f.people) + `<table class="tbl"><thead><tr><th>Record 1</th><th>Record 2</th><th>Why</th><th></th></tr></thead><tbody>${peopleRows}</tbody></table>` : ''}
  ${f.att.length ? sec('Attendance entered twice', 'Same person, same day, two rows. Pick the one to keep; the other is hidden.', f.att) + `<table class="tbl"><thead><tr><th>Name</th><th>Day</th><th>Codes</th><th></th></tr></thead><tbody>${dupRows(f.att, 'att')}</tbody></table>` : ''}
  ${f.iss.length ? sec('Driver Issue entered twice', 'Same person, day, type and text. Pick the one to keep; the other is hidden.', f.iss) + `<table class="tbl"><thead><tr><th>Name</th><th>Day</th><th>Action</th><th></th></tr></thead><tbody>${dupRows(f.iss, 'iss')}</tbody></table>` : ''}
  ${f.blank.length ? sec('Blank attendance rows that shouldn\'t be there', 'No code and no note, on a day before the person was hired or after their last day.', f.blank) + `<table class="tbl"><thead><tr><th>${db ? `<input type="checkbox" data-igball ${f.blank.length && nSel === f.blank.length ? 'checked' : ''} title="Select all">` : ''}</th><th>Name</th><th>Day</th><th>Why</th></tr></thead><tbody>${blankRows}</tbody></table>${db ? `<div class="bar" style="margin-top:8px"><button class="btn red sm" data-act="ig" data-ig="blank" ${nSel ? '' : 'disabled'}>Hide ${nSel || ''} selected</button></div>` : ''}` : ''}
  <p class="sub" style="margin:12px 0 0">Covers the last ${typeof ARCH_DAYS !== 'undefined' ? ARCH_DAYS : 60} days of attendance${S.archLoaded ? ' plus the archive' : ''}.</p></div>`;
}

/* ---------- side-by-side windows ---------- */
function igShell(title, body){ return `<div class="dim" data-act="closeDim"><div class="drawer" data-stop style="width:min(980px,96vw)"><h2>${esc(title)}</h2><div id="igBody">${body}</div></div></div>`; }
const IG_SKIP = /^(code|legacy_key|new_hire_setup)$/;
async function igPeopleOpen(i){
  const x = igFind().people[i]; if (!x) return toast('That pair is gone. Refresh.');
  if (!IG.heads) { try { const [h] = await batchGet(['People!A1:AG1']); IG.heads = (h && h[0]) || []; } catch (e) { return toast('Could not read the People headers: ' + e.message); } }
  const T = DBT['People'], ha = dbHit('People', x.a.row), hb = dbHit('People', x.b.row);
  if (!ha || !hb) return toast('These records are not in the database yet. Refresh.');
  const cnt = p => S.att.filter(a => a.name === p.name).length + (S.issues || []).filter(z => z.name === p.name).length;
  IG.m = {x, ha, hb, keep: cnt(x.b) > cnt(x.a) ? 'b' : 'a', fields: []};
  T.cols.forEach((spec, c) => { if (!spec || spec.startsWith('=') || spec.startsWith('x:')) return; const [f, k] = spec.split(':'); if (IG_SKIP.test(f) || k === 'uuid') return;
    IG.m.fields.push({c, f, k, head: IG.heads[c] || f, a: String((x.a._raw || [])[c] ?? ''), b: String((x.b._raw || [])[c] ?? '')}); });
  IG.m.fields.forEach(fl => fl.v = igPick(fl));
  openDim(igShell('Compare: ' + x.a.name + ' and ' + x.b.name, igPeopleBody()));
}
function igPick(fl){ const k = IG.m.keep, mine = fl[k], other = fl[k === 'a' ? 'b' : 'a']; return mine.trim() ? mine : other; }
function igPeopleBody(){
  const m = IG.m, {x} = m, kp = m.keep === 'a' ? x.a : x.b, dp = m.keep === 'a' ? x.b : x.a;
  const rows = m.fields.map((fl, j) => { const A = fl.a.trim(), B = fl.b.trim(), st = A === B ? '' : (!A || !B ? 'miss' : 'diff');
    const bg = st === 'diff' ? 'background:#fff4cc' : st === 'miss' ? 'background:#e6f0ff' : '';
    const use = (s, lab) => st === 'diff' ? ` <button class="btn ghost sm" data-act="ig" data-ig="use" data-j="${j}" data-s="${s}" style="padding:1px 6px">${lab}</button>` : '';
    return `<tr style="${bg}"><td><b>${esc(fl.head)}</b>${st === 'diff' ? '<br><span class="sub">different</span>' : st === 'miss' ? '<br><span class="sub">only on one</span>' : ''}</td><td>${esc(fl.a) || '<span class="sub">blank</span>'}${use('a', 'Use')}</td><td>${esc(fl.b) || '<span class="sub">blank</span>'}${use('b', 'Use')}</td><td><input class="in" data-igv="${j}" value="${esc(fl.v)}" style="width:100%"></td></tr>`; }).join('');
  const same = igNm(x.a.name) === igNm(x.b.name);
  const days = same ? [] : [...new Set(S.att.filter(a => a.name === x.a.name).map(a => a.date))].filter(d => S.att.some(a => a.name === x.b.name && a.date === d));
  const dayLine = same ? 'Both have the same name, so the hub already counts their attendance together. Days entered twice keep the coded row.'
    : days.length ? `Both have a row on ${days.length} day${days.length > 1 ? 's' : ''} (${days.slice(0, 6).join(', ')}${days.length > 6 ? '…' : ''}). A coded row wins over a blank one; if both are coded, ${esc(kp.name)}'s row stays.` : 'No days where both have a row.';
  return `<p class="sub" style="margin:0 0 8px">Yellow: the two records disagree. Blue: only one has it. The last column is what the kept record will say; change anything you need.</p>
  <div class="bar" style="gap:16px;margin:0 0 8px"><b>Keep:</b>
   <label><input type="radio" name="igKeep" data-act="ig" data-ig="keep" value="a" ${m.keep === 'a' ? 'checked' : ''}> ${esc(x.a.id || '')} ${esc(x.a.name)}</label>
   <label><input type="radio" name="igKeep" data-act="ig" data-ig="keep" value="b" ${m.keep === 'b' ? 'checked' : ''}> ${esc(x.b.id || '')} ${esc(x.b.name)}</label></div>
  <div style="max-height:52vh;overflow:auto"><table class="tbl"><thead><tr><th>Field</th><th>${esc(x.a.id || 'Record 1')}</th><th>${esc(x.b.id || 'Record 2')}</th><th>Merged record</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="sub" style="margin:8px 0">${dayLine} ${esc(dp.name)} (${esc(dp.id || '')}) will be hidden, and their attendance, Driver Issues and check-ins move to ${esc(kp.id || '')}.</p>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="ig" data-ig="ppGo">Merge</button></div>`;
}
function igVal(fl){ const s = String(fl.v ?? '').trim().replace(/^'/, '');
  if (fl.k === 'd') { if (!s) return null; const d = pd(s); if (!d) throw new Error(fl.head + ': "' + s + '" is not a date (use m/d/yyyy)'); return isoOf(fd(d)); }
  if (fl.k === 'i' || fl.k === 'n') { if (!s) return null; const n = +s.replace(/[^0-9.-]/g, ''); if (isNaN(n)) throw new Error(fl.head + ' needs a number'); return n; }
  if (fl.k === 'b') return s === '' ? null : /^(true|yes|y|x)$/i.test(s);
  if (fl.k === 'last4') { const d = igDig(s); return d ? d.slice(-4) : null; }
  return s === '' ? null : s; }

function igConfirm(lines, go){
  const b = document.getElementById('igBody'); if (!b) return;
  b.innerHTML = `<p style="margin:0 0 6px"><b>This will:</b></p><ul style="margin:0 0 10px;padding-left:18px">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
   <label class="sub">Type CONTINUE to make the change<br><input class="in" id="igOk" autocomplete="off" style="width:220px;margin-top:4px"></label>
   <p class="bad" id="igErr" style="margin:6px 0 0"></p>
   <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" id="igGo" data-act="ig" disabled>Make the change</button></div>`;
  const ok = document.getElementById('igOk'), btn = document.getElementById('igGo');
  ok.focus(); ok.addEventListener('input', () => { btn.disabled = ok.value.trim() !== 'CONTINUE'; });
  btn.addEventListener('click', async () => { if (ok.value.trim() !== 'CONTINUE' || IG.busy) return; IG.busy = true; btn.disabled = true; btn.textContent = 'Working…';
    try { const msg = await go(); closeDim(); if (typeof dbFull === 'function') dbFull(); await loadAll(); if (typeof msg === 'function') msg(); else toast(msg || 'Done'); }
    catch (e) { const er = document.getElementById('igErr'); if (er) er.textContent = 'Nothing changed: ' + e.message; btn.textContent = 'Make the change'; btn.disabled = false; }
    finally { IG.busy = false; } });
}

async function igPeopleGo(){
  const m = IG.m, kp = m.keep === 'a' ? m.x.a : m.x.b, dp = m.keep === 'a' ? m.x.b : m.x.a, kh = m.keep === 'a' ? m.ha : m.hb, dh = m.keep === 'a' ? m.hb : m.ha;
  const set = {}, lines = [];
  try { m.fields.forEach(fl => { const now = igVal(fl), was = kh.rec[fl.f] ?? null; if (JSON.stringify(now) !== JSON.stringify(was)) { set[fl.f] = now; lines.push(`${esc(fl.head)}: ${esc(fl[m.keep] || 'blank')} → <b>${esc(fl.v || 'blank')}</b>`); } }); }
  catch (e) { return toast(e.message); }
  igConfirm([`Keep <b>${esc(kp.id || '')} ${esc(kp.name)}</b>${lines.length ? ' and change:<ul style="padding-left:18px;margin:4px 0">' + lines.map(l => '<li>' + l + '</li>').join('') + '</ul>' : ' as it is'}`,
    `Move ${esc(dp.name)}'s attendance, Driver Issues and check-ins to ${esc(kp.id || '')}`,
    `Hide <b>${esc(dp.id || '')} ${esc(dp.name)}</b> (it stays in the database, marked merged)`], async () => {
      const {data, error} = await DBC.rpc('hub_merge_people', {p_keep: kh.id, p_dup: dh.id, p_set: set});
      if (error) throw new Error(error.message);
      const r = data || {}, name = r.name || kp.name;
      return () => { toast(`Merged into ${r.kept}: ${r['attendance moved'] || 0} attendance rows, ${r['issues moved'] || 0} issues, ${r['check-ins moved'] || 0} check-ins moved${r['same-day rows hidden'] ? `, ${r['same-day rows hidden']} same-day rows hidden` : ''}.`); igAfter(name); };
    });
}
/* the one card that's left: show what's still blank and open the normal People form to fill it in */
function igAfter(name){
  const p = person(name); if (!p) return;
  const T = DBT['People'], h = dbHit('People', p.row), heads = IG.heads || [];
  const notNow = p.status === 'Terminated' ? /^(needs_review)$/ : /^(term_date|term_reason|rehire_ok|needs_review)$/;   /* a term date is only missing for someone who left */
  const gaps = T.cols.map((spec, c) => { const f = (spec || '').split(':')[0]; return f && !IG_SKIP.test(f) && !notNow.test(f) && !spec.startsWith('=') && !spec.startsWith('x:') && h && (h.rec[f] == null || h.rec[f] === '') ? heads[c] || f : null; }).filter(Boolean);
  openDim(igShell(p.name + ' (' + (p.id || '') + ')', `<p style="margin:0 0 8px">Merged. This is the one record now.</p>
   ${gaps.length ? `<p class="sub" style="margin:0 0 4px">Still blank:</p><p style="margin:0 0 10px">${gaps.map(g => `<span style="display:inline-block;background:#e6f0ff;border-radius:6px;padding:2px 8px;margin:2px">${esc(g)}</span>`).join('')}</p>` : '<p class="ok">Nothing blank.</p>'}
   <div class="actions"><button class="btn ghost" data-act="closeDim">Done</button><button class="btn red" data-act="ig" data-ig="fill" data-n="${esc(p.name)}">Fill in missing info</button></div>`));
}

function igDupOpen(kind, i){
  const f = igFind(), x = (kind === 'att' ? f.att : f.iss)[i]; if (!x) return toast('That one is gone. Refresh.');
  const tabOf = r => kind === 'att' ? (r.arch ? 'Attendance Archive' : 'Attendance') : 'Driver Issues';
  const hits = x.map(r => dbHit(tabOf(r), r.row)); if (hits.some(h => !h)) return toast('Not in the database yet. Refresh.');
  const flds = kind === 'att' ? [['Code', 'code'], ['Min late', 'min'], ['Excused', 'exc'], ['Doctor note', 'doc'], ['Note', 'note'], ['Entered by', 'by']]
    : [['Type', 'type'], ['What happened', 'what'], ['Action', 'action'], ['Manager', 'mgr'], ['Open / closed', 'open'], ['Closed', 'closed']];
  const keepDef = x.findIndex(r => kind === 'att' ? r.code : true); IG.d = {kind, x, hits, keep: keepDef < 0 ? 0 : keepDef};
  const show = v => v === true ? 'Yes' : v === false ? 'No' : String(v ?? '');
  const rows = flds.map(([lab, k]) => { const vals = x.map(r => show(r[k])), diff = new Set(vals).size > 1;
    return `<tr style="${diff ? 'background:#fff4cc' : ''}"><td><b>${lab}</b></td>${vals.map(v => `<td>${esc(v) || '<span class="sub">blank</span>'}</td>`).join('')}</tr>`; }).join('');
  openDim(igShell((kind === 'att' ? 'Attendance' : 'Driver Issue') + ' entered twice: ' + x[0].name + ', ' + x[0].date,
    `<p class="sub" style="margin:0 0 8px">Yellow rows are where they differ. Keep one; the other is hidden.</p>
    <table class="tbl"><thead><tr><th></th>${x.map((r, j) => `<th><label><input type="radio" name="igDk" data-act="ig" data-ig="dkeep" value="${j}" ${j === IG.d.keep ? 'checked' : ''}> Keep this one</label></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="ig" data-ig="dupGo">Keep the selected one</button></div>`));
}
function igDupGo(){
  const d = IG.d, kind = d.kind, hide = d.hits.filter((h, j) => j !== d.keep), k = d.x[d.keep];
  igConfirm([`Keep ${kind === 'att' ? `the ${esc(k.code || 'blank')} row` : `the ${esc(k.action || k.type || '')} issue`} for <b>${esc(k.name)}</b> on ${esc(k.date)}`,
    `Hide the other ${hide.length > 1 ? hide.length + ' rows' : 'row'} (it stays in the database, marked as entered twice)`], async () => {
      const {data, error} = await DBC.rpc('hub_hide', {p_table: kind === 'att' ? 'attendance' : 'driver_issues', p_ids: hide.map(h => h.id), p_why: 'Integrity check: entered twice'});
      if (error) throw new Error(error.message); return `Done: ${data} hidden.`; });
}
function igBlankGo(){
  const list = igFind().blank.filter(x => IG.sel[attKey(x.a)]), hits = list.map(x => dbHit(x.a.arch ? 'Attendance Archive' : 'Attendance', x.a.row)).filter(Boolean);
  if (!hits.length) return toast('Select at least one row.');
  const byName = {}; list.forEach(x => (byName[x.a.name] = byName[x.a.name] || []).push(x.a.date));
  openDim(igShell('Hide blank attendance rows', ''));
  igConfirm([...Object.entries(byName).map(([n, ds]) => `<b>${esc(n)}</b>: ${ds.length} row${ds.length > 1 ? 's' : ''} (${esc(ds.join(', '))})`), 'Hide them (they stay in the database, marked as blank rows outside the person\'s dates)'], async () => {
    const {data, error} = await DBC.rpc('hub_hide', {p_table: 'attendance', p_ids: hits.map(h => h.id), p_why: 'Integrity check: blank row outside hire / last day'});
    if (error) throw new Error(error.message); IG.sel = {}; return `Done: ${data} rows hidden.`; });
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-ig],[data-igb],[data-igball]'); if (!t) return;
  if (t.dataset.igb !== undefined) { IG.sel[t.dataset.igb] = t.checked; render(); return; }
  if (t.dataset.igball !== undefined) { igFind().blank.forEach(x => IG.sel[attKey(x.a)] = t.checked); render(); return; }
  const a = t.dataset.ig;
  if (a === 'notsame') { const x = igFind().people[+t.dataset.i]; if (x && confirm(`${x.a.name} (${x.a.id}) and ${x.b.name} (${x.b.id}) are two different people?`)) igNotAdd(igPairKey(x.a, x.b)).then(render); return; }
  if (!igDB() && a !== 'keep') return toast('Fixing opens on the database hub (test link now, live after move-in).');
  if (a === 'pp') igPeopleOpen(+t.dataset.i);
  else if (a === 'att' || a === 'iss') igDupOpen(a, +t.dataset.i);
  else if (a === 'blank') igBlankGo();
  else if (a === 'keep') { IG.m.keep = t.value; IG.m.fields.forEach(fl => fl.v = igPick(fl)); document.getElementById('igBody').innerHTML = igPeopleBody(); }
  else if (a === 'use') { const fl = IG.m.fields[+t.dataset.j]; fl.v = fl[t.dataset.s]; const inp = document.querySelector(`[data-igv="${t.dataset.j}"]`); if (inp) inp.value = fl.v; }
  else if (a === 'ppGo') igPeopleGo();
  else if (a === 'dkeep') IG.d.keep = +t.value;
  else if (a === 'dupGo') igDupGo();
  else if (a === 'fill') { const p = person(t.dataset.n); closeDim(); if (p) openDim(personForm(p)); }
});
document.addEventListener('input', e => { const t = e.target.closest('[data-igv]'); if (t && IG.m) IG.m.fields[+t.dataset.igv].v = t.value; });

