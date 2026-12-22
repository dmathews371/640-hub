/* ===== To-do popup. Dave and Erik see everything. With "Manager to-do" on (Settings › Managers), each manager gets one with only their own items:
   their drivers (Settings › Managers), and equipment by Fleetio manager / domicile (eqMgrs). Opens when the hub loads; the To-do button reopens it. ===== */
const TD={busy:{},allEq:false};
const tdOn=()=>{try{return localStorage.getItem('tdAuto')!=='0'}catch(e){return true}};
const tdDays=d=>{const x=pd(d);return x?Math.floor((new Date().setHours(0,0,0,0)-x.setHours(0,0,0,0))/864e5):0};
function tdSections(){const L=[],today=todayStr(),cut=new Date();cut.setHours(0,0,0,0);const A=isAdmin(),mine=n=>A||mgIsMine(n),emine=u=>A||eqMine(u);
  const act=n=>{const p=person(n);return p&&p.status==='Active'&&mine(n)};
  /* approvals */
  const ap=A?(S.appr||[]).filter(x=>x.status==='Pending'):[];
  if(ap.length)L.push({k:'appr',t:'Approvals',n:ap.length,bad:true,go:['tab','settings','Open Settings'],items:ap.map(x=>({b:x.type==='rename'?x.from.name:x.type==='step'||x.type==='nostart'?(x.to||{}).name:x.key.split('|').slice(1).join('|'),m:(x.type==='nostart'?'Not coming · start '+((x.to||{}).start||''):x.type==='att'?'Attendance '+x.key.split('|')[0]+': '+((x.from||{}).code||'blank')+' → '+((x.to||{}).code||'blank'):x.type==='step'?'Step already done: '+((x.to||{}).steps||[]).join(' + ')+' on '+(x.to||{}).date:'Name change → '+(x.to||{}).name)+' · by '+String(x.by).split('@')[0],go:['tab','settings']}))});
  /* attendance not coded */
  const lc=pd(LAUNCH),wk=new Date(cut);wk.setDate(wk.getDate()-7),blank=S.att.filter(a=>!a.arch&&!a.code&&act(a.name)&&!preStart(a)&&!isOffDay(a.name,a.date)&&pd(a.date)&&pd(a.date)>=lc&&pd(a.date)>=wk&&(a.date!==today||!notStarted(a)));
  /* group by the Attendance page the row shows on: shuttle/night rows show on the next day's page (they're last night's shift) */
  const pageOf=a=>{const p=person(a.name);if(!(p&&isNight(p)))return a.date;if(a.date===today&&new Date().getHours()>=21)return a.date;const x=pd(a.date);x.setDate(x.getDate()+1);return fd(x)};
  const byD={};blank.forEach(a=>{const k=pageOf(a);if(pd(k)>pd(today))return;(byD[k]=byD[k]||[]).push(a)});const ds=Object.keys(byD).sort((a,b)=>pd(b)-pd(a));
  if(ds.length)L.push({k:'att',rows:ds.flatMap(d=>byD[d]),t:'Attendance not coded',n:ds.reduce((n,d)=>n+byD[d].length,0),bad:ds.some(d=>d!==today),go:['tab','att','Open Attendance'],items:ds.map(d=>{const g={};byD[d].forEach(a=>{const k=(person(a.name)||{}).group||'Other';g[k]=(g[k]||0)+1});
    return {b:(d===today?'Today ':tdDays(d)===1?'Yesterday ':'')+d,m:`${byD[d].length} blank: ${Object.entries(g).map(([k,v])=>k+' '+v).join(', ')}${(()=>{const od=byD[d].map(a=>a.date).filter(x=>x!==today).sort((a,b)=>pd(a)-pd(b))[0];if(!od)return '';const sh=byD[d].filter(a=>a.date!==d).length;return (sh?` · ${sh} is last night's shuttle shift`:'')+(Date.now()>attDue(od)?' · locked for managers':' · locks at '+((S.lists&&S.lists.due)||10)+' AM')})()}`,go:['att',d]}})});
  /* did they start? */
  const sl=scList().filter(x=>mine(x.p.name));if(sl.length)L.push({k:'start',t:'Did they start?',n:sl.length,bad:sl.some(x=>x.n>=SC_ROLLS||x.days.length>1),go:['tab','att','Open Attendance'],
    items:sl.map(x=>({b:x.p.name,m:`${x.p.group} · start ${x.start}${x.n?` · asked ${x.n} day${x.n===1?'':'s'} (first date ${x.orig})`:''} · ${x.days.length} day${x.days.length===1?'':'s'} with nothing coded${x.n>=SC_ROLLS?' · still no answer':''}`,go:['sc',x.p.name]}))});
  /* new hires coming (paperwork out, not on People): every manager */
  {const h=typeof hsTodo==='function'?hsTodo():null;if(h)L.push(h)}
  /* attendance notes missing (their own drivers), and given write-ups now under their points (Dave / Erik) */
  {const n=typeof ncTodo==='function'?ncTodo():null;if(n)L.push(n);const r=typeof dsTodo==='function'?dsTodo():null;if(r)L.push(r)}
  /* the hub's own checks: late feeds, names, data check, sheet edits (Dave / Erik) */
  if(A&&typeof gdTodo==='function')gdTodo().forEach(x=>L.push(x));
  /* steps */
  const due=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&mine(p.name)).map(p=>({p,s:stepState(p.name)})).filter(x=>x.s.due.length).sort((a,b)=>b.s.pts-a.s.pts);
  if(due.length)L.push({k:'steps',t:'Write-up steps due',n:due.length,bad:true,go:['pts','due','Open Points'],items:due.map(x=>({b:x.p.name,m:`${x.s.pts.toFixed(1)} pts · ${x.s.due.join(' + ')} due${x.s.behind?' · behind':''}`,go:['who',x.p.name]}))});
  /* termination reviews: refused to sign, NC/NS twice, or an occurrence after a Final (HR 5.00) */
  {const tr=A&&typeof termReviews==='function'?termReviews():[];if(tr.length)L.push({k:'termrev',t:'Termination reviews',n:tr.length,bad:true,go:['tab','points','Open Points'],items:tr.map(x=>({b:x.name,m:x.m,go:['who',x.name]}))})}
  /* termination paperwork (PCF / Big E Add/Delete / People Source emails) */
  const tm=A?termDue():[];
  if(tm.length)L.push({k:'term',t:'Termination paperwork not done',n:tm.length,bad:true,go:['tab','forms','Open Forms'],items:tm.map(p=>({b:p.name,m:`${TERM_LBL[termKind(p)]} · terminated ${p.term}`,go:['who',p.name]}))});
  /* premium earlies: excuses to approve, overdue (3+ days), and payroll coming */
  {const op=peOpen().filter(i=>A||peCan(i)),pp=A?pePend():[],ap=A?op.filter(i=>i.action===PE_PEND):[],ov=op.filter(peOver),dow=new Date().getDay(),thisW=fd(peSat(new Date()));
   const pay=(dow===5||dow===6)?op.filter(i=>!peOver(i)&&i.action!==PE_PEND&&pd(i.date)&&fd(peSat(pd(i.date)))===thisW):[];
   const who=i=>(peWho(i).map(w=>w.split(' ')[0]).join(' / ')||'Nobody assigned');
   if(ap.length)L.push({k:'pe',t:'Premium early excuses to approve',n:ap.length,bad:true,go:['tab','issues','Open Driver Issues'],items:ap.map(i=>({b:i.name,m:i.date+' · asked by '+(i.mgr||'?'),go:['pedo',i.row]}))});
   if(ov.length||pp.length)L.push({k:'peov',t:'Premium earlies overdue (over 3 days)',n:ov.length+pp.length,bad:true,go:['tab','issues','Open Driver Issues'],items:[...pp.map(x=>({b:'Order '+x.wo+' · '+x.day,m:x.ch+' · arrived '+x.arr+' · no driver on People, pick one',go:['pepick',x.wo]})),...ov.map(i=>({b:i.name,m:i.date+' · '+peAge(i)+' days · '+who(i)+' hasn\'t decided',go:['pedo',i.row]}))]});
   if(pay.length)L.push({k:'pepay',t:'Premium earlies to decide before payroll',n:pay.length,bad:true,go:['tab','issues','Open Driver Issues'],items:pay.map(i=>({b:i.name,m:i.date+' · '+who(i)+' to decide',go:['pedo',i.row]}))})}
  /* scorecard reviews (D/F, or C two weeks running) */
  {const so=typeof sciOpen==='function'?sciOpen().filter(i=>A||sciCan(i)):[],sp=A?so.filter(i=>i.action===SCI_PEND):[],sm=so.filter(i=>i.action!==SCI_PEND);
   if(sp.length)L.push({k:'scip',t:'Scorecard step changes to approve',n:sp.length,bad:true,go:['tab','issues','Open Driver Issues'],items:sp.map(i=>({b:i.name,m:i.date+' · asked by '+(i.mgr||'?'),go:['scido',i.row]}))});
   if(sm.length)L.push({k:'sci',t:'Scorecard reviews',n:sm.length,bad:sm.some(i=>sciAge(i)>3),go:['tab','issues','Open Driver Issues'],items:sm.map(i=>({b:i.name,m:`${String(i.what).split(' · ').slice(0,2).join(' · ')} · suggested ${sciSug(i)}${sciAge(i)>3?' · '+sciAge(i)+' days open':''}${A?' · '+(mgrOf(i.name).list.map(w=>w.split(' ')[0]).join(' / ')||'nobody assigned'):''}`,go:['scido',i.row]}))})}
  /* People Source payroll email: Saturday on, until sent */
  {const we=lastSat(),dow=new Date().getDay();if(A&&(dow===6||dow===0||dow===1)&&!psSentWeeks().includes(we)&&psWeek(we).rows.length)L.push({k:'psmail',t:'People Source payroll email not sent',n:1,bad:dow!==6,go:['psmail',we,'Open the email'],items:[{b:'Week ending '+we,m:psWeek(we).rows.length+' People Source drivers',go:['psmail',we]}]})}
  /* T-191: 3 unexcused days out in a row */
  const t9=t191Lists();t9.due=t9.due.filter(x=>mine(x.p.name));t9.rtw=t9.rtw.filter(x=>mine(x.p.name));
  if(t9.due.length)L.push({k:'t191',t:'T-191 due (out 3+ days)',n:t9.due.length,bad:true,go:['tab','forms','Open Forms'],items:t9.due.map(x=>({b:x.p.name,m:t191Txt(x.r),go:['who',x.p.name]}))});
  if(t9.rtw.length)L.push({k:'rtw',t:'T-191 return to work due',n:t9.rtw.length,bad:true,go:['tab','forms','Open Forms'],items:t9.rtw.map(x=>({b:x.p.name,m:`Back ${x.r.back.date} after ${t191Span(x.r)} · physician release + Section C`,go:['who',x.p.name]}))});
  /* old open issues */
  const old=S.issues.filter(i=>i.open==='Open'&&tdDays(i.date)>14&&mine(i.name)).sort((a,b)=>pd(a.date)-pd(b.date));
  if(old.length)L.push({k:'iss',t:'Driver Issues open 14+ days',n:old.length,go:['tab','issues','Open Driver Issues'],items:old.map(i=>({b:i.name,m:`${i.type}: ${i.what} · open since ${i.date} (${tdDays(i.date)} days)`,go:['who',i.name]}))});
  /* resource sheet */
  if(R.res){const its=syncBuild().filter(x=>!['info','sched'].includes(x.kind)&&(A||mine(x.name)));if(its.length)L.push({k:'res',t:'Resource sheet',n:its.length,go:['sync','','Sync with resource sheet'],note:'Checking People against '+R.res.title,src:R.res.title,items:its.map(x=>({b:x.name,m:x.what+(x.kind==='chg'?`: People ${x.ppl}, resource sheet ${x.res}`:''),go:['sync']}))})}
  if(R.resNext){const its=syncBuild(R.resNext).filter(x=>!['info','sched'].includes(x.kind)&&(A||mine(x.name)));if(its.length)L.push({k:'resn',t:'Resource sheet: next week',n:its.length,go:['syncnext','','Open next week\'s check'],note:'Checking People against '+R.resNext.title+'. Fix these before the week starts.',src:R.resNext.title,items:its.map(x=>({b:x.name,m:x.what+(x.kind==='chg'?`: People ${x.ppl}, resource sheet ${x.res}`:''),go:['syncnext']}))})}
  else if(TD.busy.resn)L.push({k:'resn',t:'Resource sheet: next week',n:'…',items:[],wait:'Loading next week\'s resource sheet…'});
  else if(TD.busy.res)L.push({k:'res',t:'Resource sheet',n:'…',items:[],wait:'Loading the resource sheet…'});
  else if(R.resState==='needDrive'||R.resState==='err')L.push({k:'res',t:'Resource sheet',n:'?',items:[],wait:R.resState==='needDrive'?'The hub needs folder access to read the resource sheet. Use Sync with resource sheet on People once.':'Could not read the resource sheet: '+(R.resMsg||'')});
  /* equipment */
  if(T.trk){const dd=s=>tdDays(s),pend=r=>/pend|wait/i.test(r['THD Approval']+' '+r['Repair Status'])&&/approv|pending/i.test(r['THD Approval']+' '+r['Repair Status']);
    const all=T.trk.filter(r=>emine(r['Unit #'])).sort((a,b)=>dd(b['Date Down'])-dd(a['Date Down'])),hot=all.filter(r=>dd(r['Date Down'])>2),show=TD.allEq?all:hot;
    if(all.length)L.push({k:'eq',t:'Equipment down (Loves tracker)',n:hot.length,bad:hot.length>0,go:['tab','thd','Open THD FDC Call'],toggle:`${hot.length?'<button class="btn red sm" data-askupd="loves">Ask for updates</button>':''}<button class="btn ghost sm" data-td="alleq">${TD.allEq?'Show down 3+ days only':'Show all '+all.length+' down'}</button>`,
      items:show.map(r=>({b:'Unit '+r['Unit #'],m:`Down ${dd(r['Date Down'])} day${dd(r['Date Down'])===1?'':'s'}${r['Repair Category']?' · '+r['Repair Category']:''}${r['Repair Status']?' · '+r['Repair Status']:''}${pd(r['ETC Date'])?' · ETC '+r['ETC Date']:' · no ETC'}${pend(r)?' · waiting on THD':''}`,go:['tab','thd']})),note:`${hot.length} down more than 2 days · ${all.length} down in all`})}
  else if(T.trkErr)L.push({k:'eq',t:'Equipment down (Loves tracker)',n:'?',items:[],wait:'Loves tracker: '+T.trkErr});
  else if(TD.busy.eq)L.push({k:'eq',t:'Equipment down (Loves tracker)',n:'…',items:[],wait:'Loading the Loves tracker…'});
  /* outside repairs (tires, Moffetts, Penske, Ryder, day cabs): emailed, not Fixed, 1+ day */
  if(CI.defs){const od=outDown().filter(o=>emine(o.x.unit));if(od.length)L.push({k:'outrep',t:'Outside repairs still down',n:od.length,bad:true,go:['tab','repairs','Open Repairs'],toggle:'<button class="btn red sm" data-askupd="out">Ask for updates</button>',
    note:`Emailed to a vendor 1+ day ago and not marked Fixed · ${od.filter(o=>o.stale).length} with no update in ${FU_STALE}+ days`,items:od.map(o=>({b:o.x.type+' '+o.x.unit,m:fuLine(o)+' · tap to update',go:['rpupd',o.x.id]}))})}
  /* trailers swapped off on Routing (last 7 days) */
  {const sw=rcSwaps();sw.L=sw.L.filter(c=>emine(c.thd));if(sw.L.length){const rep=Object.keys(sw.n).filter(k=>sw.n[k]>1);
    L.push({k:'swap',t:'Equipment: trailers swapped off',n:sw.L.length,bad:rep.length>0,go:['tab','routes','Open Routing'],note:rep.length?`${rep.length} trailer${rep.length===1?'':'s'} swapped off more than once this week`:'Last 7 days, from Change on Routing',
      items:sw.L.map(c=>({b:'Trailer '+c.thd+(sw.n[c.thd]>1?' (×'+sw.n[c.thd]+')':''),m:`Swapped off ${c.route?shortRoute(c.route):c.rid} on ${c.date}${c.why?' · '+c.why:''} · now ${c.trailer} · ${c.by} ${c.at}`,go:['tab','routes']}))})}}
  /* check-in: routed drivers nobody checked in, counted from 12/21/2026; each one gets a decision (hub-cimiss.js) */
  if(CI.rows&&R.hist&&typeof cmOpen==='function'){if(!CM.rows&&!CM.busy)cmLoad().then(()=>{if(document.getElementById('tdBox'))tdRedraw()});
    const m=cmOpen().filter(x=>mine(x.name));if(m.length)L.push({k:'ci',t:'Check-ins missed',n:m.length,bad:true,go:['tab','checkin','Open Check-in'],note:"Tap one to say whose fault it was. Counted from 12/21.",
      items:m.map(x=>({b:x.name,m:x.date+(x.p?' · '+x.p.group:'')+' · tap to decide',go:['cimiss',x.date+'|'+x.name]}))})}
  /* check-in staff who still need a Gmail to get into the hub */
  {let ng=[];if(A)try{ng=JSON.parse((S.cfg&&S.cfg['check-in needs gmail'])||'[]')}catch(e){}
    if(ng.length)L.push({k:'ng',t:'Check-in access: needs a Gmail',n:ng.length,go:['tab','settings','Open Settings'],note:'They can check drivers in once they have a Gmail. Add it under "Who sees which pages" with Check-in ticked, then click the name here to take it off this list.',items:ng.map(x=>({b:x.name,m:x.note,go:['ng',x.name]}))})}
  /* equipment mismatches */
  if(EQ.fleet){const n=A?eqCount():tdEqFix();if(n)L.push({k:'eqfix',t:'Equipment: Fleetio, Loves and THD don\'t match',n,bad:true,go:['tab','equip','Open Equipment'],items:[{b:n+' to fix',m:'Used at FDC but assigned to DFS, down but still going out, Fleetio vs the Loves tracker, units missing from Fleetio',go:['tab','equip']}]})}
  /* THD reports */
  if(A&&new Date().getHours()>=11){const c={...thdCache(),...(T.msgs||{})},t0=new Date().setHours(0,0,0,0);
    if(!Object.values(c).some(v=>v&&v.kind==='dlm'&&+(v.at||v.ts||0)>=t0))L.push({k:'thd',t:'THD reports',n:1,go:['tab','thd','Open THD FDC Call'],items:[{b:'Driver Level Metrics',m:"Today's report isn't loaded yet (usually ~9:50 AM). Opening THD FDC Call checks Gmail.",go:['tab','thd']}]})}
  /* email fetch script */
  if(A&&inboxOn()){const st=inboxStatus()||{},ok=+st.ok||0,h=(Date.now()-ok)/3600e3;
    if(st.err||h>2)L.push({k:'inbox',t:'Email fetch',n:1,bad:true,go:['tab','settings','Open Settings'],items:[{b:st.err?'Last run failed':'Not running',m:st.err?st.err:`No good fetch since ${ok?new Date(ok).toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'it was set up'}. Dispatch, THD and plan emails aren't coming in.`,go:['tab','settings']}]})}
  /* weekly plan */
  if(A&&PL.rows&&PL.rows.length){const plans=planList(),lat=plans[0],seen=mySeen();
    if(lat&&seen!==lat){const r0=planRows(lat)[0]||{},items=[],strip=h=>String(h).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
      if(seen&&plans.includes(seen))planDiff(seen,lat).forEach(x=>items.push({b:'Changed since '+seen,m:x.t,go:['tab','plan'],bad:x.bad}));
      planChanges(planWeeks(lat)).forEach(c=>items.push({b:c.g?c.g+' coming up':'Coming weeks',m:strip(c.h),go:['tab','plan'],bad:c.bad}));
      items.sort((a,b)=>(b.bad?1:0)-(a.bad?1:0));
      L.push({k:'plan',t:`Weekly Plan: ${lat} not looked at yet`,n:items.filter(i=>i.bad).length||1,bad:true,go:['tab','plan','Open Weekly Plan'],items,note:`Received ${r0.got||'recently'}${seen?' · you last opened the '+seen+' plan':''}. Opening the plan clears this.`})}}
  else if(A&&(PL.state==='loading'||TD.busy.plan))L.push({k:'plan',t:'Weekly Plan',n:'…',items:[],wait:'Checking for a new plan…'});
  /* people */
  const pp=[],soon=new Date(cut);soon.setDate(soon.getDate()+30);
  S.people.filter(p=>p.status==='Active'&&mine(p.name)).forEach(p=>{[['CDL',p.cdl],['DOT medical card',p.dot]].forEach(([k,v])=>{const d=pd(v);if(d&&d<=soon)pp.push({b:p.name,m:d<cut?`${k} expired ${v}`:`${k} expires ${v} (${Math.round((d-cut)/864e5)} days)`,go:['who',p.name],o:+d})});
    if(isCont(p))pp.push({b:p.name,m:`On contingency: ${p.cont} not cleared${p.hire?' · hired '+p.hire:''}`,go:['who',p.name],o:9e15})});
  if(pp.length)L.push({k:'ppl',t:'People',n:pp.length,go:['tab','people','Open People'],items:pp.sort((a,b)=>a.o-b.o)});
  /* staff */
  if(A&&ST.loaded){const y=new Date(cut);const items=[];for(let i=1;i<=7;i++){const d=new Date(cut);d.setDate(d.getDate()-i);const ds=fd(d),n=ST.staff.filter(p=>p.status==='Active'&&!stOffDay(p,ds)&&(!p.since||pd(p.since)<=d)&&!(stRow(p.name,ds)||{}).code).length;
      if(n&&d>=pd('12/13/2026'))items.push({b:ds,m:`${n} not coded`,go:['stday',ds]})}
    ST.staff.filter(p=>p.status!=='Gone').forEach(p=>{const s=stepState(p.name,ST_CTX);if(s.due.length)items.push({b:p.name,m:`${s.pts.toFixed(1)} pts · ${s.due.join(' + ')} due`,go:['stwho',p.name]})});
    if(items.length)L.push({k:'staff',t:'Staff Attendance',n:items.length,go:['tab','staff','Open Staff Attendance'],items})}
  else if(A&&ST.err)L.push({k:'staff',t:'Staff Attendance',n:'?',items:[],wait:ST.err});
  if(typeof taSections==='function')taSections().forEach(x=>L.push(x));if(typeof afSections==='function')afSections().forEach(x=>L.push(x));
  /* Critical (Dave 12/21): equipment that shouldn't run checked in today, a route with no driver */
  if(typeof ruInUse==='function'){const u=ruInUse().filter(o=>emine(o.d.unit));if(u.length)L.push({k:'eqinuse',t:'Equipment in use that should be down',n:u.length,bad:true,go:['tab','repairs','Open Repairs'],items:u.map(o=>({b:o.d.type+' '+o.d.unit,m:`checked in by ${o.c.name} today · ${o.why} · ${o.d.prob||o.d.what}`,go:['rpupd',o.d.id]}))})}
  {const h=(R.hist||{})[today];if(h&&h.routes){const nd=h.routes.filter(r=>r.id&&!String(r.name||'').trim()&&!String(r.key||'').trim());if(nd.length)L.push({k:'nodrv',t:'Routes with no driver',n:nd.length,bad:true,go:['tab','routes','Open Routing'],items:nd.map(r=>({b:shortRoute(r.truck)||r.id,m:'No driver on today\'s route file'+(r.start?' · starts '+r.start:''),go:['tab','routes']}))})}}
  const ord=['tamine','inbox','appr','taback','taover','dsrev','termrev','scip','start','hire','plan','att','notes','sci','steps','eq','res','iss','thd','ppl','staff'];L.sort((a,b)=>ord.indexOf(a.k)-ord.indexOf(b.k));{const i=L.findIndex(x=>x.k==='tamine');if(i>0)L.unshift(L.splice(i,1)[0])}
  return L}
/* priority (Dave 12/21/2026): Critical on top and on the To-do button, then High, Medium; Routine folded. Nothing is hidden. */
const TD_TIER={eqinuse:'c',nodrv:'c',afmdrive:'c',afmmiss:'r',inbox:'c',feeds:'c',
  att:'h',steps:'h',t191:'h',rtw:'h',term:'h',pepay:'h',psmail:'h',taover:'h',taback:'h',tamine:'h',start:'h',eq:'h',
  hire:'r',resn:'r',ppl:'r',staff:'r',ng:'r',dc:'r',names:'r',sedit:'r'};
function tdTier(x){if(x.k==='tamine'&&typeof taMine==='function'&&taMine().some(t=>t.urg))return 'c';return TD_TIER[x.k]||'m'}
function tdCrit(){try{return tdSections().filter(x=>tdTier(x)==='c').reduce((s,x)=>s+(+x.n||0),0)}catch(e){return 0}}
function tdCount(){try{return tdSections().reduce((s,x)=>s+(+x.n||0),0)}catch(e){return 0}}
function tdBody(){const L=tdSections(),name=(()=>{const loc=String(me||'').split('@')[0],w=typeof whoName==='function'?String(whoName(me)||''):'';return (w&&w!==loc&&!w.includes('@')?w:loc.replace(/[._\d]+/g,' ').trim()).split(' ')[0]||''})();
  const h=new Date().getHours(),hi=h<12?'Good morning':h<17?'Good afternoon':'Good evening';
  const sec=x=>x.k==='tamine'&&typeof taMineHtml==='function'?taMineHtml():`<section class="tds"><h3>${esc(x.t)} <span class="tdn ${x.bad?'':'g'}">${esc(x.n)}</span>${x.toggle||''}${x.items&&x.items.length&&!FU_SKIP.includes(x.k)&&!/data-askupd/.test(x.toggle||'')?`<button class="btn ghost sm" data-askupd="sec:${esc(x.k)}">Ask for update</button>`:''}${x.go?`<button class="btn ghost sm" data-td="go" data-g="${esc(JSON.stringify(x.go))}">${esc(x.go[2])}</button>`:''}</h3>
    ${x.wait?`<p class="sub" style="margin:0">${esc(x.wait)}</p>`:''}<ul>${x.items.slice(0,x.k==='eq'&&TD.allEq?99:8).map(i=>`<li data-td="go" data-g="${esc(JSON.stringify(i.go))}"><b>${esc(i.b)}</b><span>${esc(i.m)}</span></li>`).join('')}</ul>
    ${x.items.length>(x.k==='eq'&&TD.allEq?99:8)?`<div class="sub" style="margin:4px 0 0">+${x.items.length-8} more</div>`:''}${x.note?`<div class="sub" style="margin:4px 0 0">${esc(x.note)}</div>`:''}</section>`;
  const top=`<div class="tdtop"><div><h2>${hi}${name?', '+esc(name[0].toUpperCase()+name.slice(1)):''}</h2><p class="sub" style="margin:0">What needs you or a manager. Click a line to go to it. ${A_()?'Only you and Erik see everything; managers see only their own items.':'Only your drivers and equipment. Dave and Erik see everything.'}</p></div><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div>`,bar=typeof taBar==='function'?taBar():'';
  if(bar&&TD.tab&&TD.tab!=='mine')return top+bar+taPane();
  return top+bar+`<div class="tdsum">${L.slice().sort((a,b)=>'chmr'.indexOf(tdTier(a))-'chmr'.indexOf(tdTier(b))).map(x=>`<span class="${tdTier(x)==='c'?'crit':''}"><b>${esc(x.n)}</b> ${esc(x.t)}</span>`).join('')||'<span class="ok">Nothing waiting on you.</span>'}</div>
  ${(()=>{const T=[['c','Critical'],['h','High'],['m','Medium'],['r','Routine']];return T.map(([k,lbl])=>{const G=L.filter(x=>tdTier(x)===k);if(!G.length)return '';const n=G.reduce((a,x)=>a+(+x.n||0),0);
    if(k==='r'&&!TD.showR)return `<div class="td-tier r"><h3>Routine <span class="tdn g">${n}</span><button class="btn ghost sm" data-td="showr">Show</button></h3><p class="sub" style="margin:0">${G.map(x=>esc(x.t)).join(' · ')}</p></div>`;
    return `<div class="td-tier ${k}"><div class="td-th">${lbl} <span class="tdn ${k==='c'||k==='h'?'':'g'}">${n}</span>${k==='r'?'<button class="btn ghost sm" data-td="showr">Fold</button>':''}</div>${G.map(sec).join('')}</div>`}).join('')})()}
  <div class="tdfoot"><label class="cb"><input type="checkbox" data-td="auto" ${tdOn()?'checked':''}> Show this when I open the hub</label><span class="spacer"></span><button class="btn red" data-act="closeDim">Got it</button></div>`}
function tdRedraw(force){const b=document.getElementById('tdBox');if(b&&(force||typeof taTyping!=='function'||!taTyping()))b.innerHTML=tdBody();const c=document.getElementById('tdCt');if(c)c.textContent=tdCount()||'';const k=document.getElementById('tdCrit');if(k){const n=tdCrit();k.innerHTML=n?n+'<span class="crw"> critical</span>':'';k.hidden=!n}}
function tdCan(){return isAdmin()||tdMgr()||(typeof taMine==='function'&&taMine().length>0)||(typeof taCanAssign==='function'&&taCanAssign())}
function tdOpen(){if(!tdCan())return;closeDim();openDim(`<div class="dim" data-tdbg="1"><div class="tdbox" id="tdBox">${tdBody()}</div></div>`);tdFetch();if(typeof taMarkSeen==='function')taMarkSeen()}
/* the slower sources load in the background and the popup redraws as each arrives */
function tdFetch(){if(PREVIEW)return Promise.resolve();const W=[];const w=p=>{W.push(Promise.resolve(p).catch(()=>{}));return p};
  if(!CI.rows&&!TD.busy.ci){TD.busy.ci=1;w(ciLoad().finally(()=>{TD.busy.ci=0;tdRedraw()}))}
  if(!EQ.fleet&&!EQ.busy&&!TD.busy.eqf&&mailOn()){TD.busy.eqf=1;w(eqLoad().finally(()=>{TD.busy.eqf=0;tdRedraw()}))}
  if(!TR.rows&&!TD.busy.tr){TD.busy.tr=1;w(trLoad().finally(()=>{TD.busy.tr=0;tdRedraw()}))}
  if(!PREVIEW&&!R.resNext&&!TD.resNextTried&&!TD.busy.resn&&R.resState!=='needDrive'){TD.busy.resn=1;TD.resNextTried=1;w(loadResNext().catch(()=>{}).finally(()=>{TD.busy.resn=0;tdRedraw()}))}
  if(!R.res&&!TD.busy.res&&R.resState!=='needDrive'&&R.resState!=='loading'){TD.busy.res=1;w(loadRes().catch(()=>{}).finally(()=>{TD.busy.res=0;tdRedraw()}))}
  if(!T.trk&&!T.trkErr&&!TD.busy.eq){TD.busy.eq=1;w(thdTracker().catch(()=>{}).finally(()=>{TD.busy.eq=0;tdRedraw()}))}
  if(!ST.loaded&&!ST.busy&&!ST.err){w(stLoad().finally(()=>tdRedraw()))}
  if(!TD.busy.plan&&!TD.planDone){TD.busy.plan=1;TD.planDone=1;w((async()=>{try{await planLoad(true);let last=0;try{last=+localStorage.getItem('planChecked')||0}catch(e){}
    if(mailOn()&&Date.now()-last>3*3600e3){await planPull(false);await planLoad(true)}}catch(e){}TD.busy.plan=0;tdRedraw()})())}
  tdRedraw();return Promise.all(W)}
function tdAuto(){if(!tdCan()||!tdOn())return;let d='';try{d=sessionStorage.getItem('tdShown')||''}catch(e){}if(d===todayStr())return;try{sessionStorage.setItem('tdShown',todayStr())}catch(e){}setTimeout(tdOpen,400)}
function tdGo(g){const [k,v]=g;if(k==='afm'){closeDim();view.tab='people';view.pstat='incoming';render();return}if(k==='rpupd'&&typeof ruForm==='function'){closeDim();ruForm(v);return}if(k==='cimiss'&&typeof cmForm==='function'){const [d,...n]=String(v).split('|');closeDim();cmForm(d,n.join('|'));return}if(k==='task'){TD.tab=v;if(document.getElementById('tdBox'))tdRedraw(true);else tdOpen();return}closeDim();
  if(k==='tab'){view.tab=v;render()}else if(k==='att'){view.tab='att';view.date=v;render()}else if(k==='pts'){view.tab='points';view.pts=v;render()}
  else if(k==='who'){view.who=v;view.tab='lookup';render()}else if(k==='sync'){view.tab='people';render();syncOpen()}else if(k==='syncnext'){view.tab='people';render();syncOpen(true)}
  else if(k==='ng'){ngDone(v);return}
  else if(k==='psmail'){psOpen(v);return}
  else if(k==='pepick'){pePick(v);return}else if(k==='scido'){sciDecide(v);return}else if(k==='pedo'){peDecide(v);return}
  else if(k==='hs'){hsForm(v);return}else if(k==='nc'){ncOpen(isAdmin()?'adm':'mgr');return}else if(k==='dsrev'){dsOpen(v);return}else if(k==='chk'){gdGo(v);return}else if(k==='dcfix'){discSync(v);toast('Recounting '+v+'\'s write-ups…');return}else if(k==='sc'){view.tab='att';render();setTimeout(()=>scForm(v),50)}else if(k==='stday'){view.tab='staff';ST.v='day';ST.who='';ST.date=v;render()}else if(k==='stwho'){view.tab='staff';ST.who=v;render()}scrollTo(0,0)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-td],[data-tdbg]');if(!b)return;
  if(b.dataset.tdbg){if(e.target===b)closeDim();return}e.stopPropagation();const a=b.dataset.td;
  if(a==='open')tdOpen();else if(a==='go'){try{tdGo(JSON.parse(b.dataset.g))}catch(er){}}else if(a==='alleq'){TD.allEq=!TD.allEq;tdRedraw()}else if(a==='showr'){TD.showR=!TD.showR;tdRedraw(true)}
  else if(a==='auto'){try{localStorage.setItem('tdAuto',b.checked?'1':'0')}catch(er){}}},true);

/* take someone off the "needs a Gmail" list once they're set up */
function ngDone(name){openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:420px"><h2>${esc(name)}</h2><p class="sub">Take ${esc(name)} off the "needs a Gmail" list? Do this once their Gmail is added under Who sees which pages with Check-in ticked.</p><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-ngdone="${esc(name)}">Take off the list</button></div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ngdone]');if(!b)return;e.stopPropagation();const n=b.dataset.ngdone;let L=[];try{L=JSON.parse((S.cfg&&S.cfg['check-in needs gmail'])||'[]')}catch(er){}
  L=L.filter(x=>x.name!==n);try{await setCfg('Check-in needs Gmail',JSON.stringify(L));S.cfg['check-in needs gmail']=JSON.stringify(L);closeDim();toast(n+' taken off the list');tdRedraw&&tdRedraw()}catch(er){toast('Not saved: '+er.message)}},true);
const A_=()=>isAdmin();
/* equipment mismatches a manager owns (Equipment page fixes, filtered to their units) */
function tdEqFix(){try{const D=eqData(),u=[...D.dfs.filter(z=>!z.done).map(z=>z.x.unit),...D.going.map(z=>z.u),...D.fvl.map(z=>z.u),...D.nf.filter(z=>!z.done).map(z=>z.u),...D.rep.map(z=>z.u)];return u.filter(eqMine).length}catch(e){return 0}}
