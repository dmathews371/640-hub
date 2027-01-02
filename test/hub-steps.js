/* ===== Attendance steps (write-ups): Coaching → Verbal → Written → Final =====
   Rules (Dave, 12/16/2026):
   - Steps go in order. None can be skipped. Only Coaching + Verbal can be given together.
   - The step due is the next one after the last documented step, once points reach it.
   - Each step after the first needs a new occurrence dated after the last step.
   - Rolling 365 days: steps older than that stop counting, same as points.
   - Only Driver Issues entries with type "Attendance" count.
   - Dave and Erik can escalate (any step, reason required). Only they see that label.
   - Steps done before the hub can be entered with an earlier date. From a manager that goes to Approvals first. */
const STEPS=['Coaching','Verbal','Written','Final'];
const STEP_DEF={Coaching:3,Verbal:4,Written:5,Final:6};
function stepFrom(k){const l=((S.lists&&S.lists.levels)||[]).find(x=>x.level===k);return l?+l.from:STEP_DEF[k]}
const isStep=i=>i&&i.type==='Attendance'&&STEPS.includes(i.action);
/* ctx: {att, iss, pts(name)} so the same rules work for drivers and for staff */
const DRV_CTX={get att(){return S.att},get iss(){return S.issues},pts:n=>pointsFor(n)};
/* What to do follows the steps (no skipping): the step due now, or nothing until the next occurrence. Termination review only once a Final was given. */
function stepTodo(st,lv){if(!st)return lv?lv.todo:'';if(st.term)return 'Termination review: '+st.term;const t=k=>k==='Final'?'Final written warning + 2-day suspension':((((S.lists&&S.lists.levels)||[]).find(l=>l.level===k)||{}).todo||k);
  if(st.due.length)return t(st.due[st.due.length-1]);if(st.wait==='Final given')return lv&&lv.level==='Final'?lv.todo:'Watch';if(st.wait)return 'Nothing now · '+st.wait;return lv?lv.todo:''}
function stepState(name,ctx=DRV_CTX){
  const lb=((S.lists&&S.lists.lookback)||365),from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-lb);
  const codes=(S.lists&&S.lists.codes)||{};
  const done=ctx.iss.filter(i=>i.name===name&&isStep(i)&&pd(i.date)&&pd(i.date)>=from).sort((a,b)=>pd(a.date)-pd(b.date)||STEPS.indexOf(a.action)-STEPS.indexOf(b.action));
  const last=done[done.length-1],li=last?STEPS.indexOf(last.action):-1,pts=ctx.pts(name);
  const occ=ctx.att.filter(a=>a.name===name&&!a.exc&&(codes[a.code]||{}).pts>0&&pd(a.date)&&pd(a.date)>=from);
  const lvIdx=STEPS.reduce((m,k,i)=>pts>=stepFrom(k)?i:m,-1);
  let due=[],wait='';
  if(li>=STEPS.length-1)wait='Final given';
  else{const ni=li+1,need=stepFrom(STEPS[ni]),newOcc=!last||occ.some(a=>pd(a.date)>pd(last.date));
    if(pts>=need&&newOcc){due=li<0&&pts>=stepFrom('Verbal')?['Coaching','Verbal']:[STEPS[ni]]}
    else if(pts>=need)wait=`${STEPS[ni]} on next occurrence`;
    else if(last||pts>=1.5)wait=`${STEPS[ni]} at ${need}`}
  /* HR 5.00 no call / no show: 1st = Final written warning (no waiting on points). 2nd, or 2 in a row = job abandonment, termination.
     After a Final, the next absence or tardy = termination. Dave / Erik can override (Escalate, or excuse the day). */
  let term='',ncnsDue=false;const nc=occ.filter(a=>a.code==='No Call / No Show').sort((a,b)=>pdn(a.date)-pdn(b.date));
  const twoInRow=nc.some((a,k)=>k&&typeof attNextDay==='function'&&attNextDay(name,pd(nc[k-1].date),pd(a.date)));
  if(nc.length>=2||twoInRow)term=twoInRow?'No call / no show 2 days in a row':'2nd no call / no show';
  else if(nc.length===1&&(!last||pd(nc[0].date)>pd(last.date))){if(li<3){due=['Final'];wait='';ncnsDue=true}else term='No call / no show after a Final'}
  if(!term&&li>=3&&occ.some(a=>pd(a.date)>pd(last.date)))term='Absence or tardy after a Final';
  if(term){due=[];wait='Termination review · '+term}
  const behind=due.length>0&&!ncnsDue&&lvIdx>STEPS.indexOf(due[due.length-1]);
  return {done,last,li,due,behind,wait,pts,occ,term,ncnsDue}}
