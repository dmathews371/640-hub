/* ===== Home: today only (Dave 12/31 redesign) =====
   Home answers "what's happening today, and what's wrong with it right now". Everything else lives on the to-do.
   Same page for everyone: Dave and Erik open on all groups, a manager opens on their own group(s) with the
   other groups as one line each. Afternoons (from noon) lead with who's coming back (check-in).
   Pieces: top line + group buttons + to-do button · 4 totals · Pull it now (a down unit went out) · late feeds (admins) ·
   Coming back (afternoon) · group cards · doesn't line up with Routing · still need a code · out or late ·
   this week so far · managers and clerks (admins) · starting today or tomorrow. */
const HM2={all:false,g:null};
{const _m=hmMine;hmMine=function(n){return HM2.all||_m(n)}}
/* 1/1 (second review): "This week so far" and "Starting today or tomorrow" follow the group picked. HM2.only is set only while those draw (and for the week pop-up). */
const hm2InSel=n=>{const s=HM2.only;if(!s)return true;const g=hmGroupOf(n);return !g||s.includes(g)};
{const _m=hmMine;hmMine=function(n){return _m(n)&&hm2InSel(n)}}
{const _wp=hmWeekPop;hmWeekPop=function(){HM2.only=HM2.lastSel||null;try{return _wp.apply(this,arguments)}finally{HM2.only=null}}}
const hm2Cut=s=>{if(!s||!HM2.only||!s.items)return s;const it=s.items.filter(i=>hm2InSel(i.b));return {...s,items:it,n:it.length}};
{const _rm=hmRcMine;hmRcMine=function(){const L=_rm.apply(this,arguments);const s=hm2Sel();return s?L.filter(x=>s.includes(x.g)):L}}
function hm2Mine(){if(isAdmin())return [];return [...new Set(S.people.filter(p=>p.status==='Active'&&hmMine(p.name)).map(p=>p.group))]}
function hm2Pick(){if(HM2.g===null){let v='';try{v=localStorage.getItem('hubHomeG')||''}catch(e){}HM2.g=v}return HM2.g}
/* the groups shown big: the one picked, else a manager's own, else all */
function hm2Sel(){const p=hm2Pick();if(p==='*')return null;if(p)return [p];const m=hm2Mine();return m.length?m:null}
function hm2Today(){const was=HM2.all;HM2.all=true;try{return hmToday()}finally{HM2.all=was}}   /* 1/1 (third review): put the switch back as it was, don't turn it off */
/* 1/1 (outside review): a manager who picks a group that isn't theirs, or All groups, gets that group's real numbers, not their own people filtered down to zero */
{const _rh=rHome;rHome=function(){if(isAdmin())return _rh.apply(this,arguments);const mine=hm2Mine(),s=hm2Sel();HM2.all=!s||s.some(g=>!mine.includes(g));try{return _rh.apply(this,arguments)}finally{HM2.all=false}}}

