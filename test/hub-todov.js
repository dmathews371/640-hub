/* ===== To-do, full page (Dave 12/22/2026, from the To-do mockup) =====
   Same rules as before: every line still comes from tdSections() and clears the same way (tdGo).
   What changes is the layout: one line per driver or unit, sorted by when it's due, area cards on top,
   group chips, search, and "See it as" for Dave and Erik (shows exactly what that person's to-do shows). */
const TV={area:'',chip:'',q:'',as:''};

/* which card each kind of line counts under */
const TV_AREA={trn:'att',leave:'att',att:'att',ci:'att',t191:'att',rtw:'att',notes:'att',staff:'att',st191:'att',strtw:'att',pmis:'att',dvirmiss:'att',
  steps:'att',sci:'att',iss:'att',dsrev:'att',
  nodrv:'rte',prem:'rte',pe:'rte',peov:'rte',pepay:'rte',mis:'rte',ot:'rte',pod:'rte',cus:'rte',res:'rte',resn:'rte',plan:'rte',thd:'rte',
  equip:'eq',eqinuse:'eq',hh:'eq',fuel4:'eq',fuel:'eq',fueldeact:'eq',
  claim:'clm',cb:'clm',
  ppl:'hire',onb:'hire',hire:'hire',hscan:'hire',hstuck:'hire',hireskip:'hire',start:'hire',psetup:'hire',pslots:'hire',afm:'hire',afmdrive:'hire',afmmiss:'hire',afmstuck:'hire',dupph:'hire',pch:'hire',term:'hire',termrev:'hire',offb:'hire',ng:'hire',
  tamine:'task',taover:'task',taback:'task',
  feeds:'adm',inbox:'adm',dbsize:'adm',dc:'adm',names:'adm',unl:'adm',stfend:'adm',stfout:'adm',follow:'adm',appr:'adm',scip:'adm',psmail:'adm'};
/* the to-do in sections (Dave 12/30/2026, from the to-do mockup): Dave and Erik see every section, managers only the ones with their group's work */
const TV_AREAS=[['att','Attendance & drivers'],['rte','Routes & customer'],['eq','Equipment'],['clm','Claims'],['hire','Hiring & people'],['task','My tasks'],['adm','Dave & Erik only']];
const TV_DUE=[['now','Due now','r'],['today','By end of shift','w'],['payroll','Before payroll',''],['week','This week',''],['later','Coming up','']];
const TV_DUEK={termrev:'now',ci:'today',pe:'payroll',peov:'payroll',pepay:'payroll',psmail:'payroll',hire:'later',resn:'later'};
/* the button on each line says what it does */
const TV_BTN={trn:'Review',leave:'Open',ci:'Decide',termrev:'Decide',ppl:'Update',steps:'Log the step',sci:'Log it',scip:'Approve',pe:'Approve or deny',peov:'Decide',pepay:'Decide',
  att:'Code it',start:'Answer',hire:'Did they start?',t191:'Make it',rtw:'Open it',nodrv:'Handled',appr:'Review',term:'Do paperwork',iss:'Open',
  res:'Fix it',resn:'Fix it',dsrev:'Review',notes:'Add notes',psmail:'Open the email',ng:'Done',staff:'Code it',equip:'Open',eqinuse:'Open',thd:'Open',inbox:'Check',feeds:'Check',hireskip:'Check',onb:'Finish it',fuel4:'Fix it',fuel:'Review',fueldeact:'Deactivate'};
const TV_BATCH={ci:'Missed check-ins',steps:'Write-up steps due',ppl:'Drivers with CDL, DOT or contingency to update',sci:'Scorecard reviews',att:'Days not coded',start:'Did they start?'};
const tvArea=k=>TV_AREA[k]||'adm';
const tvAreaName=k=>k==='adm'&&!(isAdmin()&&!TV.as)?'Hub and reports':((TV_AREAS.find(a=>a[0]===k)||[])[1]||'Other');
function tvDue(x,i){if(TV_DUEK[x.k])return TV_DUEK[x.k];if(x.k==='ppl')return /expired/.test(i.m)?'today':'week';
  if(x.k==='equip')return i.bad?'now':/not sent|change in Fleetio/.test(i.b)?'today':'week';
  const t=tdTier(x);return t==='c'?'now':t==='h'?'today':t==='m'?'week':'later'}

/* cleared today, per section: rows in todo_state cleared since midnight. Managers only count lines that were on their own list today (kept in this browser). */
const tvSeenK=()=>'tvSeen|'+String(me||'').toLowerCase()+'|'+tvToday();
function tvSeen(keys){try{const k=tvSeenK(),o=new Set(JSON.parse(localStorage.getItem(k)||'[]'));let ch=0;(keys||[]).forEach(x=>{if(!o.has(x)){o.add(x);ch=1}});if(ch)localStorage.setItem(k,JSON.stringify([...o].slice(-3000)));return o}catch(e){return new Set(keys||[])}}
function tvCleared(all){if(!TVS.rows)return null;const t0=tvDay0(Date.now()).getTime(),seen=all?null:tvSeen([]),c={};
  Object.values(TVS.rows).forEach(r=>{if(!r.cleared_at||new Date(r.cleared_at).getTime()<t0)return;if(seen&&!seen.has(r.item_key))return;const a=tvArea(String(r.item_key).split('|')[0]);c[a]=(c[a]||0)+1});return c}
const tvRank=d=>TV_DUE.findIndex(z=>z[0]===d);
const tvTidy=m=>String(m||'').replace(/\s*·\s*tap to [^·]*$/i,'').replace(/\s*·\s*tap (one|here)[^·]*$/i,'');

/* ===== Stage 2 (Dave 12/22): days open, Later with an OK, Sitting too long, manager off =====
   One row per to-do item in the database table todo_state (backed up to the "To-do state" tab every 5 minutes). */
const TVS={rows:null,at:0,busy:false,sent:new Set(),err:''};
let TV_TOP='davemathews',TV_SR='eriktyler';   /* set from Staff (Director / the other Full access) by hub-staffdir.js */               /* chain of command: managers → Erik → Dave */
const tvDb=()=>typeof DBC!=='undefined'&&((typeof DB_LIVE!=='undefined'&&DB_LIVE)||(typeof DB_TEST!=='undefined'&&DB_TEST));   /* 12/26: the test site uses the test database's to-do state too, so Later, days open and Assign can be tried there */
/* 12/30 audit: a line can carry a stable id (count lines like "3 down in Fleetio" used to get a new key every time the count moved, so their age and Later reset) */
const tvKey=(x,i)=>x.k+'|'+(i.id||i.b)+'|'+JSON.stringify(i.go||'');
/* 12/30 audit: only mark a line gone when this browser actually has the data that section is built from.
   Lines were "clearing" because one person's hub hadn't loaded the Loves tracker, staff, fuel, follow-through or the resource sheet yet,
   then coming back on the next person's hub with a fresh start date (age and Later lost). */
