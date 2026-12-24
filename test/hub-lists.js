/* ===== Settings › Lists: the drop-down lists, edited in the hub (Dave 12/24).
   Each list is one column of the Lists tab. Add, rename, reorder or retire items.
   Retired items leave the drop-downs; old records keep them.
   Items the hub's rules look for by name can't be renamed (the rule would stop working).
   A rename also changes every People / Driver Issues record that has the old name.
   Attendance codes: the flags (worked, compliance, training, points) are edited here; the codes themselves are set in the hub. ===== */
const LS_MAX=29; /* the hub reads Lists rows 2-30 */
const LS_DEF=[
  {k:'status',c:0,t:'People status',d:'The status on each person.',rec:'people',f:'status',col:'C'},
  {k:'group',c:1,t:'Groups',d:'A new group works for People and attendance. Check-in, the THD plan file and the route file only know FDC, DFS and ProHub; tell Claude if a new group needs those.',rec:'people',f:'group',col:'D'},
  {k:'position',c:2,t:'Positions',d:'The position on each person. Pay by position is set on the Pay tab.',rec:'people',f:'position',col:'E'},
  {k:'start',c:3,t:'Start times',d:'Start times offered on the person form.',rec:'people',f:'start',col:'F'},
  {k:'via',c:4,t:'Hired through',d:'Who the person was hired through.',rec:'people',f:'via',col:'G'},
  {k:'reason',c:5,t:'Term reasons',d:'Why a person left.',rec:'people',f:'reason',col:'L'},
  {k:'itype',c:11,t:'Issue types',d:'Types on Driver Issues.',rec:'issues',f:'type',col:'D'},
  {k:'action',c:12,t:'Actions taken',d:'Actions on Driver Issues.',rec:'issues',f:'action',col:'F'}];
const LS_LET='ABCDEFGHIJKLM';
/* Names the hub's code looks for. Rename is off for these; retire is off for statuses and groups. */
const LS_LOCK={status:['Offered','Active','On leave','Terminated','Never started','Not in Dallas'],group:['FDC','DFS','ProHub'],
  position:['Driver','Relay Driver','Shuttle Driver','Floater','Trainee','Travel Driver','ProHub Box','ProHub Flat','ProHub Helper','ADL - Driver','ADL - Helper','FDC Clerk','PRR','BOPIS'],
  via:['Estes','People Source','Other contractor'],reason:['Quit or resigned','Fired: conduct','Fired: attendance','Never started','Other'],
  itype:['Driver issue','Compliance','Attendance','Premium early - review','Scorecard - review'],action:['Coaching','Verbal','Written','Final','Termination','None','Excused','Excuse pending'],start:[]};
const LS_NORET={status:1,group:1};
function lsItems(d){return (S.lists.raw||[]).slice(1,LS_MAX+1).map(r=>r[d.c]).filter(v=>v!==undefined&&v!==null&&String(v).trim()!=='').map(String)}
function lsUse(d,v){const L=d.rec==='people'?S.people:(S.issues||[]);return L.filter(x=>String(x[d.f]??'')===v).length}
function lsRow(d,v,orig){const lock=orig&&(LS_LOCK[d.k]||[]).includes(orig),n=orig?lsUse(d,orig):0;
  return `<div class="lsrow" data-orig="${esc(orig||'')}"><input class="in lsv" value="${esc(v)}" ${lock?'readonly title="The hub uses this name in its rules, so it can\'t be renamed"':''}>
    <span class="sub lsn">${orig?(n?n+' '+(d.rec==='people'?(n===1?'person':'people'):(n===1?'issue':'issues')):'not used'):'new'}${lock?' · used by hub rules':''}</span>
    <button type="button" class="xbtn" data-act="lsUp" title="Move up">↑</button><button type="button" class="xbtn" data-act="lsDn" title="Move down">↓</button>
    ${lock&&LS_NORET[d.k]?'<span class="lsx"></span>':`<button type="button" class="btn ghost sm lsret" data-act="lsRet">${orig?'Retire':'Remove'}</button>`}</div>`}
function lsCard(d){return `<div class="card spad lscard" data-ls="${d.k}"><h2 class="sh">${esc(d.t)}</h2><p class="sub" style="margin:0 0 10px">${esc(d.d)}</p>
  <div class="lsrows">${lsItems(d).map(v=>lsRow(d,v,v)).join('')}</div>
  <div class="lsadd"><input class="in lsnew" placeholder="Add an item"><button type="button" class="btn ghost sm" data-act="lsAdd">Add</button></div>
  <div class="bar" style="justify-content:flex-end;margin-top:8px"><span class="sub lsmsg" style="margin:0 auto 0 0"></span><button type="button" class="btn red sm" data-act="lsSave">Save ${esc(d.t.toLowerCase())}</button></div></div>`}
