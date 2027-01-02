/* ===== Update a repair that isn't done yet (Dave, 12/21/2026) =====
   Anyone can update. Stages: Sent to vendor / Diagnosed / Waiting on parts / At the shop / Fixed (Fixed uses the normal manager close-out).
   Optional: what it turned out to be (Problem, col O; the first problem stays in the history), expected back date, note, different vendor (col P).
   Saved on Defects: U stage, V expected back, W history (one line per update). Each update is also an Equipment note on the unit,
   so it counts as a follow-up and resets "no update in X days".
   Waiting on parts with a date: quiet until that date; past it and not fixed, it comes back on the to-do in red.
   A unit at the shop or waiting on parts that gets checked in as in use goes under Critical on the to-do. */
const RU_STAGES=['Sent to vendor','Diagnosed','Waiting on parts','At the shop','Fixed'];
const RU={f:null};
const ruAway=x=>x&&x.status!=='Fixed'&&/^(At the shop|Waiting on parts)$/.test(x.stage||'');
function ruQuiet(x){if(x.stage!=='Waiting on parts'||!x.eta)return false;const d=pd(x.eta);return d&&d>=pd(todayStr())}
function ruEtaPast(x){if(!x.eta||x.status==='Fixed')return false;const d=pd(x.eta);return d&&d<pd(todayStr())}
function ruIso(s){const d=pd(s);return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''}
function ruBtn(x){return x&&x.status!=='Fixed'?`<button class="btn ghost sm" data-ru="open" data-id="${esc(x.id)}" title="Where it stands, what it turned out to be, when it's back">Update</button> `:''}
function ruLine(x){return [x.stage&&`<span class="tag ${x.stage==='Waiting on parts'?'warn':''}">${esc(x.stage)}</span>`,x.eta&&`<span class="sub" style="margin:0">back ${esc(x.eta)}${ruEtaPast(x)?' <b style="color:var(--red)">(late)</b>':''}</span>`].filter(Boolean).join(' ')}
function ruForm(id){const x=(CI.defs||[]).find(y=>y.id===id);if(!x)return toast('That repair is no longer on the list');
  RU.f={id,stage:x.stage||(x.status==='Sent'?'Sent to vendor':''),prob:x.prob||'',eta:ruIso(x.eta),vendor:x.vendor||'',note:''};const mgr=typeof rpMgr==='function'&&rpMgr();
  const V=(typeof venAll==='function'?venAll():[]).map(v=>v.name).concat([LOVES]).filter((v,i,A)=>v&&A.indexOf(v)===i);
  const hist=String(x.hist||'').split('\n').filter(Boolean);
  openDim(`<div class="dim pop" data-rubg="1"><div class="drawer"><h2>Update repair</h2>
  <p class="sub"><b>${esc(x.type)} ${esc(x.unit)}</b> · reported ${esc(x.date)}${x.name?' · '+esc(x.name):''} · ${esc(x.prob||'')} <span class="tag ${x.sev==='Out of service'?'bad':''}">${esc(x.sev)}</span><br>${esc(x.what)}</p>
  <fieldset class="cm-f"><legend>Where it stands</legend><div class="ciseg" style="flex-wrap:wrap">${RU_STAGES.map(s=>`<button type="button" class="${RU.f.stage===s?'on':''}" data-ru="stage" data-v="${esc(s)}" ${s==='Fixed'&&!mgr?'disabled title="Managers mark repairs fixed"':''}>${esc(s)}</button>`).join('')}</div></fieldset>
  <div class="form" style="margin-top:10px"><label class="full">What it turned out to be<input class="in" data-ru="prob" value="${esc(RU.f.prob)}" placeholder="e.g. Rim, bent"></label>
  <label>Expected back<input class="in" type="date" data-ru="eta" value="${esc(RU.f.eta)}"></label>
  <label>Vendor<select class="in" data-ru="vendor">${V.map(v=>`<option ${v===RU.f.vendor?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
  <label class="full">Note<input class="in" data-ru="note" placeholder="e.g. Rim cracked, ordering, 3 to 5 days"></label></div>
  ${hist.length?`<div style="margin-top:12px"><b style="font-size:14px">So far</b>${hist.map(h=>`<div class="sub" style="margin:2px 0">${esc(h)}</div>`).join('')}</div>`:''}
  <div class="err" id="ruErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-ru="save">Save update</button></div></div></div>`)}
async function ruSave(){const f=RU.f,x=(CI.defs||[]).find(y=>y.id===f.id),err=document.getElementById('ruErr');if(!x)return;
  if(!f.stage)return err.textContent='Pick where it stands.';
  if(f.stage==='Waiting on parts'&&!f.eta)return err.textContent='Waiting on parts needs an expected back date.';
  const prob=String(f.prob||'').trim(),note=String(f.note||'').trim(),eta=f.eta?fromIso(f.eta):'',nm=whoName(me)||String(me).split('@')[0];
  const chg=[f.stage,prob&&prob!==x.prob?`${x.prob||'problem'} → ${prob}`:'',f.vendor&&f.vendor!==x.vendor?'vendor → '+f.vendor:'',eta&&eta!==x.eta?'back '+eta:'',note].filter(Boolean).join(' · ');
  const hist=[x.hist,`${todayStr().replace(/\/\d{4}$/,'')} ${chg} (${nm})`].filter(Boolean).join('\n');
  const cells={U:f.stage==='Fixed'?'Fixed':f.stage,V:eta,W:hist};if(prob&&prob!==x.prob)cells.O=prob;if(f.vendor&&f.vendor!==x.vendor)cells.P=f.vendor;
  try{await defWrite(x.id,cells);Object.assign(x,{stage:cells.U,eta,hist});if(cells.O)x.prob=prob;if(cells.P)x.vendor=f.vendor;
    const row=[todayStr(),x.unit,x.prob||'',f.stage,[chg,note&&chg.indexOf(note)<0?note:''].filter(Boolean).join(' · '),String(me||'').split('@')[0]];
    if(!PREVIEW)await appendRows("'Equipment notes'!A:F",[row],{log:false});if(typeof EQ!=='undefined')(EQ.notes=EQ.notes||[]).push({date:row[0],unit:x.unit,issue:row[2],action:row[3],note:row[4],by:row[5]});
    logAdd([['Repairs',x.type+' '+x.unit,'Update',x.stage||x.status,chg]]);
    closeDim();if(f.stage==='Fixed'){await rpFixed(x.id);return}toast('Update saved');render()}catch(e){err.textContent='Not saved: '+e.message}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ru]');if(!b||/INPUT|SELECT/.test(b.tagName))return;const a=b.dataset.ru;
  if(a==='open'){e.stopPropagation();ruForm(b.dataset.id);return}
  if(a==='stage'&&RU.f){e.stopPropagation();RU.f.stage=b.dataset.v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));return}
  if(a==='save'){e.stopPropagation();if(b.disabled)return;b.disabled=true;ruSave().finally(()=>{b.disabled=false})}},true);
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.ru||!RU.f||!/INPUT|SELECT|TEXTAREA/.test(t.tagName))return;RU.f[t.dataset.ru]=t.value},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.ru||!RU.f||!/INPUT|SELECT/.test(t.tagName))return;RU.f[t.dataset.ru]=t.value},true);
/* Critical: equipment that shouldn't be running, checked in today */
function ruInUse(){if(!CI.rows||!CI.defs)return [];const td=todayStr(),today=pd(td),out=[];
  CI.rows.filter(c=>c.date===td).forEach(c=>{['tractor','trailer','trailer2','moffett','box'].forEach(f=>{const u=c[f];if(!u)return;
    CI.defs.filter(d=>d.unit===u&&d.status!=='Fixed'&&d.rec!==c.id&&(ruAway(d)||(d.sev==='Out of service'&&pd(d.date)<today))).forEach(d=>{
      if(!out.some(o=>o.d.id===d.id))out.push({d,c,why:ruAway(d)?d.stage:'out of service since '+d.date})})})});
  return out}
