/* ===== Weekly follow-through (Dave 12/27/2026) =====
   Dave and Erik only. Was the list really worked? One week (Sun–Sat) at a time:
   - Managers: lines past 24 hours, average time to clear, things not done right, and a grade.
   - 1. Sat past 24 hours (from the to-do history).
   - 2. Cleared, but not really done (checked against the data behind it).
   - 3. Drivers heading for trouble (points plus red flags that week).
   - 4. Money leaking (units past ETC, idle rentals, fuel outside policy).
   Each item: Send back (an assigned task to that manager, 24 hours), It's fine (comes off, doesn't count),
   Override (Dave only: comes off, with a reason; counts against the manager unless unticked). Override all: Dave only.
   Decisions are saved in follow_review (the database allows an override only from the Director).
   A to-do line for Dave and Erik from Monday until the past week is all handled; red from Wednesday. */
const FT={off:0,rev:null,busy:false,pick:'',at:0,c:null};
/* Dave's Dismiss (12/30): a dismissed item 3 days old or less is a free pass here too; older ones stay and say they were dismissed */
const ftDzFree=r=>r.later_status==='dismissed'&&!(r.extra&&r.extra.dismiss&&r.extra.dismiss.counts);
const ftDir=()=>{if(typeof stfMe!=='function')return false;const r=stfMe();return !!(r&&r.full&&/director/i.test(r.title||''))};
const ftMgrOn=()=>/^(on|yes|true|1)$/i.test(String((S.cfg&&S.cfg['follow-through managers'])||'').trim());
const ftMeMgr=()=>{if(typeof stfMe!=='function')return null;const r=stfMe();return r&&r.role==='Manager'&&!r.full&&r.status!=='Gone'?r:null};
const ftCan=()=>isAdmin()||(ftMgrOn()&&!!ftMeMgr());
const ftGrades=()=>{let g={A:90,B:80,C:70};try{g=Object.assign(g,JSON.parse((S.cfg&&S.cfg['follow-through grade %'])||'{}'))}catch(e){}return g};
/* lines that aren't a manager's own work: data checks the system or Dave/Erik clear, and review lists */
const FT_NOGRADE=new Set(['pmis','pch','pchk','follow','rcskip']);
/* a count at the start of a line ("6 down 3+ days" → "14 down 3+ days") is the same line; unit numbers are not */
const ftNorm=k=>{const [a,b]=String(k||'').split('|');return a+'|'+String(b||'').replace(/^\d+(?=\s)/,'#')};
/* equipment work a manager logged (notes and repair updates), by day; their direct reports' work counts for them too */
function ftEqDays(m,unit){const ids=new Set([m.id,...((STF.rows||[]).filter(r=>r.boss===m.id).map(r=>r.id))]),lp=new Set();
  (STF.rows||[]).filter(r=>ids.has(r.id)).forEach(r=>(r.emails||[]).forEach(e=>lp.add(String(e).split('@')[0].toLowerCase())));
  const d=new Set();((typeof EQ!=='undefined'&&EQ.notes)||[]).forEach(n=>{if(lp.has(String(n.by||'').toLowerCase())&&(!unit||String(n.unit||'').toUpperCase()===unit)){const x=pd(n.date);if(x)d.add(x.toDateString())}});return d}
/* was the line worked every day it sat open? (a follow-up each day, past the first 24 hours) */
function ftWorked(days,f,end){if(!days.size)return false;const t=new Date(f.getTime()+864e5);t.setHours(0,0,0,0);const e=new Date(end);e.setHours(0,0,0,0);
  for(const x=new Date(t);x<=e;x.setDate(x.getDate()+1)){if(!days.has(x.toDateString()))return false}return true}
const ftDb=()=>typeof DBC!=='undefined'&&!!DBC&&typeof dbHit==='function';
/* the week: off 0 = the last full week (Sun–Sat), -1 the one before, +1 this week so far */
const FTW_C=new Map();function ftWeek(off){const ck=todayStr()+'|'+(off||0);let c=FTW_C.get(ck);if(!c){c=ftWeek0(off);FTW_C.set(ck,c)}return {...c,s:new Date(c.s),e:new Date(c.e)}}  /* speed */
function ftWeek0(off){const t=pd(todayStr()),s=new Date(t);s.setDate(s.getDate()-s.getDay()-7+7*(off||0));const e=new Date(s);e.setDate(e.getDate()+6);e.setHours(23,59,59);return {s,e,label:fd(s).replace(/\/\d{4}$/,'')+' – '+fd(e).replace(/\/\d{4}$/,''),key:fd(s)}}
const ftIn=(d,w)=>{const x=d instanceof Date?d.getTime():pdn(d);return !!x&&x>=+w.s&&x<=+w.e};
function ftWho(v){v=String(v||'').trim();if(!v)return '';if(v.includes('@'))return (typeof whoName==='function'&&whoName(v))||v.split('@')[0];
  const r=(typeof STF!=='undefined'&&STF.rows||[]).find(x=>(x.emails||[]).some(e=>String(e).split('@')[0].toLowerCase()===v.toLowerCase()));return r?r.name:v}
const ftFirst=n=>String(n||'').split(' ')[0];
function ftMgrOf(name){const p=person(name);if(!p)return '';const L=(typeof mgrOf==='function'&&mgrOf(name).list)||[];const o=typeof cocOwner==='function'?cocOwner(p.group):'';return o||L[0]||''}
const ftMgrs=()=>(typeof STF!=='undefined'&&STF.rows||[]).filter(r=>r.status!=='Gone'&&r.status!=='Open'&&r.role==='Manager'&&!r.full);
const FT_MEAN=/\b[a-z]{3,}\b/gi;
const ftVague=t=>{const w=(String(t||'').toLowerCase().match(FT_MEAN)||[]).filter(x=>!['the','and','was','for','his','her','driver','fault','missed','check','not','did','call'].includes(x));return w.length<2};