const mdS=d=>String(d||'').replace(/\/\d{4}$/,'');
function stepChip(name,kind='drv',ctx){const s=stepState(name,ctx||(kind==='drv'?DRV_CTX:ST_CTX));
  if(s.term)return `<span class="sdoc no">Termination review</span>`;
  if(s.due.length)return `<span class="sdoc no">${esc(s.due.join(' + '))} due${s.ncnsDue?' (NC/NS)':''}${s.behind?' · behind':''} <button data-stp="due" data-kind="${kind}" data-k="${esc(name)}">Log it</button></span>`;
  if(s.last)return `<span class="sdoc ok">✓ ${esc(s.last.action)} ${esc(mdS(s.last.date))}</span>`;return ''}
function stepLast(s){return s.last?`<span class="sdoc ok">✓ ${esc(s.last.action)} ${esc(mdS(s.last.date))}</span>`:(s.due.length||s.wait?'<span class="sub" style="margin:0">None</span>':'')}
function stepNow(name,kind,s){if(s.term)return `<span class="sdoc no">Termination review</span> <span class="sub" style="margin:0">${esc(s.term)}</span>`;return s.due.length?`<span class="sdoc no">${esc(s.due.join(' + '))} due${s.ncnsDue?' (NC/NS)':''}${s.behind?' · behind':''} <button data-stp="due" data-kind="${kind}" data-k="${esc(name)}">Log it</button></span>`:`<span class="sub" style="margin:0">${esc(s.wait)}</span>`}
/* Driver Lookup / staff person card */
function stepsCard(name,kind='drv'){const ctx=kind==='drv'?DRV_CTX:ST_CTX,s=stepState(name,ctx),adm=isAdmin();
  if(!s.done.length&&!s.due.length&&!s.wait)return `<section class="card blk"><h3>Attendance steps</h3><p class="sub" style="margin:0 0 8px">No steps needed. Coaching starts at ${stepFrom('Coaching')} points.</p>
    <div class="lkadm" style="margin:0"><span class="spacer"></span><button class="btn ghost sm" data-stp="past" data-kind="${kind}" data-k="${esc(name)}">Add one already done</button>${adm?` <button class="btn ghost sm" data-stp="esc" data-kind="${kind}" data-k="${esc(name)}">Escalate</button>`:''}</div></section>`;
  const how=i=>{const n=String(i.note||'');if(!n)return '<span class="sub" style="margin:0">Logged</span>';if(/^Escalated/i.test(n))return adm?`<span class="sdoc warn">${esc(n)}</span>`:'<span class="sub" style="margin:0">Logged</span>';return `<span class="sub" style="margin:0">${esc(n)}</span>`};
  const nx=s.li+1<STEPS.length?STEPS[s.li+1]:'';
  return `<section class="card blk"><h3>Attendance steps</h3>
  <div class="stepgrid"><div><div class="k">Last step done</div><div>${stepLast(s)}</div></div><div><div class="k">Step due now</div><div>${s.due.length?stepNow(name,kind,s):'<span class="sub" style="margin:0">Nothing due</span>'}</div></div>
  <div><div class="k">Next</div><div class="sub" style="margin:0">${(()=>{if(!s.due.length)return esc(s.wait||'—');const j=STEPS.indexOf(s.due[s.due.length-1]);return j<3?esc(STEPS[j+1])+' on a later occurrence':'Termination review'})()}</div></div></div>
  <table class="t" style="margin-top:10px"><thead><tr><th>Step</th><th>Date</th><th>Manager</th><th>How</th></tr></thead><tbody>
  ${s.done.map(i=>`<tr><td><span class="lv ${esc(i.action)}">${esc(i.action)}</span></td><td>${esc(i.date)}</td><td>${esc(i.mgr||i.by||'')}</td><td>${how(i)}</td></tr>`).join('')}
  ${s.due.map(k=>`<tr><td><span class="lv ${esc(k)}">${esc(k)}</span></td><td></td><td></td><td><span class="sdoc no">Due now</span></td></tr>`).join('')}</tbody></table>
  <div class="lkadm" style="margin:10px 0 0"><span class="sub" style="margin:0">Rolling ${(S.lists&&S.lists.lookback)||365} days. Steps go in order; only Coaching and Verbal can be given together. 1st no call / no show = Final; 2nd = termination.</span><span class="spacer"></span>
  <button class="btn ghost sm" data-stp="past" data-kind="${kind}" data-k="${esc(name)}">Add one already done</button>${adm?` <button class="btn ghost sm" data-stp="esc" data-kind="${kind}" data-k="${esc(name)}">Escalate</button>`:''}</div></section>`}

