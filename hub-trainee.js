/* ===== Trainees (Dave 12/24) =====
   Position "Trainee" on People is what says someone is in training. Anyone else is left alone.
   - A trainee's day is coded Training (or Late) with who they trained with. Out codes (Call Out, Sick, NC/NS, Off, Other) are fine.
   - Any other code (Available, Routed, Vacation, Appointment) asks first; if saved anyway it goes on Dave's and Erik's to-do, urgent.
   - "Training completed" can be clicked by anyone: it changes their position. Dave and Erik review every one.
   Stored with the onboarding checklist (People AM, key _trn): {done:{date,by,at,to,days,trainers,note}, rev:{by,at,how}, ok:[date|code]} */
const TRN_OK=['Training','Late','Call Out','No Call / No Show','Sick','Scheduled Off','Other - Pay','Other - No Pay','Terminated','FMLA'];
const trnIs=p=>!!p&&/trainee/i.test(String(p.position||''));
function trnData(p){const o=typeof onbData==='function'?onbData(p):{};return o._trn&&typeof o._trn==='object'?o._trn:{}}
async function trnSave(p,fn){return onbSave(p,o=>{const t=o._trn&&typeof o._trn==='object'?o._trn:{};fn(t);o._trn=t})}
const trnWho=()=>[...new Set(S.people.filter(p=>p.status==='Active'&&!trnIs(p)).map(p=>p.name).concat(typeof staffNames==='function'?staffNames():[]))].filter(Boolean).sort();
const trnMd=d=>String(d||'').replace(/\/\d{4}$/,'');
function trnDays(p){const L=S.att.filter(a=>a.name===p.name&&a.code==='Training').sort((x,y)=>pd(x.date)-pd(y.date));
  const who=[...new Set(L.map(a=>(String(a.note||'').match(/Trained with ([^·;]+)/i)||[])[1]).filter(Boolean).map(s=>s.trim()).filter(s=>/^[A-Z]/.test(s)&&((typeof byName==='function'&&byName(s))||(typeof staffNames==='function'&&staffNames().some(n=>n.toLowerCase()===s.toLowerCase())))))];return {n:L.length,who,first:L[0]&&L[0].date}}  /* only real people: "Trained with last day of training" isn't a trainer */
let TRX=null;

/* ---------- 1. coding a trainee's day ---------- */
function trnWithForm(a,c){const p=person(a.name),was=(String(a.note||'').match(/Trained with ([^·;]+)/i)||[])[1]||'';TRX={k:attKey(a),c};
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Training day" style="max-width:440px">
    <h2>${esc(a.name)}: ${c==='Late'?'late, training':'training'} on ${esc(trnMd(a.date))}</h2>
    <p class="sub" style="margin:4px 0 10px">${esc(a.name.split(' ')[0])} is a Trainee. Every training day needs who they trained with.</p>
    <label class="sub" for="trnWho">Trained with</label><input class="in" id="trnWho" list="trnWhoL" value="${esc(was.trim())}" style="width:100%" placeholder="Pick the driver or manager" autocomplete="off">
    <datalist id="trnWhoL">${trnWho().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
    ${c==='Late'?`<label class="sub" for="trnMin" style="display:block;margin-top:8px">Minutes late</label><input class="in" id="trnMin" inputmode="numeric" value="${esc(a.min||'')}" style="width:100px">`:''}
    <label class="sub" for="trnNote" style="display:block;margin-top:8px">Note (optional)</label><input class="in" id="trnNote" style="width:100%" placeholder="e.g. phone training, ride-along on the relay" value="">
    <p class="err" id="trnErr" style="color:var(--red);min-height:1em;margin:6px 0 0"></p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-trngo="with">Save</button></div></div></div>`);
  setTimeout(()=>{const i=document.getElementById('trnWho');if(i)i.focus()},50)}
function trnWrongForm(a,c){TRX={k:attKey(a),c};const p=person(a.name),f=a.name.split(' ')[0];
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Trainee code" style="max-width:460px">
    <h2>${esc(a.name)} is a Trainee</h2>
    <p style="margin:6px 0">Trainees are coded <b>Training</b> on a training day, not ${esc(c)}. If ${esc(f)} is done with training, mark training completed and pick the new position.</p>
    <div class="actions" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn red" data-trngo="totrain">Code Training</button><button class="btn dark" data-trngo="todone">Training completed</button></div>
    <details style="margin-top:12px"><summary class="sub" style="cursor:pointer">Save as ${esc(c)} anyway</summary>
      <p class="sub" style="margin:6px 0">This goes to Dave and Erik right away to review.</p>
      <textarea class="in" id="trnWhy" rows="2" style="width:100%" placeholder="Why ${esc(f)} is ${esc(c)} today"></textarea>
      <p class="err" id="trnErr" style="color:var(--red);min-height:1em;margin:6px 0 0"></p>
      <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-trngo="anyway">Save as ${esc(c)}</button></div></details></div></div>`)}