/* ---------- loading what the page reads ---------- */
async function ftLoadAll(){if(FT.busy)return;FT.busy=true;try{
  const jobs=[];if(typeof tvsLoad==='function')jobs.push(tvsLoad(true));if(typeof dmLoad==='function'&&typeof DM!=='undefined'&&!DM.dvir)jobs.push(dmLoad());
  if(typeof fuLoad==='function'&&typeof FUEL!=='undefined'&&!FUEL.rows)jobs.push(fuLoad());if(typeof cmLoad==='function'&&typeof CM!=='undefined'&&!CM.rows)jobs.push(cmLoad());
  if(typeof ciLoad==='function'&&typeof CI!=='undefined'&&!CI.rows)jobs.push(ciLoad());if(typeof eqLoad==='function'&&typeof EQ!=='undefined'&&!EQ.fleet)jobs.push(eqLoad());
  if(typeof thdTracker==='function'&&typeof T!=='undefined'&&!T.trk&&!T.trkErr)jobs.push(thdTracker().catch(()=>{}));if(typeof taLoad==='function'&&typeof TA!=='undefined'&&!TA.rows)jobs.push(taLoad());
  if(!S.archLoaded&&typeof loadArchive==='function')jobs.push(Promise.resolve(loadArchive()));
  jobs.push(ftRevLoad());await Promise.allSettled(jobs)}finally{FT.busy=false;FT.at=Date.now();FT.c=null;if(view.tab==='follow')render();if(typeof tdRedraw==='function'&&document.getElementById('tdBox'))tdRedraw()}}
async function ftRevLoad(){if(PREVIEW||!ftDb()){FT.rev=FT.rev||{};return}try{const {data,error}=await DBC.from('follow_review').select('*').limit(5000);if(error)throw error;const m={};(data||[]).forEach(r=>m[r.k]=r);FT.rev=m}catch(e){console.warn('follow review',e);FT.rev=FT.rev||{}}}