function tvReady(k){const has=v=>typeof v!=='undefined';
  switch(k){case 'res':return has(R)&&!!R.res;case 'resn':return has(R)&&!!R.resNext;
    case 'staff':case 'st191':case 'strtw':return has(ST)&&!!ST.loaded;
    case 'equip':return has(T)&&!!T.trk&&has(EQ)&&!!EQ.fleet&&has(CI)&&!!CI.rows;
    case 'ci':return has(CM)&&!!CM.rows;
    case 'feeds':case 'hireskip':case 'dbsize':case 'dc':case 'names':case 'unl':return has(FD)&&!!FD.list;
    case 'fuel':case 'fuel4':case 'fueldeact':return has(FUEL)&&!!FUEL.rows&&!FUEL.busy;
    case 'taback':case 'tamine':case 'taover':return has(TA)&&!!TA.rows;
    case 'afmdrive':case 'afmmiss':case 'afmstuck':return has(AF)&&!!AF.rows&&!AF.busy;
    case 'follow':return has(FT)&&!!FT.at&&!FT.busy;
    case 'plan':return has(PL)&&!!(PL.rows&&PL.rows.length);
    case 'thd':return has(TD)&&TD.dlmAt!=null;
    case 'dvirmiss':return has(DM)&&!!DM.dvir&&!DM.gpBusy;case 'pch':return has(PCH)&&!!PCH.rows;
    default:return true}}
