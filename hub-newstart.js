/* ===== "Did they start?" — new hires whose start date passed with nothing worked coded =====
   Rules (Dave, 12/17/2026):
   - New = start date within the last 14 days (or still being asked about). Active or Offered.
   - Asked once the start day's shift has begun and nothing since then is coded as worked.
   - Managers answer on Attendance: Started (pick a code for each blank day), new start date,
     don't know yet (rolls to the next day, skipping Sunday), or not coming (goes to Dave/Erik).
   - After 3 rolls with no answer it goes red on Dave and Erik's to-do.
   - Email: the hub gives text to paste into a reply on the original hiring email thread. It never sends anything.
   - Blank attendance rows before someone's start date are hidden and don't count. */
const SC_WINDOW=14,SC_ROLLS=3,ST_DAYS_=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function scOf(p){try{return JSON.parse(p&&p.scheck||'{}')||{}}catch(e){return {}}}
const effStart=p=>{if(!p)return '';const s=scOf(p);return s.roll||p.hire||''};
/* a blank row dated before the person's start date: hidden, not "not coded" */
function preStart(a,p){p=p||person(a.name);if(!p||a.code)return false;const s=pd(effStart(p)),d=pd(a.date);return !!(s&&d&&d<s)}
function scNextDay(from){const d=new Date(pd(from)||new Date());d.setHours(0,0,0,0);do{d.setDate(d.getDate()+1)}while(d.getDay()===0);return fd(d)}
function scList(){const t=pd(todayStr()),out=[];
  (S.people||[]).filter(p=>p.status==='Active'||p.status==='Offered').forEach(p=>{const sc=scOf(p);if(sc.done)return;
    const st=pd(effStart(p)),orig=pd(sc.orig||p.hire);if(!st||!orig)return;
    if(Math.round((t-orig)/864e5)>SC_WINDOW&&!sc.n)return;if(st>t)return;
    const sd=fd(st);if(sd===todayStr()){const ss=shiftStart(p.name,sd);if(ss&&Date.now()<ss.getTime())return}
    const worked=S.att.some(a=>a.name===p.name&&WORKC.includes(a.code)&&pd(a.date)>=st);if(worked)return;
    const days=[];for(let d=new Date(st);d<=t;d.setDate(d.getDate()+1)){const ds=fd(d);if(ds===todayStr()){const ss=shiftStart(p.name,ds);if(ss&&Date.now()<ss.getTime())continue}days.push(ds)}
    out.push({p,start:sd,orig:fd(orig),n:+sc.n||0,days})});
  return out.sort((a,b)=>b.n-a.n||pd(a.start)-pd(b.start))}
function scBanner(){const L=scList().filter(x=>(view.show==='All'||x.p.group===view.show));if(!L.length)return '';
  return `<div class="scban"><b>Did they start?</b> <span class="sub" style="margin:0">New hires whose start date passed with nothing coded. Answer each one.</span>
  ${L.map(x=>`<div class="scrow"><span><b>${esc(x.p.name)}</b> · ${esc(x.p.group)} · start ${esc(x.start)}${x.n?` · <span class="${x.n>=SC_ROLLS?'bad':''}">asked ${x.n} day${x.n===1?'':'s'}</span>`:''}</span><button class="btn red sm" data-sc="open" data-k="${esc(x.p.name)}">Answer</button></div>`).join('')}</div>`}