/* ---------- the items ---------- */
function ftItems(w){const out=[],today=pd(todayStr()),add=o=>out.push(o);
  /* 1. sat past 24 hours: to-do lines whose first day passed inside this week */
  const late=[],clr={};if(typeof TVS!=='undefined'&&TVS.rows)Object.values(TVS.rows).forEach(r=>{if(!r.first_seen)return;
    const [sect,b]=String(r.item_key||'').split('|');if(FT_NOGRADE.has(sect))return;if(ftDzFree(r))return;const p=person(b);
    const own=p?ftMgrOf(b):sect==='equip'?(typeof cocOwner==='function'?cocOwner('FDC'):''):'';
    const asg=r.assigned_to&&ftMgrs().some(m=>mgK(m.name)===mgK(r.assigned_to))&&mgK(r.assigned_to)!==mgK(own)?r.assigned_to:'';
    const f0=new Date(r.first_seen),cl=r.cleared_at?new Date(r.cleared_at):null,ha=asg&&r.assigned_at?new Date(r.assigned_at):null;
    /* one stretch per person: the owner until the hand-off, then whoever it was handed to */
    const parts=ha?[{who:own,f:f0,end:cl&&cl<ha?cl:ha,open:false,handed:true},...(cl&&cl<ha?[]:[{who:asg,f:ha,end:cl||new Date(),open:!cl}])]:[{who:asg||own,f:f0,end:cl||new Date(),open:!cl}];
    parts.forEach(pt=>{if(!pt.who)return;const due=new Date(pt.f.getTime()+864e5),hrs=(pt.end-pt.f)/36e5;
      if(due<=pt.end&&ftIn(due,w)&&!(r.later_status==='ok'&&r.later_until&&pd(r.later_until)>=due)){const sr=ftMgrs().find(x=>mgK(x.name)===mgK(pt.who));
        const wk=sect==='equip'&&sr&&ftWorked(ftEqDays(sr,ftUnitOf(b)),pt.f,pt.end);late.push({r,who:pt.who,sect,b,hrs,open:pt.open,handed:pt.handed&&asg,wk})}})});
  const seen={};late.sort((a,b)=>b.hrs-a.hrs);const late2=late.filter(x=>{const n=x.sect+'|'+String(x.b||'').replace(/^\d+(?=\s)/,'#')+'|'+mgK(x.who);if(seen[n])return false;seen[n]=1;return true});
  let sl0={};try{if(!FT.st&&typeof tdSectionsRaw==='function')FT.st=Object.fromEntries(tdSectionsRaw().map(x=>[x.k,x.t]))}catch(e){}sl0=FT.st||{};
  const sl={...sl0,att:'Attendance',ci:'Missed check-in',steps:'Write-up step',sci:'Scorecard review',equip:'Equipment',ppl:'People record',dvirmiss:'Missed DVIR',pe:'Premium early',peov:'Premium early',hire:'New hire',t191:'T-191',dupph:'Same phone',termrev:'Termination review',trn:'Training check',psetup:'New hire setup',onb:'New hire paperwork',sps:'Staff Attendance'};
  late2.forEach(x=>add({k:'late|'+x.r.item_key+'|'+w.key+(x.handed?'|h':''),sect:'late',who:x.who,what:(sl[x.sect]||x.sect)+(x.b?': '+x.b:''),sub:x.r.later_status==='dismissed'?'Dismissed by Dave after '+((x.r.extra.dismiss||{}).age||'')+' days':x.wk?'Followed up every day (doesn\'t count)':x.handed?'Handed to '+x.handed+' late':x.open?'Still open':'Cleared',age:x.hrs,why:'Sat '+(x.hrs>=48?Math.round(x.hrs/24)+' days':Math.round(x.hrs)+' hours')+(x.open?', still open':''),drv:person(x.b)?x.b:'',go:['todo'],wk:!!x.wk}));
  /* 2. cleared, but not really done */
  if(typeof ncList==='function'&&S.archLoaded)ncList('adm').filter(x=>ftIn(x.a.date,w)).forEach(x=>{const a=x.a;add({k:'note|'+a.date+'|'+a.name,sect:'fake',who:ftWho(a.by)||ftMgrOf(a.name),what:a.code+': '+a.name+' '+a.date,sub:a.note?'Note: '+String(a.note).slice(0,70):'No note',why:x.why==='blank'?'No note (attendance SOP)':x.why,drv:a.name,go:['att',a.date]})});
  if(typeof CI!=='undefined'&&CI.defs&&typeof EQ!=='undefined'&&EQ.fleet)CI.defs.filter(d=>d.status==='Fixed'&&d.closedBy&&d.closedBy!=='Loves tracker'&&ftIn(d.closedAt,w)).forEach(d=>{const f=EQ.fleet.find(x=>String(x.unit).toUpperCase()===String(d.unit).toUpperCase());const c=pd(d.closedAt);
    if(f&&eqDown(f.status)&&c&&Date.now()-c>864e5)add({k:'back|'+d.id,sect:'fake',who:ftWho(d.closedBy),what:'"It\'s back" on '+d.type+' '+d.unit,sub:'Marked fixed '+String(d.closedAt).split(',')[0],why:'Fleetio still says '+f.status,go:['equip']})});
  /* write-ups are done by Dave and Erik only, so they are not graded here */
  if(typeof CM!=='undefined'&&CM.rows)CM.rows.filter(c=>/driver/i.test(c.fault)&&ftIn(c.date,w)&&ftVague(c.why)).forEach(c=>add({k:'cim|'+c.id,sect:'fake',who:ftWho(c.by),what:'Missed check-in closed: '+c.name,sub:c.date+(c.step?' · '+c.step:''),why:'Driver\'s fault with no real reason written'+(c.why?' ("'+String(c.why).slice(0,40)+'")':''),drv:c.name,go:['checkin']}));
  if(typeof PE_TYPE!=='undefined')(S.issues||[]).filter(i=>i.type===PE_TYPE&&i.action&&i.action!==PE_PEND&&ftIn(i.date,w)&&String(i.note||'').replace(/went over:/i,'').trim().length<15).forEach(i=>add({k:'pe|'+i.row,sect:'fake',who:i.mgr||ftMgrOf(i.name),what:'Premium early '+String(i.action).toLowerCase()+': '+i.name,sub:i.date,why:'Decided with no RCA written',drv:i.name,go:['iss',i.row]}));
  if(typeof onbPaperOpen==='function')S.people.filter(p=>p.status==='Active'&&pd(p.hire)&&onbPaperOpen(p)).forEach(p=>{const due=onbDue(p);if(!due||!ftIn(due,w)||due>=today)return;const c=onbCount(p);
    add({k:'onb|'+p.name+'|'+p.hire,sect:'fake',who:ftMgrOf(p.name),what:'Hire paperwork late: '+p.name,sub:'Hired '+p.hire+' · due '+fd(due),why:c.paperLeft+' paperwork step'+(c.paperLeft===1?'':'s')+' not done: '+c.paperNames.slice(0,3).join(', '),drv:p.name,go:['pedit',p.name]})});
  /* 3. drivers heading for trouble */
  const W=typeof eqWork==='function'?(()=>{try{return eqWork(false)}catch(e){return null}})():null;
  S.people.filter(p=>p.status==='Active').forEach(p=>{const n=p.name,pts=pointsFor(n),nx=((S.lists&&S.lists.levels)||[]).find(l=>l.from>pts),away=nx?nx.from-pts:null,fl=[];
    const step=nx&&!/watch/i.test(nx.level||'');if(nx&&step&&away<=1)fl.push({t:pts+' points · '+nx.level+' at '+nx.from,red:1});
    const dv=typeof DM!=='undefined'&&DM.dvir?DM.dvir.filter(d=>ftIn(d.date,w)&&d.driver&&!/none missed/i.test(d.driver)&&typeof dmWho==='function'&&dmWho(d.driver,'')===n).length:0;if(dv)fl.push({t:'Missed DVIRs: '+dv,red:dv>=3});
    const lt=S.att.filter(a=>a.name===n&&a.code==='Late'&&ftIn(a.date,w)).length;if(lt>=2)fl.push({t:'Late '+lt+' times'});
    const co=S.att.filter(a=>a.name===n&&/call out|no call/i.test(a.code||'')&&!a.exc&&ftIn(a.date,w)).length;if(co)fl.push({t:co+' call out'+(co>1?'s':''),red:co>1});
    const pe=(S.issues||[]).filter(i=>i.name===n&&typeof PE_TYPE!=='undefined'&&i.type===PE_TYPE&&ftIn(i.date,w)).length;if(pe)fl.push({t:'Premium early ×'+pe});
    const fu=typeof fuFlags==='function'&&typeof FUEL!=='undefined'&&FUEL.rows?fuFlags().filter(f=>f.who===n&&ftIn(fuMdy(f.x.d),w)).length:0;if(fu)fl.push({t:'Fuel flags: '+fu,red:1});
    if(W&&W.out.some(o=>o.who===n))fl.push({t:'Took a down unit out',red:1});
    const red=fl.filter(f=>f.red).length,near=nx&&step&&away<=1;if((near&&fl.length>=2)||red>=2)add({k:'drv|'+n+'|'+w.key,sect:'drv',who:ftMgrOf(n),what:n,sub:[p.group,p.position].filter(Boolean).join(' · '),why:fl.map(f=>f.t).join(' · '),flags:fl,drv:n,go:['lookup',n],pts})});
  /* 4. money leaking (current state; shown on this week and the week in progress) */
  if(W&&FT.off>=0){const late=new Set(W.down.filter(r=>r.late&&r.days>=0).map(r=>String(r.u).toUpperCase()));
    if(late.size){const top=W.down.filter(r=>r.late).sort((a,b)=>b.days-a.days)[0];add({k:'mny|etc|'+w.key,sect:'money',who:typeof cocOwner==='function'?cocOwner('FDC'):'',what:late.size+' unit'+(late.size>1?'s':'')+' past their ETC or with none',sub:top?'Longest: '+top.label+', '+top.days+' days ('+top.who+')':'',why:'Down units cost a rental or a lost route every day',go:['equip']})}
    const idle=(W.recG||[]).find(g=>g.k==='idle');if(idle&&idle.items.length)add({k:'mny|idle|'+w.key,sect:'money',who:typeof cocOwner==='function'?cocOwner('FDC'):'',what:idle.items.length+' rental'+(idle.items.length>1?'s':'')+' nobody used',sub:idle.items.slice(0,3).map(x=>x.label).join(', '),why:'Rent is paid every day',go:['equip']})}
  if(typeof fuFlags==='function'&&typeof FUEL!=='undefined'&&FUEL.rows){const f=fuFlags().filter(x=>ftIn(fuMdy(x.x.d),w)&&['unl','off','shift','term'].includes(x.type));if(f.length)add({k:'mny|fuel|'+w.key,sect:'money',who:'',what:f.length+' fuel purchase'+(f.length>1?'s':'')+' outside policy',sub:[...new Set(f.map(x=>x.who))].slice(0,3).join(', '),why:'Unleaded, a day not worked, outside the shift, or after termination',go:['fuel']})}
  return out}