function hm2Home(T,L,groups,routed,blank,day,time,ci){
  const A=isAdmin(),plan=hmPlan(),sel=hm2Sel(),inSel=g=>!sel||sel.includes(g),now=new Date(),pm=now.getHours()>=12;
  const big=groups.filter(g=>inSel(g.g));
  /* other groups, as one line each (a manager's Home only holds their own people, so count those from everyone) */
  let others=[];if(sel){const TA=hm2Today();others=HM_GRP.map(g=>TA.G[g]).filter(g=>g&&(g.active||g.n)&&!inSel(g.g))}
  const out=T.out.filter(a=>inSel(hmGroupOf(a.name)));
  const bl=big.reduce((s,g)=>s+g.blank,0),rt=big.reduce((s,g)=>s+g.routed+(g.g==='ProHub'?(g.prr||0):0),0)-(inSel('FDC')?hm2NoRoute():0),sh=big.reduce((s,g)=>s+(g.shut||0),0);
    const chips=[['*','All groups'],...HM_GRP.map(g=>[g,g])].map(([k,lbl])=>{const on=k==='*'?!sel:(sel&&sel.length===1&&sel[0]===k);return `<button type="button" class="chip ${on?'on':''}" data-hm2g="${esc(k)}" aria-pressed="${on}">${esc(lbl)}</button>`}).join('');
  const who=!A?hmEsc(whoName(me)||'')+' · ':'';
  const head=`<div class="hm2-top"><div style="flex:1 1 340px"><h1>${hmEsc(day)}${sel&&sel.length===1?' · '+hmEsc(sel[0]):''}</h1>
    <p class="sub" style="margin:4px 0 0">${who}<span id="hmAsOf" class="${Date.now()-HM.at>30*60000?'hm-bad':''}">Numbers from ${hmEsc(time)} (<b>${Math.round((Date.now()-HM.at)/60000)<1?'just now':Math.round((Date.now()-HM.at)/60000)+' min ago'}</b>) · <button type="button" class="lnk" data-act="reload">Refresh</button></span>${plan?` · plan from FW${String(plan.fw).slice(-2)}`:''}</p></div>
    <div class="bar" style="margin:0" role="group" aria-label="Group">${chips}</div>
</div>`;
  const tot=(n,l,c)=>`<div class="hm2-tot"><b class="${c||''}">${n}</b><span class="sub">${l}</span></div>`;
  const totals=`<div class="hm2-grid4">${tot(rt,'drivers routed')}${tot(sh,(now.getHours()>=21?'shuttles tonight':'shuttles last night')+' ('+String(nightDay(todayStr())).replace(/\/\d{4}$/,'')+')')}${tot(out.length,'out or late',out.length?'hm-warn':'')}${tot(bl,'still need a code',bl?'hm-bad':'hm-ok')}</div>`;
  return `<div class="hm hm2">${head}${totals}${hm2Feeds(L)}${hm2Pull()}${pm?hm2Back(sel):''}
  <section class="hm-grid3" aria-label="Today by group" style="--hmc:${Math.max(1,big.length)}">${big.map(g=>hmGroupCard(g,plan)).join('')}</section>
  ${others.length?`<div class="hm2-others">${others.map(g=>hm2Slim(g,plan)).join('')}</div>`:''}
  <div class="hm2-row"><div class="hm2-wide">${hmRcSec()||`<section class="hm-card"><h2>Doesn't line up with Routing</h2><p class="hm-ok" style="margin:8px 0 0"><b>Attendance and Routing agree.</b></p></section>`}</div>
  <div class="hm2-side">${hm2Codes(T,inSel)}</div></div>
  <section class="hm-card"><div class="hm-h"><h2>Out or late today${sel&&sel.length===1?' · '+hmEsc(sel[0]):''} <span class="hm-warn" style="font-size:14px">${out.length||''}</span></h2><button type="button" class="lnk" data-hm='["tab","att"]'>Open Attendance</button></div>${hmOutTable(out)}</section>
  <div class="hm2-row"><div class="hm2-wide">${hm2Week(L,ci)}</div><div class="hm2-side">${A&&typeof gpStaffToday==='function'?(()=>{try{return gpStaffToday()}catch(e){return ''}})():''}${hm2Starts(L)}</div></div></div>`}
hmAdmin=function(T,L,groups,routed,blank,day,time,ci){return hm2Home(T,L,groups,routed,blank,day,time,ci)};
hmMgr=function(T,L,groups,routed,blank,day,ci){const time=new Date(HM.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});return hm2Home(T,L,groups,routed,blank,day,time,ci)};

/* FDC coded Late/Routed with no route and not explained, or marked extra: not counted as ran (same as the card) */
function hm2NoRoute(){const L=(HM_RC&&HM_RC.list)||[];return L.filter(x=>x.g==='FDC'&&x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='nf').length+((HM_RC&&HM_RC.xtra)||[]).filter(x=>x.g==='FDC').length}

function hm2Slim(g,plan){let p=plan&&plan[g.g];if(g.g==='ProHub'&&typeof hmTrucks==='function'&&typeof hmSlots==='function'){const t=hmTrucks(hmSlots().ProHub||{});if(t)p=t}const ran=g.routed+(g.g==='ProHub'?(g.prr||0):0),n=((HM_RC&&HM_RC.list)||[]).filter(x=>x.g===g.g).length;
  const ok=!g.blank&&!n;return `<button type="button" class="hm2-slim" data-hm2g="${esc(g.g)}"><b>${esc(g.g)}</b><span class="${ok?'hm-ok':'hm-warn'}">${ran}${p!=null?` of ${p}`:''} ran · ${g.blank?g.blank+' need a code':'all coded'}${n?` · ${n} to check`:''}</span></button>`}

/* Pull it now: a unit marked down went out (the one right-now safety item from Equipment) */
function hm2Pull(){let W;try{W=typeof eqWork==='function'?eqWork(!isAdmin()):null}catch(e){W=null}if(!W||!W.out||!W.out.length)return '';
  const L=W.out.filter(r=>isAdmin()||(typeof eqMine==='function'&&eqMine(r.u))||(r.who&&hmMine(r.who)));if(!L.length)return '';
  return L.slice(0,4).map(r=>{const p=r.who?person(r.who):null,ph=p&&String(p.phone||'').replace(/[^\d+]/g,'');
    return `<div class="hm2-alert"><div style="flex:1 1 380px"><div class="hm2-k">PULL IT NOW</div><b>${hmEsc(r.label)} is marked down, but it ${hmEsc(/^went out/i.test(r.when||'')?r.when:'went out '+(r.when||''))}${r.who&&!String(r.when||'').includes(r.who)?' with '+hmEsc(r.who):''}.</b>${r.why?`<div class="sub" style="margin:2px 0 0">${hmEsc(r.why)}</div>`:''}</div>
    ${ph?`<a class="btn red" href="tel:${esc(ph)}">Call ${hmEsc(String(r.who).split(' ')[0])}</a>`:''}<button type="button" class="btn ghost" data-hm='["eqf","hot"]'>Open it</button></div>`}).join('')}

/* late feeds: admins only, and only when something is late */
function hm2Feeds(L){if(!isAdmin())return '';const f=hmSec(L,'feeds');if(!f)return '';
  return `<div class="hm2-warnband"><b>${f.n} feed${f.n===1?'':'s'} late:</b> ${hmEsc((f.items||[]).slice(0,3).map(i=>i.b).join(' · '))} <button type="button" class="lnk" data-hm='["chk","sFeeds"]'>Check feeds</button></div>`}

/* still need a code: only people past their start plus grace */
function hm2Codes(T,inSel){const L=T.A.filter(a=>!a.code&&inSel(hmGroupOf(a.name))&&hmDue(a.name,T.t));
  const w=T.A.filter(a=>!a.code&&inSel(hmGroupOf(a.name))&&!hmDue(a.name,T.t)).length;
  return `<section class="hm-card"><h2>Still need a code <span class="${L.length?'hm-bad':'hm-ok'}" style="font-size:14px">${L.length}</span></h2>
    <p class="sub" style="margin:2px 0 8px">Only people ${HM_GRACE} minutes past their start show here.</p>
    ${L.length?`<ul class="hm-ul">${L.slice(0,12).map(a=>`<li class="hm2-li"><span><b>${hmEsc(a.name)}</b><span class="sub"> · ${hmEsc(hmGroupOf(a.name))}${a.start?' · '+hmEsc(a.start):''}</span></span><button type="button" class="btn ghost sm" data-hm='${hmEsc(JSON.stringify(['fix',a.name]))}'>Code it</button></li>`).join('')}</ul>${L.length>12?`<button type="button" class="lnk" data-hm='["left"]'>All ${L.length}</button>`:''}`
    :`<p class="hm2-good">Everyone past their start time is coded.</p>`}
    ${w?`<p class="sub" style="margin:8px 0 0">${w} more not started yet${inSel('FDC')?' (tonight\'s shuttles are coded tomorrow morning)':''}.</p>`:''}</section>`}

/* Coming back (afternoon): FDC and ProHub check in at the door; DFS doesn't */
function hm2BackData(sel){if(typeof CI==='undefined'||!CI.rows||typeof ciRouted!=='function')return null;const t=todayStr();
  const exp=ciRouted(t).filter(x=>{const g=x.p?x.p.group:'FDC';return (!sel||sel.includes(g))&&(isAdmin()||!x.p||hmMine(x.p.name))});if(!exp.length)return null;
  const done=new Set(CI.rows.filter(r=>r.date===t).map(r=>r.name));const late=new Date().getHours()>=17;
  const still=exp.filter(x=>!done.has(x.name)).sort((a,b)=>mins(a.routes[0]&&a.routes[0].start||'')-mins(b.routes[0]&&b.routes[0].start||''));
  return {exp,doneN:exp.length-still.length,still,late}}
function hm2Back(sel){if(sel&&!sel.some(g=>g==='FDC'||g==='ProHub'))return '';const D=hm2BackData(sel);if(!D)return '';
  const tag=D.late?'<span class="tag bad">Not back</span>':'<span class="tag off">Still out</span>';
  return `<section class="hm-card hm2-back"><div class="hm-h"><h2>Coming back</h2><button type="button" class="lnk" data-hm='["tab","checkin"]'>Open Check-in</button></div>
  <div class="hm2-grid3"><div class="hm2-tot hm2-g"><b class="hm-ok">${D.doneN}</b><span class="sub">checked in</span></div><div class="hm2-tot ${D.late&&D.still.length?'hm2-r':''}"><b class="${D.late&&D.still.length?'hm-bad':''}">${D.still.length}</b><span class="sub">${D.late?'not back yet (after 5 PM)':'still out'}</span></div><div class="hm2-tot"><b>${D.exp.length}</b><span class="sub">expected today</span></div></div>
  ${D.still.length?`<div class="scroll"><table class="t hm-t"><thead><tr><th>Driver</th><th>Route</th><th>Status</th><th></th></tr></thead><tbody>${D.still.slice(0,15).map(x=>`<tr><td><b>${hmEsc(typeof ciShow==='function'?ciShow(x.name):x.name)}</b></td><td>${hmEsc(x.routes.map(r=>r.label).join(' + '))}</td><td>${tag}</td><td style="text-align:right"><button type="button" class="btn ghost sm" data-hm2ci="${esc(x.name)}">Check in</button></td></tr>`).join('')}</tbody></table></div>${D.still.length>15?`<button type="button" class="lnk" data-hm='["tab","checkin"]'>All ${D.still.length} on Check-in</button>`:''}`:'<p class="hm2-good">Everyone expected today is checked in.</p>'}</section>`}

function hm2Week(L,ci0){const s0=hm2Sel(),ci=typeof CI!=='undefined'&&CI.rows?CI.rows.filter(x=>x.date===todayStr()&&hmMine(x.name)&&(!s0||s0.includes(hmGroupOf(x.name)))).length:ci0;   /* check-ins today follow the group too */
HM2.only=hm2Sel();HM2.lastSel=HM2.only;let W,steps,sci,cis;try{W=hmWeek();steps=hm2Cut(hmSec(L,'steps'));sci=hm2Cut(hmSec(L,'sci'));cis=hm2Cut(hmSec(L,'ci'))}finally{HM2.only=null}const c=W.cur,l=W.last;
  return `<section class="hm-card"><div class="hm-h"><h2>This week so far</h2><span class="sub">since Monday vs all of last week</span></div>
  <div class="hm-grid4">${hmStat('Lates',c['Late'],l['Late'],'Late')}${hmStat('Call outs',c['Call Out'],l['Call Out'],'Call Out')}${hmStat('NC / NS',c['No Call / No Show'],l['No Call / No Show'],'No Call / No Show')}${hmStat('Sick',c['Sick'],l['Sick'],'Sick')}</div>
  <div class="hm-grid3 hm-sub3">
  <button type="button" class="hm-mini" data-hm='["td","sci"]'><span class="sub">Scorecard reviews</span><b>${sci?sci.n:0}</b></button>
  <button type="button" class="hm-mini" data-hm='["pts","due"]'><span class="sub">Write-up steps due</span><b class="${steps?'hm-bad':''}">${steps?steps.n:0}${steps&&steps.items?` · ${steps.items.filter(i=>/behind/.test(i.m)).length} behind`:''}</b></button>
  <button type="button" class="hm-mini" data-hm='["tab","checkin"]'><span class="sub">Check-ins today</span><b>${ci==null?'…':ci}</b>${cis?`<span class="hm-bad">${cis.n} missed earlier</span>`:''}</button></div></section>`}

/* new hires starting today or tomorrow only; otherwise the next one */
function hm2Starts(L){HM2.only=hm2Sel();let h;try{h=hm2Cut(hmSec(L,'hire'))}finally{HM2.only=null}const I=(h&&h.items)||[];const md=d=>(d.getMonth()+1)+'/'+d.getDate(),t=new Date(),tm=new Date();tm.setDate(tm.getDate()+1);
  const re=new RegExp('\\b('+md(t)+'|'+md(tm)+')\\b'),soon=I.filter(i=>re.test(String(i.m||''))||/\b(today|tomorrow)\b/i.test(String(i.m||'')));
  const li=i=>`<li><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(i.go))}'><b>${hmEsc(i.b)}</b></button> · ${hmEsc(i.m)}</li>`;
  return `<section class="hm-card"><h2>Starting today or tomorrow</h2>${soon.length?`<ul class="hm-hire">${soon.map(li).join('')}</ul>`:`<p class="sub" style="margin:6px 0 0">Nobody.${I[0]?` Next: <button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(I[0].go))}'><b>${hmEsc(I[0].b)}</b></button> · ${hmEsc(I[0].m)}`:''}</p>`}</section>`}

