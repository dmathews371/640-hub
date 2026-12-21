/* ===== Home (Dave, 12/21/2026): the page the hub opens on.
   Dave / Erik: how today is going for FDC, DFS and ProHub, who's out or late, this week vs last week,
   what needs them, equipment, new hires and the feeds.
   Managers: their own drivers only: how many still need a code (with a button to code them), out today,
   check-ins, their to-do and who starts soon. Every number opens the page behind it. ===== */
const HM_OUT=/^(Late|Call Out|No Call \/ No Show|Sick)$/;
const HM_GRP=['FDC','DFS','ProHub'];
function hmMine(n){return isAdmin()||(typeof mgIsMine==='function'&&mgIsMine(n))}
function hmGroupOf(n){return (person(n)||{}).group||''}
function hmCls(code){if(!code)return 'b';if(/^(Routed)$/.test(code))return 'r';if(HM_OUT.test(code)||code==='Terminated')return 'b';if(/^(Available|Training)$/.test(code))return 'a';return 'o'}
function hmPlan(){try{if(typeof planList!=='function'||!PL||!PL.rows||!PL.rows.length)return null;const W=planWeeks(planList()[0]),mon=fd(plMonday(new Date()));
  const w=W.find(x=>x.mon&&fd(pd(x.mon))===mon);if(!w)return null;const sat=new Date().getDay()===6;
  /* FDC: plan drivers (FDC + extended + intra + shuttles), since routed counts every driver, shuttles included */
  const fd0=w.FDC?(plNum(w.FDC.drvTot)||fdcNeed(w.FDC)+plNum(w.FDC.shut)):null;
  return {FDC:w.FDC?(sat?plNum(w.FDC.satTrucks):fd0):null,DFS:w.DFS?(sat?plNum(w.DFS.satTrucks):plNum(w.DFS.trucks)):null,fw:w.fw}}catch(e){return null}}
function hmToday(){const t=todayStr(),act=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&hmMine(p.name)),A=S.att.filter(a=>{if(a.arch||!hmMine(a.name))return false;const p=person(a.name);if(!p||(typeof preStart==='function'&&preStart(a,p)))return false;
    /* same rule as the Attendance page: shuttle drivers' row for today's page is last night's shift (tonight's from 9 PM on) */
    return a.date===(typeof attDateFor==='function'?attDateFor(a.name,t):t)});
  const G={};HM_GRP.forEach(g=>G[g]={g,active:0,codes:{},blank:0,routed:0,n:0});
  act.forEach(p=>{if(G[p.group])G[p.group].active++});
  A.forEach(a=>{const g=G[hmGroupOf(a.name)];if(!g)return;g.n++;if(!a.code){g.blank++;return}g.codes[a.code]=(g.codes[a.code]||0)+1;if(a.code==='Routed')g.routed++});
  return {t,A,G,out:A.filter(a=>HM_OUT.test(a.code||'')).sort((x,y)=>(y.code==='No Call / No Show')-(x.code==='No Call / No Show'))}}
function hmWeek(){const mon=plMonday(new Date()),prev=new Date(mon);prev.setDate(prev.getDate()-7);const now=new Date();now.setHours(23,59,59);
  const cnt=(f,t)=>{const o={};S.att.forEach(a=>{if(!a.code||!hmMine(a.name))return;const d=pd(a.date);if(d&&d>=f&&d<t)o[a.code]=(o[a.code]||0)+1});return o};
  return {cur:cnt(mon,now),last:cnt(prev,mon)}}
function hmTd(){try{return tdSections()}catch(e){return []}}
const hmEsc=s=>esc(String(s??''));
function hmBar(g){const tot=Math.max(1,g.n),seg=(n,c)=>n?`<i class="hm-${c}" style="width:${(100*n/tot).toFixed(1)}%"></i>`:'';
  const by={r:0,a:0,o:0,b:g.blank};Object.entries(g.codes).forEach(([c,n])=>{by[hmCls(c)]+=n});
  return `<div class="hm-bar" aria-hidden="true">${seg(by.r,'r')}${seg(by.a,'a')}${seg(by.o,'o')}${seg(by.b,'b')}</div>`}