function ftData(){const w=ftWeek(FT.off),key=w.key+'|'+FT.off+'|'+FT.at+'|'+Object.keys(FT.rev||{}).length;if(FT.c&&FT.c.key===key)return FT.c;
  let items=[];try{items=ftItems(w)}catch(e){console.warn('follow items',e)}
  const rev=FT.rev||{};items.forEach(i=>{i.rv=rev[i.k]||null;i.open=!i.rv&&!i.wk;if(i.rv&&i.rv.task_id&&typeof TA!=='undefined'&&TA.rows){const t=TA.rows.find(x=>x.id===i.rv.task_id);i.fixed=!!(t&&/done|closed/i.test(t.status||''))}});
  const M=ftMgrs().map(m=>{const mine=items.filter(i=>mgK(i.who)===mgK(m.name)),late=mine.filter(i=>i.sect==='late'),bad=mine.filter(i=>i.sect==='fake'&&!(i.rv&&(i.rv.decision==='ok'||(i.rv.decision==='override'&&!i.rv.counts))));
    /* the manager's real lines this week: one per subject (a count that changes is the same line), worst time kept;
       skips data checks and review lists, and lines someone else marked OK */
    const ems=((m.emails)||[]).map(x=>String(x).toLowerCase()),G={},rev=FT.rev||{},eqd=ftEqDays(m);
    if(typeof TVS!=='undefined'&&TVS.rows)Object.values(TVS.rows).forEach(r=>{if(!r.first_seen)return;const [sc,b]=String(r.item_key).split('|');if(FT_NOGRADE.has(sc))return;if(ftDzFree(r))return;
      /* handed off (assigned on the to-do): the owner is graded up to the hand-off, the person it went to gets 24 hours from then */
      const own=person(b)?ftMgrOf(b):sc==='equip'?(typeof cocOwner==='function'?cocOwner('FDC'):''):'',asg=r.assigned_to&&r.assigned_at&&mgK(r.assigned_to)!==mgK(own)?r.assigned_to:'';
      const isOwn=mgK(own)===mgK(m.name),isAsg=asg&&mgK(asg)===mgK(m.name);if(!(isAsg||(isOwn&&(asg||!r.assigned_to))||(!asg&&r.assigned_to&&mgK(r.assigned_to)===mgK(m.name))))return;
      if(r.ok_by&&!ems.includes(String(r.ok_by).toLowerCase()))return;
      let f=new Date(r.first_seen),c=r.cleared_at?new Date(r.cleared_at):null;
      if(asg&&isOwn){const ha=new Date(r.assigned_at);if(!c||ha<c)c=ha}else if(isAsg)f=new Date(r.assigned_at);
      const due=new Date(f.getTime()+864e5);
      if(!(c?ftIn(c,w):(due<=w.e&&ftIn(due,w))))return;
      const lr=rev['late|'+r.item_key+'|'+w.key+(asg&&isOwn?'|h':'')];if(lr&&(lr.decision==='ok'||(lr.decision==='override'&&!lr.counts)))return;
      const end=c||new Date(Math.min(Date.now(),w.e.getTime())),h=(end-f)/36e5,k=ftNorm(r.item_key);
      /* out of their hands but being worked: an approved Later, or equipment followed up every day it sat open */
      const wk=h>24&&((r.later_status==='ok')||(sc==='equip'&&ftWorked(ftUnitOf(b)?ftEqDays(m,ftUnitOf(b)):eqd,f,end)));
      const prev=G[k];if(!prev)G[k]={h,open:!c,wk};else{prev.open=prev.open||!c;if(h>prev.h){prev.h=h;prev.wk=wk}}});
    const L=Object.values(G),wkN=L.filter(x=>x.wk).length,inT=L.filter(x=>x.wk||(!x.open&&x.h<=24)).length,hs=L.filter(x=>!x.open).map(x=>x.h);
    const avg=hs.length?Math.round(hs.reduce((a,b)=>a+b,0)/hs.length):null;
    const cnt=i=>!(i.rv&&(i.rv.decision==='ok'||(i.rv.decision==='override'&&!i.rv.counts)));
    const lateN=late.filter(i=>cnt(i)&&!i.wk).length,miss=lateN+bad.length,openLate=L.filter(x=>x.open&&!x.wk).length;
    const onTime=L.length?Math.round(100*inT/L.length):null;
    const tot=L.length+bad.length,score=tot?Math.round(100*inT/tot):null;
    const g=ftGrades();
    const grade=score==null?'—':score>=g.A?'A':score>=g.B?'B':score>=g.C?'C':'D';
    return {name:m.name,title:m.title||'',groups:(m.groups||[]).join(', '),late:lateN,bad:bad.length,miss,score,tot,avg,grade,cleared:hs.length,onTime,inT,openLate,lateDone:L.filter(x=>!x.open&&!x.wk&&x.h>24).length,wkN}});
  FT.c={key,w,items,M,open:items.filter(i=>i.open).length,done:items.filter(i=>!i.open).length};return FT.c}