function trnCatch(a,c){const p=person(a.name);if(!p||!trnIs(p)||!c)return false;
  if(c==='Training'||c==='Late'){trnWithForm(a,c);return true}
  if(TRN_OK.includes(c))return false;
  trnWrongForm(a,c);return true}
window.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||t.dataset.f!=='code'||!t.closest||!t.closest('.arow'))return;const a=attBy(t.closest('.arow').dataset.row);if(!a)return;
  if(trnCatch(a,t.value)){e.stopImmediatePropagation();t.value=a.code||''}},true);
window.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.arow [data-q]');if(!t)return;const a=attBy(t.closest('.arow').dataset.row);if(!a||a.code===t.dataset.q)return;
  if(trnCatch(a,t.dataset.q)){e.stopImmediatePropagation();e.preventDefault()}},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-trngo]');if(!b||!TRX)return;e.stopPropagation();const a=attBy(TRX.k),go=b.dataset.trngo,err=m=>{const x=document.getElementById('trnErr');if(x)x.textContent=m};if(!a)return closeDim();
  if(go==='totrain'){closeDim();trnWithForm(a,'Training');return}
  if(go==='todone'){const c=TRX.c;closeDim();trnDoneForm(person(a.name),a,c);return}
  if(go==='with'){const who=document.getElementById('trnWho').value.trim(),x=document.getElementById('trnNote').value.trim(),m=document.getElementById('trnMin');
    if(!who){err('Pick who they trained with.');return}
    if(m&&!/^\d+$/.test(m.value.trim())){err('Minutes late: a number.');return}
    a.code=TRX.c;a.note='Trained with '+who+(x?' · '+x:'');if(m)a.min=m.value.trim();closeDim();saveAtt(attKey(a));render();return}
  if(go==='anyway'){const why=document.getElementById('trnWhy').value.trim();if(why.length<5){err('Say why, so Dave and Erik know.');return}
    a.code=TRX.c;a.note=why;closeDim();saveAtt(attKey(a));render();toast('Saved. It is on Dave\'s and Erik\'s to-do to review.');if(typeof tdRedraw==='function')try{tdRedraw()}catch(x){}}},true);

