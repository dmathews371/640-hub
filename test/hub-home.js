/* Home is always about TODAY. The evening route email is tomorrow's file and the hub switches to it,
   so Home borrows today's file from the history while it counts (fix 12/21/2026: numbers went wrong after ~6 PM). */
function hmOnToday(fn){const t=todayStr();if(typeof R==='undefined'||R.date===t||!R.hist||!R.hist[t])return fn();
  const keep={routes:R.routes,date:R.date,files:R.files,at:R.at,by:R.by},h=R.hist[t];
  try{R.routes=h.routes||[];R.date=h.date||t;R.files=h.files||[];R.at=h.at||0;R.by=h.by||'';return fn()}finally{Object.assign(R,keep)}}
/* ===== Home (Dave, 12/21/2026): the page the hub opens on.
   Dave / Erik: how today is going for FDC, DFS and ProHub, who's out or late, this week vs last week,
   what needs them, equipment, new hires and the feeds.
   Managers: their own drivers only: how many still need a code (with a button to code them), out today,
   check-ins, their to-do and who starts soon. Every number opens the page behind it. ===== */
const HM_OUT=/^(Late|Call Out|No Call \/ No Show|Sick)$/;
const HM_GRP={forEach:(...a)=>groupsAll().forEach(...a),map:(...a)=>groupsAll().map(...a)};   /* the Lists tab's groups */
/* Dave 12/21: a driver who ran a route counts, whatever the code says about how (late, Other - Pay).
   Attendance and the Routing page are checked against each other; that's where fixes are made. */
const HM_RAN=/^(Routed|Late|Other - Pay)$/;
/* a note explains a Routing mismatch only when it says what route they ran (Dave 12/28: "running behind" doesn't) */
const RC_EXTRA=/\bextra\b/i; /* Dave 12/31: 'extra' in the note = didn't run a route today: no flag, not counted as ran */
const RC_EXPL=/\b(cover(ed|ing|s)?|route|relay|shuttle|double|2nd|second|turn ?2|ride[- ]?along|train(ed|ing|ee)?|DFS|ProHub|in place of|instead of|ran short|run by|ran for|swap(ped)?)\b/i;
const HM_SHORT=/ran short|route (was )?not run|not run|route cut/i;
/* 12/23 (Dave): Home reads the clock. Nobody is "not coded" until 30 minutes after their start time (off the yard, at a store…).
   Start time: their route on today's route file, else the resource sheet, else People. Night shuttles started last night. */
const HM_GRACE=30;
function hmStartM(name,t){t=t||todayStr();const p=person(name);let m=9999;
  try{const h=R&&R.hist&&R.hist[t];if(h&&h.routes)h.routes.forEach(r=>{const rp=byKey(r.key)||byName(r.name)||(typeof ciFlip==='function'?byName(ciFlip(r.name)):null);if(rp&&rp.name===name&&r.start)m=Math.min(m,mins(r.start))})}catch(e){}
  if(m===9999)try{const day=R&&R.res&&R.res.map&&R.res.map[t];const x=day&&day.find(y=>nameMatch(y.name,name)&&normTime(y.val));if(x)m=mins(normTime(x.val))}catch(e){}
  if(m===9999&&p&&p.start)m=mins(p.start);return m}
function hmDue(name,t){const p=person(name);if(p&&isNight(p))return nightDueNow(t);const m=hmStartM(name,t),now=new Date(),nm=now.getHours()*60+now.getMinutes();
  return m===9999?nm>=10*60:nm>=m+HM_GRACE}
function hmMine(n){return isAdmin()||(typeof mgIsMine==='function'&&mgIsMine(n))}
function hmGroupOf(n){return (person(n)||{}).group||''}
/* where a Routed driver actually ran today (Dave 12/21):
   ADL doesn't count toward any THD routing (Estes-side only), so ADL is its own bucket.
   A driver on the other group's resource sheet with a start time today (FDC floater running DFS, etc.) counts for that group. */
function hmRunGroup(name,t){return ranGroup(name,t)}  /* one rule for every page: hub-runas.js */
/* what someone ran today, by the resource sheet first (managers rotate people; People is what they were hired for):
   the row's note / truck type ("Pro Route Recovery" = PRR, "BOPIS", "Box", "Flat"); People position only if the sheet says nothing */
function hmRole(p,t){try{const day=R&&R.res&&R.res.map&&R.res.map[t||todayStr()];const x=day&&day.find(y=>nameMatch(y.name,p.name)&&tabGroup(y.tab)===p.group);
  if(x){const s=(x.note||'')+' '+(x.truck||'');if(/recovery|\bPRR\b/i.test(s))return 'PRR';if(/BOPIS/i.test(s))return 'BOPIS';if(/\bbox\b/i.test(s))return p.group==='ProHub'?'ProHub Box':'Box';
    /* ProHub flat trucks: PRR (rescue) starts at 7:00, the flat routes at 5:30 — a driver can be on PRR at 7:00 while the note says Flat */
    if(p.group==='ProHub'&&/flat|36ft|22ft/i.test(s))return normTime(x.val)==='7:00 AM'?'PRR':'ProHub Flat'}}catch(e){}
  return posKey(p)}
/* ProHub helpers at work today (any worked code, Available included: they're @FDC until they ride) */
function HM_HELP(g){const t=todayStr(),L=S.lists||{};return S.att.filter(a=>!a.arch&&a.date===t&&a.code&&(L.codes&&L.codes[a.code]||{}).worked&&(()=>{const p=person(a.name);return p&&p.group===g.g&&/helper/i.test(p.position||'')})()).length}
function hmCls(code){if(!code)return 'b';if(/^(Routed)$/.test(code))return 'r';if(HM_OUT.test(code)||code==='Terminated')return 'b';if(/^(Available|Training)$/.test(code))return 'a';return 'o'}
/* Dave 12/27: nothing runs on Sunday but the shuttles (and nothing on a hub holiday), so no route plan or route-count checks then.
   A group whose people are all coded Scheduled Off today isn't running either. */
function hmOffDay(g,grp){const d=new Date();if(d.getDay()===0)return true;if(typeof holOn==='function'&&holOn(d))return true;
  return !!(grp&&grp.n&&!grp.blank&&!grp.wait&&Object.keys(grp.codes).length&&Object.keys(grp.codes).every(c=>/scheduled off|holiday/i.test(c)))}
function hmPlan(){try{if(typeof planList!=='function'||!PL||!PL.rows||!PL.rows.length)return null;const W=planWeeks(planList()[0]),mon=fd(plMonday(new Date()));
  const w=W.find(x=>x.mon&&fd(pd(x.mon))===mon);if(!w)return null;const sat=new Date().getDay()===6;
  /* Dave 12/21: FDC "routes" = regular FDC + relay routes (35 in FW47). "Total trucks" (43) = those plus THD's ProHub FLAT trucks (8 = our 6 flat + 2 PRR; Dave 12/23: THD's sheet shows flat, not box).
     We run 12 ProHub trucks a day (6 flat, 2 PRR, 3 box, 1 BOPIS, Settings "Route slots"): Home's ProHub plan uses all 12 slots; THD's flat number is checked against our flat + PRR and only shown when they differ. Shuttles are their own count, not routes. */
  const rt=w.FDC?plNum(w.FDC.routes):null,tk=w.FDC?plNum(w.FDC.trucks):null;
  if(hmOffDay())return {FDC:null,ProHub:null,DFS:null,shut:w.FDC?plNum(w.FDC.shut):null,fw:w.fw,idle:true};
  return {FDC:w.FDC?(sat?plNum(w.FDC.satTrucks):rt):null,ProHub:!sat&&rt!=null&&tk>rt?tk-rt:null,shut:w.FDC?plNum(w.FDC.shut):null,DFS:w.DFS?(sat?plNum(w.DFS.satTrucks):plNum(w.DFS.trucks)):null,fw:w.fw}}catch(e){return null}}