/* ---------- the page ---------- */
function rFollow(){if(!ftCan())return '<h1>Follow-through</h1><p class="sub">Only Dave and Erik see this page.</p>';const adm=isAdmin(),mine=adm?null:ftMeMgr();if(mine)FT.pick=mine.name;
  if(!FT.at&&!FT.busy)setTimeout(ftLoadAll,0);
  const D=ftData(),w=D.w,dir=ftDir(),pick=FT.pick,keep=i=>!pick||mgK(i.who)===mgK(pick);
  const sec=s=>D.items.filter(i=>i.sect===s&&keep(i));
  const st=i=>!i.rv&&i.wk?'<span class="ft-done">Followed up every day · nothing to do</span>':i.rv?`<span class="ft-done">${i.rv.decision==='sent'?(i.fixed?'Sent back · fixed':'Sent back to '+esc(ftFirst(i.who)||'them')):i.rv.decision==='ok'?'OK’d':'Overridden'+(i.rv.counts?'':' · not counted')}${i.rv.reason?' · '+esc(i.rv.reason):''} · ${esc(ftFirst(i.rv.by_name||''))} <button type="button" class="lnk" data-ft="undo" data-k="${esc(i.k)}">Undo</button></span>`:'';
  const acts=i=>!adm?`<button type="button" class="btn ghost sm" data-ft="go" data-k="${esc(i.k)}">Open</button>`:i.open?`<div class="ft-acts"><button type="button" class="btn red sm" data-ft="send" data-k="${esc(i.k)}"${i.who?'':' disabled title="No manager on this one"'}>Send back</button><button type="button" class="btn ghost sm" data-ft="ok" data-k="${esc(i.k)}">It's fine</button>${dir?`<button type="button" class="btn ghost sm" data-ft="ovr" data-k="${esc(i.k)}">Override</button>`:''}<button type="button" class="btn ghost sm" data-ft="go" data-k="${esc(i.k)}">Open</button></div>`:st(i);
  const row=i=>`<tr class="${i.open?'':'ft-off'}"><td><b>${esc(i.what)}</b>${i.sub?`<div class="sm">${esc(i.sub)}</div>`:''}</td><td>${esc(i.who||'—')}</td><td class="${i.sect==='fake'?'ft-why':''}">${esc(i.why||'')}</td><td>${acts(i)}</td></tr>`;
  const tbl=(s,h3)=>{const L=sec(s);return L.length?`<div class="scroll"><table class="t ft-t"><thead><tr><th style="width:32%">${h3}</th><th style="width:13%">Manager</th><th style="width:27%">Why it's here</th><th style="width:28%">Do</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>`:'<p class="hm-ok" style="margin:0">Nothing here this week.</p>'};
  const ovAll=s=>adm&&dir&&sec(s).some(i=>i.open)?`<button type="button" class="btn ghost sm" data-ft="ovrall" data-s="${s}">Override all here</button>`:'';
  const head=(n,t,sub,s)=>`<div class="ft-h"><h2>${n}. ${t}</h2><span class="sub">${sub}</span><span style="flex:1"></span>${s?ovAll(s):''}</div>`;
  const gcls={A:'ok',B:'warn',C:'bad',D:'bad','—':''},G=ftGrades();
  const cards=D.M.filter(m=>adm||mgK(m.name)===mgK(pick)).map(m=>`<button type="button" class="ft-m ${mgK(pick)===mgK(m.name)?'on':''}" data-ft="pick" data-n="${esc(m.name)}"><span class="ft-mh"><b>${esc(m.name)}</b><span class="tag ${gcls[m.grade]}">${m.grade}</span></span><span class="sm">${esc(m.title)}${m.groups?' · '+esc(m.groups):''}</span>
    <span class="ft-ms"><span><b>${m.late}</b>past 24 hrs</span><span><b>${m.avg==null?'—':m.avg+'h'}</b>avg to clear</span><span><b class="${m.bad?'ft-red':''}">${m.bad}</b>not done right</span></span><span class="sm" style="margin-top:4px">${m.score==null?'No lines this week':m.score+'% · '+(m.inT-m.wkN)+' on time, '+(m.wkN?m.wkN+' worked and waiting, ':'')+''+m.lateDone+' late, '+m.openLate+' still open'+(m.bad?', '+m.bad+' not done right':'')}</span></button>`).join('');
  const L1=sec('late'),open1=L1.filter(i=>i.open).length;
  return `<div class="ft"><div class="ft-top"><div><div class="sub" style="margin:0">${adm?'Dave and Erik only':'Your week'}</div><h1>Follow-through</h1><p class="sub" style="margin:0">Was the list really worked? Week of ${esc(w.label)}${FT.off>0?' (so far)':''}</p></div>
    <div class="ft-wk"><button type="button" class="btn ghost" data-ft="wk" data-d="-1" aria-label="Week before">‹ Earlier</button><button type="button" class="btn ${FT.off===0?'dark':'ghost'}" data-ft="wk" data-d="0">Last week</button><button type="button" class="btn ${FT.off===1?'dark':'ghost'}" data-ft="wk" data-d="1">This week so far</button>${adm&&dir&&D.open?`<button type="button" class="btn ghost" data-ft="ovrall" data-s="">Override all</button>`:''}<button type="button" class="btn ghost" data-ft="reload">${FT.busy?'Loading…':'Refresh'}</button></div></div>
  <div class="ft-k"><div class="ft-kd"><span>To act on</span><b>${D.items.filter(i=>i.open&&keep(i)).length}</b><span>${D.items.filter(i=>!i.open&&keep(i)).length} handled</span></div><div class="ft-kc"><span>Past 24 hours</span><b>${sec('late').length}</b><span>${open1} to decide</span></div><div class="ft-kc"><span>Cleared, not really done</span><b class="ft-red">${sec('fake').length}</b><span>Send back or OK each</span></div><div class="ft-kc"><span>Drivers heading for trouble</span><b>${sec('drv').length}</b><span>Points plus red flags</span></div></div>
  <section class="card spad"><div class="ft-h"><h2>Managers</h2><span class="sub">Tap one to see only their items</span><span style="flex:1"></span>${pick&&adm?`<button type="button" class="btn ghost sm" data-ft="pick" data-n="">Show everyone</button>`:''}</div><div class="ft-ms4">${cards||'<p class="sub">No managers on Staff.</p>'}</div>
    <p class="sub" style="margin:8px 0 0">Grade = share of the week's lines cleared within 24 hours and done right (anything not done right counts as a miss): A = ${G.A}% or better, B = ${G.B}%, C = ${G.C}%, D below that. A manager with no lines gets no grade. “It’s fine” never counts; an override counts unless you untick it.${adm?` <button type="button" class="lnk" data-ft="toset">Change grades or manager view in Settings</button>`:''}</p></section>
  <section class="card spad">${head(1,'Sat past 24 hours','To-do lines whose 24 hours ran out this week, longest first','late')}${tbl('late','Line')}</section>
  <section class="card spad ft-redtop">${head(2,'Cleared, but not really done','The line went away, but the work behind it didn\'t happen','fake')}${tbl('fake','What was cleared')}</section>
  <section class="card spad">${head(3,'Drivers heading for trouble','Close to the next step, or more than one red flag this week','drv')}${tbl('drv','Driver')}</section>
  <section class="card spad">${head(4,'Money leaking','What costs money every day it sits','money')}${tbl('money','Item')}</section>
  <p class="sub">Built from the to-do history, Attendance notes, Driver Issues, check-ins, Repairs, Fleetio, the Loves tracker, Comdata and Samsara. ${FT.busy?'Still loading some of it…':''}</p></div>`}