function hmCodes(g){const L=Object.entries(g.codes).filter(([c])=>c!=='Routed').sort((a,b)=>b[1]-a[1]).map(([c,n])=>`${n} ${c==='No Call / No Show'?'NC/NS':/^Other/.test(c)?c:c.toLowerCase()}`);return L.length?L.join(' · '):'Nothing but routed'}
function hmGroupCard(g,plan){const p=plan&&plan[g.g];
  return `<button type="button" class="hm-card hm-grp" data-hm='["grp","${g.g}",${g.blank?1:0}]'><div class="hm-h"><h2>${g.g}</h2><span class="sub">${g.active} active</span></div>
  <div class="hm-big"><b>${g.routed}</b><span>routed${p!=null?` · plan ${p}`:''}${p!=null&&g.routed<p?` <em class="hm-bad">${p-g.routed} short</em>`:''}</span></div>
  ${hmBar(g)}<p class="hm-line">${hmEsc(hmCodes(g))}</p>
  ${!g.n?'<p class="hm-line sub">Nobody on today\'s attendance yet</p>':g.blank?`<p class="hm-line hm-bad"><b>${g.blank} still need${g.blank===1?'s':''} a code</b></p>`:'<p class="hm-line hm-ok"><b>Every driver coded</b></p>'}</button>`}
function hmOutTable(out){if(!out.length)return '<p class="hm-ok" style="margin:8px 0 0"><b>Nobody out or late today.</b></p>';
  return `<div class="scroll"><table class="t hm-t"><thead><tr><th>Driver</th><th>Group</th><th>Code</th><th>Note</th></tr></thead><tbody>${out.map(a=>{let s='';try{const st=stepState(a.name);if(st&&st.due&&st.due.length)s=` · ${st.pts.toFixed(1)} pts, ${st.due.join(' + ')} due`}catch(e){}
    return `<tr><td><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(['who',a.name]))}'><b>${hmEsc(a.name)}</b></button></td><td>${hmEsc(hmGroupOf(a.name))}</td><td><span class="tag bad">${hmEsc(a.code==='No Call / No Show'?'NC/NS':a.code)}</span></td><td>${hmEsc(a.note||'')}${a.min?` (${hmEsc(a.min)} min)`:''}<span class="sub">${hmEsc(s)}</span></td></tr>`}).join('')}</tbody></table></div>`}
function hmStat(lbl,a,b){return `<div class="hm-st"><span class="sub">${lbl}</span><b>${a||0}</b><span class="sub">last week ${b||0}</span></div>`}
function hmSec(L,k){return L.find(x=>x.k===k)}
function hmItem(s,lbl,alt){if(!s)return alt?`<li><span class="hm-li"><b>${lbl} · 0</b><br><span class="sub">${alt}</span></span></li>`:'';
  return `<li><button type="button" class="hm-li" data-hm='${hmEsc(JSON.stringify(['td',s.k]))}'><b>${lbl} · ${s.n}</b><br><span class="sub">${hmEsc((s.items||[]).slice(0,2).map(i=>i.b+(i.m?': '+i.m:'')).join(' · ').slice(0,150))}</span></button></li>`}
function rHome(){
  if(!S.lists)return '<h1>Home</h1><p class="sub">Loading…</p>';
  if(typeof CI!=='undefined'&&!CI.rows&&!CI.busy&&typeof ciLoad==='function')ciLoad().then(()=>{if(view.tab==='home')render()}).catch(()=>{});
  if(typeof PL!=='undefined'&&!PL.rows&&!PL.busy&&!HM.plTry&&typeof planLoad==='function'){HM.plTry=1;planLoad().then(()=>{if(view.tab==='home')render()}).catch(()=>{})}
  const T=hmToday(),now=new Date(),L=hmTd(),A=isAdmin(),time=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const day=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  const groups=HM_GRP.map(g=>T.G[g]).filter(g=>g.active||g.n),routed=groups.reduce((s,g)=>s+g.routed,0),blank=groups.reduce((s,g)=>s+g.blank,0);
  const ci=typeof CI!=='undefined'&&CI.rows?CI.rows.filter(x=>x.date===T.t&&hmMine(x.name)).length:null;
  return A?hmAdmin(T,L,groups,routed,blank,day,time,ci):hmMgr(T,L,groups,routed,blank,day,ci)}