function hmToday(){const t=todayStr(),act=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&hmMine(p.name)),A=S.att.filter(a=>{if(a.arch||!hmMine(a.name))return false;const p=person(a.name);if(!p||(typeof preStart==='function'&&preStart(a,p)))return false;
    /* same rule as the Attendance page: shuttle drivers' row for today's page is last night's shift (tonight's from 9 PM on) */
    return a.date===(isNight(p)?nightDay(t):t)});   /* attDateFor never existed, so tonight's shuttles were counted as blank */
  const G={};HM_GRP.forEach(g=>G[g]={g,active:0,codes:{},blank:0,wait:0,routed:0,n:0,shut:0,prr:0,adl:0,cross:[],routes:null,pos:{}});
  act.forEach(p=>{if(G[p.group])G[p.group].active++});
  A.forEach(a=>{const g=G[hmGroupOf(a.name)];if(!g)return;g.n++;if(!a.code){if(hmDue(a.name,t))g.blank++;else g.wait=(g.wait||0)+1;return}g.codes[a.code]=(g.codes[a.code]||0)+1;
    if(!HM_RAN.test(a.code))return;const p=person(a.name),rg=hmRunGroup(a.name,a.date||t);
    if(p&&/trainee/i.test(p.position||''))return; /* position decides (Dave 12/28): a trainee is never a route, even coded Late */
    if(rg==='ADL'){g.adl=(g.adl||0)+1;return} /* ADL: not THD routing */
    if(rg&&rg!==g.g&&G[rg]){G[rg].routed++;G[rg].cross=(G[rg].cross||[]).concat(a.name);return}
    if(g.g==='FDC'&&p&&typeof isShut==='function'&&isShut(p)){g.shut=(g.shut||0)+1;return} /* shuttles take trailers to stores: not routes */
    if(p&&hmRole(p,t)==='PRR'){g.prr=(g.prr||0)+1;g.pos.PRR=(g.pos.PRR||0)+1;return} /* PRR: counted on its own line, and in ProHub's total */
    if(g.g==='ProHub'&&p&&/helper/i.test(p.position||''))return; /* helpers (even coded Late) are counted as helpers, not drivers */
    if(g.g==='ProHub'&&p){const k=hmRole(p,t);g.pos[k]=(g.pos[k]||0)+1}
    g.routed++});
  /* FDC routes: today's route file, when it's loaded */
  try{hmOnToday(()=>{if(typeof R!=='undefined'&&R.date===t&&R.routes&&R.routes.length)G.FDC.routes=R.routes.filter(r=>/FDC|RELAY/i.test(r.truck)).length})}catch(e){}
  return {t,A,G,out:A.filter(a=>HM_OUT.test(a.code||'')).sort((x,y)=>(y.code==='No Call / No Show')-(x.code==='No Call / No Show'))}}
function hmWeek(){const mon=plMonday(new Date()),prev=new Date(mon);prev.setDate(prev.getDate()-7);const now=new Date();now.setHours(23,59,59);
  const cnt=(f,t)=>{const o={};S.att.forEach(a=>{if(!a.code||!hmMine(a.name))return;const d=pd(a.date);if(d&&d>=f&&d<t)o[a.code]=(o[a.code]||0)+1});return o};
  return {cur:cnt(mon,now),last:cnt(prev,mon)}}
function hmTd(){try{return tdSections()}catch(e){return []}}
const hmEsc=s=>esc(String(s??''));
function hmBar(g){const tot=Math.max(1,g.n),seg=(n,c)=>n?`<i class="hm-${c}" style="width:${(100*n/tot).toFixed(1)}%"></i>`:'';
  const by={r:0,a:0,o:0,b:g.blank,w:g.wait||0};Object.entries(g.codes).forEach(([c,n])=>{by[hmCls(c)]+=n});
  return `<div class="hm-bar" aria-hidden="true">${seg(by.r,'r')}${seg(by.a,'a')}${seg(by.o,'o')}${seg(by.b,'b')}${seg(by.w,'w')}</div>`}
/* the line under the bar: every code with a dot in its bar colour, in the bar's order (Dave 12/21: wording should match the bar) */
function hmCodes(g){const ord={r:0,a:1,o:2,b:3,w:4},L=Object.entries(g.codes).map(([c,n])=>({c,n,k:hmCls(c)}));if(g.blank)L.push({c:'No code yet',n:g.blank,k:'b'});if(g.wait)L.push({c:'not started yet',n:g.wait,k:'w'});
  L.sort((x,y)=>ord[x.k]-ord[y.k]||y.n-x.n);
  return L.map(x=>`<span class="hm-cd"><i class="hm-${x.k}"></i>${x.n} ${hmEsc(x.c==='No Call / No Show'?'NC/NS':x.c)}</span>`).join(' ')||'—'}
function hmGroupCard(g,plan){
  const idle=hmOffDay(g.g,g);if(idle&&plan)plan=Object.assign({},plan,{[g.g]:null});
  if(g.g==='ProHub'){const sl0=hmSlots().ProHub||{},tot=hmTrucks(sl0);plan=Object.assign({},plan||{},{ProHub:idle?null:(tot||null)});g=Object.assign({},g,{routed:g.routed+(g.prr||0)})}
  /* Dave 12/31: coded Late/Routed but not on the route file and not explained = most likely an extra today: not counted as ran until a route is picked (same as Routing) */
  if(g.g==='FDC'&&g.routes!=null&&HM_RC&&HM_RC.list){const nf=HM_RC.list.filter(x=>x.g==='FDC'&&x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='nf').length+(HM_RC.xtra||[]).filter(x=>x.g==='FDC').length;if(nf)g=Object.assign({},g,{routed:Math.max(0,g.routed-nf)})}
  const useR=g.g==='FDC'&&g.routes!=null,p0=plan&&plan[g.g],p=g.g==='FDC'&&!useR?null:p0,  /* FDC's plan is routes: drivers can't be held to it until the route file is in (Dave 12/28) */
    pW=g.g==='FDC'&&!useR&&p0!=null?p0:null,big=useR?g.routes:g.routed,unit=g.g==='FDC'?(useR?'routes on the Routing page':'drivers ran'):'drivers ran';
  const sl=(hmSlots().ProHub)||{},ln=(k,lbl)=>`${lbl} <b>${g.pos[k]||0}</b>${sl[k]!=null&&!idle?` of ${sl[k]}`:''}`;
  const extra=g.g==='FDC'?`<p class="hm-line">${useR?`<b>${g.routed}</b> drivers ran (relays run 2 turns) · `:''}<b>${g.shut||0} shuttle${g.shut===1?'':'s'}</b>${plan&&plan.shut!=null?` (plan ${plan.shut})`:''}${g.adl?` · ${g.adl} ADL (not THD routes)`:''}</p>`:g.g==='ProHub'?`<p class="hm-line">${ln('ProHub Flat','Flat')} · ${ln('PRR','PRR')} · ${ln('ProHub Box','Box')} · ${ln('BOPIS','BOPIS')}</p>`:'';
  return `<div class="hm-card hm-grp"><div class="hm-h"><h2><button type="button" class="lnk" data-hm='["grp","${g.g}",${g.blank?1:0}]'>${g.g}</button></h2><span class="sub">${g.active} active</span></div>
  ${g.g==='ProHub'?(()=>{const sl2=hmSlots().ProHub||{},hw=idle?null:sl2['ProHub Helper'],h=HM_HELP(g),pp=p,thd=(hmPlan()||{}).ProHub,fl=(+sl2['ProHub Flat']||0)+(+sl2['PRR']||0);
    return `<div style="display:flex;gap:28px;flex-wrap:wrap"><div class="hm-big"><b>${big}</b><span>drivers${pp!=null?` · plan ${pp}`:''}${thd!=null&&thd!==fl?` <em class="hm-bad" title="THD's weekly plan counts ProHub flat trucks only; ours are Flat + PRR in Settings › Route slots">THD's sheet: ${thd} flat, ours ${fl}</em>`:''}${pp!=null&&big<pp?` <em class="hm-bad">${pp-big} short</em>`:pp!=null&&big>pp?` <em class="hm-bad">${big-pp} over</em>`:''}</span></div>
    <div class="hm-big"><b>${h}</b><span>helpers${hw!=null?` · plan ${hw}`:''}${hw!=null&&h<hw?` <em class="hm-bad">${hw-h} short</em>`:hw!=null&&h>hw?` <em class="hm-bad">${h-hw} over</em>`:''}</span></div></div>`})():''}
  ${g.g==='ProHub'?'':`<div class="hm-big"><b>${big}</b><span>${unit}${p!=null?` · plan ${p}`:''}${pW!=null?` · plan ${pW} routes (checked when the route file is in)`:''}${p!=null&&big<p?` <em class="hm-bad">${p-big} short</em>`:p!=null&&big>p?` <em class="hm-bad">${big-p} over</em>`:''}</span></div>`}${extra}
  ${g.cross&&g.cross.length?`<p class="hm-line sub">Includes ${hmEsc(g.cross.join(', '))} from another group (covering a ${g.g} route or on the ${g.g} resource sheet)</p>`:''}${hmBar(g)}<p class="hm-line hm-cds">${hmCodes(g)}</p>
  ${!g.n?'<p class="hm-line sub">Nobody on today\'s attendance yet</p>':g.blank?`<p class="hm-line hm-bad"><b>${g.blank} still need${g.blank===1?'s':''} a code</b>${g.wait?` <span class="sub">· ${g.wait} not started yet</span>`:''}</p>`:g.wait?`<p class="hm-line sub">${g.wait} not started yet. Everyone past their start time is coded.</p>`:'<p class="hm-line hm-ok"><b>Every driver coded</b></p>'}${hmRcLine(g.g)}</div>`}