/* lines that belong to one person (the Weekly Plan "not looked at" is per person): only that person's hub may mark them gone */
const tvOthers=k=>{const m=String(k).match(/^plan\|me:([^|:]+):/);return !!m&&m[1]!==String(me||'').toLowerCase()};
const tvMe=()=>mgK(whoName(me)||'');
const tvRow=k=>TVS.rows&&TVS.rows[k];
const tvDay0=d=>{const x=new Date(d);x.setHours(0,0,0,0);return x};
const tvAge=k=>{const r=tvRow(k);if(!r||!r.first_seen||r.cleared_at)return 0;return Math.max(0,Math.round((tvDay0(Date.now())-tvDay0(r.first_seen))/864e5))};
const tvToday=()=>{const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
const tvLaterOn=r=>r&&r.later_status==='ok'&&r.later_until&&r.later_until>=tvToday()&&!r.cleared_at;
const tvApprover=by=>mgK(by)===TV_TOP?'':mgK(by)===TV_SR?'Dave':'Erik';
async function tvsLoad(force){if(!tvDb()||TVS.busy)return;if(!force&&TVS.rows&&Date.now()-TVS.at<60000)return;TVS.busy=true;const g0=typeof DB!=='undefined'?DB.gen:0,same=()=>typeof DB==='undefined'||DB.gen===g0;
  try{/* 1/2/2027 data use: after the first read, only rows saved since come down; a different row count reads it all again */
    if(TVS.rows&&TVS.since&&Date.now()-(TVS.full||0)<6*60*60000){const since=new Date(Date.parse(TVS.since)-5000).toISOString();
      /* 1/2/2027 QA: every page of changes (1,000 a call), oldest first */
      const data=[];for(let from=0;;from+=1000){const {data:d,error}=await DBC.from('todo_state').select('*').gte('updated_at',since).neq('updated_at',TVS.since).order('updated_at').order('id').range(from,from+999);if(error)throw error;data.push(...d);if(d.length<1000)break}
      const m={...TVS.rows};let mx=TVS.since;data.forEach(r=>{if(r.removed_at){if(m[r.item_key]&&m[r.item_key].id===r.id)delete m[r.item_key]}else m[r.item_key]=r;if((r.updated_at||'')>mx)mx=r.updated_at});
      const {count,error:e2}=await DBC.from('todo_state').select('id',{count:'exact',head:true}).is('removed_at',null);
      if(!same())return;if(!e2&&count===Object.keys(m).length){TVS.rows=m;TVS.since=mx;TVS.at=Date.now();TVS.err='';return}}
    const data=[];for(let from=0;;from+=1000){const {data:d,error}=await DBC.from('todo_state').select('*').is('removed_at',null).order('id').range(from,from+999);if(error)throw error;data.push(...d);if(d.length<1000)break}if(!same())return;const m={};let mx='';data.forEach(r=>{m[r.item_key]=r;if((r.updated_at||'')>mx)mx=r.updated_at});TVS.rows=m;TVS.since=mx;TVS.full=Date.now();TVS.at=Date.now();TVS.err=''}
  catch(e){TVS.err=e.message||String(e)}finally{TVS.busy=false}}
async function tvsSave(k,patch,auto){const r=tvRow(k);if(!r)return;let q=DBC.from('todo_state').update(patch).eq('id',r.id);
  /* 12/26 audit: the hub's own bookkeeping (gone / cleared / back) only saves over the row it last read, so a Later or OK someone else just saved is never undone from an old copy */
  if(auto&&r.version!=null)q=q.eq('version',r.version);
  const {data,error}=await q.select();if(error)throw error;if(!data||!data.length){if(auto){TVS.at=0;tvsLoad(true);return}throw new Error('that line changed, try again')}TVS.rows[k]=data[0];return data[0]}
/* first time an item shows up, note the time; items that went away are marked cleared (Dave/Erik's full view only, after 15 minutes gone) */
function tvsTrack(es,full){if(!tvDb()||!TVS.rows)return;const now=new Date().toISOString(),keys=new Set(es.map(e=>e.key)),add=[];
  es.forEach(e=>{const r=tvRow(e.key);
    /* 12/26: back on the list → drop the "gone" mark right away, even if this item was already handled this session (it used to stay marked and get cleared later, which wiped its Later) */
    if(r&&r.extra&&r.extra.gone&&!r.cleared_at&&!TVS.sent.has('ungone|'+e.key)){TVS.sent.add('ungone|'+e.key);TVS.sent.delete('gone|'+e.key);tvsSave(e.key,{extra:{}},1).catch(()=>{})}
    if(TVS.sent.has(e.key))return;
    if(!r){TVS.sent.add(e.key);add.push({item_key:e.key,item_label:(e.i.b+': '+e.x.t).slice(0,200),first_seen:now})}
    else if(r.cleared_at){TVS.sent.add(e.key);const keepL=r.later_until&&r.later_until>=tvToday()&&r.later_status;  /* 12/26: a line that dropped off for a bit and came back keeps its Later (and its OK) until that date */
      tvsSave(e.key,keepL?{cleared_at:null,first_seen:now,extra:{},assigned_to:null,assigned_by:null,assigned_at:null}:{cleared_at:null,first_seen:now,later_until:null,later_why:null,later_by:null,later_at:null,later_status:null,ok_by:null,ok_at:null,extra:{},assigned_to:null,assigned_by:null,assigned_at:null},1).catch(()=>{})}
    else if(r.extra&&r.extra.gone){TVS.sent.add(e.key);tvsSave(e.key,{extra:{}},1).catch(()=>{})}});
  if(add.length)DBC.from('todo_state').insert(add).select().then(({data,error})=>{if(error){add.forEach(a=>DBC.from('todo_state').insert(a).select().single().then(({data:d})=>{if(d)TVS.rows[d.item_key]=d}))}else(data||[]).forEach(d=>TVS.rows[d.item_key]=d)});
  if(!full)return;
  Object.values(TVS.rows).forEach(r=>{if(String(r.item_key).startsWith('lock|'))return;   /* import locks aren't to-do lines */
    if(r.cleared_at||keys.has(r.item_key)||TVS.sent.has('gone|'+r.item_key))return;if(!tvReady(String(r.item_key).split('|')[0])||tvOthers(r.item_key))return;TVS.sent.add('gone|'+r.item_key);const g=r.extra&&r.extra.gone;
    if(!g)tvsSave(r.item_key,{extra:{...(r.extra||{}),gone:now}},1).catch(()=>{});else if(Date.now()-new Date(g)>15*60000)tvsSave(r.item_key,{cleared_at:now},1).catch(()=>{})})}
/* is everything the hub needs loaded? (so a section still loading isn't mistaken for cleared) */
const tvLoaded=L=>!L.some(x=>x.wait)&&!Object.values(TD.busy||{}).some(Boolean)&&!!(typeof CI==='undefined'||CI.rows)&&!(typeof DB!=='undefined'&&DB.failAt)&&!TVS.err;   /* 12/26: a read that failed (login ran out, network) means this list may be missing lines, so nothing is marked gone */
/* manager off today (Staff Attendance), so Erik covers their lines */
const TV_OFF=['Call Out','No Call / No Show','Sick','Vacation','Appointment','Scheduled Off','FMLA','Training'];
function tvOff(name,t){if(typeof ST==='undefined'||!ST.loaded)return false;const p=(ST.staff||[]).find(x=>mgK(x.name)===mgK(name));if(!p)return false;t=t||todayStr();const r=typeof stRow==='function'&&stRow(p.name,t);
  return r&&r.code?TV_OFF.includes(r.code):typeof stOffDay==='function'&&stOffDay(p,t)}
/* 12/23 audit: days a line sat while its owner(s) were off don't count. A shared line only pauses when everyone on it was off. */
function tvAgeFor(k,own){const r=tvRow(k);if(!r||!r.first_seen||r.cleared_at)return 0;const d=tvDay0(r.first_seen),end=tvDay0(Date.now());let n=0;
  while(d<end){d.setDate(d.getDate()+1);const ds=fd(d);if(own&&own.length&&own.every(o=>tvOff(o,ds)))continue;n++}return n}
/* who a line belongs to (for Sitting too long) */
const tvOwners=l=>l.kind==='p'?(mgrOf(l.p.name).list||[]):l.kind==='b'?[...new Set(l.ps.flatMap(p=>mgrOf(p.name).list||[]))]:[];

/* lines: a driver's items together; units and hub items stay on their own; 4+ drivers with only the same one thing become one line */
function tvLines(L){const by=new Map(),lines=[];
  L.forEach(x=>{if(x.k==='tamine')return;(x.items||[]).forEach(i=>{const p=x.k!=='equip'&&person(i.b);const e={x,i,due:tvDue(x,i),area:tvArea(x.k),key:tvKey(x,i)};
    if(p){if(!by.has(p.name))by.set(p.name,{kind:'p',p,key:'p:'+p.name,es:[]});by.get(p.name).es.push(e)}
    else{const k='s:'+x.k+'|'+x.t;let s=lines.find(l=>l.key===k);if(!s){s={kind:'s',x,key:k,es:[]};lines.push(s)}s.es.push(e)}})});
  /* drivers whose one item is on an approved Later stay out of the group line (12/26: the group showed them even though they were on Later) */
  const single={};by.forEach(l=>{if(l.es.length===1&&!tvLaterOn(tvRow(l.es[0].key))){const k=l.es[0].x.k;(single[k]=single[k]||[]).push(l)}});
  Object.entries(single).forEach(([k,G])=>{if(G.length<4)return;G.forEach(l=>by.delete(l.p.name));lines.push({kind:'b',x:G[0].es[0].x,key:'b:'+k,es:G.map(l=>l.es[0]),ps:G.map(l=>l.p)})});
  by.forEach(l=>lines.push(l));
  lines.forEach(l=>{l.due=l.es.reduce((a,e)=>tvRank(e.due)<tvRank(a)?e.due:a,'later');l.area=l.es[0].area;l.bad=l.es.some(e=>e.i.bad||e.x.bad&&e.due==='now');
    l.grp=l.kind==='p'?(l.p.group||'Other'):l.kind==='b'?(l.ps[0].group||'Other'):l.x.k==='equip'?'Equipment':'Office';
    l.age=Math.max(0,...l.es.map(e=>tvAgeFor(e.key,tvOwners(l))));const rs=l.es.map(e=>tvRow(e.key));l.later=rs.length&&rs.every(tvLaterOn)?rs[0]:null;l.ask=rs.find(r=>r&&r.later_status==='asked'&&!r.cleared_at)||null;l.no=rs.find(r=>r&&r.later_status==='no'&&!r.cleared_at)||null;l.part=l.later?0:rs.filter(tvLaterOn).length;if(l.part)l.es=l.es.filter(e=>!tvLaterOn(tvRow(e.key)));l.coc=typeof cocLine==='function'?cocLine(l):null});
  return lines.sort((a,b)=>tvRank(a.due)-tvRank(b.due)||b.es.length-a.es.length)}

/* "See it as": run the same rules as if that person were signed in, then put everything back */
function tvAs(em,fn){if(!em)return fn();const m0=me;me=em;try{return fn()}finally{me=m0}}
/* one entry per person (some have two sign-ins); names without a People/Staff match show as their email name */
function tvAsList(){if(!isAdmin()||typeof taPeople!=='function')return [];const seen=new Set(),me0=taLo(me),known=[...(typeof staffNames==='function'?staffNames():[]),...(typeof mgPeople==='function'?mgPeople():[])];
  const key=n=>mgK(String(n).split(/[\s._]+/).filter(w=>w.replace(/\d/g,'').length>1).join(' ').replace(/\d/g,''));
  const nice=p=>{if(/\s/.test(p.n)&&!p.n.includes('@'))return p.n;const loc=p.em.split('@')[0],k=key(loc),hit=known.find(n=>mgK(n)===k);return hit||loc.replace(/[._]+/g,' ').replace(/\d+/g,'').trim().replace(/\b\w/g,c=>c.toUpperCase())};
  return taPeople().filter(p=>p.em!==me0).map(p=>({...p,n:nice(p)})).filter(p=>{const k=key(p.n);if(k===key(whoName(me))||seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>a.n.localeCompare(b.n))}

function tvSearch(l){return [l.kind==='p'?l.p.name:l.kind==='b'?l.ps.map(p=>p.name).join(' '):l.x.t,...l.es.map(e=>e.i.b+' '+e.i.m)].join(' ').toLowerCase()}
function tvLine(l){const go=g=>esc(JSON.stringify(g)),cls=l.due==='now'?'now':l.due==='today'?'soon':'';
  const btn=(e,red)=>`<button type="button" class="btn ${red?'red':'ghost'} sm" data-td="go" data-g="${go(e.i.go)}">${esc(TV_BTN[e.x.k]||'Open')}</button>`;
  let who,body,side='';
  if(l.kind==='p'){const p=l.p;who=`<b><span class="lnk" data-look="${esc(p.name)}">${esc(p.name)}</span></b><div class="tvt">${esc([p.group,p.position].filter(Boolean).join(' · '))}</div>${l.es.length>1?`<div class="tvtags"><span class="tvtag">${l.es.length} things</span></div>`:''}`;
    body=l.es.map(e=>`<div class="tvit"><div class="tvw"><b>${esc(e.x.t)}</b><span>${esc(tvTidy(e.i.m))}</span></div>${btn(e,e.due==='now')}</div>`).join('')}
  else if(l.kind==='b'){const x=l.x;who=`<b>${l.ps.length} ${esc((TV_BATCH[x.k]||x.t).toLowerCase())}</b><div class="tvt">Drivers with only this on the list</div>`;
    body=`<div class="tvit"><div class="tvw"><span>Tap a name to clear it.</span><div class="tvnames">${l.es.map(e=>`<button type="button" class="tvname" data-td="go" data-g="${go(e.i.go)}">${esc(e.i.b)}</button>`).join('')}</div>${x.note?`<span>${esc(x.note)}</span>`:''}</div></div>`;
    side=x.go?`<button type="button" class="btn ghost sm" data-td="go" data-g="${go(x.go)}">${esc(x.go[2]||'Open')}</button>`:''}
  else{const x=l.x;who=`<b>${esc(x.t)}</b>${x.src?`<div class="tvt">${esc(x.src)}</div>`:''}`;
    const row=e=>`<div class="tvit"><div class="tvw"><b>${esc(e.i.b)}</b><span>${esc(tvTidy(e.i.m))}</span></div>${btn(e,e.i.bad||e.due==='now')}</div>`;
    const sh=l.es.length>6?4:6;body=l.es.slice(0,sh).map(row).join('')+(l.es.length>sh?`<details class="tvmore"><summary>${l.es.length-sh} more</summary><div class="tvits">${l.es.slice(sh).map(row).join('')}</div></details>`:'')+(x.note?`<div class="tvnote">${esc(x.note)}</div>`:'');
    side=(x.toggle||'')+(x.go?`<button type="button" class="btn ghost sm" data-td="go" data-g="${go(x.go)}">${esc(x.go[2]||'Open')}</button>`:'')}
  const d=TV_DUE.find(z=>z[0]===l.due),lk=esc(l.key),A=isAdmin()&&!TV.as;
  const tags=[l.ask?`<span class="tvtag w">Later asked by ${esc(String(l.ask.later_by||'').split(' ')[0])} · waiting on ${esc(tvApprover(l.ask.later_by)||'Dave')}'s OK</span>`:'',l.part?`<span class="tvtag">${l.part} more put off until later</span>`:'',l.no?`<span class="tvtag r">Later not OK'd by ${esc(String(l.no.ok_by||'').split(' ')[0])}: do it now</span>`:'',
    l.coc?cocTags(l):l.age>=2?'<span class="tvtag r">On Dave\'s list</span>':l.age>=1?'<span class="tvtag w">On Erik\'s list</span>':''].join('');
  const age=tvDb()&&TVS.rows?`<div class="tvage${(l.coc?l.coc.i>0||l.coc.days>=1:l.age>=1)?' r':''}">${l.age}<small> day${l.age===1?'':'s'} open</small></div>`:'';
  const acts=TV.later?`<button type="button" class="btn ghost sm" data-tvl="back" data-k="${lk}">Bring it back</button>`:`${tvDb()&&!l.ask?`<button type="button" class="btn ghost sm" data-tvl="later" data-k="${lk}">Later…</button>`:''}${typeof cocCanAssign==='function'&&cocCanAssign(l)?`<button type="button" class="btn ghost sm" data-coc="asg" data-k="${lk}">${l.coc.asg?'Reassign…':'Assign…'}</button>`:''}${A&&l.kind!=='s'?`<button type="button" class="btn ghost sm" data-tvl="hand" data-k="${lk}">Hand off…</button>`:''}`;
  return `<div class="tvline ${cls}" data-tvq="${esc(tvSearch(l))}"><div class="tvwho">${who}${tags?`<div class="tvtags">${tags}</div>`:''}</div><div class="tvits">${body}${TV.later&&l.later?`<div class="tvnote">Later: "${esc(l.later.later_why||'')}" · back ${esc(tvMd(l.later.later_until))} · ${esc(l.later.later_by||'')}${l.later.ok_by&&mgK(l.later.ok_by)!==mgK(l.later.later_by)?' · OK\'d by '+esc(l.later.ok_by):''}</div>`:''}</div><div class="tvside"><div class="tvby ${d[2]}">${esc(d[1])}</div>${age}${side}${acts}</div></div>`}
const tvMd=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(+m[2])+'/'+(+m[3]):String(s||'')};

function tvBody(){const asEm=TV.as,asP=asEm&&tvAsList().find(p=>p.em===asEm);
  const L=tvAs(asEm,()=>tdSections()),mine=tvAs(asEm,()=>typeof taMineHtml==='function'?taMineHtml():'');
  const all=tvLines(L),waits=L.filter(x=>x.wait),A=isAdmin()&&!asEm;TV.lines=all;
  if(!asEm)tvsTrack(all.flatMap(l=>l.es),A&&tvLoaded(L));
  const later=all.filter(l=>l.later),lines0=TV.later?later:all.filter(l=>!l.later);
  /* chain of command: with the copy switch off, Dave and Erik see only lines that reached them (Show everything puts the rest back) */
  const cocOff=A&&typeof cocReady==='function'&&cocReady()&&!cocCopy(),mkN=mgK(whoName(me)||''),reached=l=>{if(!l.coc)return true;const k=l.coc.path.findIndex(n=>mgK(n)===mkN);return k>=0&&k<=l.coc.i};
  const hidden=cocOff&&!TV.cocAll?lines0.filter(l=>!reached(l)).length:0,lines=cocOff&&!TV.cocAll?lines0.filter(reached):lines0;
  const name=asP?asP.n.split(' ')[0]:(()=>{const loc=String(me||'').split('@')[0],w=typeof whoName==='function'?String(whoName(me)||''):'';const n=(w&&w!==loc&&!w.includes('@')?w:loc.replace(/[._\d]+/g,' ').trim()).split(' ')[0]||'';return n?n[0].toUpperCase()+n.slice(1):''})();
  const h=new Date().getHours(),hi=h<12?'Good morning':h<17?'Good afternoon':'Good evening',n77=L.reduce((s,x)=>s+(+x.n||0),0);
  /* 1/1 (outside review): a line can hold items from more than one section or group (a driver with a DVIR and a CDL item; one line for drivers in
     FDC, DFS and ProHub). A section or group view keeps the line whole but shows and counts only the items that belong there. */
  const gOf=(l,i)=>l.kind==='b'?((l.ps[i]&&l.ps[i].group)||'Other'):l.grp;
  const nar=(l,area,chip)=>{if(!area&&!chip)return l;const ix=l.es.map((e,i)=>i).filter(i=>(!area||l.es[i].area===area)&&(!chip||gOf(l,i)===chip));if(!ix.length)return null;if(ix.length===l.es.length&&(!area||l.area===area))return l;
    const es=ix.map(i=>l.es[i]);return {...l,es,ps:l.ps?ix.map(i=>l.ps[i]):l.ps,area:area||l.area,due:es.reduce((a,e)=>tvRank(e.due)<tvRank(a)?e.due:a,'later'),bad:es.some(e=>e.i.bad||e.x.bad&&e.due==='now')}};
  const show=lines.map(l=>nar(l,TV.area,TV.chip)).filter(Boolean);
  TV.view=new Map(show.map(l=>[l.key,l]));   /* 1/1 (second review): Later, Bring it back, Hand off and Assign act only on the items this view shows */
  if(!asEm)tvSeen(all.flatMap(l=>l.es.map(e=>e.key)));
  const CL=asEm?null:tvCleared(A),secOpen=k=>lines.map(l=>nar(l,k,TV.chip)).filter(Boolean);
  const areas=TV_AREAS.map(([k])=>{const G=secOpen(k),c=G.reduce((s,l)=>s+l.es.length,0),nw=G.reduce((s,l)=>s+l.es.filter(e=>e.due==='now').length,0),dt=G.filter(l=>l.due==='today').length,cl=CL?(CL[k]||0):0;
    if(!c&&!cl&&!(A&&k!=='clm')&&TV.area!==k)return '';const pct=c+cl?Math.round(cl/(c+cl)*100):100;
    return `<button type="button" class="tvarea${TV.area===k?' on':''}${c?'':' clear'}" data-tv="area" data-k="${k}"><span class="n">${esc(tvAreaName(k))}${nw?`<em class="tvhot">${nw} due now</em>`:''}</span><span class="tot">${c}</span><span class="m">${CL?`${cl} of ${c+cl} cleared today`:dt?`<b>${dt} due today</b>`:c?'Nothing due today':'Nothing here'}</span>${CL?`<span class="tvbar2"><i style="width:${pct}%"></i></span>`:''}</button>`}).join('');
  const secHead=TV.area?(()=>{const G=secOpen(TV.area),c=G.reduce((s,l)=>s+l.es.length,0),cl=CL?(CL[TV.area]||0):0;return `<div class="tvsec"><div><h3>Working: ${esc(tvAreaName(TV.area))}</h3><span>${c} open${CL?` · ${cl} cleared today`:''} · only this section shows until you leave it, soonest due first.</span></div><button type="button" class="btn ghost sm" data-tv="area" data-k="${esc(TV.area)}">Back to all sections</button></div>`})():'';
  const grps=[...new Set(lines.flatMap(l=>l.kind==='b'?l.ps.map((p,i)=>gOf(l,i)):[l.grp]))].sort((a,b)=>[...groupsAll(),'Equipment','Office'].indexOf(a)-[...groupsAll(),'Equipment','Office'].indexOf(b));
  const G0=typeof mgGroups==='function'?mgGroups():{},gl=g=>g==='Office'?'Hub and office':g==='Equipment'?'Equipment':G0[g]?`${g} (${G0[g].map(w=>w.split(' ')[0]).join(', ')})`:g;
  const chips=grps.length>1?`<div class="tvchips"><button type="button" class="chip${!TV.chip?' on':''}" data-tv="chip" data-k="">Everyone</button>${grps.map(g=>`<button type="button" class="chip${TV.chip===g?' on':''}" data-tv="chip" data-k="${esc(g)}">${esc(gl(g))}</button>`).join('')}</div>`:'';
  const asSel=isAdmin()&&tvAsList().length?`<label class="tvas">See it as <select class="in" data-tv="as"><option value="">${esc((whoName(me)||'Me').split(' ')[0])} (everything)</option>${tvAsList().map(p=>`<option value="${esc(p.em)}"${p.em===asEm?' selected':''}>${esc(p.n)}</option>`).join('')}</select></label>`:'';
  const due=TV_DUE.map(([k,t,c])=>`<div class="${c}"><b>${show.reduce((n,l)=>n+l.es.filter(e=>e.due===k).length,0)}</b><span>${esc(t)}</span></div>`).join('');   /* 1/1: items, same as the section boxes (second review) */
  const list=TV_DUE.map(([k,t])=>{const G=show.filter(l=>l.due===k);return G.length?`<div class="tvgrp"><h3>${esc(t)}</h3><span>${G.length} line${G.length===1?'':'s'}</span></div>`+G.map(tvLine).join(''):''}).join('');
  return `<div class="tvtop"><div><h2>${hi}${name?', '+esc(name):''}</h2><p class="sub">${asP?`What ${esc(asP.n)} sees right now. Buttons still act as you.`:A?'Everything, for you and Erik. One line per driver or unit, sorted by what\'s due first. Every line clears with its button.':'Your drivers and units, sorted by what\'s due first. Every line clears with its button.'}</p></div>
    <div class="tvhead">${asSel}<div class="tvshrink"><b>${n77}</b><span>items</span><i>→</i><b>${lines.length}</b><span>lines</span><b class="r">${lines.reduce((n,l)=>n+l.es.filter(e=>e.due==='now').length,0)}</b><span>items due now</span></div><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div></div>
    ${typeof taBar==='function'&&!asEm?taBar():''}
    <div class="tvpad">${mine?`<div class="tvmine">${mine}</div>`:''}
    <div class="tvareas">${areas}</div>${secHead}<div class="tvdue">${due}</div>
    ${cocOff?`<p class="sub" style="margin:6px 0 0">${TV.cocAll?'Showing everything.':`Showing what reached you. ${hidden} line${hidden===1?' is':'s are'} still with the managers.`} <button type="button" class="btn ghost sm" data-coc="all">${TV.cocAll?'Only what reached me':'Show everything'}</button></p>`:''}${A?tvOkBox()+(typeof cocReady==='function'&&cocReady()?cocSitting(all):tvSitting(all)):(typeof stfApprover==='function'&&stfApprover()&&!asEm)?tvOkBox():''}
    <div class="tvbar"><input class="in" id="tvQ" placeholder="Find a driver or unit" value="${esc(TV.q)}" autocomplete="off">${chips}${tvDb()?`<button type="button" class="chip${TV.later?' on':''}" data-tv="later">Later (${later.length})</button>`:''}</div>${TV.later?'<p class="sub" style="margin:4px 0 0">Put off with a reason and a date. Each one comes back on its own on that date.</p>':''}${TVS.err?`<p class="sub tvwait">Days open and Later can't load: ${esc(TVS.err)}</p>`:''}
    ${waits.length?`<p class="sub tvwait">${waits.map(x=>esc(x.t+': '+x.wait)).join(' · ')}</p>`:''}
    <div id="tvList">${list||`<div class="tvempty">${TV.later?'Nothing put off.':TV.area||TV.chip?'Nothing here. Every line in this view is cleared.':'Nothing waiting. Everything is cleared.'}</div>`}</div></div>
    <div class="tdfoot"><label class="cb"><input type="checkbox" data-td="auto" ${tdOn()?'checked':''}> Show this when I open the hub</label><span class="spacer"></span><button class="btn red" data-act="closeDim">Got it</button></div>`}
function tvFilter(){const q=TV.q.trim().toLowerCase(),box=document.getElementById('tvList');if(!box)return;box.querySelectorAll('.tvline').forEach(e=>{e.hidden=!!q&&!e.dataset.tvq.includes(q)})}

/* the full page replaces the side panel; Assign a task and Assigned by me keep their own panes */
/* Assign a task and Assigned by me stay on the same full page, same header (Dave 12/22: the window shouldn't shrink) */
function tvPaneBody(){const loc=String(me||'').split('@')[0],w=typeof whoName==='function'?String(whoName(me)||''):'',n=(w&&w!==loc&&!w.includes('@')?w:loc).split(' ')[0];
  return `<div class="tvtop"><div><h2>${TD.tab==='asg'?'Assign a task':'Assigned by me'}</h2><p class="sub">${TD.tab==='asg'?'Send a task to a manager, a group or an admin. It shows at the top of their to-do.':'Everything you\'ve handed out, and where each one stands.'}</p></div><div class="tvhead"><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div></div>${taBar()}<div class="tvpad tvpane">${taPane()}</div>`}
{const tdBody0=tdBody;tdBody=function(){const bar=typeof taBar==='function'?taBar():'';if(bar&&TD.tab&&TD.tab!=='mine'){try{return tvPaneBody()}catch(e){console.error(e);return tdBody0()}}try{return tvBody()}catch(e){console.error(e);return tdBody0()}}}
{const tdRedraw0=tdRedraw;tdRedraw=function(f){tdRedraw0(f);const b=document.getElementById('tdBox');if(b){b.classList.add('tvwide');tvFilter()}}}
{const tdFetch0=tdFetch;tdFetch=function(){const p=tdFetch0();if(tvDb())tvsLoad().then(()=>tdRedraw()).catch(()=>{});return p}}
{const tdOpen0=tdOpen;tdOpen=function(){tdOpen0();const b=document.getElementById('tdBox');if(b){b.classList.add('tvwide');tvFilter()}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tv]');if(!b||b.tagName==='SELECT')return;e.stopPropagation();const k=b.dataset.k;
  if(b.dataset.tv==='area')TV.area=TV.area===k?'':k;else if(b.dataset.tv==='chip')TV.chip=TV.chip===k?'':k;else if(b.dataset.tv==='later')TV.later=!TV.later;tdRedraw(true)},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-tv="as"]');if(!s)return;TV.as=s.value;TV.area='';TV.chip='';tdRedraw(true)},true);
document.addEventListener('input',e=>{if(e.target.id!=='tvQ')return;TV.q=e.target.value;tvFilter()},true);

/* Needs your OK: Later requests. Erik OKs managers'; Dave OKs everyone's (Erik's go to Dave only). */
function tvOkGroups(){if(!TVS.rows)return [];const mk=tvMe(),G={};
  Object.values(TVS.rows).filter(r=>r.later_status==='asked'&&!r.cleared_at).forEach(r=>{const ap=tvApprover(r.later_by),sr=mk===TV_SR||(mk!==TV_TOP&&typeof stfApprover==='function'&&stfApprover());if(sr&&ap!=='Erik')return;if(mk!==TV_TOP&&!sr)return;if(mk!==TV_TOP&&mk!==TV_SR&&mgK(r.later_by)===mk)return;
    const k=r.later_by+'|'+r.later_at;(G[k]=G[k]||{by:r.later_by,at:r.later_at,why:r.later_why,until:r.later_until,rows:[]}).rows.push(r)});return Object.entries(G).map(([k,g])=>({k,...g}))}
function tvOkBox(){const G=tvOkGroups();if(!G.length)return '';
  return `<div class="tvgrp"><h3>Needs your OK</h3><span>A manager asked to put these off. They stay on their list until you say yes.</span></div>`+G.map(g=>`<div class="tvline soon"><div class="tvwho"><b>${esc(g.rows[0].item_label.split(':')[0])}</b><div class="tvt">${esc(g.rows.map(r=>r.item_label.split(': ').slice(1).join(': ')).join(', '))}</div></div>
    <div class="tvits"><div class="tvit"><div class="tvw"><b>"${esc(g.why||'')}"</b><span>${esc(g.by)} wants it back on ${esc(tvMd(g.until))}</span></div><button type="button" class="btn dark sm" data-tvl="ok" data-k="${esc(g.k)}">OK it</button><button type="button" class="btn ghost sm" data-tvl="no" data-k="${esc(g.k)}">No, do it now</button></div></div><div class="tvside"></div></div>`).join('')}
/* Sitting too long (only when the chain of command isn't loaded): 24 hours to Erik, 48 to Dave */
function tvSitting(all){if(!TVS.rows||typeof mgPeople!=='function')return '';const by={};
  /* 12/23 audit: a line every FDC manager shares (no driver exception) counts once, on the "<group> team" row, not four times */
  /* 12/24 (Dave): a shared line counts against the manager who had the driver: the one who last coded their attendance on or before
     the day the line showed up. Nobody on the team coded them yet: it stays on the team row. Only that manager's days off pause it. */
  const ownOf=(nm,keys)=>{const m=mgrOf(nm);if(!(m.list.length>1&&!m.exc))return m.list;const o=tvOwnerOf(nm,m.list,keys);return o?[o]:[(m.group||'Shared')+' team']};
  const offFor=(own,nm)=>own.length===1&&!/ team$/.test(own[0])?own:mgrOf(nm).list;
  const units=[];all.filter(l=>!l.later&&l.due!=='later').forEach(l=>{if(l.kind==='b')l.es.forEach(e=>{if(!tvLaterOn(tvRow(e.key))){const own=ownOf(e.i.b,[e.key]);units.push({nm:e.i.b,age:tvAgeFor(e.key,offFor(own,e.i.b)),own})}});
    else if(l.kind==='p'){const own=ownOf(l.p.name,l.es.map(e=>e.key));units.push({nm:l.p.name,age:Math.max(0,...l.es.map(e=>tvAgeFor(e.key,offFor(own,l.p.name)))),own})}});
  units.forEach(u=>u.own.forEach(o=>{const b=by[o]=by[o]||{n:0,old:null};if(u.age>=1){b.n++;if(!b.old||u.age>b.old.age)b.old=u}}));
  const names=Object.keys(by).sort((a,b)=>by[b].n-by[a].n||a.localeCompare(b));tvSitSave(by);if(!names.length)return '';
  return `<div class="tvgrp"><h3>Sitting too long</h3><span>Open past 24 hours goes on Erik's list, past 48 on Dave's. Days the manager was off don't count. A line the whole group shares counts against the manager who last coded that driver; if none of them has, it stays on the team row.</span></div><div class="tvareas">${names.map(o=>{const b=by[o],team=/ team$/.test(o),off=!team&&tvOff(o),nm=b.old?b.old.nm:'';
    return `<div class="tvarea" style="cursor:default"><span class="n">${esc(o)}${off?' · off today':''}</span><span class="tot" style="${b.n?'color:var(--red)':''}">${b.n}</span><span class="m">${b.n?`past due · oldest: ${esc(nm)}, ${b.old.age} days`:'All on time'}${off?' · Erik covering':''}</span></div>`}).join('')}</div>`}
function tvOwnerOf(nm,list,keys){const fs=keys.map(k=>tvRow(k)).filter(r=>r&&r.first_seen).map(r=>tvDay0(r.first_seen).getTime());if(!fs.length)return '';
  const until=Math.min(...fs)+864e5-1,ks=list.map(w=>[w,mgK(w)]);
  const rows=(S.att||[]).filter(a=>a.name===nm&&a.by&&pd(a.date)&&pd(a.date).getTime()<=until).sort((a,b)=>pdn(b.date)-pdn(a.date));
  for(const a of rows){const w=mgK(typeof whoName==='function'?whoName(a.by):a.by),bk=mgK(a.by),hit=ks.find(([n,k])=>k===w||(k&&bk.includes(k))||(k&&k.length>3&&bk.endsWith(k)));if(hit)return hit[0]}return ''}
/* the Monday scorecard email reads this (Settings "Sitting too long"); saved at most once an hour when Dave or Erik look (12/23 audit) */
let TV_SIT_AT=0;function tvSitSave(by){if(PREVIEW||!isAdmin()||Date.now()-TV_SIT_AT<3600e3||!tvLoaded(tdSections()))return;TV_SIT_AT=Date.now();
  const o={at:Date.now(),by:Object.fromEntries(Object.entries(by).map(([k,b])=>[k,{n:b.n,oldest:b.old?b.old.nm:'',days:b.old?b.old.age:0}]))};setCfg('Sitting too long',JSON.stringify(o)).catch(()=>{});
  try{const r=tvRollup(o);if(r)setCfg('Weekly rollup',JSON.stringify(r)).catch(()=>{})}catch(e){console.warn('rollup',e)}}
/* Monday scorecard roll-up (Dave 12/24): per manager, last fiscal week. To-do lines open 3+ days (now), attendance notes still missing,
   missed check-ins nobody has decided yet. Saved with "Sitting too long"; the Monday email reads Settings "Weekly rollup". */
function tvRollup(sit){if(typeof fiscalOf!=='function'||!S.att)return null;
  /* both last week and this week so far: the Monday email reports the week that just ended, which is "this week" until Sunday night */
  const d=new Date();d.setDate(d.getDate()-7);const codes=[fiscalOf(d).code,fiscalOf(new Date()).code],weeks={};
  codes.forEach(c=>{weeks[c]=tvRollupWk(sit,fiscalWeek(c))});return {at:Date.now(),code:codes[0],by:weeks[codes[0]],weeks}}
function tvRollupWk(sit,f){const inW=x=>{const t=pd(x);return t&&t>=f.start&&t<=new Date(f.end.getTime()+864e5-1)};
  const by={},row=m=>by[m]=by[m]||{todo:0,oldest:'',days:0,notes:0,cim:0};
  const ownOf=(nm,bykey)=>{const m=mgrOf(nm);if(!(m.list.length>1&&!m.exc))return m.list;if(bykey){const ks=m.list.map(w=>[w,mgK(w)]),bk=mgK(bykey),w=mgK(typeof whoName==='function'?whoName(bykey):bykey),hit=ks.find(([n,k])=>k===w||(k&&bk.includes(k)));if(hit)return [hit[0]]}return [(m.group||'Shared')+' team']};
  Object.values(typeof mgGroups==='function'?mgGroups():{}).flat().forEach(m=>row(m));
  Object.entries((sit&&sit.by)||{}).forEach(([m,b])=>{const r=row(m);r.todo=b.n;r.oldest=b.oldest;r.days=b.days});
  const nOk=typeof ncList==='function'&&S.archLoaded,cOk=typeof cmOpen==='function'&&typeof CI!=='undefined'&&CI.rows&&typeof CM!=='undefined'&&CM.rows;
  if(!nOk||!cOk)Object.values(by).forEach(r=>{if(!nOk)r.notes=null;if(!cOk)r.cim=null});
  if(nOk)ncList('adm').filter(x=>inW(x.a.date)).forEach(x=>ownOf(x.a.name,x.a.by).forEach(m=>row(m).notes++));
  if(cOk)cmOpen(14).filter(x=>inW(x.date)).forEach(x=>ownOf(x.name).forEach(m=>row(m).cim++));
  return by}
/* Later… / Bring it back / OK / No / Hand off */
/* the line as shown (a section or group view holds only its own items); the whole line when nothing is filtered */
function tvL(k){return (TV.view&&TV.view.get(k))||(TV.lines||[]).find(x=>x.key===k)}
function tvLaterForm(k){const l=tvL(k);if(!l)return;const t=new Date();t.setDate(t.getDate()+1);const d=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
  const mk=tvMe(),ap=mk===TV_TOP?'':mk===TV_SR?'Dave':'Erik',nm=l.kind==='p'?l.p.name:l.kind==='b'?l.ps.length+' '+l.x.t:l.x.t;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>Later: ${esc(nm)}</h2><p class="sub">${ap?`It stays on your list until ${ap} OKs it. Then it comes back on the date you pick, with your note.`:'It leaves the list and comes back on the date you pick, with your note.'}</p>
    <label class="sub" for="tvlWhy">Why</label><input class="in" id="tvlWhy" placeholder="Waiting on her new card" maxlength="200"><label class="sub" for="tvlDate" style="display:block;margin-top:8px">Bring it back on</label><input class="in" id="tvlDate" type="date" value="${d}" min="${tvToday()}">
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn dark" data-tvl="save" data-k="${esc(k)}">${ap?'Ask '+ap:'Put it off'}</button></div></div></div>`);setTimeout(()=>{const e=document.getElementById('tvlWhy');e&&e.focus()},50)}
async function tvLaterSave(k){const l=tvL(k),why=(document.getElementById('tvlWhy')||{}).value||'',until=(document.getElementById('tvlDate')||{}).value||'';
  if(!why.trim()){toast('Add a reason first.');return}if(!until||until<tvToday()){toast('Pick a date from today on.');return}if(!l)return;
  const mk=tvMe(),who=whoName(me)||me,now=new Date().toISOString(),top=mk===TV_TOP,patch={later_until:until,later_why:why.trim(),later_by:who,later_at:now,later_status:top?'ok':'asked',ok_by:top?who:null,ok_at:top?now:null};
  try{await tvsLoad(true);for(const e of l.es)await tvsSave(e.key,patch);closeDim();toast(top?'Put off until '+tvMd(until):'Sent to '+(mk===TV_SR?'Dave':'Erik')+' to OK');openDimTd()}catch(er){toast('Not saved: '+er.message)}}