const HM={plTry:0};
function hmAdmin(T,L,groups,routed,blank,day,time,ci){const plan=hmPlan(),W=hmWeek(),c=W.cur,l=W.last;
  const steps=hmSec(L,'steps'),cis=hmSec(L,'ci'),sci=hmSec(L,'sci'),feeds=hmSec(L,'feeds');
  const outrep=hmSec(L,'outrep'),hire=hmSec(L,'hire');
  return `<div class="hm"><div class="hm-top"><h1>${hmEsc(day)}</h1><p class="sub">As of ${hmEsc(time)} · ${routed} routed · ${T.out.length} out or late · ${blank} still need${blank===1?'s':''} a code${plan?` · plan from FW${String(plan.fw).slice(-2)}`:''}</p></div>
  <section class="hm-grid3" aria-label="Today by group">${groups.map(g=>hmGroupCard(g,plan)).join('')}</section>
  <p class="sub hm-key">Bar: black = routed · gold = available or training · grey = off or other · red = out, late, terminated or blank</p>
  <div class="hm-cols"><div class="hm-main">
  <section class="hm-card"><div class="hm-h"><h2>Out or late today</h2><button type="button" class="lnk" data-hm='["tab","att"]'>Open Attendance</button></div>${hmOutTable(T.out)}</section>
  <section class="hm-card"><div class="hm-h"><h2>This week so far</h2><span class="sub">since Monday vs all of last week</span></div>
  <div class="hm-grid4">${hmStat('Lates',c['Late'],l['Late'])}${hmStat('Call outs',c['Call Out'],l['Call Out'])}${hmStat('NC / NS',c['No Call / No Show'],l['No Call / No Show'])}${hmStat('Sick',c['Sick'],l['Sick'])}</div>
  <div class="hm-grid3 hm-sub3">
  <button type="button" class="hm-mini" data-hm='["td","sci"]'><span class="sub">Scorecard reviews</span><b>${sci?sci.n:0}</b></button>
  <button type="button" class="hm-mini" data-hm='["pts","due"]'><span class="sub">Write-up steps due</span><b class="${steps?'hm-bad':''}">${steps?steps.n:0}${steps&&steps.items?` · ${steps.items.filter(i=>/behind/.test(i.m)).length} behind`:''}</b></button>
  <button type="button" class="hm-mini" data-hm='["tab","checkin"]'><span class="sub">Check-ins today</span><b>${ci==null?'…':ci}</b>${cis?`<span class="hm-bad">${cis.n} missed earlier</span>`:''}</button></div></section>
  </div><div class="hm-side">
  <section class="hm-card hm-you"><h2>Needs you</h2><p class="sub" style="margin:2px 0 8px">Only you and Erik see this</p><ul class="hm-ul">
  ${hmItem(hmSec(L,'termrev'),'Termination reviews')}${hmItem(hmSec(L,'term'),'Termination paperwork')}${hmItem(hmSec(L,'pe'),'Premium early excuses')}${hmItem(hmSec(L,'peov'),'Premium earlies overdue')}${hmItem(hmSec(L,'dsrev'),'Write-ups under their points')}${hmItem(hmSec(L,'dc'),'Data check')}${hmItem(hmSec(L,'appr'),'Approvals','Nothing waiting')}</ul></section>
  <section class="hm-card"><h2>Equipment</h2>${outrep?`<button type="button" class="hm-li" data-hm='["td","outrep"]'><b class="hm-bad">${outrep.n} outside repair${outrep.n===1?'':'s'} still down</b><br><span class="sub">${hmEsc((outrep.items||[]).slice(0,3).map(i=>i.b).join(', '))}</span></button>`:'<p class="hm-ok" style="margin:6px 0 0"><b>No outside repairs waiting.</b></p>'}
  ${typeof EQ!=='undefined'&&EQ.fleet?`<p class="sub" style="margin:8px 0 0">${EQ.fleet.filter(f=>/out of service/i.test(f.status)).length} units out of service in Fleetio</p>`:''}</section>
  <section class="hm-card"><h2>Coming up</h2>${hire&&hire.items&&hire.items.length?`<ul class="hm-hire">${hire.items.map(i=>`<li><b>${hmEsc(i.b)}</b> · ${hmEsc(i.m)}</li>`).join('')}</ul>`:'<p class="sub" style="margin:6px 0 0">No new hires on the way.</p>'}</section>
  <section class="hm-card"><div class="hm-h"><h2>Feeds</h2>${feeds?`<button type="button" class="lnk hm-bad" data-hm='["chk","sFeeds"]'><b>${feeds.n} late</b></button>`:'<span class="hm-ok"><b>All on time</b></span>'}</div>${feeds?`<p class="sub" style="margin:6px 0 0">${hmEsc((feeds.items||[]).slice(0,3).map(i=>i.b).join(' · '))}${(feeds.items||[]).length>3?` and ${(feeds.items||[]).length-3} more`:''}</p>`:''}</section>
  </div></div></div>`}