/* ---- routed vs routes: who doesn't line up (Dave 12/21) ----
   FDC / DFS: today's route file against everyone coded Routed (shuttles aren't on the route file, so they're left out).
   No route file for a group today: routed count against THD's plan.
   ProHub: routes by type (Settings "Route slots", default 4 flat, 3 box, 1 BOPIS, 2 PRR) against who's coded Routed in each. */
const HM_SLOTS={ProHub:{'ProHub Flat':6,'PRR':2,'ProHub Box':3,'BOPIS':1,'ProHub Helper':12}};
const hmTrucks=o=>Object.entries(o||{}).filter(([k])=>!/helper/i.test(k)).reduce((a,[,v])=>a+(+v||0),0);
function hmSlots(){try{const j=JSON.parse((S.cfg&&S.cfg['route slots'])||'null');if(j&&typeof j==='object')return j}catch(e){}return HM_SLOTS}
const HM_SLOTLBL={'ProHub Helper':'helpers','ProHub Flat':'flat','ProHub Box':'box truck','BOPIS':'BOPIS','PRR':'PRR'};
function hmRc(T){const xtra=[],out=[],t=T.t,plan=hmPlan(),add=(g,b,m,go)=>out.push({g,b,m,go:go||['who',b]});
  const codeOf=n=>{const a=T.A.find(x=>x.name===n);return a?a.code||'':null};
  let rc=null,haveFile=false;try{rc=hmOnToday(()=>{haveFile=typeof R!=='undefined'&&R.date===t&&R.routes&&R.routes.length&&typeof routeCheck==='function';return haveFile?routeCheck():null})}catch(e){rc=null}
  const onFile=new Set(),fileG=new Set(),covd=new Set();
  /* covers entered on Routing (or Fix on Home) are read straight from Route changes, both turns (12/23) */
  const rcCov=x=>{const ids=x.routes.map(r=>r.id&&String(r.id)).filter(Boolean);if(!ids.length||typeof rcFor!=='function')return null;const by=[];
    ids.forEach(id=>[1,2].forEach(tn=>{const c=rcFor(t,id,tn);if(c&&c.driver&&c.driver!==c.orig)by.push(c.driver)}));
    return ids.every(id=>{const c=rcFor(t,id,1);return c&&c.driver&&c.driver!==c.orig})?by:(by.forEach(n=>covd.add(n)),null)};
  if(rc){rc.drivers.forEach(x=>{const p=x.p;if(!p){const st=(x.flags||[]).some(f=>/Manager covering/.test(f[1]))||(typeof nlStaff==='function'&&nlStaff(x.name))||(typeof ciStaff==='function'&&ciStaff(x.name));if(!st&&isAdmin())add('FDC',x.name,`On the route file (${x.routes.map(r=>shortRoute(r.truck)).join(', ')}) but not on People`,['tab','routes']);return}
    onFile.add(p.name);fileG.add(p.group);{const cb=rcCov(x);if(cb){cb.forEach(n=>covd.add(n));return}}if(!hmMine(p.name))return;const c=codeOf(p.name);if(HM_RAN.test(c||''))return;
    if(!c&&!hmDue(p.name,t))return; /* not started yet: give them until 30 minutes after their start */
    const cov=(x.flags||[]).find(f=>/covered by/.test(f[1]));if(cov){const m=cov[1].match(/covered by (.+)$/);if(m)covd.add(m[1].trim());return} /* out, and a note says who covered it: fine */
    {const a=T.A.find(y=>y.name===p.name),m=String(a&&a.note||'').match(/\b(?:run|ran|covered|driven)\s+by\s+([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,2})/);if(m){const who=byName(m[1].trim());if(who)covd.add(who.name)}}
    {const a=T.A.find(y=>y.name===p.name);if(c&&a&&RC_EXPL.test(String(a.note||'')))return;} /* coded, with a note saying who ran it: handled (Dave 12/22) */
    if(!c)return; /* 1/1 (Dave): not coded yet shows only under Still need a code, not here too */
    {const rt=x.routes.map(r=>shortRoute(r.truck)).join(', ');add(p.group,p.name,`On the route file (${rt}) but coded ${c?c:'nothing yet'}. Who ran the route?`,['rcfix',{n:p.name,k:'off',r:rt}])}})}
  groupsOf('routefile').forEach(g=>{const routed=T.A.filter(a=>HM_RAN.test(a.code||'')&&hmRunGroup(a.name,a.date||t)===g);
    if(rc&&fileG.has(g)){routed.forEach(a=>{const p=person(a.name);if(onFile.has(a.name)||covd.has(a.name)||(p&&isShut(p)))return;if(RC_EXTRA.test(String(a.note||''))&&!/\b(ran|covered|run)\b/i.test(String(a.note||''))){xtra.push({g,n:a.name});return}if(RC_EXPL.test(String(a.note||'')))return; /* any note explains it (Dave 12/22) */add(g,a.name,`Coded ${a.code} but not on today's ${g} route file. Where did they run?`,['rcfix',{n:a.name,k:'nf',g}])});return}
    /* FDC's plan is ROUTES (relays run 2 turns), not drivers: without today's route file a driver count can't be held to it (Dave 12/28: no false "under plan") */
     if(g==='FDC')return;
     const pl=plan&&plan[g];if(pl==null||!routed.length)return;
     const n=T.G[g]?T.G[g].routed:routed.length;  /* T.G counts by the group they ran in (hmRunGroup), so covers of another group's driver or store land there (Dave 12/28) */
    if(n<pl){const av=T.A.filter(a=>a.code==='Available'&&hmGroupOf(a.name)===g).map(a=>a.name);add(g,`${pl-n} under plan`,`${n} ran, THD planned ${pl}.${av.length?' Available: '+av.join(', ')+'.':''} No ${g} route file today to check names against.`,['grp',g,0])}
    else if(n>pl)add(g,`${n-pl} over plan`,`${n} ran, THD planned ${pl}. No ${g} route file today to check names against.`,['grp',g,0])});
  /* Dave 12/21: routes not on a route file (ProHub, BOPIS; DFS when its file didn't come through) are checked against
     the resource sheet: a start time there should mean they're coded as running, and the other way round. */
  const day=typeof R!=='undefined'&&R.res&&R.res.map&&R.res.map[t];
  if(day)['ProHub','DFS'].forEach(g=>{if(g==='DFS'&&rc&&fileG.has('DFS'))return;
    const onRes=day.filter(x=>tabGroup(x.tab)===g&&normTime(x.val)),seen=new Set();
    onRes.forEach(x=>{const p=byName(x.name);if(!p||!hmMine(p.name))return;seen.add(p.name);const c=codeOf(p.name);if(HM_RAN.test(c||''))return;{const a=T.A.find(y=>y.name===p.name);if(c&&a&&String(a.note||'').trim())return;} /* coded with a note: explained */
      if(!c)return; /* 1/1 (Dave): not coded yet shows only under Still need a code, not here too */
      add(g,p.name,`On the ${g} resource sheet at ${normTime(x.val)} but coded ${c||'nothing yet'}. Add a note saying why they didn't run.`)});
    T.A.filter(a=>HM_RAN.test(a.code||'')&&hmRunGroup(a.name,a.date||t)===g&&!seen.has(a.name)).forEach(a=>{const p=person(a.name);if(p&&isShut(p))return;if(p&&/helper/i.test(p.position||''))return; /* helpers aren't on the resource sheet */if(String(a.note||'').trim()&&a.code!=='Late')return;
      add(g,a.name,`Coded ${a.code} but has no start time on the ${g} resource sheet`)})});
  const SL=hmSlots();Object.entries(SL).forEach(([g,slots])=>{if(!T.G[g]||!T.G[g].n||hmOffDay(g,T.G[g]))return;const ppl=S.people.filter(p=>p.status==='Active'&&p.group===g&&hmMine(p.name));
    Object.entries(slots).filter(([pos])=>!/helper/i.test(pos)).forEach(([pos,want])=>{const mine=ppl.filter(p=>hmRole(p,t)===pos&&!/trainee/i.test(p.position||'')),  /* trainees don't fill a route slot (Dave 12/28) */
      r=mine.filter(p=>HM_RAN.test(codeOf(p.name)||'')&&!/trainee/i.test(p.position||'')&&hmRunGroup(p.name,t)===g&&!(()=>{const a=T.A.find(y=>y.name===p.name),c=a&&typeof coverFor==='function'?coverFor(a):null;const q=c&&c.same&&person(c.name);return !!q&&hmRole(q,t)!==pos})()),lbl=HM_SLOTLBL[pos]||pos;   /* a same-group cover counts in the slot they covered (test 154), not their own */   /* 1/1: someone who covered another group's route doesn't fill one of ours */
      if(r.length===+want)return;if(r.length<want&&mine.some(p=>!codeOf(p.name)&&!hmDue(p.name,t)))return; /* someone still to start: count after they're due */
      if(r.length<want){const notRan=mine.filter(p=>!HM_RAN.test(codeOf(p.name)||'')),noteOf=n=>{const a=T.A.find(y=>y.name===n);return String(a&&a.note||'')};
        /* ran short on purpose (Dave 12/22): a driver who didn't run, with "ran short" in their note, accounts for one missing route */
        const short=notRan.filter(p=>HM_SHORT.test(noteOf(p.name))||/route run by /i.test(noteOf(p.name))).length,xcov=T.A.filter(a=>{if(!HM_RAN.test(a.code||'')||mine.some(p=>p.name===a.name))return false;const n=String(a.note||'');if(new RegExp('covered '+g+' '+lbl+'\\b','i').test(n))return true;
           /* another group's driver covering one of ours (Dave 12/28), by the shared rule in hub-runas.js */
           const c=typeof coverFor==='function'?coverFor(a):coverOf(a);if(!c||c.group!==g)return false;if(c.name==='(store)')return false;const q=person(c.name);return !!q&&hmRole(q,t)===pos}).length;const dshort=parseInt(String((S.cfg&&S.cfg[('ran short '+t+' '+g+' '+lbl).toLowerCase()])||'0'))||0;if(r.length+short+xcov+dshort>=+want)return;
        const nbk=notRan.filter(p=>!codeOf(p.name)).length;add(g,`${lbl}: ${r.length+xcov} of ${want} ran${nbk?` · ${nbk} not coded yet`:''}`,`${want-r.length-short-xcov-dshort} ${lbl} route${want-r.length-short-xcov-dshort===1?'':'s'} not covered in Attendance.${mine.length<want?` Only ${mine.length} ${lbl} driver${mine.length===1?'':'s'} on People.`:''} If you ran short because someone was out, click Fix it here.`,notRan.length?['rcfix',{k:'short',g,lbl,who:notRan.filter(p=>!HM_SHORT.test(noteOf(p.name))&&!/route run by /i.test(noteOf(p.name))).map(p=>p.name)}]:['grp',g,0])}
      else add(g,`${lbl}: ${r.length} ran, ${want} routes`,`Ran: ${r.map(p=>p.name).join(', ')}. One may belong on another route type, or the route count changed.`,['grp',g,0])})});
  return {list:out,xtra,haveFile:!!rc}}