async function tvOkSave(k,yes){const g=tvOkGroups().find(x=>x.k===k);if(!g)return;const who=whoName(me)||me,now=new Date().toISOString();
  try{for(const r of g.rows)await tvsSave(r.item_key,{later_status:yes?'ok':'no',ok_by:who,ok_at:now});toast(yes?`OK'd. Back on ${tvMd(g.until)}.`:`${g.by.split(' ')[0]} sees: not OK'd, do it now.`);tdRedraw(true)}catch(er){toast('Not saved: '+er.message)}}
async function tvBack(k){const l=tvL(k);if(!l)return;try{for(const e of l.es)await tvsSave(e.key,{later_status:null,later_until:null});toast('Back on the list');tdRedraw(true)}catch(er){toast('Not saved: '+er.message)}}
function tvHand(k){const l=tvL(k);if(!l||typeof taForm!=='function')return;const nm=l.kind==='p'?l.p.name:'';
  const t=new Date();if(t.getHours()>=16)t.setDate(t.getDate()+1);
  TA.f={to:[],title:(nm?nm+': ':'')+l.es.map(e=>e.x.t).join(', ').slice(0,120),det:l.es.map(e=>(l.kind==='b'?e.i.b+' · ':'')+e.x.t+': '+tvTidy(e.i.m)).join('\n').slice(0,900),drv:nm,dd:`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`,dt:'17:00',urg:false,mail:false};
  TD.tab='asg';tdRedraw(true)}