/* ---------- decisions ---------- */
const ftItem=k=>((FT.c&&FT.c.items)||[]).find(i=>i.k===k);
async function ftSave(i,dec,reason,counts,task){const w=(FT.c||FT.cw).w,row={k:i.k,week:w.key,sect:i.sect,decision:dec,counts:dec==='ok'?false:counts!==false,reason:reason||null,task_id:task||null,who:i.who||null,what:i.what,by_name:whoName(me)||me};
  if(!PREVIEW&&ftDb()){const {error}=await DBC.from('follow_review').insert(row);if(error)throw error}
  (FT.rev=FT.rev||{})[i.k]={...row,at:new Date().toISOString()};if(FT.c)FT.cw=FT.c;FT.c=null;   /* 12/30: keep the week, so Override all can save the next item (it stopped after the first) */
  if(typeof logAdd==='function')logAdd([['Follow-through',i.what,dec==='sent'?'Sent back':dec==='ok'?"It's fine":'Override','',reason||'']])}
async function ftUndo(k){const r=(FT.rev||{})[k];if(!r)return;if(r.decision==='override'&&!ftDir())return toast('Only Dave can undo an override.');
  if(!PREVIEW&&ftDb()){const {error}=await DBC.from('follow_review').delete().eq('k',k);if(error)return toast('Not saved: '+error.message)}
  delete FT.rev[k];FT.c=null;render();toast('Back on the list'+(r.task_id?'. The task you sent stays on their list; cancel it there if needed.':'.'))}