let HM_RC=null;
/* managers see checks only for the groups their own people are in (Dave 12/22) */
function hmRcMine(){const L=HM_RC&&HM_RC.list||[];if(isAdmin())return L;const my=new Set(S.people.filter(p=>p.status==='Active'&&hmMine(p.name)).map(p=>p.group));return L.filter(x=>my.has(x.g))}
function hmReady(){return PREVIEW||typeof R==='undefined'||!!R.res||R.resState==='err'||!!HM.resDone}
/* the resource sheet didn't load: say so, instead of showing "lines up" when nothing was checked */
function hmResMissing(){return !PREVIEW&&typeof R!=='undefined'&&!R.res&&(R.resState==='err'||!!HM.resDone)}
function hmRcLine(g){if(!hmReady())return '<p class="hm-line sub">Checking against the resource sheet…</p>';if(hmResMissing())return '<p class="hm-line hm-bad">Resource sheet didn\'t load, so this wasn\'t checked</p>';const L=hmRcMine().filter(x=>x.g===g);if(!L.length)return HM_RC?'<p class="hm-line hm-ok">Routed lines up with the routes</p>':'';
  return `<p class="hm-line"><button type="button" class="lnk hm-bad" data-hm='["rc"]'><b>${L.length} to check</b></button></p>`}