/* ---- the form ---- */
function scForm(name){const x=scList().find(y=>y.p.name===name);if(!x)return toast('Nothing to answer for '+name);const p=x.p;
  const opts=v=>['',...CODES].map(c=>`<option ${c===v?'selected':''} value="${esc(c)}">${esc(c||'Pick a code')}</option>`).join('');
  openDim(`<div class="dim pop" data-scbg="1"><div class="drawer"><h2>Did ${esc(p.name)} start?</h2>
  <p class="sub">Start date ${esc(x.start)}${x.n?` (asked ${x.n} day${x.n===1?'':'s'}, first date ${esc(x.orig)})`:''} · ${esc(p.group)} · ${esc(p.position)} · hired through ${esc(p.via||'—')}</p>
  <div class="bar"><button class="chip on" data-sc="tab" data-k="yes">Yes, started</button><button class="chip" data-sc="tab" data-k="no">No, not yet</button></div>
  <div data-scpane="yes"><p class="sub">Pick a code for each day since the start date.</p><div class="form">
    ${x.days.map((d,i)=>{const a=S.att.find(r=>r.name===p.name&&r.date===d);return `<label>${esc(ST_DAYS_[pd(d).getDay()])} ${esc(d)}<select class="in" data-scday="${esc(d)}">${opts(a&&a.code?a.code:(i===0?'Training':''))}</select></label>`}).join('')}</div>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-sc="started" data-k="${esc(p.name)}">Save days</button></div></div>
  <div data-scpane="no" hidden><div class="form">
    <label class="cb full"><input type="radio" name="scw" value="moved" checked> Start date changed</label>
    <label>New start date<input class="in" type="date" data-scf="date" min="${isoOf(todayStr())}"></label><label></label>
    <label class="cb full"><input type="radio" name="scw" value="unknown"> Don't know the new date yet (ask again tomorrow)</label>
    <label class="cb full"><input type="radio" name="scw" value="gone"> Not coming${(typeof isApprover==='function'?isApprover():isAdmin())?'':' (goes to Dave or Erik to approve)'}</label>
    <label class="full">Note<input class="in" data-scf="note" placeholder="What you heard, from who"></label></div>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-sc="notyet" data-k="${esc(p.name)}">Save</button></div></div>
  <div class="err" id="scErr"></div><div id="scMail"></div></div></div>`)}
async function scWrite(p,sc,extra=[]){p.scheck=JSON.stringify(sc);await write([{range:`People!AG${p.row}`,values:[[p.scheck]]},...extra])}
const scWho=()=>String(me||'').split('@')[0]||'preview';
function scMail(text){const el=document.getElementById('scMail');if(!el)return;
  el.innerHTML=`<div class="scmail"><b>Reply on the original hiring email</b><p class="sub" style="margin:4px 0 8px">Copy this, open the hiring email for this person, and paste it into a reply so it stays on the same thread.</p>
  <pre>${esc(text)}</pre><div class="actions"><button class="btn ghost" data-act="closeDim">Done</button><button class="btn red" data-sc="copy">Copy text</button></div></div>`;
  el.dataset.text=text;document.querySelectorAll('[data-scpane]').forEach(x=>x.hidden=true);document.querySelector('.drawer .bar')?.remove()}
async function scStarted(name){const x=scList().find(y=>y.p.name===name),err=document.getElementById('scErr');if(!x)return;const p=x.p;
  const picks=[...document.querySelectorAll('.drawer [data-scday]')].map(s=>({d:s.dataset.scday,c:s.value}));
  if(picks.some(v=>!v.c))return err.textContent='Pick a code for every day.';
  if(!picks.some(v=>WORKC.includes(v.c)))return err.textContent='None of those days is worked. If he hasn\'t started, use "No, not yet".';
  try{if(p.status==='Offered'){await write([{range:`People!C${p.row}`,values:[['Active']]}]);p.status='Active'}
    let sent=0;for(const v of picks){const a=S.att.find(r=>r.name===name&&r.date===v.d);if(a&&a.code===v.c)continue;const to={code:v.c,min:'',exc:false,doc:false,note:(a&&a.note)||(v.d===x.start?'First day':'')};
      if(attLocked(v.d)){await askAppr('att',v.d+'|'+name,{code:a?a.code:''},to);sent++}else await applyAtt(name,v.d,to,me)}
    if(sent)toast(sent+' closed day'+(sent===1?'':'s')+' sent to Dave and Erik to approve');
    const sc=scOf(p);sc.done=`started ${x.start}`;sc.by=scWho();await scWrite(p,sc);
    scMail(`${name} started on ${x.start}.`);toast('Saved');render()}catch(e){err.textContent='Not saved: '+e.message}}