/* ---- the form: mode due | past | esc ---- */
function occText(s){return s.occ.slice().sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,8).map(a=>`${a.code==='No Call / No Show'?'NCNS':a.code} ${mdS(a.date)}`).join(', ')}
function stepForm(name,kind,mode){const ctx=kind==='drv'?DRV_CTX:ST_CTX,s=stepState(name,ctx),adm=isAdmin();
  let opts;if(mode==='due')opts=[s.due.join(' + ')];else if(mode==='esc')opts=STEPS.slice();else opts=STEPS.slice(s.li+1);
  if(!opts.length||!opts[0])return toast(mode==='due'?'No step is due right now':'Final is already on record');
  const title=mode==='esc'?'Escalate discipline':mode==='past'?'Add a step already done':'Log attendance step';
  const mgrs=kind==='drv'?((S.lists&&S.lists.managers)||[]):ST.staff.filter(p=>p.status!=='Gone').map(p=>p.name);
  const what=`Attendance: ${s.pts.toFixed(1)} points.${occText(s)?' '+occText(s)+'.':''}`;
  const note=mode==='past'?(adm?'Entered after the fact. Saves straight away.':'Entered after the fact. Goes to Dave or Erik to approve first.'):mode==='esc'?'Only you and Erik see that this was escalated. The steps continue from the one you pick.':'Only the step that is due can be logged here.';
  openDim(`<div class="dim pop" data-stpbg="1"><div class="drawer"><h2>${title}</h2><p class="sub">${esc(name)} · ${s.pts.toFixed(1)} points${s.last?' · last step '+esc(s.last.action)+' '+esc(s.last.date):''}</p>
  <div class="form"><label>Step<select class="in" data-sp="step">${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select></label>
  <label>Date given<input class="in" type="date" data-sp="date" value="${isoOf(todayStr())}" max="${isoOf(todayStr())}" ${mode==='due'?'disabled':''}></label>
  <label>Manager who gave it<input class="in" data-sp="mgr" list="spMgr"><datalist id="spMgr">${mgrs.map(m=>`<option>${esc(m)}</option>`).join('')}</datalist></label><label></label>
  <label class="full">What happened<input class="in" data-sp="what" value="${esc(what)}"></label>
  ${mode==='esc'?'<label class="full">Reason for escalating (required)<input class="in" data-sp="why"></label>':''}
  ${kind==='drv'&&mode!=='past'?sgnSlot(opts[0])+talkSlot('data-sp="talk"'):''}${kind==='drv'&&typeof coachSlot==='function'?coachSlot({name,rk:'attendance',ssel:'[data-sp="step"]',step:opts[0]}):''}</div>
  <p class="sub">${esc(note)}</p><div class="err" id="spErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-stp="save" data-kind="${kind}" data-mode="${mode}" data-k="${esc(name)}">${mode==='esc'?'Save escalation':'Save'}</button></div></div></div>`)}