function hmMgr(T,L,groups,routed,blank,day,ci){const mine=groups.map(g=>g.g).join(' / ')||'drivers',out=T.out;
  const todo=L.filter(x=>!/^(hire)$/.test(x.k)),hire=hmSec(L,'hire'),avail=groups.reduce((s,g)=>s+(g.codes['Available']||0),0);
  const sched=S.people.filter(p=>p.status==='Active'&&hmMine(p.name)).length;
  return `<div class="hm hm-m"><div class="hm-top"><h1>Your ${hmEsc(mine)} drivers</h1><p class="sub">${hmEsc(day)} · attendance due by ${((S.lists&&S.lists.due)||10)>12?((S.lists.due)-12)+' PM':((S.lists&&S.lists.due)||10)+' AM'}</p></div>
  ${blank?`<section class="hm-card hm-you"><div class="hm-big"><b class="hm-bad">${blank}</b><span>still need${blank===1?'s':''} an attendance code</span></div><button type="button" class="btn red hm-go" data-hm='["left"]'>Code them now</button></section>`:`<section class="hm-card"><p class="hm-ok" style="margin:0"><b>Every driver is coded for today.</b></p></section>`}
  <section class="hm-card hm-grid3 hm-trio"><button type="button" class="hm-mini" data-hm='["tab","att"]'><b>${routed}</b><span class="sub">routed</span></button><button type="button" class="hm-mini" data-hm='["tab","att"]'><b>${avail}</b><span class="sub">available</span></button><button type="button" class="hm-mini" data-hm='["tab","att"]'><b class="${out.length?'hm-bad':''}">${out.length}</b><span class="sub">out or late</span></button></section>
  <section class="hm-card"><h2>Out or late today</h2>${out.length?out.map(a=>`<button type="button" class="hm-li" data-hm='${hmEsc(JSON.stringify(['who',a.name]))}'><b>${hmEsc(a.name)}</b> · ${hmEsc(a.code==='No Call / No Show'?'NC/NS':a.code)}<br><span class="sub">${hmEsc(a.note||'No note yet')}</span></button>`).join(''):'<p class="hm-ok" style="margin:6px 0 0"><b>Nobody.</b></p>'}</section>
  <section class="hm-card"><div class="hm-h"><h2>Check-ins</h2><span><b>${ci==null?'…':ci}</b> of ${sched}</span></div><div class="hm-bar" aria-hidden="true"><i class="hm-r" style="width:${ci&&sched?Math.min(100,100*ci/sched).toFixed(0):0}%"></i></div>${hmSec(L,'ci')?`<p class="hm-bad" style="margin:8px 0 0"><b>${hmSec(L,'ci').n} missed earlier</b></p>`:''}</section>
  <section class="hm-card"><h2>Your to-do</h2>${todo.length?`<ul class="hm-ul hm-todo">${todo.map(s=>`<li><button type="button" class="hm-li hm-row" data-hm='${hmEsc(JSON.stringify(['td',s.k]))}'><span>${hmEsc(s.t)}</span><b class="${s.bad?'hm-bad':''}">${s.n}</b></button></li>`).join('')}</ul>`:'<p class="hm-ok" style="margin:6px 0 0"><b>Nothing on your to-do.</b></p>'}</section>
  ${hire&&hire.items&&hire.items.length?`<section class="hm-card"><h2>Starting soon</h2><ul class="hm-hire">${hire.items.map(i=>`<li><b>${hmEsc(i.b)}</b> · ${hmEsc(i.m)}</li>`).join('')}</ul></section>`:''}</div>`}
/* clicks: ["tab",k] page · ["grp",g] Attendance for that group · ["who",name] Driver Lookup · ["td",k] that to-do section · anything else goes to tdGo */
document.addEventListener('click',e=>{const b=e.target.closest('[data-hm]');if(!b)return;e.preventDefault();let g;try{g=JSON.parse(b.dataset.hm)}catch(x){return}
  if(g[0]==='grp'){view.tab='att';view.date=todayStr();if(typeof loadF==='function'&&view.fg===undefined)loadF();view.fg=g[1];view.left=!!g[2];if(typeof saveF==='function')saveF();render();return}
  if(g[0]==='left'){view.tab='att';view.date=todayStr();view.left=true;render();return}
  if(g[0]==='td'){const s=hmTd().find(x=>x.k===g[1]);if(s&&s.go){tdGo(s.go);return}tdOpen();return}
  tdGo(g)});
