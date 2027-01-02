/* ===== To-do popup. Dave and Erik see everything. With "Manager to-do" on (Settings › Managers), each manager gets one with only their own items:
   their drivers (Settings › Managers), and equipment by Fleetio manager / domicile (eqMgrs). Opens when the hub loads; the To-do button reopens it. ===== */
const TD={busy:{},allEq:false};
const tdOn=()=>{try{return localStorage.getItem('tdAuto')!=='0'}catch(e){return true}};
const tdDays=d=>{const x=pd(d);return x?Math.floor((new Date().setHours(0,0,0,0)-x.setHours(0,0,0,0))/864e5):0};
function tdSections(){const L=[],today=todayStr(),cut=new Date();cut.setHours(0,0,0,0);const A=isAdmin(),mine=n=>A||mgIsMine(n),emine=u=>A||eqMine(u);
  const act=n=>{const p=person(n);return p&&p.status==='Active'&&mine(n)};
  /* approvals */
  const ap=A?(S.appr||[]).filter(x=>x.status==='Pending'):[];
  if(ap.length)L.push({k:'appr',t:'Approvals',n:ap.length,bad:true,go:['tab','settings:chk','Open Settings'],items:ap.map(x=>({b:x.type==='rename'?x.from.name:x.type==='step'||x.type==='nostart'?(x.to||{}).name:x.key.split('|').slice(1).join('|'),m:(x.type==='nostart'?'Not coming · start '+((x.to||{}).start||''):x.type==='att'?'Attendance '+x.key.split('|')[0]+': '+((x.from||{}).code||'blank')+' → '+((x.to||{}).code||'blank'):x.type==='step'?'Step already done: '+((x.to||{}).steps||[]).join(' + ')+' on '+(x.to||{}).date:'Name change → '+(x.to||{}).name)+' · by '+String(x.by).split('@')[0],go:['tab','settings']}))});
  /* attendance not coded */
  const lc=pd(LAUNCH),wk=new Date(cut);wk.setDate(wk.getDate()-7),blank=S.att.filter(a=>!a.arch&&!a.code&&act(a.name)&&!preStart(a)&&!isOffDay(a.name,a.date)&&pd(a.date)&&pd(a.date)>=lc&&(a.date!==today||!notStarted(a)));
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
  if(A&&typeof fuTodo==='function')fuTodo().forEach(x=>L.push(x));
  /* steps */
  const due=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&mine(p.name)).map(p=>({p,s:stepState(p.name)})).filter(x=>x.s.due.length).sort((a,b)=>b.s.pts-a.s.pts);
  if(due.length)L.push({k:'steps',t:'Write-up steps due',n:due.length,bad:true,go:['pts','due','Open Points'],note:'Each one clears when the step is logged on their Driver Lookup page (Points, Log the step).',items:due.map(x=>({b:x.p.name,m:`${x.s.pts.toFixed(1)} pts · ${x.s.due.join(' + ')} due${x.s.behind?' · behind':''}`,go:['who',x.p.name]}))});
  /* termination reviews: refused to sign, NC/NS twice, or an occurrence after a Final (HR 5.00) */
  {const tr=A&&typeof termReviews==='function'?termReviews():[];if(tr.length)L.push({k:'termrev',t:'Termination reviews',n:tr.length,bad:true,go:['tab','points','Open Points'],note:'Each one clears when you decide: terminate them, or keep them and excuse or recode one of the days.',items:tr.map(x=>({b:x.name,m:x.m+' · tap to decide',go:['trdo',x.name]}))})}
  /* termination paperwork (PCF / Big E Add/Delete / People Source emails) */
  const tm=A?termDue():[];
  if(tm.length)L.push({k:'term',t:'Termination paperwork not done',n:tm.length,bad:true,go:['tab','forms','Open Forms'],items:tm.map(p=>({b:p.name,m:`${TERM_LBL[termKind(p)]} · terminated ${p.term}`,go:['who',p.name]}))});
  /* the encrypted hiring emails are only read when Dave or Erik click Check hiring emails: remind after a day (12/23) */
  /* once the flow's readable preview is coming through (the reader stamps pv), the button isn't needed and this stops (12/23 audit) */
  if(A){const at=+((S.cfg&&S.cfg['hiring scan'])||0),h=(Date.now()-at)/36e5,pv=(()=>{try{return +(JSON.parse((S.cfg&&S.cfg['hiring read'])||'{}').pv||0)}catch(e){return 0}})();if(h>=24&&!(pv&&Date.now()-pv<7*864e5))L.push({k:'hscan',t:'Check hiring emails',n:1,bad:h>=48,go:['tab','settings','Open Settings'],
     note:'Hiring emails are encrypted, so statuses and start dates only update when you click Check hiring emails (Settings → Email & vendors).',items:[{b:at?'Last checked '+new Date(at).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'Not checked yet',m:'Takes one click on this computer',go:['tab','settings']}]})}
  /* hiring candidates stuck: Safety approved 3+ days with no DocuSign, Applied 5+ days with nothing back (Dave and Erik only, 12/23) */
  if(A&&typeof incOpen==='function'){const now=Date.now(),age=x=>{const d=Date.parse(String(x.last||'').slice(0,10)+'T12:00:00');return d?Math.floor((now-d)/864e5):0};
   const st=incOpen().filter(x=>!incOnPeople(x)&&!x.ds&&!x.conf&&((x.status==='Safety approved'&&age(x)>=overN())||((x.status==='Applied'||x.status==='Background')&&age(x)>=topN())));
   if(st.length)L.push({k:'hstuck',t:'Stuck in hiring',n:st.length,bad:st.some(x=>age(x)>=7),go:['pstat','incoming','Open Incoming hires'],note:'Push recruiting on these, or mark them Not coming.',
     items:st.sort((a,b)=>age(b)-age(a)).map(x=>({b:x.name,m:`${x.status} · no news in ${age(x)} days · ${x.group} ${POSLABEL[x.pos]||x.pos}`,go:['hs',x.row]}))})}
  /* offboarding steps not done: on the to-do of the person's manager, not just on People (Dave 12/23) */
  {const ob=(S.people||[]).filter(p=>typeof offbOpen==='function'&&offbOpen(p)&&(A||(typeof mgIsMine==='function'&&mgIsMine(p.name))));
   if(ob.length)L.push({k:'offb',t:'Offboarding not finished',n:ob.length,bad:ob.some(p=>{const t=pd(p.term);return t&&(pd(todayStr())-t)/864e5>=2}),go:['pstat','offb','Open Offboarding'],
     note:'Each one clears when every step is Done or Not needed.',
     items:ob.sort((a,b)=>pdn(a.term)-pdn(b.term)).map(p=>{const left=offbItems(p).filter(([k])=>!offbDone(p).includes(k)).map(x=>x[1]);return {b:p.name,m:`terminated ${p.term} · left: ${left.join(', ')} · tap to mark Done or Not needed`,go:['offb',p.name]}})})}
  /* premium earlies: excuses to approve, overdue (3+ days), and payroll coming */
  {const op=peOpen().filter(i=>A||peCan(i)),pp=A?pePend():[],ap=A?op.filter(i=>i.action===PE_PEND):[],ov=op.filter(peOver),dow=new Date().getDay(),thisW=fd(peSat(new Date()));
   const pay=(dow===5||dow===6)?op.filter(i=>!peOver(i)&&i.action!==PE_PEND&&pd(i.date)&&fd(peSat(pd(i.date)))===thisW):[];
   const who=i=>(peWho(i).map(w=>w.split(' ')[0]).join(' / ')||'Nobody assigned');
   if(ap.length)L.push({k:'pe',t:'Premium early excuses to approve',n:ap.length,bad:true,go:['tab','issues','Open Driver Issues'],items:ap.map(i=>({b:i.name,m:i.date+' · asked by '+(i.mgr||'?'),go:['pedo',i.row]}))});
   if(ov.length||pp.length)L.push({k:'peov',t:'Premium earlies overdue (past 24 hours)',n:ov.length+pp.length,bad:true,go:['tab','issues','Open Driver Issues'],items:[...pp.map(x=>({b:'Order '+x.wo+' · '+x.day,m:x.ch+' · arrived '+x.arr+' · no driver on People, pick one',go:['pepick',x.wo]})),...ov.map(i=>({b:i.name,m:i.date+' · '+peAge(i)+' days · '+who(i)+' hasn\'t decided',go:['pedo',i.row]}))]});
   if(pay.length)L.push({k:'pepay',t:'Premium earlies to decide before payroll',n:pay.length,bad:true,go:['tab','issues','Open Driver Issues'],items:pay.map(i=>({b:i.name,m:i.date+' · '+who(i)+' to decide',go:['pedo',i.row]}))})}
  /* scorecard reviews (D/F, or C two weeks running) */
  {const so=typeof sciOpen==='function'?sciOpen().filter(i=>A||sciCan(i)):[],sp=A?so.filter(i=>i.action===SCI_PEND):[],sm=so.filter(i=>i.action!==SCI_PEND);
   if(sp.length)L.push({k:'scip',t:'Scorecard step changes to approve',n:sp.length,bad:true,go:['tab','issues','Open Driver Issues'],items:sp.map(i=>({b:i.name,m:i.date+' · asked by '+(i.mgr||'?'),go:['scido',i.row]}))});
   if(sm.length)L.push({k:'sci',t:'Scorecard reviews',n:sm.length,bad:sm.some(i=>sciAge(i)>=1),go:['tab','issues','Open Driver Issues'],items:sm.map(i=>({b:i.name,m:`${String(i.what).split(' · ').slice(0,2).join(' · ')} · suggested ${sciSug(i)}${sciAge(i)>3?' · '+sciAge(i)+' days open':''}${A?' · '+(mgrOf(i.name).list.map(w=>w.split(' ')[0]).join(' / ')||'nobody assigned'):''}`,go:['scido',i.row]}))})}
  /* People Source payroll email: Saturday on, until sent */
  {const we=lastSat(),dow=new Date().getDay();if(A&&(dow===6||dow===0||dow===1)&&!psSentWeeks().includes(we)&&psWeek(we).rows.length)L.push({k:'psmail',t:'People Source payroll email not sent',n:1,bad:dow!==6,go:['psmail',we,'Open the email'],items:[{b:'Week ending '+we,m:psWeek(we).rows.length+' People Source drivers',go:['psmail',we]}]})}
  /* T-191: 3 unexcused days out in a row */
  const t9=t191Lists();t9.due=t9.due.filter(x=>mine(x.p.name));t9.rtw=t9.rtw.filter(x=>mine(x.p.name));
  if(t9.due.length)L.push({k:'t191',t:'T-191 due (out 3+ days)',n:t9.due.length,bad:true,go:['tab','forms','Open Forms'],note:'Clears when the T-191 is made or logged as done, or one of the days is marked Excused.',items:t9.due.map(x=>({b:x.p.name,m:t191Txt(x.r)+' · tap to make or log it',go:['t191','out|'+x.p.name+'|'+x.r.days[0].date]}))});
  if(t9.rtw.length)L.push({k:'rtw',t:'T-191 return to work due',n:t9.rtw.length,bad:true,go:['tab','forms','Open Forms'],items:t9.rtw.map(x=>({b:x.p.name,m:`Back ${x.r.back.date} after ${t191Span(x.r)} · physician release + Section C · tap to open or log it`,go:['t191','rtw|'+x.p.name+'|'+x.r.days[0].date]}))});
  if(t9.rtw.length){const s=L[L.length-1];s.note='Clears when Section C is logged as done.'}
  /* staff (managers and clerks): same T-191 rule, from Staff Attendance. Dave and Erik only (12/27) */
  if(A&&typeof st9Lists==='function'){const s9=st9Lists();
    if(s9.due.length)L.push({k:'st191',t:'Staff T-191 due (out 3+ days)',n:s9.due.length,bad:true,go:['tab','staff','Open Staff Attendance'],note:'From Staff Attendance. Clears when the T-191 is made or logged as done, or one of the days is marked Excused.',items:s9.due.map(x=>({b:x.p.name,m:t191Txt(x.r)+' · tap to make or log it',go:['st191','out|'+x.p.name+'|'+x.r.days[0].date]}))});
    if(s9.rtw.length)L.push({k:'strtw',t:'Staff T-191 return to work due',n:s9.rtw.length,bad:true,go:['tab','staff','Open Staff Attendance'],note:'Clears when Section C is logged as done.',items:s9.rtw.map(x=>({b:x.p.name,m:`Back ${x.r.back.date} after ${t191Span(x.r)} · physician release + Section C · tap to open or log it`,go:['st191','rtw|'+x.p.name+'|'+x.r.days[0].date]}))})}
  /* old open issues */
  const old=S.issues.filter(i=>i.open==='Open'&&tdDays(i.date)>14&&mine(i.name)).sort((a,b)=>pdn(a.date)-pdn(b.date));
  if(old.length)L.push({k:'iss',t:'Driver Issues open 14+ days',n:old.length,go:['tab','issues','Open Driver Issues'],items:old.map(i=>({b:i.name,m:`${i.type}: ${i.what} · open since ${i.date} (${tdDays(i.date)} days)`,go:['who',i.name],id:i.name+'|'+(i.row||i.date+'|'+i.type)})),note:'Clears when the issue is closed on Driver Issues (or their Driver Lookup page).'});
  /* resource sheet */
  if(R.res){const its=syncBuild().filter(x=>!['info','sched'].includes(x.kind)&&(A||mine(x.name)));if(its.length)L.push({k:'res',t:'Resource sheet',n:its.length,go:['sync','','Sync with resource sheet'],note:'Checking People against '+R.res.title+'. Each line clears when People and the resource sheet agree: fix whichever one is wrong.',src:R.res.title,items:its.map(x=>({b:x.name,m:x.what+(x.kind==='chg'?`: People ${x.ppl}, resource sheet ${x.res}`:''),go:['sync']}))})}
  if(R.resNext){const its=syncBuild(R.resNext).filter(x=>!['info','sched'].includes(x.kind)&&(A||mine(x.name)));if(its.length)L.push({k:'resn',t:'Resource sheet: next week',n:its.length,go:['syncnext','','Open next week\'s check'],note:'Checking People against '+R.resNext.title+'. Fix these before the week starts.',src:R.resNext.title,items:its.map(x=>({b:x.name,m:x.what+(x.kind==='chg'?`: People ${x.ppl}, resource sheet ${x.res}`:''),go:['syncnext']}))})}
  else if(TD.busy.resn)L.push({k:'resn',t:'Resource sheet: next week',n:'…',items:[],wait:'Loading next week\'s resource sheet…'});
  else if(TD.busy.res)L.push({k:'res',t:'Resource sheet',n:'…',items:[],wait:'Loading the resource sheet…'});
  /* can't read it (12/23): only Dave and Erik can give folder access, so only they see it, and the line has the button that fixes it */
  else if(A&&(R.resState==='needDrive'||R.resState==='err'))L.push({k:'res',t:'Resource sheet',n:1,go:['sync','','Sync with resource sheet'],
    note:'Clears once the hub can read this week\'s resource sheet.',items:[{b:R.resState==='needDrive'?'Needs folder access':'Couldn\'t read it',m:(R.resState==='needDrive'?'Click to give the hub access to the resource folder (one time).':(R.resMsg||'')+' · click to try again'),go:['resretry']}]});
  /* Equipment: one card, same lists as the Equipment page (eqWork in hub-equip.js) */
  if(T.trk||CI.defs){const W=eqWork(!A),hot=W.hot,lines=[];
    W.out.forEach(r=>lines.push({b:r.label+': went out while down',m:`${r.why} · ${r.when}${r.who?' ('+r.who+')':''} · pull it, or mark it fixed on Equipment`,go:['eqf','hot'],bad:1}));
    const hotN=new Set(hot.map(r=>String(r.u).toUpperCase())).size;   /* 12/27 audit: one unit with two repairs is one unit, like the Equipment page */
    if(hot.length){const pe=new Set(hot.filter(r=>r.late).map(r=>String(r.u).toUpperCase())).size;lines.push({id:'eq-hot',b:`${hotN} down ${overN()}+ days`,m:`${pe?pe+' past their ETC or no ETC · ':''}longest: ${hot[0].label}, ${hot[0].days} days (${hot[0].who})`,go:['eqf','d3']})}
    if(W.send.length)lines.push({id:'eq-send',b:`${W.send.length} repair${W.send.length===1?'':'s'} not sent to a vendor yet`,m:W.send.slice(0,3).map(x=>x.type+' '+x.unit).join(', ')+(W.send.length>3?'…':'')+' · open Equipment: Email vendor, or Already at vendor',go:['eqf','send']});
    /* 12/27 audit: down in Fleetio but no repair sent from the hub (the Equipment page counts these under Waiting to be sent) */
    const fdn=W.down.filter(r=>r.kind==='fleet');if(fdn.length)lines.push({id:'eq-fleetdown',b:`${fdn.length} down in Fleetio, no repair sent`,m:fdn.slice(0,4).map(r=>r.label).join(', ')+(fdn.length>4?'…':'')+' · open Equipment: Send it for repair, or fix Fleetio if it\'s running',go:['eqf','send']});
    const fp=typeof eqFleetPending==='function'?eqFleetPending().filter(p=>A||eqMine(p.u)):[];{if(fp.length)lines.push({id:'eq-fleetio',b:`${fp.length} unit${fp.length===1?'':'s'} to change in Fleetio`,m:fp.slice(0,4).map(p=>p.u+' → '+p.to).join(', ')+' · tap to open the reminder and Fleetio',go:['fleetio','']})}
    if(A&&W.rec.length)lines.push({id:'eq-rec',b:`${W.rec.length} record${W.rec.length===1?'':'s'} to clean up`,m:'Fleetio or the Loves tracker doesn\'t match what\'s happening. Trucks are fine.',go:['eqf','rec']});
    const n=W.out.length+hotN+W.send.length+fdn.length+fp.length+(A?W.rec.length:0);
    if(lines.length)L.push({k:'equip',t:'Equipment',n,crit:W.out.length>0,bad:W.out.length>0||hot.length>0,go:['tab','equip','Open Equipment'],
      toggle:A&&hot.length?`${hot.some(r=>r.kind==='loves')?'<button class="btn red sm" data-askupd="loves">Ask Loves for updates</button>':''}${hot.some(r=>r.kind==='def')?' <button class="btn red sm" data-askupd="out">Ask vendors for updates</button>':''}`:'',
      note:W.out.length?'Something marked down went out. Pull it first.':'Same lists as the Equipment page.',items:lines})}
  else if(T.trkErr)L.push({k:'equip',t:'Equipment',n:'?',items:[],wait:'Loves tracker: '+T.trkErr});
  else if(TD.busy.eq)L.push({k:'equip',t:'Equipment',n:'…',items:[],wait:'Loading the Loves tracker…'});
  /* check-in: routed drivers nobody checked in, counted from 12/21/2026; each one gets a decision (hub-cimiss.js) */
  if(CI.rows&&R.hist&&typeof cmOpen==='function'){if(!CM.rows&&!CM.busy)cmLoad().then(()=>{if(document.getElementById('tdBox'))tdRedraw()});
    const m=cmOpen().filter(x=>mine(x.name));if(m.length)L.push({k:'ci',t:'Check-ins missed',n:m.length,bad:true,go:['tab','checkin','Open Check-in'],note:"Tap one to say whose fault it was. Counted from 12/21.",
      items:m.map(x=>({b:x.name,m:x.date+(x.p?' · '+x.p.group:'')+' · tap to decide',go:['cimiss',x.date+'|'+x.name]}))})}
  /* check-in staff who still need a Gmail to get into the hub */
  {let ng=[];if(A)try{ng=JSON.parse((S.cfg&&S.cfg['check-in needs gmail'])||'[]')}catch(e){}
    if(ng.length)L.push({k:'ng',t:'Check-in access: needs a Gmail',n:ng.length,go:['tab','settings:access','Open Settings'],note:'They can check drivers in once they have a Gmail. Add it under "Who sees which pages" with Check-in ticked, then click the name here to take it off this list.',items:ng.map(x=>({b:x.name,m:x.note,go:['ng',x.name]}))})}
  /* THD reports */
  /* 12/30 audit: judged from the database (what everyone's hub reads), not this browser's own copy, so it doesn't clear on one hub and come back on another */
  if(A&&new Date().getHours()>=11&&TD.dlmAt!=null){const c={...thdCache(),...(T.msgs||{})},t0=new Date().setHours(0,0,0,0);
    if(TD.dlmAt<t0&&!Object.values(c).some(v=>v&&v.kind==='dlm'&&+(v.at||v.ts||0)>=t0))L.push({k:'thd',t:'THD reports',n:1,go:['tab','thd','Open THD FDC Call'],items:[{b:'Driver Level Metrics',m:"Today's report isn't loaded yet (usually ~9:50 AM). Opening THD FDC Call loads it from the hub inbox, and this clears.",go:['tab','thd']}]})}
  /* email fetch script */
  if(A&&(ibDb()||inboxOn())){const st=inboxStatus()||{},ok=+st.ok||0,h=(Date.now()-ok)/3600e3;
    if(st.err||h>2)L.push({k:'inbox',t:'Email fetch',n:1,bad:true,go:['tab','settings:chk','Open Settings'],items:[{b:st.err?'Last run failed':'Not running',m:st.err?st.err:`No good fetch since ${ok?new Date(ok).toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'it was set up'}. Dispatch, THD and plan emails aren't coming in.`,go:['tab','settings']}]})}
  /* weekly plan */
  if(A&&PL.rows&&PL.rows.length){const plans=planList(),lat=plans[0],seen=mySeen();
    if(lat&&seen!==lat){const r0=planRows(lat)[0]||{},items=[],strip=h=>String(h).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
      const pid=b=>'me:'+String(me||'').toLowerCase()+':'+b;if(seen&&plans.includes(seen))planDiff(seen,lat).forEach(x=>items.push({id:pid('Changed since '+seen),b:'Changed since '+seen,m:x.t,go:['tab','plan'],bad:x.bad}));
      planChanges(planWeeks(lat)).forEach(c=>items.push({id:pid(c.g?c.g+' coming up':'Coming weeks'),b:c.g?c.g+' coming up':'Coming weeks',m:strip(c.h),go:['tab','plan'],bad:c.bad}));
      items.sort((a,b)=>(b.bad?1:0)-(a.bad?1:0));
      L.push({k:'plan',t:`Weekly Plan: ${lat} not looked at yet`,n:items.filter(i=>i.bad).length||1,bad:true,go:['tab','plan','Open Weekly Plan'],items,note:`Received ${r0.got||'recently'}${seen?' · you last opened the '+seen+' plan':''}. Opening the plan clears this.`})}}
  else if(A&&(PL.state==='loading'||TD.busy.plan))L.push({k:'plan',t:'Weekly Plan',n:'…',items:[],wait:'Checking for a new plan…'});
  /* people */
  const pp=[],soon=new Date(cut);soon.setDate(soon.getDate()+30);
  S.people.filter(p=>p.status==='Active'&&mine(p.name)).forEach(p=>{const drv=/driver/i.test(p.position||'')&&!/helper/i.test(p.position||'');
    [['CDL',p.cdl],['DOT medical card',p.dot]].forEach(([k,v])=>{const d=pd(v);if(d&&d<=soon)pp.push({b:p.name,m:(d<cut?`${k} expired ${v}`:`${k} expires ${v} (${Math.round((d-cut)/864e5)} days)`)+' · tap to enter the new date',go:['pedit',p.name],o:+d});
      else if(drv&&!String(v||'').trim())pp.push({b:p.name,m:`No ${k} date · tap to enter it`,go:['pedit',p.name],o:8e15})});
    if(isCont(p))pp.push({b:p.name,m:`On contingency: ${p.cont} not cleared${p.hire?' · hired '+p.hire:''} · tap to clear it when results are in`,go:['pedit',p.name],o:9e15})});
  /* People checks (12/23 audit #4): mismatches and setup not done, for the driver's manager; each one fixed on the record or marked right */
  if(canTab('people')){const mm=mismatches().filter(x=>mine(x.p.name)).flatMap(x=>x.why.map(w=>({b:x.p.name,m:w+' · fix it, or tap This is right',go:['pchk',x.p.name+'\u0001'+w]})));
    if(mm.length)L.push({k:'pmis',t:'People and attendance don\'t match',n:mm.length,bad:true,go:['pstat','mis','Open Mismatches'],note:'Fix whichever side is wrong, or say why it\'s right. Each line clears either way.',items:mm});
    const su=S.people.filter(p=>setupOpen(p)&&mine(p.name)).map(p=>({p,m:setupMissing(p)}));
    if(su.length)L.push({k:'psetup',t:'New hire setup not done',n:su.length,bad:su.some(x=>{const h=pd(x.p.hire);return h&&(cut-h)/864e5>7}),go:['pstat','setup','Open Setup not done'],note:'Fill it in on their record, or mark an item not needed.',
      items:su.map(({p,m})=>({b:p.name,m:'Missing '+m.map(x=>x[1]).join(', ')+(p.hire?' · hired '+p.hire:''),go:['pchk',p.name+'\u0001setup:'+m[0][0]]}))})}
  if(typeof onbTodo==='function')onbTodo(mine).forEach(x=>L.push(x));
  if(typeof lvTodo==='function')lvTodo(mine).forEach(x=>L.push(x));
  if(typeof trnTodo==='function')trnTodo().forEach(x=>L.push(x));
  if(pp.length)L.push({k:'ppl',t:'People: CDL, DOT card, contingency',n:pp.length,bad:pp.some(x=>/expired/.test(x.m)),go:['tab','people','Open People'],note:'Each line clears when the date or contingency is updated on their People record.',items:pp.sort((a,b)=>a.o-b.o)});
  /* staff */
  if(A&&ST.loaded){const y=new Date(cut);const items=[];for(let i=1;i<=45;i++){const d=new Date(cut);d.setDate(d.getDate()-i);if(d<pd('12/13/2026'))break;const ds=fd(d),n=ST.staff.filter(p=>p.status==='Active'&&(typeof stCoded!=='function'||stCoded(p))&&!stOffDay(p,ds)&&(!p.since||pd(p.since)<=d)&&!(stRow(p.name,ds)||{}).code).length;
      if(n&&d>=pd('12/13/2026'))items.push({b:ds,m:`${n} not coded`,go:['stday',ds]})}
    ST.staff.filter(p=>p.status!=='Gone').forEach(p=>{const s=stepState(p.name,ST_CTX);if(s.due.length)items.push({b:p.name,m:`${s.pts.toFixed(1)} pts · ${s.due.join(' + ')} due`,go:['stwho',p.name]})});
    if(items.length)L.push({k:'staff',t:'Staff Attendance',n:items.length,go:['tab','staff','Open Staff Attendance'],items})}
  else if(A&&ST.err)L.push({k:'staff',t:'Staff Attendance',n:'?',items:[],wait:ST.err});
  if(typeof taSections==='function')taSections().forEach(x=>L.push(x));if(typeof afSections==='function')afSections().forEach(x=>L.push(x));
  /* Critical (Dave 12/21): equipment that shouldn't run checked in today, a route with no driver */
  {const h=(R.hist||{})[today];if(h&&h.routes){const ok=tdNdOk(today),nd=h.routes.filter(r=>r.id&&!String(r.name||'').trim()&&!String(r.key||'').trim()&&!ok.includes(String(r.id)));if(nd.length)L.push({k:'nodrv',t:'Routes with no driver',n:nd.length,bad:true,go:['tab','routes','Open Routing'],items:nd.map(r=>({b:shortRoute(r.truck)||r.id,m:'No driver on today\'s route file'+(r.start?' · starts '+r.start:'')+' · tap once a driver is on it or the route is cut',go:['nodrv',String(r.id)]})),note:'Clears when a newer route file shows a driver, or when you tap one and say it\'s handled.'})}}
  const ord=['tamine','inbox','appr','taback','taover','dsrev','termrev','scip','start','hire','plan','att','notes','sci','steps','equip','res','iss','thd','ppl','pmis','psetup','staff'];L.sort((a,b)=>ord.indexOf(a.k)-ord.indexOf(b.k));{const i=L.findIndex(x=>x.k==='tamine');if(i>0)L.unshift(L.splice(i,1)[0])}
  return L}
