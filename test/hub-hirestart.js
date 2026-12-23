/* ===== New hires coming: closes the gap between a hiring email and the first day on Attendance =====
   Rules (Dave, 12/21/2026):
   - Once the DocuSign is sent, the hire can start as soon as the next business day ("Can start").
   - A start date written in the email wins over that; a start date a manager confirms wins over both.
   - Every manager sees them on the to-do so anyone can fill in the true start date.
   - From the Can start day they show on Attendance: Started (add to People, today is day 1), Not here yet (ask again the next
     business day), or Not coming. After 2 business days not here, it goes red for Dave and Erik.
   Saved on the Incoming tab: N DocuSign day (from the emails), O confirmed start, P what managers answered (JSON). */
const HS_ON=['Paperwork sent','Start date set','Started'],HS_LATE=2,HS_WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function hsOf(x){try{return JSON.parse(x&&x.hs||'{}')||{}}catch(e){return {}}}
function hsDay(s){const d=pd(s);return d?`${HS_WD[d.getDay()]} ${d.getMonth()+1}/${d.getDate()}`:''}
function hsCan(x){const s=hsOf(x);return s.roll||x.conf||x.start||(x.ds?hNextBiz(x.ds):'')}
function hsWhy(x){const s=hsOf(x);
  if(s.roll)return `not here ${s.n} day${s.n===1?'':'s'}, asking again ${hsDay(s.roll)}`;
  if(x.conf)return `start confirmed${s.by?' by '+s.by:''}`;
  if(x.start)return 'start date from the hiring email';
  if(x.ds)return `DocuSign sent ${hsDay(x.ds)}`;return 'no start date yet'}
/* everyone with paperwork out or a start date who isn't on People yet */
function hsList(){const t=pd(todayStr()),old=new Date(t);old.setDate(old.getDate()-21);
  return incOpen().filter(x=>!incOnPeople(x)&&x.status!=='Removed'&&(x.ds||x.conf||HS_ON.includes(x.status))).map(x=>{const can=hsCan(x),cd=pd(can),s=hsOf(x);
    return {x,can,cd,due:!!(cd&&cd<=t),n:+s.n||0,conf:!!x.conf}}).filter(o=>!o.cd||o.cd>=old||o.n).sort((a,b)=>(a.cd||9e15)-(b.cd||9e15)||a.x.name.localeCompare(b.x.name))}
const hsBad=o=>o.n>=HS_LATE||(!o.cd)||(o.due&&!o.conf&&!o.x.start);
function hsLine(o){const x=o.x;return `${x.group} ${POSLABEL[x.pos]||x.pos}${x.loc?' · '+x.loc:''} · ${o.cd?(o.due?'could start '+(o.can===todayStr()?'today':hsDay(o.can)):'starts '+hsDay(o.can))+' ('+hsWhy(x)+')':'no start date yet, fill it in'}`}
/* to-do section, every manager */
function hsTodo(){const L=hsList();if(!L.length)return null;
  return {k:'hire',t:'New hires coming',n:L.length,bad:L.some(hsBad),go:['pstat','incoming','Open Incoming hires'],note:'Paperwork is out, so they can start the next business day. Fill in the real start date if you know it.',
    items:L.map(o=>({b:o.x.name,m:hsLine(o),go:['hs',o.x.row]}))}}
/* Attendance: from the Can start day */
function hsBanner(){const L=hsList().filter(o=>o.due&&(view.show==='All'||o.x.group===view.show));if(!L.length)return '';
  return `<div class="scban hsban"><b>Could start today</b> <span class="sub" style="margin:0">Paperwork is out but they're not on People yet. Did they show up?</span>
  ${L.map(o=>`<div class="scrow"><span><b>${esc(o.x.name)}</b> · ${esc(o.x.group)} ${esc(POSLABEL[o.x.pos]||o.x.pos)} · ${esc(hsWhy(o.x))}${o.n?` · <span class="${o.n>=HS_LATE?'bad':''}">not here ${o.n} day${o.n===1?'':'s'}</span>`:''}</span><button class="btn red sm" data-hs="open" data-k="${o.x.row}">Answer</button></div>`).join('')}</div>`}