function hmRcSec(){if(!hmReady())return '<section class="hm-card"><p class="sub" style="margin:0">Loading the resource sheet and routes to check names against Attendance… (a few seconds)</p></section>';if(hmResMissing())return '<section class="hm-card"><p style="margin:0"><b class="hm-bad">The resource sheet didn\'t load.</b> Attendance wasn\'t checked against it. Check the resource folder in Settings, or refresh.</p></section>';const L=hmRcMine();if(!L.length)return '';
  return `<section class="hm-card hm-you" id="hmRc"><div class="hm-h"><h2>Attendance doesn't line up with Routing</h2><span class="sub">fix it in Attendance or on the Routing page</span></div>
  <div class="scroll"><table class="t hm-t"><thead><tr><th>Group</th><th>Who</th><th>What's off</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td>${hmEsc(x.g)}</td><td><b>${hmEsc(x.b)}</b></td><td>${hmEsc(x.m)}</td><td><button type="button" class="btn ghost sm" data-hm='${hmEsc(JSON.stringify(x.go[0]==='who'?['fix',x.b]:x.go))}'>${x.go[0]==='rcfix'?'Fix it here':'Fix'}</button></td></tr>`).join('')}</tbody></table></div>
  ${HM_RC.haveFile?'':'<p class="sub" style="margin:8px 0 0">Today\'s route file isn\'t loaded, so only counts are checked. Open Routing to load it.</p>'}</section>`}
function hmOutTable(out){if(!out.length)return '<p class="hm-ok" style="margin:8px 0 0"><b>Nobody out or late today.</b></p>';
  return `<div class="scroll"><table class="t hm-t"><thead><tr><th>Driver</th><th>Group</th><th>Code</th><th>Note</th></tr></thead><tbody>${out.map(a=>{let s='';try{const st=stepState(a.name);if(st&&st.due&&st.due.length)s=` · ${st.pts.toFixed(1)} pts, ${st.due.join(' + ')} due`}catch(e){}
    return `<tr><td><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(['who',a.name]))}'><b>${hmEsc(a.name)}</b></button></td><td>${hmEsc(hmGroupOf(a.name))}</td><td><span class="tag bad">${hmEsc(a.code==='No Call / No Show'?'NC/NS':a.code)}</span></td><td>${hmEsc(a.note||'')}${a.min?` (${hmEsc(a.min)} min)`:''}<span class="sub">${hmEsc(s)}</span></td></tr>`}).join('')}</tbody></table></div>`}
function hmStat(lbl,a,b,code){return `<button type="button" class="hm-st hm-stb" data-hm='${hmEsc(JSON.stringify(['wk',code,lbl]))}' title="See who"><span class="sub">${lbl}</span><b>${a||0}</b><span class="sub">last week ${b||0}</span></button>`}
/* every to-do section reaches Home (12/23 audit), except the ones Home already shows in their own boxes */
const HM_OWN=['steps','ci','sci','feeds','equip','hire'];
function hmNeeds(L){const G=L.filter(x=>!HM_OWN.includes(x.k)&&x.n!=='…').sort((a,b)=>'chmr'.indexOf(tdTier(a))-'chmr'.indexOf(tdTier(b)));
  return (G.length?G.map(s=>hmItem(s,s.t)).join(''):'<li><span class="hm-li"><b class="hm-ok">Nothing waiting on you</b></span></li>')}
/* "This week so far" numbers open who they are (12/23 audit) */
function hmWeekPop(code,lbl){const mon=plMonday(new Date()),prev=new Date(mon);prev.setDate(prev.getDate()-7);const now=new Date();now.setHours(23,59,59);
  const rows=(f,t)=>S.att.filter(a=>a.code===code&&hmMine(a.name)&&(d=>d&&d>=f&&d<t)(pd(a.date))).sort((x,y)=>pd(y.date)-pd(x.date));
  const tb=L=>L.length?`<div class="scroll"><table class="t hm-t"><thead><tr><th>Date</th><th>Driver</th><th>Group</th><th>Note</th></tr></thead><tbody>${L.map(a=>`<tr><td>${hmEsc(a.date)}</td><td><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(['who',a.name]))}'><b>${hmEsc(a.name)}</b></button></td><td>${hmEsc(hmGroupOf(a.name))}</td><td>${hmEsc(a.note||'')}${a.min?` (${hmEsc(a.min)} min)`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub">None.</p>';
  const c=rows(mon,now),l=rows(prev,mon);
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer" data-stop style="max-width:720px"><h2>${hmEsc(lbl)}</h2><h3>This week (${c.length})</h3>${tb(c)}<h3>Last week (${l.length})</h3>${tb(l)}<div class="actions"><button class="btn red" data-act="closeDim">Close</button></div></div></div>`)}
function hmSec(L,k){return L.find(x=>x.k===k)}
function hmItem(s,lbl,alt){if(!s)return alt?`<li><span class="hm-li"><b>${lbl} · 0</b><br><span class="sub">${alt}</span></span></li>`:'';
  return `<li><button type="button" class="hm-li" data-hm='${hmEsc(JSON.stringify(['td',s.k]))}'><b>${lbl} · ${s.n}</b><br><span class="sub">${hmEsc((s.items||[]).slice(0,2).map(i=>i.b+(i.m?': '+i.m:'')).join(' · ').slice(0,150))}</span></button></li>`}
function rHome(){
  if(!S.lists)return '<h1>Home</h1><p class="sub">Loading…</p>';
  if(typeof CI!=='undefined'&&!CI.rows&&!CI.busy&&typeof ciLoad==='function')ciLoad().then(()=>{if(view.tab==='home')render()}).catch(()=>{});
  if(typeof R!=='undefined'&&!R.res&&R.resState!=='loading'&&R.resState!=='err'&&!HM.resTry&&typeof loadRes==='function'){HM.resTry=1;loadRes().catch(()=>{}).then(()=>{HM.resDone=1;if(view.tab==='home')render()})}
  if(typeof PL!=='undefined'&&!PL.rows&&!PL.busy&&!HM.plTry&&typeof planLoad==='function'){HM.plTry=1;planLoad().then(()=>{if(view.tab==='home')render()}).catch(()=>{})}
  const T=hmToday(),now=new Date(),L=hmTd(),A=isAdmin(),time=new Date(HM.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const day=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  try{HM_RC=hmRc(T)}catch(e){console.warn('home routed check',e);HM_RC=null}
  const groups=HM_GRP.map(g=>T.G[g]).filter(g=>g.active||g.n),routed=groups.reduce((s,g)=>s+g.routed+(g.g==='ProHub'?(g.prr||0):0),0)-(g0=>{/* Dave 12/31: the header is the sum of the group cards (PRR in ProHub; FDC leaves out Late/Routed with no route) */const L=(HM_RC&&HM_RC.list)||[];return T.G.FDC&&T.G.FDC.routes!=null?L.filter(x=>x.g==='FDC'&&x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='nf').length+((HM_RC&&HM_RC.xtra)||[]).filter(x=>x.g==='FDC').length:0})(),shuts=groups.reduce((s,g)=>s+(g.shut||0),0),blank=groups.reduce((s,g)=>s+g.blank,0);
  const ci=typeof CI!=='undefined'&&CI.rows?CI.rows.filter(x=>x.date===T.t&&hmMine(x.name)).length:null;
  HM.shuts=shuts;return A?hmAdmin(T,L,groups,routed,blank,day,time,ci):hmMgr(T,L,groups,routed,blank,day,ci)}
const HM={plTry:0,at:Date.now()};
/* live (Dave 12/21): Home reloads the sheet every 10 minutes while it's open, unless someone is typing or has a
   form open. "As of" shows when the numbers were last loaded, and turns red past 30 minutes. */
{const _la=loadAll;loadAll=async function(...a){const r=await _la.apply(this,a);HM.at=Date.now();
  /* 12/23: the 5-minute reload also brings in what other pages changed: check-ins, route changes (covers), missed check-in decisions */
  if(!PREVIEW){const W=[];try{if(typeof CI!=='undefined'&&CI.rows&&typeof ciLoad==='function')W.push(ciLoad(true));if(typeof TR!=='undefined'&&TR.rows&&typeof trLoad==='function')W.push(trLoad(true).then(()=>{if(typeof RC!=='undefined')RC.ver++}));
    if(typeof CM!=='undefined'&&CM.rows&&typeof cmLoad==='function')W.push(cmLoad())}catch(e){}if(W.length)Promise.allSettled(W).then(()=>{if(typeof RT_GEN!=='undefined')RT_GEN++;if(typeof hmIdle==='function'&&hmIdle())render()})}
  return r}}
/* every page, not just Home (Dave 12/22): lists and the to-do judge from data at most 5 minutes old */
const hmIdle=()=>!document.querySelector('.dim')&&!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
let HM_RL=null;
function hmFresh(age){if(document.hidden||(typeof hubIdle==='function'&&hubIdle())||typeof token==='undefined'||!token||PREVIEW||HM_RL||!hmIdle()||Date.now()-HM.at<age)return null;
  HM_RL=loadAll().then(()=>{try{if(typeof R!=='undefined'&&typeof loadRes==='function'&&(R.date===todayStr()||(R.hist&&R.hist[todayStr()])))loadRes().then(()=>{if(hmIdle())render()}).catch(()=>{})}catch(e){}}).catch(()=>{}).finally(()=>{HM_RL=null});return HM_RL}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)hmFresh(2*60000)});