/* priority (Dave 12/21/2026): Critical on top and on the To-do button, then High, Medium; Routine folded. Nothing is hidden. */
const TD_TIER={dbsize:'h',eqinuse:'c',nodrv:'c',afmdrive:'c',afmmiss:'r',inbox:'c',feeds:'c',
  att:'h',steps:'h',t191:'h',rtw:'h',term:'h',pepay:'h',psmail:'h',taover:'h',taback:'h',tamine:'h',start:'h',eq:'h',
  hire:'r',resn:'r',ppl:'r',staff:'r',ng:'r',dc:'r',names:'r',sedit:'r'};
function tdTier(x){if(x.k==='equip')return x.crit?'c':'h';if(x.k==='ppl')return x.bad?'h':'r';if(x.k==='tamine'&&typeof taMine==='function'&&taMine().some(t=>t.urg))return 'c';return TD_TIER[x.k]||'m'}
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
function tdOpen(){if(!tdCan())return;closeDim();openDim(`<div class="dim" data-tdbg="1"><div class="tdbox" id="tdBox">${tdBody()}</div></div>`);tdFetch();
  /* re-read before judging (Dave 12/22): older than 2 minutes, reload and redraw */
  if(!PREVIEW&&typeof HM!=='undefined'&&Date.now()-HM.at>2*60000&&typeof HM_RL!=='undefined'&&!HM_RL){HM_RL=loadAll().then(()=>tdRedraw()).catch(()=>{}).finally(()=>{HM_RL=null})}if(typeof taMarkSeen==='function')taMarkSeen()}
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
  if(isAdmin()&&typeof DBC!=='undefined'&&!TD.busy.dlm&&Date.now()-(TD.dlmChk||0)>10*60000){TD.busy.dlm=1;w((async()=>{try{const {data,error}=await DBC.from('thd_store').select('at').eq('kind','dlm').order('at',{ascending:false}).limit(1);if(!error){TD.dlmAt=data&&data[0]?+data[0].at:0;TD.dlmChk=Date.now()}}catch(e){}TD.busy.dlm=0;tdRedraw()})())}
  tdRedraw();return Promise.all(W)}