async function ftSend(i,reason){const m=ftMgrs().find(x=>mgK(x.name)===mgK(i.who))||(STF.rows||[]).find(x=>mgK(x.name)===mgK(i.who));const ems=m?(m.emails||[]).map(e=>String(e).toLowerCase()):[];
  if(!ems.length)throw new Error((i.who||'That manager')+' has no sign-in on Staff');
  const due=new Date(Date.now()+864e5);const t={id:'T-'+Date.now().toString(36),at:taStamp(),by:taLo(me),to:ems,lbl:m.name,title:'Sent back: '+i.what,det:[i.why,reason?'Dave/Erik: '+reason:''].filter(Boolean).join(' · '),drv:i.drv||'',due:taStamp(due),urg:false,status:'Open',seen:'',dby:'',dat:'',rep:'',why:'',rpt:''};
  t.row=await taAppend(t);(TA.rows=TA.rows||[]).push(t);await ftSave(i,'sent',reason,true,t.id)}
function ftAsk(title,body,btn,cb,o){o=o||{};openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:520px"><h2>${esc(title)}</h2><p class="sub">${body}</p>
  <label class="sub" for="ftWhy">${o.need?'Reason (needed)':'Reason (optional)'}</label><input class="in" id="ftWhy" style="width:100%" placeholder="${esc(o.ph||'')}">
  ${o.counts?`<label class="cb" style="margin-top:8px"><input type="checkbox" id="ftCnt" checked> Still counts against ${esc(o.counts)}</label>`:''}
  <div class="err" id="ftErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" id="ftGo">${esc(btn)}</button></div></div></div>`);
  setTimeout(()=>{const g=document.getElementById('ftGo'),f=document.getElementById('ftWhy');let typed='';if(f){f.focus();f.addEventListener('input',()=>typed=f.value)}if(g)g.onclick=async ev=>{ev.stopPropagation();const fw=document.getElementById('ftWhy'),why=(((fw&&fw.value)||'')||typed).trim(),c=document.getElementById('ftCnt');if(o.need&&!why){document.getElementById('ftErr').textContent='Type a reason.';return}
    g.disabled=true;try{await cb(why,c?c.checked:true);closeDim();render()}catch(e){g.disabled=false;document.getElementById('ftErr').textContent='Not saved: '+(e.message||e)}}},30)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ft]');if(!b)return;e.preventDefault();const a=b.dataset.ft,i=b.dataset.k?ftItem(b.dataset.k):null;
  if(a==='wk'){const d=+b.dataset.d;FT.off=d===-1?Math.min(FT.off,0)-1:d;FT.c=null;render();return}
  if(a==='toset'){view.tab='settings';view.sg='rules';render();setTimeout(()=>{const el=document.getElementById('sFollow');if(el)el.scrollIntoView({block:'start'})},300);return}
  if(a==='grsave'){if(!isAdmin())return;const v=k=>Math.round(+((document.getElementById('ftg'+k)||{}).value));const A=v('A'),B=v('B'),C=v('C');const er=document.getElementById('ftgErr');
    if(![A,B,C].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||!(A>B&&B>C)){if(er)er.textContent='Use whole percents from 0 to 100, each one lower than the last (A > B > C).';return}
    setCfg('Follow-through grade %',JSON.stringify({A,B,C})).then(()=>{FT.c=null;render();toast('Grades saved. A '+A+'%+, B '+B+'%+, C '+C+'%+, D below.')}).catch(x=>toast('Not saved: '+x.message));return}
  if(a==='mgron'){if(!isAdmin())return;const on=!ftMgrOn();setCfg('Follow-through managers',on?'On':'Off').then(()=>{render();if(typeof navBuild==='function')navBuild();toast(on?'Managers now see their own week (no buttons, view only).':'Managers can no longer see the page.')}).catch(er=>toast('Not saved: '+er.message));return}
  if(a==='pick'){if(!isAdmin())return;FT.pick=b.dataset.n||'';render();return}
  if(a==='reload'){FT.at=0;ftLoadAll();render();return}
  if(a==='go'&&i&&!isAdmin()){const g=i.go||[];if(g[0]==='att'){view.tab='att';view.date=g[1];render()}else if(g[0]==='lookup'){view.tab='lookup';view.who=g[1];render()}else if(g[0]==='iss'){const it=S.issues.find(x=>x.row===g[1]);if(it)openDim(issueForm(it))}else if(g[0]==='todo'){if(typeof tdOpen==='function')tdOpen()}else{view.tab=g[0]==='fuel'?'home':g[0];render()}return}
  if(a==='undo'){ftUndo(b.dataset.k);return}
  if(!isAdmin())return;
  if(a==='send'&&i)ftAsk('Send back to '+(i.who||'the manager'),esc(i.what)+'<br>It goes on '+esc(ftFirst(i.who))+'\'s to-do as an assigned task, due in 24 hours.','Send back',why=>ftSend(i,why),{ph:'What needs fixing'});
  if(a==='ok'&&i){ftSave(i,'ok','',false).then(()=>{render();toast("OK'd. It won't count.")}).catch(er=>toast('Not saved: '+er.message))}
  if(a==='ovr'&&i){if(!ftDir())return toast('Only Dave can override.');ftAsk('Override',esc(i.what)+'<br>Comes off the list. You handle it.','Override',(why,cnt)=>ftSave(i,'override',why,cnt),{ph:'e.g. Talked to Mitchell, driver\'s kid was sick',counts:i.who?ftFirst(i.who):''})}
  if(a==='ovrall'){if(!ftDir())return toast('Only Dave can override.');const s=b.dataset.s,L=(FT.c.items||[]).filter(x=>x.open&&(!s||x.sect===s)&&(!FT.pick||mgK(x.who)===mgK(FT.pick)));if(!L.length)return;
    ftAsk('Override all '+L.length,`${L.length} open item${L.length>1?'s':''}${s?' in this section':' on this page'}${FT.pick?' for '+esc(FT.pick):''} come off the list with this reason.`,'Override '+L.length,async(why,cnt)=>{for(const x of L)await ftSave(x,'override',why,cnt)},{need:true,counts:'each manager'})}
  if(a==='go'&&i){const g=i.go||[];if(g[0]==='att'){view.tab='att';view.date=g[1];render()}else if(g[0]==='iss'){const it=S.issues.find(x=>x.row===g[1]);if(it)openDim(issueForm(it))}else if(g[0]==='pedit'&&typeof tdGo==='function'){tdGo(['pedit',g[1]])}
    else if(g[0]==='lookup'){view.tab='lookup';view.who=g[1];render()}else if(g[0]==='todo'){if(typeof tdOpen==='function')tdOpen()}else if(g[0]==='fuel'){view.tab='settings';view.sg='chk';render()}else{view.tab=g[0];render()}}});

/* ---------- to-do line for Dave and Erik, and a Home tile ---------- */
let FT_LW=null;function ftOpenLastWeek(){if(!isAdmin()||!FT.at)return null;if(FT_LW&&FT_LW.at===FT.at&&FT_LW.n===Object.keys(FT.rev||{}).length&&Date.now()-FT_LW.t<5000)return FT_LW.v;const v=ftOpenLastWeek0();FT_LW={at:FT.at,n:Object.keys(FT.rev||{}).length,t:Date.now(),v};return v}
function ftOpenLastWeek0(){if(!isAdmin()||!FT.at)return null;const o=FT.off;FT.off=0;FT.c=null;const D=ftData();FT.off=o;FT.c=null;return D}
{const _td=tdSections;window.tdSectionsRaw=()=>_td();tdSections=function(){const L=_td.apply(this,arguments);try{if(!isAdmin())return L;if(!FT.at&&!FT.busy){setTimeout(ftLoadAll,0);return L}
  const D=ftOpenLastWeek();if(!D||!D.open)return L;const day=new Date().getDay();
  L.push({k:'follow',t:'Weekly follow-through',n:1,bad:day>=3||day===0,go:['tab','follow','Open Follow-through'],note:'Clears when every item for last week is sent back, OK’d or overridden.',
    items:[{b:'Week of '+D.w.label,m:D.open+' to review: '+['late','fake','drv','money'].map(s=>{const n=D.items.filter(i=>i.open&&i.sect===s).length;return n?n+' '+({late:'past 24 hours',fake:'not really done',drv:'drivers',money:'money'})[s]:''}).filter(Boolean).join(', '),go:['tab','follow']}]})}catch(e){console.warn('follow todo',e)}return L}}
if(typeof TV_BTN!=='undefined')TV_BTN.follow='Review';if(typeof TV_AREA!=='undefined')TV_AREA.follow='adm';
{const _a=typeof hmAdmin==='function'?hmAdmin:null;if(_a)hmAdmin=function(){const h=_a.apply(this,arguments);let s='';try{const D=ftOpenLastWeek();if(D&&D.open)s=`<section class="hm-card"><div class="hm-h"><h2>Weekly follow-through</h2><span class="sub">week of ${esc(D.w.label)}</span></div><p style="margin:0"><b>${D.open}</b> to review · <button type="button" class="lnk" data-ft="home">Open Follow-through</button></p></section>`}catch(e){}
  if(!s)return h;const i=h.lastIndexOf('</div>');return i>0?h.slice(0,i)+s+h.slice(i):h+s}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ft="home"]');if(!b)return;e.preventDefault();view.tab='follow';render();scrollTo(0,0)},true);

/* Settings › Rules: follow-through grades and manager view (Dave and Erik) */
{const _od=typeof odCard==='function'?odCard:null;if(_od)odCard=function(){const h=_od.apply(this,arguments);if(!isAdmin())return h;const g=ftGrades(),n=k=>`<label class="sub" style="display:flex;flex-direction:column;gap:2px">${k} at least (%)<input class="in" type="number" min="0" max="100" step="1" id="ftg${k}" value="${g[k]}" style="width:90px"></label>`;
  return h+`<div class="card spad" id="sFollow"><h2 class="sh">Follow-through grades</h2><p class="sub" style="margin:0 0 10px">A manager's grade is the share of the week's to-do lines they cleared within 24 hours and did right. Anything sent back as not done right counts as a miss. "It's fine" never counts; an override counts unless it's unticked. Below C is a D.</p>
  <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">${n('A')}${n('B')}${n('C')}<button type="button" class="btn dark" data-ft="grsave">Save grades</button></div><div class="err" id="ftgErr"></div>
  <p style="margin:14px 0 0"><b>Managers see their own week:</b> ${ftMgrOn()?'On':'Off'} <button type="button" class="btn ghost sm" data-ft="mgron">${ftMgrOn()?'Turn off':'Turn on'}</button></p><p class="sub" style="margin:4px 0 0">When on, each manager sees only their own items and grade, with no buttons. Send back, It's fine and Override stay with Dave and Erik.</p></div>`}}

const ftUnitOf=b=>{const m=String(b||'').match(/^[A-Za-z ]*?\b([A-Z0-9][A-Z0-9-]{2,})\s*:/);return m?m[1].toUpperCase():''};