function openDimTd(){setTimeout(()=>{if(typeof tdOpen==='function')tdOpen()},60)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tvl]');if(!b)return;e.stopPropagation();const a=b.dataset.tvl,k=b.dataset.k;
  if(a==='later')tvLaterForm(k);else if(a==='save')tvLaterSave(k);else if(a==='ok')tvOkSave(k,true);else if(a==='no')tvOkSave(k,false);else if(a==='back')tvBack(k);else if(a==='hand')tvHand(k)},true);

/* ===== Stage 3 (Dave 12/22): admins get a to-do too. What's on it follows the pages they can open
   (Settings › Who sees which pages): turn on a page for them and that page's items show up. Plus any task assigned to them. ===== */
const TV_PAGE={checkin:['ci'],att:['att','start'],people:['ppl','hire','offb'],equip:['equip'],issues:['iss','pe','peov','sci'],points:['steps'],routes:['nodrv'],forms:['t191','rtw']};
function tvStaffKs(){if(isAdmin()||(typeof tdMgr==='function'&&tdMgr()))return null;const pg=pagesFor(me)||[],ks=pg.flatMap(k=>TV_PAGE[k]||[]);return ks.length?ks:null}
{const tdSections0=tdSections;tdSections=function(){const ks=tvStaffKs();if(!ks)return tdSections0();
  const own=tdSections0().filter(x=>/^ta/.test(x.k)),top=admins().find(e=>mgK(whoName(e))===TV_TOP)||admins()[0];
  const mk=mgK(whoName(me)||''),mine=(x,i)=>{const r=tvRow(tvKey(x,i));return !!(r&&r.assigned_to&&mgK(r.assigned_to)===mk)};
  const all=tvAs(top,()=>tdSections0()).map(x=>ks.includes(x.k)?x:{...x,items:(x.items||[]).filter(i=>mine(x,i))}).filter(x=>ks.includes(x.k)||x.items.length).map(x=>ks.includes(x.k)?x:{...x,n:x.items.length});return [...own,...all]}}
{const tdCan0=tdCan;tdCan=function(){return tdCan0()||!!tvStaffKs()}}
/* keep your place in the to-do list (Dave 12/23): the list stays where you scrolled when it redraws,
   and when it opens again after you handle an item. Starts at the top only after 15 minutes away. */
const TDPOS={y:0,at:0};
document.addEventListener('scroll',e=>{const b=e.target;if(b&&b.id==='tdBox'){TDPOS.y=b.scrollTop;TDPOS.at=Date.now()}},true);
function tdPosBack(){const b=document.getElementById('tdBox');if(!b||!TDPOS.y||Date.now()-TDPOS.at>15*60000)return;
  const go=()=>{if(b.isConnected&&Math.abs(b.scrollTop-TDPOS.y)>2)b.scrollTop=TDPOS.y};go();requestAnimationFrame(go);setTimeout(go,120)}
{const _r=tdRedraw;tdRedraw=function(f){const b=document.getElementById('tdBox'),y=b?b.scrollTop:0;if(b&&y){TDPOS.y=y;TDPOS.at=Date.now()}_r.apply(this,arguments);tdPosBack()}}
{const _o=tdOpen;tdOpen=function(){_o.apply(this,arguments);tdPosBack()}}