function tdAuto(){if(!tdCan()||!tdOn())return;let d='';try{d=sessionStorage.getItem('tdShown')||''}catch(e){}if(d===todayStr())return;try{sessionStorage.setItem('tdShown',todayStr())}catch(e){}setTimeout(tdOpen,400)}
function tdGo(g){const [k,v]=g;if(k==='fdok'){closeDim();fdOkForm(v);return}if(k==='pchk'){closeDim();const [n,w]=String(v).split('\u0001');pcForm(n,w);return}if(k==='resretry'){closeDim();if(R.resState==='needDrive'){view.tab='people';render();syncOpen();return}R.resState='';TD.busy.res=1;toast('Reading the resource sheet…');loadRes().then(()=>toast(R.res?'Resource sheet read.':'Still can\'t read it: '+(R.resMsg||''))).catch(e=>toast('Still can\'t read it: '+e.message)).finally(()=>{TD.busy.res=0;tdRedraw()});return}if(k==='eqf'){closeDim();eqGoList(v);return}if(k==='offb'){closeDim();offbForm(v);return}if(k==='pstat'){closeDim();view.tab='people';view.pstat=v;render();scrollTo(0,0);return}if(k==='rcfix'&&typeof rcFix==='function'){closeDim();rcFix(v);return}if(k==='trdo'){closeDim();trDecide(v);return}if(k==='afmtrain'){tdTrain(v);return}if(k==='fleetio'){closeDim();const b=document.createElement('button');b.dataset.eqfl='again';document.body.appendChild(b);b.click();b.remove();return}if(k==='t191'){closeDim();t191Open(v);return}if(k==='pleave'){PFV.s='leave';const p=person(v);if(!p){toast(v+' is not on People.');return}closeDim();openDim(personForm(p));return}if(k==='ponb'){PFV.s='onb';const p=person(v);if(!p){toast(v+' is not on People.');return}closeDim();openDim(personForm(p));return}if(k==='pedit'){const p=person(v);if(!p){toast(v+' is not on People.');return}closeDim();openDim(personForm(p));return}if(k==='nodrv'){tdNdDone(v);return}if(k==='fdskip'){fdSkipClear(v).catch(e=>toast(e.message));return}if(k==='afm'){closeDim();view.tab='people';view.pstat='incoming';render();return}if(k==='rpupd'&&typeof ruForm==='function'){closeDim();ruForm(v);return}if(k==='cimiss'&&typeof cmForm==='function'){const [d,...n]=String(v).split('|');closeDim();cmForm(d,n.join('|'));return}if(k==='task'){TD.tab=v;if(document.getElementById('tdBox'))tdRedraw(true);else tdOpen();return}closeDim();
  if(k==='tab'){const [t,sg]=String(v).split(':');view.tab=t;if(sg)view.sg=sg;render()}else if(k==='att'){view.tab='att';view.date=v;render()}else if(k==='pts'){view.tab='points';view.pts=v;render()}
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

/* "Routes with no driver": Dave or a manager says it's handled (driver put on in Route Planner, or the route was cut). Kept per day in Settings. */
function tdNdOk(d){try{return JSON.parse((S.cfg&&S.cfg['no driver ok '+String(d).toLowerCase()])||'[]')}catch(e){return []}}
function tdNdDone(id){const d=todayStr();if(!confirm('Route '+id+': a driver is on it in Route Planner, or the route was cut?\n\nOK takes it off the list for today.'))return;
  const L=tdNdOk(d);if(!L.includes(id))L.push(id);setCfg('No driver ok '+d,JSON.stringify(L)).then(()=>{S.cfg['no driver ok '+d.toLowerCase()]=JSON.stringify(L);toast('Taken off for today.');tdRedraw(true)}).catch(e=>toast('Not saved: '+e.message))}
/* Termination review (HR 5.00): decide here. Terminate opens their People record; Keep recodes or excuses one of the days, with a reason. */
function trDecide(name){const s=stepState(name),p=person(name);if(!p){toast(name+' is not on People.');return}
  const days=(s.occ||[]).filter(a=>a.code==='No Call / No Show'||(s.last&&pd(a.date)>pd(s.last.date))).sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,6);
  const codes=CODES.map(c=>`<option>${esc(c)}</option>`).join('');
  openDim(`<div class="dim pop" data-act="closeDim"><div class="drawer" data-stop style="max-width:540px"><h2>Termination review: ${esc(name)}</h2>
    <p class="sub" style="margin:0 0 10px">${esc(s.term||'')}. HR 5.00. This stays on the to-do until you decide.</p>
    <ul style="margin:0 0 12px;padding-left:18px">${days.map(a=>`<li><b>${esc(a.date)}</b> ${esc(a.code)}${a.note?' · '+esc(a.note):''}</li>`).join('')}</ul>
    <label class="rclbl">Decision<select class="in" id="trWhat"><option value="">Pick one…</option><option value="term">Terminate (opens their People record)</option>${days.length?'<option value="keep">Keep them: one of these days was wrong or excused</option>':''}</select></label>
    <div id="trKeep" style="display:none"><label class="rclbl">Which day<select class="in" id="trDay">${days.map(a=>`<option value="${esc(attKey(a))}">${esc(a.date)} ${esc(a.code)}</option>`).join('')}</select></label>
    <label class="rclbl">What it should be<select class="in" id="trCode"><option value="">Keep the code, just mark it Excused</option>${codes}</select></label>
    <label class="rclbl">Why (goes on the attendance note)<input class="in" id="trWhy" placeholder="Required"></label></div>
    <p class="sub" id="trErr" style="color:var(--red);margin:6px 0 0"></p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn red" id="trSave">Save</button></div></div></div>`);
  const w=document.getElementById('trWhat');w.addEventListener('change',()=>{document.getElementById('trKeep').style.display=w.value==='keep'?'':'none'});
  document.getElementById('trSave').addEventListener('click',()=>{const err=m=>{document.getElementById('trErr').textContent=m};
    if(!w.value)return err('Pick a decision.');
    if(w.value==='term'){closeDim();setTimeout(()=>{openDim(personForm(p));const st=document.querySelector('[data-pf="status"]');if(st){st.value='Terminated';st.dispatchEvent(new Event('change',{bubbles:true}))}const t=document.querySelector('[data-pf="term"]');if(t&&!t.value){t.value=isoOf?isoOf(todayStr()):'';t.dispatchEvent(new Event('change',{bubbles:true}))}},80);return}
    const key=document.getElementById('trDay').value,a=S.att.find(x=>attKey(x)===key),why=document.getElementById('trWhy').value.trim(),code=document.getElementById('trCode').value;
    if(!a)return err('That day is not loaded. Open Attendance for it.');if(!why)return err('Say why, for the record.');
    if(code)a.code=code;else a.exc=true;a.note=[String(a.note||'').trim(),'Termination review: kept - '+why].filter(Boolean).join(' · ');saveAtt(attKey(a));closeDim();toast('Saved. '+name+' is off the termination review list.');tdRedraw&&tdRedraw()})}

/* "Driving before the drug test passed": code today Training from the to-do */
function tdTrain(name){const t=todayStr(),a=S.att.find(x=>!x.arch&&x.date===t&&x.name===name);if(!a){toast(name+' has no attendance row today. Add them on Attendance first.');return}
  if(!confirm(`Change ${name}'s code today from ${a.code||'blank'} to Training?\n\nDrug test is still pending, so training only.`))return;
  a.code='Training';a.min='';a.note=[String(a.note||'').trim(),'Drug test pending - training only'].filter(Boolean).join(' · ');saveAtt(attKey(a));toast(name+' coded Training.');setTimeout(()=>tdRedraw(true),300)}