setInterval(()=>{if(view.tab==='home')return;hmFresh(5*60000)},60000);
/* Home reloads itself every 5 minutes while it's open, in front and nobody is typing, in a pop-up or a work panel. hmFresh skips if a reload is already running. */
setInterval(()=>{if(view.tab!=='home'||(typeof TDW!=='undefined'&&TDW.open))return;hmFresh(5*60000)},60000);
/* the "as of" line ticks over even when nothing reloads */
setInterval(()=>{const el=document.getElementById('hmAsOf');if(!el)return;const m=Math.round((Date.now()-HM.at)/60000);el.className=m>30?'hm-bad':'';el.querySelector('b').textContent=m<1?'just now':m+' min ago'},30000);
function hmAdmin(T,L,groups,routed,blank,day,time,ci){const plan=hmPlan(),W=hmWeek(),c=W.cur,l=W.last;
  const steps=hmSec(L,'steps'),cis=hmSec(L,'ci'),sci=hmSec(L,'sci'),feeds=hmSec(L,'feeds');
  const outrep=hmSec(L,'equip'),hire=hmSec(L,'hire');
  return `<div class="hm"><div class="hm-top"><h1>${hmEsc(day)}</h1><p class="sub"><span id="hmAsOf" class="${Date.now()-HM.at>30*60000?'hm-bad':''}">Numbers from ${hmEsc(time)} (<b>${Math.round((Date.now()-HM.at)/60000)<1?'just now':Math.round((Date.now()-HM.at)/60000)+' min ago'}</b>) · <button type="button" class="lnk" data-act="reload">Refresh</button></span> · ${routed} drivers routed · ${HM.shuts} shuttles · ${T.out.length} out or late · ${blank} still need${blank===1?'s':''} a code${plan?` · plan from FW${String(plan.fw).slice(-2)}`:''}</p></div>
  <section class="hm-grid3" aria-label="Today by group">${groups.map(g=>hmGroupCard(g,plan)).join('')}</section>
  ${hmRcSec()}
  <div class="hm-cols"><div class="hm-main">
  <section class="hm-card"><div class="hm-h"><h2>Out or late today</h2><button type="button" class="lnk" data-hm='["tab","att"]'>Open Attendance</button></div>${hmOutTable(T.out)}</section>
  <section class="hm-card"><div class="hm-h"><h2>This week so far</h2><span class="sub">since Monday vs all of last week</span></div>
  <div class="hm-grid4">${hmStat('Lates',c['Late'],l['Late'],'Late')}${hmStat('Call outs',c['Call Out'],l['Call Out'],'Call Out')}${hmStat('NC / NS',c['No Call / No Show'],l['No Call / No Show'],'No Call / No Show')}${hmStat('Sick',c['Sick'],l['Sick'],'Sick')}</div>
  <div class="hm-grid3 hm-sub3">
  <button type="button" class="hm-mini" data-hm='["td","sci"]'><span class="sub">Scorecard reviews</span><b>${sci?sci.n:0}</b></button>
  <button type="button" class="hm-mini" data-hm='["pts","due"]'><span class="sub">Write-up steps due</span><b class="${steps?'hm-bad':''}">${steps?steps.n:0}${steps&&steps.items?` · ${steps.items.filter(i=>/behind/.test(i.m)).length} behind`:''}</b></button>
  <button type="button" class="hm-mini" data-hm='["tab","checkin"]'><span class="sub">Check-ins today</span><b>${ci==null?'…':ci}</b>${cis?`<span class="hm-bad">${cis.n} missed earlier</span>`:''}</button></div></section>
  </div><div class="hm-side">
  <section class="hm-card hm-you"><h2>Needs you</h2><p class="sub" style="margin:2px 0 8px">Every to-do item not shown elsewhere on this page. Only you and Erik see this.</p><ul class="hm-ul">
  ${hmNeeds(L)}</ul></section>
  <section class="hm-card"><h2>Equipment</h2>${outrep?`<button type="button" class="hm-li" data-hm='["td","equip"]'><b class="hm-bad">${hmEsc((outrep.items||[])[0]?outrep.items[0].b:outrep.n+' to do')}</b><br><span class="sub">${hmEsc((outrep.items||[]).slice(1,4).map(i=>i.b).join(' · '))}</span></button>`:'<p class="hm-ok" style="margin:6px 0 0"><b>Nothing down past 3 days, nothing waiting to send.</b></p>'}
  ${typeof EQ!=='undefined'&&EQ.fleet?`<p class="sub" style="margin:8px 0 0">${EQ.fleet.filter(f=>/out of service/i.test(f.status)).length} units out of service in Fleetio</p>`:''}</section>
  <section class="hm-card"><h2>Coming up</h2>${hire&&hire.items&&hire.items.length?`<ul class="hm-hire">${hire.items.map(i=>`<li><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(i.go))}'><b>${hmEsc(i.b)}</b></button> · ${hmEsc(i.m)}</li>`).join('')}</ul>`:'<p class="sub" style="margin:6px 0 0">No new hires on the way.</p>'}</section>
  <section class="hm-card"><div class="hm-h"><h2>Feeds</h2>${feeds?`<button type="button" class="lnk hm-bad" data-hm='["chk","sFeeds"]'><b>${feeds.n} late</b></button>`:'<span class="hm-ok"><b>All on time</b></span>'}</div>${feeds?`<p class="sub" style="margin:6px 0 0">${hmEsc((feeds.items||[]).slice(0,3).map(i=>i.b).join(' · '))}${(feeds.items||[]).length>3?` and ${(feeds.items||[]).length-3} more`:''}</p>`:''}</section>
  </div></div></div>`}
function hmMgr(T,L,groups,routed,blank,day,ci){const mine=groups.map(g=>g.g).join(' / ')||'drivers',out=T.out;
  const todo=L.filter(x=>!/^(hire)$/.test(x.k)),hire=hmSec(L,'hire'),avail=groups.reduce((s,g)=>s+(g.codes['Available']||0),0);
  const sched=S.people.filter(p=>p.status==='Active'&&hmMine(p.name)).length;
  return `<div class="hm hm-m"><div class="hm-top"><h1>Your ${hmEsc(mine)} drivers</h1><p class="sub">${hmEsc(day)} · attendance due by ${((S.lists&&S.lists.due)||10)>12?((S.lists.due)-12)+' PM':((S.lists&&S.lists.due)||10)+' AM'}</p></div>
  ${blank?`<section class="hm-card hm-you"><div class="hm-big"><b class="hm-bad">${blank}</b><span>still need${blank===1?'s':''} an attendance code</span></div><button type="button" class="btn red hm-go" data-hm='["left"]'>Code them now</button></section>`:`<section class="hm-card"><p class="hm-ok" style="margin:0"><b>Every driver is coded for today.</b></p></section>`}
  ${hmRcSec()}<section class="hm-card hm-grid3 hm-trio"><button type="button" class="hm-mini" data-hm='["tab","att"]'><b>${routed}</b><span class="sub">routed</span></button><button type="button" class="hm-mini" data-hm='["tab","att"]'><b>${avail}</b><span class="sub">available</span></button><button type="button" class="hm-mini" data-hm='["tab","att"]'><b class="${out.length?'hm-bad':''}">${out.length}</b><span class="sub">out or late</span></button></section>
  <section class="hm-card"><h2>Out or late today</h2>${out.length?out.map(a=>`<button type="button" class="hm-li" data-hm='${hmEsc(JSON.stringify(['who',a.name]))}'><b>${hmEsc(a.name)}</b> · ${hmEsc(a.code==='No Call / No Show'?'NC/NS':a.code)}<br><span class="sub">${hmEsc(a.note||'No note yet')}</span></button>`).join(''):'<p class="hm-ok" style="margin:6px 0 0"><b>Nobody.</b></p>'}</section>
  <section class="hm-card"><div class="hm-h"><h2>Check-ins</h2><span><b>${ci==null?'…':ci}</b> of ${sched}</span></div><div class="hm-bar" aria-hidden="true"><i class="hm-r" style="width:${ci&&sched?Math.min(100,100*ci/sched).toFixed(0):0}%"></i></div>${hmSec(L,'ci')?`<p class="hm-bad" style="margin:8px 0 0"><b>${hmSec(L,'ci').n} missed earlier</b></p>`:''}</section>
  <section class="hm-card"><h2>Your to-do</h2>${todo.length?`<ul class="hm-ul hm-todo">${todo.map(s=>`<li><button type="button" class="hm-li hm-row" data-hm='${hmEsc(JSON.stringify(['td',s.k]))}'><span>${hmEsc(s.t)}</span><b class="${s.bad?'hm-bad':''}">${s.n}</b></button></li>`).join('')}</ul>`:'<p class="hm-ok" style="margin:6px 0 0"><b>Nothing on your to-do.</b></p>'}</section>
  ${hire&&hire.items&&hire.items.length?`<section class="hm-card"><h2>Starting soon</h2><ul class="hm-hire">${hire.items.map(i=>`<li><button type="button" class="lnk" data-hm='${hmEsc(JSON.stringify(i.go))}'><b>${hmEsc(i.b)}</b></button> · ${hmEsc(i.m)}</li>`).join('')}</ul></section>`:''}</div>`}