async function scNotYet(name){const x=scList().find(y=>y.p.name===name),err=document.getElementById('scErr');if(!x)return;const p=x.p;
  const w=(document.querySelector('.drawer input[name="scw"]:checked')||{}).value,note=(document.querySelector('.drawer [data-scf="note"]')||{}).value||'';
  const sc=scOf(p);sc.orig=sc.orig||p.hire;sc.hist=sc.hist||[];const who=scWho(),today=todayStr();
  try{
    if(w==='moved'){const v=(document.querySelector('.drawer [data-scf="date"]')||{}).value,d=v?fromIso(v):'';if(!d)return err.textContent='Pick the new start date.';
      if(pd(d)<pd(today))return err.textContent='The new start date can\'t be in the past.';
      sc.hist.push(`${today}: moved ${x.start} → ${d} by ${who}${note?' ('+note+')':''}`);sc.roll='';sc.n=0;
      const ex=[{range:`People!J${p.row}`,values:[[d]]}];if(p.status==='Active'){ex.push({range:`People!C${p.row}`,values:[['Offered']]});p.status='Offered'}
      const inc=(S.inc||[]).find(i=>i.name.toLowerCase()===name.toLowerCase());if(inc){ex.push({range:`Incoming!I${inc.row}`,values:[[d]]});inc.start=d}
      p.hire=d;await scWrite(p,sc,ex);scMail(`${name} did not start on ${x.start}. New start date: ${d}.${note?' '+note:''}`)}
    else if(w==='unknown'){const nx=scNextDay(today);sc.roll=nx;sc.n=(+sc.n||0)+1;sc.hist.push(`${today}: start not confirmed, ask again ${nx} (${who})${note?' ('+note+')':''}`);
      const ex=[];if(p.status==='Active'){ex.push({range:`People!C${p.row}`,values:[['Offered']]});p.status='Offered'}
      await scWrite(p,sc,ex);scMail(`${name} did not start on ${x.start}. We don't have a new start date yet. Can you confirm when ${name.split(' ')[0]} will start?${note?' '+note:''}`)}
    else if(w==='gone'){if((typeof isApprover==='function'?isApprover():isAdmin()))await scGone(p,note,who);else await askAppr('nostart',name,{status:p.status,start:x.start},{name,note,start:x.start});
      scMail(`${name} is not coming. Please stop onboarding.${note?' '+note:''}`);if(!(typeof isApprover==='function'?isApprover():isAdmin()))toast('Sent to Dave and Erik to approve')}
    else return err.textContent='Pick one.';
    render()}catch(e){err.textContent='Not saved: '+e.message}}
/* Not coming: status Never started, term reason Never started, Incoming marked Not coming */
async function scGone(p,note,who){const sc=scOf(p);sc.done=`not coming ${todayStr()}`;sc.by=who;sc.hist=(sc.hist||[]).concat(`${todayStr()}: not coming (${who})${note?' '+note:''}`);
  const ex=[{range:`People!C${p.row}`,values:[['Never started']]},{range:`People!K${p.row}:L${p.row}`,values:[[todayStr(),'Never started']]}];
  const inc=(S.inc||[]).find(i=>i.name.toLowerCase()===p.name.toLowerCase());if(inc)ex.push({range:`Incoming!K${inc.row}:M${inc.row}`,values:[['Not coming',who,todayStr()]]});
  await scWrite(p,sc,ex);Object.assign(p,{status:'Never started',term:todayStr(),reason:'Never started'})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sc],[data-scbg]');if(!b)return;
  if(b.dataset.scbg){if(e.target===b)closeDim();return}e.stopPropagation();const a=b.dataset.sc,k=b.dataset.k;
  if(a==='open')scForm(k);
  else if(a==='tab'){document.querySelectorAll('.drawer [data-sc="tab"]').forEach(c=>c.classList.toggle('on',c===b));document.querySelectorAll('[data-scpane]').forEach(x=>x.hidden=x.dataset.scpane!==k)}
  else if(a==='started'){b.disabled=true;await scStarted(k);b.disabled=false}
  else if(a==='notyet'){b.disabled=true;await scNotYet(k);b.disabled=false}
  else if(a==='copy'){const t=document.getElementById('scMail').dataset.text||'';try{await navigator.clipboard.writeText(t);toast('Copied. Paste it into a reply on the hiring email.')}catch(er){toast('Select the text and copy it')}}},true);