/* the form: one person, plain choices */
function hsForm(row){const x=(S.inc||[]).find(y=>y.row===+row);if(!x)return;const o=hsList().find(z=>z.x.row===x.row)||{x,can:hsCan(x),cd:pd(hsCan(x)),due:false,n:0};
  const s=hsOf(x),tabs=[o.due?['yes','Started']:null,o.due?['no','Not here yet']:null,['date','Set start date'],['gone','Not coming']].filter(Boolean);
  closeDim();openDim(`<div class="dim" data-act="closeDim"><div class="drawer hsf" data-stop><h2>${esc(x.name)}</h2>
  <p class="sub">${esc(x.group)} · ${esc(POSLABEL[x.pos]||x.pos)}${x.loc?' · '+esc(x.loc):''} · hired through ${esc(x.via||'Estes')}</p>
  <dl class="hsfacts"><dt>Stage</dt><dd>${esc(x.status)}</dd>
    <dt>DocuSign sent</dt><dd>${x.ds?esc(hsDay(x.ds)):'Not seen in the emails'}</dd>
    <dt>Start date in email</dt><dd>${x.start?esc(hsDay(x.start)):'None written'}</dd>
    <dt>Confirmed start</dt><dd>${x.conf?esc(hsDay(x.conf))+(s.by?' by '+esc(s.by):''):'Not yet'}</dd>
    <dt>Can start</dt><dd><b>${o.can?esc(hsDay(o.can)):'Unknown'}</b></dd>
    <dt>Last email</dt><dd>${esc(hsDay(mdyFromIso(x.last))||x.last)}</dd></dl>
  ${(s.hist||[]).length?`<details class="hshist"><summary>History (${s.hist.length})</summary><ul>${s.hist.map(h=>`<li>${esc(h)}</li>`).join('')}</ul></details>`:''}
  <div class="bar">${tabs.map(([k,l],i)=>`<button class="chip ${i===0?'on':''}" data-hs="tab" data-k="${k}">${l}</button>`).join('')}</div>
  <div data-hspane="yes" ${tabs[0][0]==='yes'?'':'hidden'}><p class="sub">Adds ${esc(x.name.split(' ')[0])} to People as Active with today as the hire date. Finish their info there, then code today on Attendance.</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-hs="started" data-k="${x.row}">Add to People</button></div></div>
  <div data-hspane="no" hidden><p class="sub">They'll show again ${esc(hsDay(hNextBiz(todayStr())))}. After ${HS_LATE} business days it goes to Dave and Erik.</p>
    <div class="form"><label class="full">Note<input class="in" data-hsf="note1" placeholder="What you heard, from who"></label></div>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-hs="notyet" data-k="${x.row}">Save</button></div></div>
  <div data-hspane="date" ${tabs[0][0]==='date'?'':'hidden'}><div class="form"><label>Real start date<input class="in" type="date" data-hsf="date" min="${isoOf(todayStr())}" value="${x.conf&&pd(x.conf)>=pd(todayStr())?isoOf(x.conf):''}"></label><label></label>
    <label class="full">Note<input class="in" data-hsf="note2" placeholder="Who told you"></label></div>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-hs="setdate" data-k="${x.row}">Save start date</button></div></div>
  <div data-hspane="gone" hidden><div class="form"><label class="full">Why<input class="in" data-hsf="note3" placeholder="Took another job, failed drug test, no answer..."></label></div>
    <p class="sub">Moves them to Handled on Incoming hires. If a new hiring email comes in for them, they come back.</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-hs="gone" data-k="${x.row}">Not coming</button></div></div>
  <div class="err" id="hsErr"></div></div></div>`)}
/* hire date when adding from a hiring email: the confirmed start, the email's start, the day after the DocuSign, else today; never a future day */
function incHireDay(x){const t=pd(todayStr());for(const v of [x.conf,mdyFromIso(x.start),x.ds?hNextBiz(x.ds):'']){const d=pd(v);if(d&&d<=t)return `${d.getMonth()+1}/${d.getDate()}/${d.getFullYear()}`}return todayStr()}
function mdyFromIso(s){const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${+m[2]}/${+m[3]}/${m[1]}`:String(s||'')}
async function hsSave(x,s,extra){x.hs=JSON.stringify(s);if(!PREVIEW)await write([{range:`Incoming!O${x.row}:P${x.row}`,values:[[x.conf||'',x.hs]]},...(extra||[])])}
const hsWho=()=>String(me||'').split('@')[0]||'preview';
document.addEventListener('click',async e=>{const b=e.target.closest('[data-hs]');if(!b)return;e.stopPropagation();const a=b.dataset.hs,k=b.dataset.k;
  if(a==='open'){hsForm(k);return}
  if(a==='tab'){document.querySelectorAll('.drawer [data-hs="tab"]').forEach(c=>c.classList.toggle('on',c===b));document.querySelectorAll('[data-hspane]').forEach(p=>p.hidden=p.dataset.hspane!==k);return}
  const x=(S.inc||[]).find(y=>y.row===+k),err=document.getElementById('hsErr');if(!x)return;const s=hsOf(x);s.hist=s.hist||[];const who=hsWho(),today=todayStr(),val=f=>((document.querySelector(`.drawer [data-hsf="${f}"]`)||{}).value||'').trim();
  b.disabled=true;try{
    if(a==='started'){closeDim();incAdding=x.row;openDim(personForm({name:x.name,status:'Active',group:x.group,position:x.pos,via:x.via,hire:incHireDay(x),review:'Added from hiring email - finish their info'}));return}
    if(a==='notyet'){const nx=hNextBiz(today),n=(+s.n||0)+1,note=val('note1');Object.assign(s,{roll:nx,n});s.hist.push(`${today}: not here, ask again ${nx} (${who})${note?' · '+note:''}`);
      logAdd([['Incoming',x.name,'Not here yet','',`ask again ${nx}`]]);await hsSave(x,s);closeDim();toast(`${x.name}: asking again ${hsDay(nx)}`)}
    else if(a==='setdate'){const v=val('date'),d=v?fromIso(v):'',note=val('note2');if(!d){err.textContent='Pick the start date.';b.disabled=false;return}
      x.conf=d;Object.assign(s,{by:who,at:today,roll:'',n:0});s.hist.push(`${today}: start date set to ${d} by ${who}${note?' · '+note:''}`);
      logAdd([['Incoming',x.name,'Start date','',d]]);await hsSave(x,s);closeDim();toast(`${x.name}: start ${hsDay(d)}`)}
    else if(a==='gone'){const note=val('note3');s.hist.push(`${today}: not coming (${who})${note?' · '+note:''}`);await hsSave(x,s);closeDim();await incDecide(x.row,'Not coming'+(note?' · '+note:''));toast(x.name+' marked not coming')}
    render();if(typeof tdRedraw==='function')tdRedraw()}catch(er){if(err)err.textContent='Not saved: '+er.message;b.disabled=false}},true);