const spv=f=>{const e=document.querySelector(`.drawer [data-sp="${f}"]`);return e?String(e.value).trim():''};
/* write one step row */
async function addStep(kind,name,date,step,what,mgr,note){
  if(kind==='drv'){const same=S.issues.find(x=>x.name===name&&x.date===date&&isStep(x)&&x.action===step);if(same)return same.row; /* already logged that step that day */const r=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[date,name]]);
    if(!PREVIEW)await write([{range:`'Driver Issues'!D${r}:I${r}`,values:[['Attendance',what,step,mgr,'Closed',date]]},{range:`'Driver Issues'!K${r}:L${r}`,values:[[note||'','attendance']]}]);
    S.issues.push({row:r,date,name,type:'Attendance',what,action:step,mgr,open:'Closed',closed:date,note:note||'',reason:'attendance',signed:''});return r}
  else{const r=PREVIEW?Math.max(1,...ST.iss.map(x=>x.row))+1:await sAppend('Issues!A:I',[[date,name,'Attendance',what,step,mgr||me,'Closed',date,note||'']]);
    ST.iss.push({row:r,date,name,type:'Attendance',what,action:step,by:mgr||me,mgr,open:'Closed',closed:date,note:note||''});sLog('Issues',`${name} (${date})`,`step ${step}${note?' · '+note:''}`)}}
async function saveStep(kind,mode,name){const err=document.getElementById('spErr'),adm=isAdmin(),who=String(me||'').split('@')[0]||'preview';
  const pick=spv('step'),date=mode==='due'?todayStr():fromIso(spv('date')),mgr=spv('mgr'),what=spv('what'),why=spv('why');
  if(!date)return err.textContent='Pick the date it was given.';if(!mgr)return err.textContent='Enter the manager who gave it.';if(mode==='esc'&&!why)return err.textContent='Enter the reason for escalating.';
  const steps=pick.split(' + '),s=stepState(name,kind==='drv'?DRV_CTX:ST_CTX);
  if(mode==='past'){if(s.last&&pd(date)<pd(s.last.date))return err.textContent=`That date is before the last step on record (${s.last.action} ${s.last.date}). Steps go in order.`;
    const lb=new Date();lb.setDate(lb.getDate()-((S.lists&&S.lists.lookback)||365));if(pd(date)<lb)return err.textContent='That date is over 365 days ago, so it no longer counts.';
    if(STEPS.indexOf(steps[0])!==s.li+1&&!(s.li<0&&steps[0]==='Verbal'))return err.textContent=`The next step on record is ${STEPS[s.li+1]}. Steps go in order (only Coaching and Verbal can go together).`;
    if(s.li<0&&steps[0]==='Verbal')steps.unshift('Coaching')}
  const talk=spv('talk'),sgn=sgnVal(document.querySelector('.drawer')),lastSt=steps[steps.length-1],needSgn=kind==='drv'&&mode!=='past'&&sgnNeeded(lastSt);
  if(needSgn&&!sgn)return err.textContent='Pick whether the driver signed the write-up.';
  const note=[mode==='esc'?`Escalated by ${who}: ${why}`:mode==='past'?`Entered after the fact by ${who}`:'',talk?'Went over: '+talk:''].filter(Boolean).join(' · ');
  try{if(mode==='past'&&!adm&&kind==='drv'){await askAppr('step',name+'|'+date+'|'+steps.join('+'),{},{name,date,steps,what,mgr});closeDim();toast('Sent to Dave and Erik to approve');render();return}
    let lr=0;for(const st of steps)lr=await addStep(kind,name,date,st,what,mgr,note);
    if(needSgn)await sgnAfter(lr,name,lastSt,sgn);closeDim();toast('Saved');render()}
  catch(e){err.textContent='Not saved: '+e.message}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-stp],[data-stpbg]');if(!b)return;
  if(b.dataset.stpbg){if(e.target===b)closeDim();return}
  e.stopPropagation();
  const a=b.dataset.stp,k=b.dataset.k,kind=b.dataset.kind||'drv';if(kind==='staff'&&!isAdmin())return;
  if(a==='due'||a==='past'||a==='esc'){if(a==='esc'&&!isAdmin())return;stepForm(k,kind,a)}else if(a==='save')saveStep(kind,b.dataset.mode,k)},true);