document.addEventListener('click',e=>{const b=e.target.closest('[data-hm2g],[data-hm2ci]');if(!b)return;e.preventDefault();
  if(b.dataset.hm2g!=null){const k=b.dataset.hm2g,mine=hm2Mine();
    HM2.g=k==='*'?(isAdmin()?'':'*'):(!isAdmin()&&mine.length===1&&mine[0]===k?'':k);try{localStorage.setItem('hubHomeG',HM2.g)}catch(x){}render();return}
  if(b.dataset.hm2ci){const n=b.dataset.hm2ci;view.tab='checkin';render();if(typeof ciOpen==='function')ciOpen(n);if(typeof render==='function')render()}});

/* 1/1 (Dave): Home is "right now", so it refreshes its own numbers every 5 minutes while it's the open page,
   the window is in front, and nobody is typing, in a pop-up, the to-do or a work panel. Same as clicking Refresh. */
setInterval(()=>{try{if(typeof token==='undefined'||!token||document.hidden||view.tab!=='home'||typeof HM==='undefined'||Date.now()-HM.at<5*60000)return;
  if(document.querySelector('.dim')||(typeof TDW!=='undefined'&&TDW.open))return;const f=document.activeElement;if(f&&/INPUT|SELECT|TEXTAREA/.test(f.tagName))return;
  loadAll()}catch(e){}},60000);