/* ---------- 2. training completed ---------- */
function trnDoneForm(p,a,c){if(!p||!p.row)return;const d=trnDays(p),pos=((S.lists&&S.lists.position)||[]).filter(x=>!/trainee/i.test(x));
  const paper=typeof onbCount==='function'?onbCount(p):null;TRX={k:a?attKey(a):'',p:p.name,a:!!a,c:c||''};
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Training completed" style="max-width:460px">
    <h2>${esc(p.name)}: training completed</h2>
    <p class="sub" style="margin:4px 0 8px">${d.n} day${d.n===1?'':'s'} coded Training${d.first?' since '+esc(trnMd(d.first)):''}${d.who.length?' · trained with '+esc(d.who.join(', ')):''}.${paper&&paper.paperLeft?` <b style="color:var(--red)">Hire paperwork still has ${paper.paperLeft} step${paper.paperLeft>1?'s':''} open.</b>`:''}</p>
    <label class="sub" for="trnPos">New position</label><select class="in" id="trnPos" style="width:100%"><option value="">Pick a position</option>${pos.map(x=>`<option>${esc(x)}</option>`).join('')}</select>
    <label class="sub" for="trnDate" style="display:block;margin-top:8px">Completed on</label><input class="in" id="trnDate" type="date" value="${esc(isoOf(a?a.date:todayStr()))}">
    <label class="sub" for="trnNote2" style="display:block;margin-top:8px">Note (optional)</label><input class="in" id="trnNote2" style="width:100%" placeholder="e.g. signed off by the trainer, ready for the relay">
    <p class="sub" style="margin:8px 0 0">Dave and Erik review every training completed.</p>
    <p class="err" id="trnErr" style="color:var(--red);min-height:1em;margin:6px 0 0"></p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-trndo="save">Save</button></div></div></div>`)}
async function trnSetPos(p,pos,why){p.position=pos;await write([{range:`People!E${p.row}`,values:[[pos]]},{range:`People!AH${p.row}`,values:[[why]]}])}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-trndo]');if(!b||!TRX||!TRX.p)return;e.stopPropagation();const p=person(TRX.p),err=m=>{const x=document.getElementById('trnErr');if(x)x.textContent=m};if(!p)return closeDim();
  const pos=document.getElementById('trnPos').value,dt=document.getElementById('trnDate').value,note=document.getElementById('trnNote2').value.trim();
  if(!pos){err('Pick the new position.');return}if(!dt){err('Pick the date.');return}
  const d=trnDays(p),who=whoName(me)||me,date=fromIso(dt);b.disabled=true;
  try{await trnSetPos(p,pos,`Training completed ${date} (${d.n} days)`);
    await trnSave(p,t=>{t.done={date,by:who,at:new Date().toISOString(),to:pos,days:d.n,trainers:d.who,note};t.rev=null});
    if(typeof logAdd==='function')logAdd([['People',p.name,'Training completed','Trainee',pos]]);
    closeDim();toast(`${p.name} is now ${pos}. Dave and Erik will review it.`);
    const a=TRX.k&&attBy(TRX.k),c=TRX.a&&TRX.c;TRX=null;render();if(typeof tdRedraw==='function')try{tdRedraw()}catch(x){}
    if(a&&c&&c!==a.code){a.code=c;saveAtt(attKey(a));render()}
  }catch(x){b.disabled=false;err('Not saved: '+x.message)}},true);
/* a button on the trainee's attendance row and on the person file */
document.addEventListener('click',e=>{const b=e.target.closest('[data-trndone]');if(!b)return;e.stopPropagation();const a=b.dataset.row?attBy(b.dataset.row):null,p=person(b.dataset.trndone);if(!p)return;closeDim();trnDoneForm(p,a)},true);
const trnRowBtn=a=>a&&a.p&&trnIs(a.p)?`<button type="button" class="btn ghost sm" data-trndone="${esc(a.name)}" data-row="${esc(attKey(a))}" title="Training completed: pick the new position">Training done</button>`:'';
const trnFileBtn=p=>trnIs(p)&&p.row?`<div class="onbwarn" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span><b>Trainee.</b> ${trnDays(p).n} training day${trnDays(p).n===1?'':'s'} so far.</span><button type="button" class="btn red sm" data-trndone="${esc(p.name)}">Training completed</button></div>`:'';

/* ---------- 3. Dave's and Erik's review ---------- */
function trnLines(){const out=[];if(!isAdmin())return out;
  S.people.forEach(p=>{const t=trnData(p),ok=new Set(t.ok||[]),cut=t.done?pd(t.done.date):null;if(!trnIs(p)&&!cut)return;
    const from=pd(p.hire)||new Date(Date.now()-21*864e5);
    S.att.filter(a=>a.name===p.name&&a.code&&!TRN_OK.includes(a.code)&&pd(a.date)>=from&&(trnIs(p)||(cut&&pd(a.date)<cut))&&!ok.has(a.date+'|'+a.code)).forEach(a=>
      out.push({b:p.name,m:`Trainee coded ${a.code} on ${trnMd(a.date)}${a.note?' · "'+String(a.note).slice(0,70)+'"':''}${a.by?' · by '+a.by:''}`,go:['ptrn',p.name+'\u0001'+a.date+'|'+a.code],o:0,bad:true}));
    if(t.done&&!t.rev)out.push({b:p.name,m:`Training completed ${trnMd(t.done.date)}: now ${t.done.to} · ${t.done.days} training days${t.done.trainers&&t.done.trainers.length?' with '+t.done.trainers.join(', '):''} · by ${t.done.by}${t.done.note?' · "'+t.done.note+'"':''}`,go:['ptrn',p.name+'\u0001done'],o:1,bad:true})});
  return out}
function trnTodo(){const L=trnLines();return L.length?[{k:'trn',t:'Trainees: review',n:L.length,bad:true,go:['tab','att','Open Attendance'],note:'Only Dave and Erik see these. Each line clears when you review it.',items:L.sort((a,b)=>a.o-b.o)}]:[]}
function trnReview(v){const [n,w]=String(v).split('\u0001'),p=person(n);if(!p)return;const t=trnData(p);TRX={p:n,w};
  if(w==='done'){const d=t.done||{};
    openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>${esc(n)}: training completed</h2>
      <p style="margin:6px 0">Now <b>${esc(d.to||p.position)}</b> as of ${esc(d.date||'')} · ${esc(String(d.days||0))} training days${d.trainers&&d.trainers.length?' with '+esc(d.trainers.join(', ')):''}.</p><p class="sub" style="margin:0">Marked by ${esc(d.by||'')}${d.note?' · "'+esc(d.note)+'"':''}</p>
      <div class="actions"><button class="btn ghost" data-trnrv="undo">Undo (back to Trainee)</button><button class="btn dark" data-trnrv="ok">Looks right</button></div></div></div>`);return}
  const [date,code]=w.split('|'),a=S.att.find(x=>x.name===n&&x.date===date&&x.code===code);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>${esc(n)}: ${esc(code)} on ${esc(trnMd(date))}</h2>
    <p style="margin:6px 0">${esc(n.split(' ')[0])} ${trnIs(p)?'is':'was'} a Trainee that day.${a&&a.note?' Note: "'+esc(a.note)+'"':''}${a&&a.by?' · by '+esc(a.by):''}</p>
    <div class="actions"><button class="btn ghost" data-trnrv="keep">Leave it as ${esc(code)}</button>${a?`<button class="btn red" data-trnrv="recode">Recode as Training</button>`:''}</div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-trnrv]');if(!b||!TRX||!TRX.p)return;e.stopPropagation();const p=person(TRX.p),w=TRX.w,how=b.dataset.trnrv,who=whoName(me)||me;if(!p)return closeDim();b.disabled=true;
  try{if(w==='done'){if(how==='undo'){const t=trnData(p);await trnSetPos(p,'Trainee',`Training completed undone by ${who}`);}
      await trnSave(p,t=>{t.rev={by:who,at:new Date().toISOString(),how:how==='undo'?'undone':'ok'};if(how==='undo')t.done=null});closeDim();toast(how==='undo'?`${p.name} is a Trainee again.`:'Reviewed');}
    else{const [date,code]=w.split('|');
      if(how==='recode'){const a=S.att.find(x=>x.name===p.name&&x.date===date&&x.code===code);closeDim();if(a)trnWithForm(a,'Training');return}
      await trnSave(p,t=>{t.ok=[...new Set((t.ok||[]).concat([w]))]});closeDim();toast('Reviewed')}
    render();if(typeof tdRedraw==='function')try{tdRedraw()}catch(x){}
  }catch(x){b.disabled=false;toast('Not saved: '+x.message)}},true);
/* to-do buttons: trainee review, plus the onboarding and leave lines (they open the person file at that section) */
{const tdGo1=tdGo;tdGo=function(go){if(Array.isArray(go)){const [k,v]=go;
  if(k==='ptrn'){closeDim();trnReview(v);return}
  if(k==='ponb'||k==='pleave'){const p=person(v);if(p){closeDim();PFV.s=k==='ponb'?'onb':'leave';openDim(personForm(p));return}}}
  return tdGo1.apply(this,arguments)}}