/* clicks: ["tab",k] page · ["grp",g] Attendance for that group · ["who",name] Driver Lookup · ["td",k] that to-do section · anything else goes to tdGo */
document.addEventListener('click',e=>{const b=e.target.closest('[data-hm]');if(!b)return;e.preventDefault();let g;try{g=JSON.parse(b.dataset.hm)}catch(x){return}
  if(g[0]==='grp'){view.tab='att';view.date=todayStr();if(typeof loadF==='function'&&view.fg===undefined)loadF();view._fgOnce=view._fgOnce||{fg:view.fg};view.fg=g[1];view.left=!!g[2];render();return}   /* one-time filter (Dave 12/22): not saved, put back when they leave Attendance */
  if(g[0]==='rcfix'){rcFix(g[1]);return}
  if(g[0]==='rc'){const el=document.getElementById('hmRc');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(g[0]==='fix'){view.tab='att';view.date=todayStr();view.left=false;if(typeof loadF==='function'&&view.fg===undefined)loadF();const p=person(g[1]);view._fgOnce=view._fgOnce||{fg:view.fg};view.fg='';view.q=g[1];render();return}
  if(g[0]==='left'){view.tab='att';view.date=todayStr();view.left=true;render();return}
  if(g[0]==='wk'){hmWeekPop(g[1],g[2]);return}
  if(g[0]==='td'){const s=hmTd().find(x=>x.k===g[1]);if(s&&s.go){tdGo(s.go);return}tdOpen();return}
  tdGo(g)});

/* Fix-it pop-up for "Attendance doesn't line up with Routing" (Dave 12/22): ask exactly what's missing, save it on the attendance rows.
   off = on the route file but didn't run: who ran the route?  nf = coded Routed but not on the route file: where did they run? */
function rcToday(n){const t=todayStr();return S.att.find(a=>!a.arch&&a.name===n&&a.date===t)}
function rcFix(o){if(o&&o.k==='short')return rcShort(o);if(!o||!o.n)return;const a=rcToday(o.n);if(!a){toast(o.n+' has no attendance row today. Add them on Attendance first.');return}
  const L=(HM_RC&&HM_RC.list)||[],nf=L.filter(x=>x.go&&x.go[0]==='rcfix'&&x.go[1].k==='nf').map(x=>x.b),off=L.filter(x=>x.go&&x.go[0]==='rcfix'&&x.go[1].k==='off').map(x=>x.b);
  const others=S.people.filter(p=>p.status==='Active'&&p.group==='FDC'&&p.name!==o.n).map(p=>p.name).sort();
  const opt=(arr,lbl)=>arr.length?`<optgroup label="${esc(lbl)}">${arr.map(n=>`<option>${esc(n)}</option>`).join('')}</optgroup>`:'';
  const codes=CODES.map(c=>`<option ${a.code===c?'selected':''}>${esc(c)}</option>`).join('');
  const body=o.k==='off'?`<p class="sub" style="margin:0 0 10px"><b>${esc(o.n)}</b> is on today's route file (${esc(o.r||'')}) but is coded <b>${esc(a.code||'nothing')}</b>.</p>
    <label class="rclbl">Their code today<select class="in" id="rcCode">${codes}</select></label>
    <label class="rclbl">Who ran ${esc(o.n.split(' ')[0])}'s route?<select class="in" id="rcWho"><option value="">Pick one…</option>${rcAvailOpts(o.n)}${opt(nf.filter(n=>n!==o.n),'Coded Routed, not on the route file')}<option value="__cut">Nobody: the route was cut or not run</option>${opt(others.filter(n=>!nf.includes(n)),'Everyone else on FDC')}</select></label>`
   :`<p class="sub" style="margin:0 0 10px"><b>${esc(o.n)}</b> is coded <b>${esc(a.code)}</b> but isn't on today's ${esc(o.g||'FDC')} route file.</p>
    <label class="rclbl">What did they do today?<select class="in" id="rcWhat"><option value="">Pick one…</option>
      ${off.length?`<optgroup label="Ran someone else's route">${off.filter(n=>n!==o.n).map(n=>`<option value="for:${esc(n)}">Ran ${esc(n)}'s route</option>`).join('')}</optgroup>`:''}
      <option value="for:">Ran another driver's route (pick below)</option><option value="DFS">Covered DFS</option><option value="ProHub">Covered ProHub</option><option value="xtra">Extra today: didn't run a route</option><option value="train">Training / ride-along (changes the code to Training)</option><option value="other">Something else</option></select></label>
    <label class="rclbl" id="rcForL" style="display:none">Whose route?<select class="in" id="rcFor"><option value="">Pick one…</option>${opt(others,'FDC')}</select></label>`;
  openDim(`<div class="dim pop" data-act="closeDim"><div class="drawer" data-stop style="max-width:520px"><h2>Fix: ${esc(o.n)}</h2>${body}
    <label class="rclbl">Note (added to their attendance note)<input class="in" id="rcNote" placeholder="Optional" value=""></label>
    <p class="sub" id="rcErr" style="color:var(--red);margin:6px 0 0"></p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" id="rcSave">Save to Attendance</button></div></div></div>`);
  const w=document.getElementById('rcWhat');if(w)w.addEventListener('change',()=>{document.getElementById('rcForL').style.display=w.value==='for:'?'':'none'});
  document.getElementById('rcSave').addEventListener('click',()=>{const err=m=>{document.getElementById('rcErr').textContent=m};const extra=document.getElementById('rcNote').value.trim();
    const addNote=(row,txt)=>{row.note=[String(row.note||'').trim(),txt].filter(Boolean).join(' · ')};
    if(o.k==='off'){const who=document.getElementById('rcWho').value,code=document.getElementById('rcCode').value;if(!who)return err('Pick who ran the route.');
      a.code=code;if(code!=='Late')a.min='';
      /* test 154: who ran it is saved as a two-tap answer on the runner's row (hub-cover.js), not typed into notes */
      if(who==='__cut')addNote(a,`Ran short - ${o.r} not run`+(extra?' - '+extra:''));else if(extra)addNote(a,extra);saveAtt(attKey(a));
      if(who!=='__cut'){const w=rcToday(who);if(w&&w.code==='Available'){w.code='Routed';w.min='';saveAtt(attKey(w))}
        const rb0=typeof covRunBy==='function'?covRunBy(o.n,todayStr()):'';if(rb0&&rb0!==who){toast(o.n+'\'s route is already run by '+rb0+'. Change it from '+who+'\'s row on Attendance.')}
        else if(w&&typeof covSave==='function'&&raWorked(w.code))covSave(w,{g:(person(o.n)||{}).group||'FDC',n:o.n,by:covMeId(),at:new Date().toISOString()});   /* Routing follows only after that save works (test 159) */
        else{rcFill(who,`Ran ${o.r} for ${o.n}`);if(typeof rcAddCover==='function')rcAddCover(todayStr(),o.n,who,extra||'From Home').catch(e=>toast('Route change not saved: '+e.message))}}}
    else{const v=document.getElementById('rcWhat').value;if(!v)return err('Pick what they did.');let txt='';
      if(v.startsWith('for:')){const n=v.slice(4)||document.getElementById('rcFor').value;if(!n)return err('Pick whose route they ran.');
        /* name the route, so a relay or another shift counts there in the email (Dave 12/28) */
        let rl='';try{const d=hmOnToday(()=>routeCheck().drivers.find(x=>x.p&&x.p.name===n));if(d)rl=d.routes.map(r=>(isRelay(r)&&!/relay/i.test(shortRoute(r.truck))?'Relay ':'')+shortRoute(r.truck)+(r.start&&!isRelay(r)?' '+r.start:'')).join(', ')}catch(e){}
        if(typeof covSave==='function'){const rb=covRunBy(n,a.date);if(rb&&rb!==a.name){closeDim();const k=covId(a),g=(person(n)||{}).group||'FDC';toast(n+'\'s route is already run by '+rb+'. Pick again to move it.');setTimeout(()=>covAsk(k,false,g),60);return}
          covSave(a,{g:(person(n)||{}).group||'FDC',n,by:covMeId(),at:new Date().toISOString()})}   /* test 154: saved as the two-tap answer */
        else{txt=`Ran ${n}'s route`+(rl?` (${rl})`:'');const b=rcToday(n);if(b&&!String(b.note||'').includes(o.n)){addNote(b,`Route run by ${o.n}`);saveAtt(attKey(b))}
          if(typeof rcAddCover==='function')rcAddCover(todayStr(),n,o.n,extra||'From Home').catch(e=>toast('Route change not saved: '+e.message))}}
      else if(v==='xtra')txt='Extra today - no route';else if((v==='DFS'||v==='ProHub')&&typeof covAsk==='function'){if(extra){addNote(a,extra);saveAtt(attKey(a))}closeDim();const k=covId(a);setTimeout(()=>covAsk(k,false,v),60);return}else if(v==='DFS'||v==='ProHub')txt=`Covered ${v}`;else if(v==='train'){a.code='Training';a.min='';txt='Training / ride-along'}else{if(!extra)return err('Type what they did in the note.');}
      addNote(a,[txt,extra].filter(Boolean).join(' - '));saveAtt(attKey(a))}
    closeDim();toast('Saved to Attendance.');setTimeout(()=>{if(typeof render==='function')render()},300)})}

/* Ran short: pick whose missing route wasn't run; their note gets "Ran short - <lbl> route not run" */
function rcShort(o){const t=todayStr(),L=(o.who||[]).map(n=>({n,a:rcToday(n)})).filter(x=>x.a);
  /* extras: anyone coded Available today, any group (Dave 12/22) */
  const ex=S.att.filter(a=>!a.arch&&a.date===t&&a.code==='Available').map(a=>({n:a.name,p:person(a.name)})).filter(x=>x.p&&!/helper/i.test(x.p.position||'')).sort((x,y)=>(x.p.group===o.g?0:1)-(y.p.group===o.g?0:1)||x.n.localeCompare(y.n));
  openDim(`<div class="dim pop" data-act="closeDim"><div class="drawer" data-stop style="max-width:560px"><h2>${esc(o.g)} ${esc(o.lbl)}: a route didn't run</h2>
    <p class="sub" style="margin:0 0 6px">Pick what happened. It saves on the attendance rows.</p>
    <label class="cb" style="display:block;margin:8px 0"><input type="radio" name="rcH" value="fill" ${ex.length?'checked':''} ${ex.length?'':'disabled'}> <b>An extra filled it</b>${ex.length?'':' <span class="sub">(nobody is coded Available today)</span>'}</label>
    <div id="rcFillBox" style="margin-left:24px"><select class="in" id="rcExtra" style="width:100%"><option value="">Pick who ran it…</option>${ex.map(x=>`<option value="${esc(x.n)}">${esc(x.n)} (${esc(x.p.group)}, ${esc(x.p.position||'')})</option>`).join('')}</select>
      <p class="sub" style="margin:4px 0 0">Their code changes to Routed, with the note "Covered ${esc(o.g)} ${esc(o.lbl)} route${L.length?' for …':''}".</p></div>
    <label class="cb" style="display:block;margin:12px 0 4px"><input type="radio" name="rcH" value="short" ${ex.length?'':'checked'}> <b>We ran short</b></label>
    <div id="rcShortBox" style="margin-left:24px"><select class="in" id="rcWhy" style="width:100%"><option value="">Why?</option><option>No extra we could send</option><option>Extras couldn't run this route type</option><option>THD cut the route</option><option>Other (type it below)</option></select></div>
    ${L.length?`<label class="rclbl">Whose route was it?<select class="in" id="rcOut"><option value="">Not one person / not sure</option>${L.map(x=>`<option value="${esc(x.n)}">${esc(x.n)} (${esc(x.a.code||'no code')})</option>`).join('')}</select></label>`:''}
    <label class="rclbl">Note (optional)<input class="in" id="rcNote" placeholder="Anything else"></label>
    <p class="sub" id="rcErr" style="color:var(--red);margin:6px 0 0"></p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" id="rcSave">Save to Attendance</button></div></div></div>`);
  document.getElementById('rcSave').addEventListener('click',()=>{const err=m=>{document.getElementById('rcErr').textContent=m};const how=(document.querySelector('input[name=rcH]:checked')||{}).value,extra=document.getElementById('rcNote').value.trim();
    const outN=(document.getElementById('rcOut')||{}).value||'',add=(row,txt)=>{row.note=[String(row.note||'').trim(),txt].filter(Boolean).join(' · ')};
    if(how==='fill'){const n=document.getElementById('rcExtra').value;if(!n)return err('Pick who ran it.');const a=rcToday(n);if(!a)return err(n+' has no attendance row today.');
      a.code='Routed';a.min='';add(a,`Covered ${o.g} ${o.lbl} route${outN?' for '+outN:''}${extra?' - '+extra:''}`);saveAtt(attKey(a));
      if(outN){const b=rcToday(outN);if(b){add(b,`${o.lbl} route run by ${n}`);saveAtt(attKey(b))}}}
    else if(how==='short'){let why=document.getElementById('rcWhy').value;if(!why)return err('Pick why you ran short.');if(/^Other/.test(why)){if(!extra)return err('Type the reason in the note.');why=''}
      const txt=['Ran short - '+o.lbl+' route not run',why,extra].filter(Boolean).join(' - ');
      if(outN){const b=rcToday(outN);add(b,txt);saveAtt(attKey(b))}
      else{/* nobody to hang it on: keep it on the day in Settings so the line clears */const k='ran short '+t+' '+o.g+' '+o.lbl,cur=+((S.cfg&&S.cfg[k])||0);setCfg(k,String(cur+1)+' | '+txt).catch(e=>toast(e.message))}}
    else return err('Pick what happened.');
    closeDim();toast('Saved.');setTimeout(()=>{if(typeof render==='function')render()},300)})}

/* extras: anyone coded Available today, any group (Dave 12/22) */
function rcAvail(skip){const t=todayStr();return S.att.filter(a=>!a.arch&&a.date===t&&a.code==='Available'&&a.name!==skip).map(a=>{const p=person(a.name)||{};return {n:a.name,g:p.group||'',pos:p.position||''}}).sort((a,b)=>a.g.localeCompare(b.g)||a.n.localeCompare(b.n))}
function rcAvailOpts(skip){const L=rcAvail(skip);return L.length?`<optgroup label="Available today (extras, any group)">${L.map(x=>`<option value="${esc(x.n)}">${esc(x.n)} (${esc(x.g)}${x.pos?' '+esc(x.pos):''})</option>`).join('')}</optgroup>`:''}
function rcFill(n,txt){const b=rcToday(n);if(!b)return;if(b.code==='Available'){b.code='Routed';b.min=''}if(!String(b.note||'').includes(txt))b.note=[String(b.note||'').trim(),txt].filter(Boolean).join(' · ');saveAtt(attKey(b))}