function lsCodes(){const raw=S.lists.raw||[],rows=raw.map((r,i)=>({r,i})).slice(1,LS_MAX+1).filter(x=>x.r[6]);
  const ck=(v,c)=>`<input type="checkbox" class="${c}" ${v==='Yes'?'checked':''}>`;
  return `<div class="card spad" id="lsCodes"><h2 class="sh">Attendance codes</h2><p class="sub" style="margin:0 0 10px">What each code does for pay and points. New codes are added by Claude, because each one also sets what needs a note and what can be excused.</p>
  <table class="t stab"><thead><tr><th>Code</th><th>Counts as worked</th><th>Gets compliance pay</th><th>Training day</th><th>Points if not excused</th></tr></thead><tbody>
  ${rows.map(x=>`<tr data-r="${x.i+1}" data-code="${esc(x.r[6])}"><td>${esc(x.r[6])}</td><td>${ck(x.r[7],'lc-w')}</td><td>${ck(x.r[8],'lc-c')}</td><td>${ck(x.r[9],'lc-t')}</td><td><input class="in lc-p" inputmode="decimal" style="width:70px" value="${esc(x.r[10]??0)}"></td></tr>`).join('')}</tbody></table>
  <div class="bar" style="justify-content:flex-end;margin-top:8px"><span class="sub" id="lcMsg" style="margin:0 auto 0 0"></span><button type="button" class="btn red sm" data-act="lcSave">Save attendance codes</button></div></div>`}
function listsPane(){return lsCodes()+LS_DEF.map(lsCard).join('')}
async function lsSave(card){const d=LS_DEF.find(x=>x.k===card.dataset.ls),msg=card.querySelector('.lsmsg');
  const rows=[...card.querySelectorAll('.lsrow')].map(r=>({orig:r.dataset.orig,v:r.querySelector('.lsv').value.trim(),ret:r.classList.contains('ret')}));
  const keep=rows.filter(r=>!r.ret&&r.v),vals=keep.map(r=>r.v);
  const dup=vals.find((v,i)=>vals.findIndex(w=>w.toLowerCase()===v.toLowerCase())!==i);
  if(dup){msg.textContent=dup+' is listed twice.';return}
  if(!vals.length){msg.textContent='Keep at least one item.';return}
  if(vals.length>LS_MAX){msg.textContent='Up to '+LS_MAX+' items. Retire one first.';return}
  const ren=keep.filter(r=>r.orig&&r.v!==r.orig),L=LS_LET[d.c];
  const recs=ren.flatMap(r=>(d.rec==='people'?S.people:(S.issues||[])).filter(x=>String(x[d.f]??'')===r.orig).map(x=>({x,to:r.v})));
  if(recs.length&&!confirm(ren.map(r=>`"${r.orig}" → "${r.v}"`).join('\n')+`\n\nThis also changes ${recs.length} ${d.rec==='people'?'People':'Driver Issues'} record${recs.length===1?'':'s'} to the new name. Go ahead?`))return;
  const data=[{range:`Lists!${L}2:${L}${LS_MAX+1}`,values:Array.from({length:LS_MAX},(_,i)=>[vals[i]??''])}];
  recs.forEach(({x,to})=>data.push({range:`${d.rec==='people'?'People':"'Driver Issues'"}!${d.col}${x.row}`,values:[[to]]}));
  msg.textContent='Saving…';
  try{await write(data);const ret=rows.filter(r=>r.ret&&r.orig).length;
    toast(`${d.t} saved${ren.length?` · ${ren.length} renamed`:''}${ret?` · ${ret} retired`:''}${recs.length?` · ${recs.length} records updated`:''}`);await loadAll()}
  catch(e){msg.textContent='Not saved: '+e.message}}
async function lcSave(){const box=document.getElementById('lsCodes'),data=[];let bad='';
  box.querySelectorAll('tbody tr').forEach(tr=>{const p=tr.querySelector('.lc-p').value.trim(),n=p===''?0:Number(p);if(!(n>=0&&n<=10))bad=tr.dataset.code;
    data.push({range:`Lists!H${tr.dataset.r}:K${tr.dataset.r}`,values:[[tr.querySelector('.lc-w').checked?'Yes':'No',tr.querySelector('.lc-c').checked?'Yes':'No',tr.querySelector('.lc-t').checked?'Yes':'No',n]]})});
  const m=document.getElementById('lcMsg');if(bad){m.textContent='Points for '+bad+' must be 0 to 10.';return}
  m.textContent='Saving…';try{await write(data);toast('Attendance codes saved');await loadAll()}catch(e){m.textContent='Not saved: '+e.message}}
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a||!/^l[sc]/.test(a.dataset.act))return;const k=a.dataset.act,card=a.closest('.lscard'),row=a.closest('.lsrow');
  if(k==='lsUp'&&row&&row.previousElementSibling)row.parentNode.insertBefore(row,row.previousElementSibling);
  else if(k==='lsDn'&&row&&row.nextElementSibling)row.parentNode.insertBefore(row.nextElementSibling,row);
  else if(k==='lsRet'&&row){if(!row.dataset.orig){row.remove();return}const on=row.classList.toggle('ret');a.textContent=on?'Undo':'Retire';
    const n=lsUse(LS_DEF.find(x=>x.k===card.dataset.ls),row.dataset.orig);if(on&&n)card.querySelector('.lsmsg').textContent=`${row.dataset.orig} stays on its ${n} record${n===1?'':'s'}; it just leaves the drop-down.`}
  else if(k==='lsAdd'){const i=card.querySelector('.lsnew'),v=i.value.trim();if(!v)return;const d=LS_DEF.find(x=>x.k===card.dataset.ls);card.querySelector('.lsrows').insertAdjacentHTML('beforeend',lsRow(d,v,''));i.value='';i.focus()}
  else if(k==='lsSave')lsSave(card);
  else if(k==='lcSave')lcSave();});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('lsnew')){e.preventDefault();e.target.closest('.lscard').querySelector('[data-act=lsAdd]').click()}});
