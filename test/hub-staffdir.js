/* ===== Staff record: one place for every manager, clerk and hub admin (#1, Dave 12/23/2026) =====
   Settings › People & access edits one record per PERSON (not per email): name, role, title, groups, sign-in Gmails,
   work email, pages, assign tasks, on Staff Attendance, active / gone. Everything else reads from it:
   - sign-in list (database app_users follows the record by itself), hub admins = "Full access"
   - the old Settings rows (Manager names, Page access, Work emails, Managers by group, Admin emails, the "640 managers" email group)
     are written FROM this record on every save, so the Google scripts and the backup see the same thing. Nobody edits them by hand anymore.
   - manager pickers (steps, Driver Issues): Managers and Full access only. Clerks can't be picked.
   Rules from Dave 12/23: clerks/admins are never picked as a driver's manager; "Make manager" turns a clerk into a manager (new title). */
const STF={rows:null,at:0,busy:null,sel:'',ed:null,msg:'',saving:false};
const STF_ROLES=[['Manager','Manager'],['Clerk','Clerk / admin'],['Full access','Full access (Dave, Erik)']];
const stfLo=s=>String(s||'').trim().toLowerCase();
function stfActive(){return (STF.rows||[]).filter(r=>r.status!=='Gone')}
function stfOfEmail(em){em=stfLo(em);return (STF.rows||[]).find(r=>(r.emails||[]).some(e=>stfLo(e)===em))||null}
function stfOfName(n){const k=mgK(n);return (STF.rows||[]).find(r=>mgK(r.name)===k)||null}
/* people who can be a driver's manager on an issue or a step */
function stfManagers(){return stfActive().filter(r=>r.role==='Manager'||r.full).map(r=>r.name)}
async function stfLoad(force){if(PREVIEW||typeof DBC==='undefined')return;if(!force&&STF.rows&&Date.now()-STF.at<60000)return;if(STF.busy)return STF.busy;
  STF.busy=(async()=>{try{const {data,error}=await DBC.rpc('hub_staff_dir');if(!error&&Array.isArray(data)&&data.length){STF.rows=data;STF.fallback=false;STF.denied=false;STF.at=Date.now();stfApply()}else if(!error&&Array.isArray(data)&&!data.length&&me&&!Object.keys(S.cfg||{}).length)STF.denied=true   /* not on the list: the database gave no Staff and no Settings */}catch(e){console.warn('staff',e)}finally{STF.busy=null}})();return STF.busy}
/* what the rest of the hub reads, worked out from the Staff records */
function stfDerived(){const A=stfActive(),names={},pages={},work={},groups={},adm=[];
  A.forEach(r=>{const pg=[...(r.pages||[]).filter(k=>!['mgr','asg'].includes(k)),...(r.role==='Manager'?['mgr']:[]),...(r.assign?['asg']:[])];
    (r.emails||[]).forEach(e=>{e=stfLo(e);if(!e)return;names[e]=r.name;pages[e]=r.full?pg.filter(k=>k==='thd'):pg;if(r.work)work[e]=r.work;if(r.full)adm.push(e)});
    if(r.role==='Manager')(r.groups||[]).forEach(g=>(groups[g]=groups[g]||[]).push(r.name))});
  let G=[];try{G=JSON.parse((S.cfg&&S.cfg['email groups'])||'[]')}catch(e){}const g=G.find(x=>stfLo(x.name)==='640 managers');
  if(g)g.people=A.filter(r=>r.role==='Manager'&&r.work).map(r=>({n:r.name,e:r.work,r:r.title||''}));
  return {'manager names':JSON.stringify(names),'page access':JSON.stringify(pages),'work emails':JSON.stringify(work),'managers by group':JSON.stringify(groups),'admin emails':adm.join(', '),'email groups':JSON.stringify(G)}}
function stfApply(){if(!STF.rows||!S.cfg)return;{const r=STF.fallback?null:stfOfEmail(me);STF.denied=!!(r&&(r.status==='Gone'||(r.accessUntil&&r.accessUntil<stfIso())))}Object.assign(S.cfg,stfDerived());if(S.lists)S.lists.managers=stfManagers();
  /* chain of command for Later approvals and Sitting too long: Director, then Sr. Manager */
  const top=stfActive().find(r=>r.full&&/director/i.test(r.title||'')),sr=stfActive().find(r=>r.full&&r!==top);
  if(top)TV_TOP=mgK(top.name);if(sr)TV_SR=mgK(sr.name)}
/* the old Settings rows, written from the records so scripts and the backup match (one write per row that changed) */
async function stfWriteDerived(){const D=stfDerived(),key={'manager names':'Manager names','page access':'Page access','work emails':'Work emails','managers by group':'Managers by group','admin emails':'Admin emails','email groups':'Email groups'};
  let rows=[];try{[rows]=await batchGet(['Settings!A2:B'])}catch(e){}const cur={};(rows||[]).forEach(r=>{cur[stfLo(r[0])]=String(r[1]||'')});
  for(const [k,v] of Object.entries(D))if(cur[k]!==v)await setCfg(key[k],v)}
/* every reload re-applies the records (Settings is re-read each time) */
{const _la=loadAll;loadAll=async function(...a){const r=await _la.apply(this,a);try{await stfLoad();stfApply()}catch(e){}return r}}
/* a person with two sign-ins gets a task on both */
{const _tr=typeof taResolve==='function'?taResolve:null;if(_tr)taResolve=function(keys){const out=new Set(_tr(keys));[...out].forEach(em=>{const r=stfOfEmail(em);if(r)(r.emails||[]).forEach(e=>out.add(stfLo(e)))});return [...out]}}
/* one line per person in pickers, not one per email */
{const _tp=typeof taPeople==='function'?taPeople:null;if(_tp)taPeople=function(){if(!STF.rows)return _tp();return stfActive().filter(r=>(r.emails||[]).length).map(r=>({em:stfLo(r.emails[0]),n:r.name})).sort((a,b)=>a.n.localeCompare(b.n))}}

/* ---------- what the signed-in person may do (12/23: the database checks the same rules) ---------- */
const stfIso=(d)=>(d||new Date()).toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
const stfMd=iso=>{const m=String(iso||'').match(/^(\d{4})-(\d\d)-(\d\d)/);return m?(+m[2])+'/'+(+m[3])+'/'+m[1]:''};
function stfMe(){return STF.rows&&!STF.fallback?stfOfEmail(me):null}
/* a manager set to approve while Dave and Erik are out (until a date) */
function stfApprover(){const r=stfMe();return !!(r&&!r.full&&r.approverUntil&&r.approverUntil>=stfIso())}
function isApprover(){return isAdmin()||stfApprover()}
function stfViewOnly(k){const r=stfMe();return !!(r&&!r.full&&(r.view||[]).includes(k))}
/* which pages may change each table (the same lists the database uses) */
const STF_R=['att','people','lookup','issues','points','pay'],STF_ALL=[...STF_R,'checkin','routes','plan','equip'];
const STF_TBL_EDIT={people:STF_R,incoming:STF_R,applicants:STF_R,nightly_check:STF_R,attendance:[...STF_R,'checkin'],approvals:[...STF_R,'checkin'],driver_issues:[...STF_R,'checkin'],
  checkins:STF_ALL,checkin_misses:STF_ALL,defects:STF_ALL,equipment_notes:STF_ALL,trailers:STF_ALL,route_changes:STF_ALL,thd_notes:['thd'],thd_store:['thd'],thd_heads:['thd'],staff:[],staff_attendance:[],staff_issues:[]};
function stfCanEditTbl(t){if(PREVIEW||isAdmin())return true;const r=stfMe();if(!r)return true;const need=STF_TBL_EDIT[t];if(!need)return true;const ed=(r.pages||[]).filter(k=>!(r.view||[]).includes(k));return need.some(k=>ed.includes(k))}
function stfNoEdit(tab){return 'You can look at '+(tab||'this')+' but not change it. Ask Dave or Erik if you need to.'}
/* hub admins come from the Staff records (Full access); the old Settings row is only the fallback before they load */
{const _adm=admins;admins=function(){if(STF.rows&&!STF.fallback){const l=stfActive().filter(r=>r.full).flatMap(r=>(r.emails||[]).map(stfLo));if(l.length)return l}return _adm()}}
/* hub access changes go to History (database), not the Google sheet's Change Log */
{const _la=logAccess;logAccess=function(em,was,now){if(typeof DBC!=='undefined'&&!PREVIEW){DBC.rpc('hub_log',{p_rows:[{tab:'Hub access',rec:em,field:'Access',was:was||'',now:now||''}]}).then(({error})=>{if(error)_la(em,was,now)});return}return _la(em,was,now)}}
/* a sign-in that isn't on the list, has left, or whose access ended sees one message and nothing else */
function stfDeniedPage(){const r=stfOfEmail(me),why=r&&r.accessUntil&&r.accessUntil<stfIso()?'Your hub access ended on '+stfMd(r.accessUntil)+'.':r&&r.status==='Gone'?'This sign-in no longer has hub access.':'This sign-in ('+esc(String(me||''))+') isn\'t on the hub\'s list.';
  return `<div class="card spad" style="max-width:560px;margin:40px auto"><h2 class="sh">No access</h2><p>${why}</p><p class="sub">Ask Dave or Erik if you need it back.</p></div>`}
{const _rt=renderTabs;renderTabs=function(...a){if(STF.denied&&!PREVIEW){const tb=document.getElementById('tabs');if(tb)tb.innerHTML='';return}return _rt.apply(this,a)}}
/* the protected Settings rows: only Dave and Erik (the database refuses anyone else too) */
const STF_PROT=['page access','admin emails','manager names','work emails','managers by group','email groups','driver manager exceptions','thd call page','scorecards own drivers only'];
{const _sc=setCfg;setCfg=async function(k,v,...a){if(!PREVIEW&&!isAdmin()&&STF_PROT.includes(String(k||'').trim().toLowerCase()))throw new Error('Only Dave or Erik can change "'+k+'".');return _sc.call(this,k,v,...a)}}
/* view-only pages say so at the top */
{const _r=render;render=function(...a){if(STF.denied&&!PREVIEW){const app=document.getElementById('app'),tb=document.getElementById('tabs');if(tb)tb.innerHTML='';if(app)app.innerHTML=stfDeniedPage();return}const out=_r.apply(this,a);try{if(stfViewOnly(view.tab)){const app=document.getElementById('app');if(app&&!app.querySelector('.stfvo'))app.insertAdjacentHTML('afterbegin','<div class="note stfvo" style="margin:0 0 10px;border-left:5px solid var(--gold)"><b>View only.</b> You can look at this page but not change it. Ask Dave or Erik if you need to.</div>')}}catch(e){}return out}}
/* approvals from a stand-in approver close the pop-up when done */
{const _d=decideAppr;decideAppr=async function(...a){const r=await _d.apply(this,a);if(document.getElementById('apprDim'))closeDim();return r}}
function stfApprPop(){openDim(`<div class="dim" id="apprDim" data-act="closeDim"><div class="drawer" data-stop style="max-width:860px">${apprCard()||'<h2>Approvals</h2><p class="sub">Nothing waiting.</p>'}<p class="sub">You're approving for Dave and Erik until ${esc(stfMd((stfMe()||{}).approverUntil))}. Your own requests still go to them.</p><div class="actions"><button class="btn red" data-act="closeDim">Close</button></div></div></div>`)}
/* to-do: approvals for a stand-in approver; for Dave and Erik, people who left and still have outside access, and access that's ending */
const STF_OUT=[['sheet','640 – Operations Google Sheet'],['loves','Loves repair tracker'],['fleetio','Fleetio'],['samsara','Samsara'],['policy','Policy folder (Drive)'],['lists','Outlook email lists'],['rp','Route Planner / THD logins']];
{const _ts=tdSections;tdSections=function(){const L=_ts();try{
  if(!isAdmin()&&stfApprover()&&!L.some(x=>x.k==='appr')){const ap=(S.appr||[]).filter(x=>x.status==='Pending'&&String(x.by||'').toLowerCase()!==String(me||'').toLowerCase());
    if(ap.length)L.unshift({k:'appr',t:'Approvals (standing in)',n:ap.length,bad:true,go:['apprpop','','Open approvals'],items:ap.map(x=>({b:x.type==='rename'?x.from.name:x.type==='step'||x.type==='nostart'?(x.to||{}).name:String(x.key).split('|').slice(1).join('|'),m:x.type+' · by '+String(x.by).split('@')[0],go:['apprpop']}))})}
  if(isAdmin()&&STF.rows&&!STF.fallback){const out=[],end=[],t=stfIso(),soon=stfIso(new Date(Date.now()+3*864e5));
    (STF.rows||[]).forEach(r=>{const left=STF_OUT.filter(([k])=>r.outside&&r.outside[k]===true).map(x=>x[1]);
      if(r.status==='Gone'&&left.length)out.push({b:r.name,m:'Left; still on: '+left.join(', '),go:['stfrec',r.id]});
      if(r.status!=='Gone'&&r.accessUntil&&r.accessUntil<=soon)end.push({b:r.name,m:r.accessUntil<t?'Access ended '+stfMd(r.accessUntil)+': mark them Gone (hands off their work) or set a new date':'Access ends '+stfMd(r.accessUntil),go:['stfrec',r.id]})});
    if(out.length)L.push({k:'stfout',t:'Take away access outside the hub',n:out.length,bad:true,go:['tab','settings','Open People & access'],items:out});
    if(end.length)L.push({k:'stfend',t:'Access ending',n:end.length,bad:end.some(x=>/ended/.test(x.m)),go:['tab','settings','Open People & access'],items:end})}}catch(e){console.warn('staff to-do',e)}return L}}
{const _g=tdGo;tdGo=function(g){const [k,v]=g||[];if(k==='apprpop'){closeDim();stfApprPop();return}if(k==='stfrec'){closeDim();view.tab='settings';view.sg='access';STF.sel=v;STF.ed=null;STF.msg='';render();scrollTo(0,0);return}return _g(g)}}

/* ---------- Settings › People & access ---------- */
/* no database answer (preview, or an error): build the records once from the old Settings rows so the page still works */
function stfFromCfg(){let N={},P={},W={},G={};try{N=JSON.parse(S.cfg['manager names']||'{}');P=JSON.parse(S.cfg['page access']||'{}');W=JSON.parse(S.cfg['work emails']||'{}');G=JSON.parse(S.cfg['managers by group']||'{}')}catch(e){}
  const adm=typeof admins==='function'?admins():[],by={};[...Object.keys(N),...Object.keys(P),...adm].forEach(e=>{e=stfLo(e);const n=String(N[e]||e.split('@')[0]).replace(/\s*\(.*\)$/,'');const r=by[n]=by[n]||{id:'cfg:'+n,name:n,role:'Clerk',title:'',status:'Active',groups:[],emails:[],work:'',pages:[],view:[],full:false,assign:false,staffAtt:true,outside:{}};
    if(!r.emails.includes(e))r.emails.push(e);if(W[e])r.work=W[e];(P[e]||[]).forEach(k=>{if(!r.pages.includes(k))r.pages.push(k)});if(adm.includes(e)){r.full=true;r.role='Full access'}});
  Object.entries(G).forEach(([g,L])=>L.forEach(n=>{const r=by[n];if(r){if(!r.full)r.role='Manager';if(!r.groups.includes(g))r.groups.push(g)}}));return Object.values(by)}
function stfSheetOf(r){if(!ACC.list)return null;const ems=(r.emails||[]).map(stfLo);return ACC.list.filter(x=>ems.includes(stfLo(x.emailAddress)))}
function peopleCard(){if(!STF.rows&&!STF.tried){STF.tried=1;stfLoad(true).then(()=>{if(view.tab==='settings')render()});return '<div class="card spad"><h2 class="sh">People &amp; access</h2><p class="sub">Loading staff…</p></div>'}
  if(!STF.rows){STF.rows=stfFromCfg();STF.fallback=true}
  /* who is on the Google Sheet (needs the one-time "manage access" permission) */
  if(!ACC.state&&!PREVIEW){let had='';try{had=localStorage.getItem('hubAcc')||''}catch(e){}if(had)setTimeout(loadAccess,0);else ACC.state='need'}
  const t=stfIso(),L=(STF.rows||[]).slice().sort((a,b)=>(a.status==='Gone')-(b.status==='Gone')||(b.full-a.full)||(a.role===b.role?0:a.role==='Manager'?-1:b.role==='Manager'?1:0)||a.name.localeCompare(b.name));
  const flags=r=>{const f=[];if(!(r.emails||[]).length)f.push('no sign-in');if(r.status!=='Gone'&&r.accessUntil)f.push(r.accessUntil<t?'access ended '+stfMd(r.accessUntil):'until '+stfMd(r.accessUntil));if(r.approverUntil&&r.approverUntil>=t)f.push('approving until '+stfMd(r.approverUntil));
    if(r.status==='Gone'){const left=STF_OUT.filter(([k])=>r.outside&&r.outside[k]===true).map(x=>x[1]);if(left.length)f.push('still on '+left.length+' outside system'+(left.length>1?'s':''))}if((r.view||[]).length)f.push((r.view||[]).length+' view-only');return f};
  const row=r=>{const f=flags(r);return `<button type="button" class="axr ${STF.sel===r.id?'sel':''}" data-stfsel="${esc(r.id)}"><span><b>${esc(r.name)}</b><span class="sm">${esc([r.title,(r.groups||[]).join(', ')].filter(Boolean).join(' · '))}${f.length?' · <span style="color:var(--red)">'+esc(f.join(' · '))+'</span>':''}</span></span><span class="axt ${r.status==='Gone'||r.status==='Open'?'':r.full?'rd':''}">${esc(r.status==='Gone'?'Gone':r.status==='Open'?'Open seat':STF_ROLES.find(x=>x[0]===r.role)?.[1]||r.role||'')}</span></button>`};
  return `<div class="card spad" style="${STF.sel?'margin-right:430px':''}"><div class="axbar" style="margin:0"><h2 class="sh" style="margin:0;flex:1">People &amp; access <span style="font-size:13px;color:#777;font-weight:400">(${stfActive().length})</span></h2><button class="btn red sm" data-stfsel="__new">+ Add a person</button></div>
  ${STF.fallback?'<p class="sub" style="margin:4px 0;color:var(--red)">Couldn\'t load the Staff records from the database; showing the old lists. Saving is off until it loads.</p>':''}<p class="sub" style="margin:4px 0 8px">The one place to add, change or remove a manager, clerk or admin. The database checks these same rights, so a page that's off here can't be read another way.</p>
  ${ACC.state==='need'?'<p class="sub" style="margin:0 0 8px">To see and change who\'s on the Google Sheet from here: <button class="btn ghost sm" data-act="accGrant">Allow managing access</button> (one time, you and Erik).</p>':''}
  <div class="axlist">${L.map(row).join('')}</div></div>${STF.sel?stfPanel():''}`}
function stfGroupsAll(){const s=new Set([...((S.lists&&S.lists.group)||[]),'FDC','DFS','ProHub']);stfActive().forEach(r=>(r.groups||[]).forEach(g=>s.add(g)));return [...s].filter(Boolean)}
/* pages that come along with another page (they aren't ticked on their own) */
const STF_WITH=[['Home','att','Attendance'],['Repairs','checkin|equip','Check-in or Equipment'],['Scorecards','people|lookup','People or Driver Lookup'],['Forms','people|lookup','People or Driver Lookup'],['To-do','*','any page (their own lines only)'],['My scorecard','*','everyone signed in']];
function stfGets(E){if(E.role==='Full access')return ['Every page, Settings, Policies, Staff and the full To-do'+(E.pages.has('thd')?'':' (THD FDC Call only if ticked)')];
  const on=[...E.pages].filter(k=>k!=='mail').map(k=>pgLabel(k)+(E.view.has(k)?' (view only)':'')),extra=STF_WITH.filter(([,need])=>need==='*'?E.pages.size:need.split('|').some(k=>E.pages.has(k))).map(x=>x[0]);return [...on,...extra]}
/* their open work, so it can be handed to someone when they leave */
function stfWork(r){if(!r)return {tasks:[],issues:[],exc:0,groups:[]};const ems=(r.emails||[]).map(stfLo),nk=mgK(r.name);
  const tasks=(TA.rows||[]).filter(t=>t.status==='Open'&&(t.to||[]).some(e=>ems.includes(e)));
  const issues=(S.issues||[]).filter(i=>mgK(i.mgr)===nk&&!i.closed&&!/^closed/i.test(i.open||''));
  let exc=0;try{Object.values(mgExc()).forEach(l=>{if(l.some(n=>mgK(n)===nk))exc++})}catch(e){}
  return {tasks,issues,exc,groups:r.role==='Manager'?(r.groups||[]):[]}}
function stfPanel(){const isNew=STF.sel==='__new',r=isNew?null:(STF.rows||[]).find(x=>x.id===STF.sel);if(!isNew&&!r)return '';
  if(!STF.ed||STF.ed.id!==STF.sel)STF.ed={id:STF.sel,name:r?r.name:'',role:r?r.role||'Clerk':'Clerk',title:r?r.title||'':'',status:r?r.status||'Active':'Active',groups:new Set(r?r.groups||[]:[]),
    emails:(r?r.emails||[]:[]).join('\n'),work:r?r.work||'':'',pages:new Set(r?(r.pages||[]).filter(k=>!['mgr','asg'].includes(k)):['checkin']),view:new Set(r?r.view||[]:[]),assign:r?!!r.assign:false,att:r?r.staffAtt!==false:true,
    approver:r&&r.approverUntil||'',until:r&&r.accessUntil||'',own:r&&r.ownOnly!=null?(r.ownOnly?'yes':'no'):'',outside:{...(r&&r.outside||{})},hand:'',handGroups:true,
    boss:r?r.boss||'':(STF.preBoss||''),jobs:new Set(r?r.jobs||[]:[]),seat:!!(r&&r.status==='Open'),seatName:r&&r.status==='Open'?r.name:'',leaveSeat:true,giveSeat:''};
  if(STF.preBoss&&isNew)STF.preBoss='';
  const E=STF.ed,full=E.role==='Full access',mgr=E.role==='Manager',t=stfIso(),leaving=r&&r.status!=='Gone'&&r.status!=='Open'&&E.status==='Gone';
  const cb=(k,l,on,dis)=>`<label class="axcb"><input type="checkbox" data-stfpg="${k}" ${on?'checked':''} ${dis?'disabled':''}> ${esc(l)}</label>`;
  const pg=k=>`<div style="display:flex;align-items:center;gap:10px">${cb(k,pgLabel(k),E.pages.has(k))}<label class="sm" style="margin-left:auto;white-space:nowrap;${E.pages.has(k)?'':'opacity:.4'}"><input type="checkbox" data-stfvw="${k}" ${E.view.has(k)?'checked':''} ${E.pages.has(k)?'':'disabled'}> view only</label></div>`;
  const W=leaving?stfWork(r):null,hasWork=W&&(W.tasks.length||W.issues.length||W.exc||W.groups.length);
  const sheet=r?stfSheetOf(r):null,live=typeof DB_LIVE!=='undefined'&&DB_LIVE;
  const gDef=STF_ROLES;
  return `<div class="axpanel" role="dialog" aria-label="Staff record"><div class="axbar" style="margin:0"><span class="sm" style="flex:1">${isNew?'New person':esc(E.role)}</span>${!isNew&&r&&r.status!=='Open'?`<button class="btn ghost sm" data-stf="forms" data-k="${esc(r.name)}">Forms</button>`:''}<button class="btn ghost sm" data-stfsel="">Close</button></div>
  ${E.seat?`<div class="note" style="margin:6px 0 0;border-left:5px solid var(--gold)"><b>Open seat.</b> Its lines go to ${esc(((typeof cocUp==='function'&&cocUp(r))||{}).name||'the person above')} until it's filled. Type the new person's name and sign-in to fill it, or give it to someone already here.</div>`:''}
  <label class="axlab" for="stfName">${E.seat?'Who fills this seat (new person)':'Name'}</label><input class="in" id="stfName" value="${esc(E.seat&&E.name===E.seatName?'':E.name)}" placeholder="First Last" style="width:100%">
  <div class="axlab">Role</div>${gDef.map(([k,l])=>`<label class="axcb"><input type="radio" name="stfRole" value="${k}" ${E.role===k?'checked':''}> ${esc(l)}</label>`).join('')}
  ${E.role==='Clerk'&&!isNew?`<button class="btn ghost sm" data-stfdo="mkmgr" style="margin-top:4px">Make manager</button>`:''}
  <p class="sub" style="margin:4px 0 0">Only managers (and you and Erik) can be picked as a driver's manager on a Driver Issue or write-up step. Settings, Policies, Staff and the full To-do are Full access only.</p>
  <label class="axlab" for="stfTitle">Title</label><input class="in" id="stfTitle" value="${esc(E.title)}" placeholder="Driver Supervisor" style="width:100%">
  ${mgr?`<div class="axlab">Manages</div>${stfGroupsAll().map(g=>`<label class="axcb"><input type="checkbox" data-stfgrp="${esc(g)}" ${E.groups.has(g)?'checked':''}> ${esc(g)}</label>`).join('')}<p class="sub" style="margin:2px 0 0">Their drivers, to-do lines and scorecard list come from these groups. A driver who reports to someone else is set under Managers › Exceptions.</p>`:''}
  ${stfCocBox(E,r,isNew)}
  <label class="axlab" for="stfEmails">Sign-in Gmail${full?'s':'(s)'}</label><textarea class="in" id="stfEmails" rows="2" style="width:100%" placeholder="name@gmail.com, one per line">${esc(E.emails)}</textarea>
  <p class="sub" style="margin:2px 0 0">Each one can sign in to the hub as this person. Take one off and it loses access (and comes off the Google Sheet).</p>
  ${sheet?`<p class="sub" style="margin:2px 0 0">On the Google Sheet: ${sheet.length?esc(sheet.map(x=>x.emailAddress+' ('+(x.role==='writer'?'can edit':x.role)+')').join(', ')):'no'}</p>`:''}
  <label class="axlab" for="stfWork">Work email (Estes)</label><input class="in" id="stfWork" value="${esc(E.work)}" placeholder="First.Last@estes-express.com" style="width:100%">
  ${full?`<div class="axlab">Pages</div><p class="sub" style="margin:0 0 4px">Full access sees every page. THD FDC Call is the one page that's optional.</p>${cb('thd','THD FDC Call',E.pages.has('thd'))}`:`<div class="axlab">Pages</div><p class="sub" style="margin:0 0 4px">"View only" lets them see the page without changing anything on it.</p>${ACC_GROUPS.map(([g,ks])=>`<div class="axgh">${esc(g)}</div>${ks.map(pg).join('')}`).join('')}
  <div class="axlab">Extras</div>${cb('mail','Email button in the top bar',E.pages.has('mail'))}<label class="axcb"><input type="checkbox" id="stfAsg" ${E.assign?'checked':''}> Can assign tasks to others</label>
  <label class="axlab" for="stfOwn">Drivers › Scorecards</label><select class="in" id="stfOwn" style="width:100%"><option value="" ${E.own===''?'selected':''}>Same as everyone (Managers tab: ${String((S.cfg&&S.cfg['scorecards own drivers only'])||'')==='yes'?'own drivers only':'every driver'})</option><option value="no" ${E.own==='no'?'selected':''}>Every driver</option><option value="yes" ${E.own==='yes'?'selected':''}>Only their own drivers</option></select>`}
  <div class="note" style="margin-top:8px"><b>They'll see:</b> ${esc(stfGets(E).join(', ')||'nothing yet')}.<div class="sm" style="margin-top:4px">Some pages come with another one: ${STF_WITH.slice(0,4).map(([p,,w])=>esc(p)+' with '+esc(w)).join(' · ')}.</div></div>
  ${full?'':`<label class="axlab" for="stfAppr">Approve for you and Erik until</label><input class="in" type="date" id="stfAppr" value="${esc(E.approver)}" min="${t}" style="width:100%">
  <p class="sub" style="margin:2px 0 0">For when you're both out. Until this date they can approve closed-day changes, excuses, step changes, Later requests and new hires not coming. Never their own. Leave blank for no.</p>`}
  <label class="axlab" for="stfUntil">Access ends</label><input class="in" type="date" id="stfUntil" value="${esc(E.until)}" style="width:100%">
  <p class="sub" style="margin:2px 0 0">Sign-in stops after this day (vacation cover, a temp clerk). Leave blank for no end. You'll get a to-do line 3 days before.</p>
  <div class="axlab">Also has access to (outside the hub)</div>${STF_OUT.filter(([k])=>k!=='sheet').map(([k,l])=>`<label class="axcb"><input type="checkbox" data-stfout="${k}" ${E.outside[k]?'checked':''}> ${esc(l)}</label>`).join('')}
  ${E.outside.sheet?`<label class="axcb"><input type="checkbox" data-stfout="sheet" checked> ${esc(STF_OUT[0][1])} (still shared)</label>${live&&r?`<button class="btn ghost sm" data-stfdo="unshare">Try again: take them off the Sheet</button>`:''}`:''}
  <p class="sub" style="margin:2px 0 0">Tick what they were given. When they leave, anything still ticked stays on your To-do until you take it away and untick it.</p>
  <div class="axlab">Staff Attendance</div><label class="axcb"><input type="checkbox" id="stfAtt" ${E.att?'checked':''}> Track their attendance on Staff Attendance</label>
  ${E.seat?`<div class="axlab">This seat</div><label class="sub" for="stfGive">Give it to someone already here (they take its spot and everyone under it)</label><select class="in" id="stfGive" style="width:100%"><option value="">Pick someone…</option>${stfActive().filter(x=>!x.full).map(x=>`<option value="${esc(x.id)}" ${E.giveSeat===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>
    <div class="axbar" style="margin:6px 0 0;gap:6px"><button class="btn ghost sm" data-stfdo="giveseat">Give the seat</button><button class="btn ghost sm" data-stfdo="rmseat">Remove the seat</button></div><p class="sub" style="margin:2px 0 0">Removing it moves anyone under it up to ${esc(((typeof cocUp==='function'&&cocUp(r))||{}).name||'the person above')}.</p>`:`<div class="axlab">Status</div><label class="axcb"><input type="radio" name="stfSt" value="Active" ${E.status!=='Gone'?'checked':''}> Active</label><label class="axcb"><input type="radio" name="stfSt" value="Gone" ${E.status==='Gone'?'checked':''}> Gone (takes away every sign-in)</label>`}
  ${leaving?`<div class="note" style="margin-top:6px;border-left:5px solid var(--red)"><b>Before they go</b>${hasWork?`<div class="sm" style="margin:4px 0">Still on them: ${esc([W.tasks.length?W.tasks.length+' open task'+(W.tasks.length>1?'s':''):'',W.issues.length?W.issues.length+' open Driver Issue'+(W.issues.length>1?'s':''):'',W.exc?W.exc+' driver exception'+(W.exc>1?'s':''):'',W.groups.length?'groups '+W.groups.join(', '):''].filter(Boolean).join(' · '))}</div>
    <label class="sub" for="stfHand">Hand it all to</label><select class="in" id="stfHand" style="width:100%"><option value="">Pick someone…</option>${stfManagers().filter(n=>mgK(n)!==mgK(r.name)).map(n=>`<option ${E.hand===n?'selected':''}>${esc(n)}</option>`).join('')}</select>
    ${W.groups.length?`<label class="axcb"><input type="checkbox" id="stfHandG" ${E.handGroups?'checked':''}> Also give them ${esc(W.groups.join(', '))} (if they're a manager)</label>`:''}`:'<div class="sm" style="margin:4px 0">No open tasks, Driver Issues, exceptions or groups on them.</div>'}
    ${typeof cocRows==='function'?`<label class="axcb" style="margin-top:4px"><input type="checkbox" id="stfSeat" ${E.leaveSeat?'checked':''}> Leave an open seat on the chain of command${stfKids(r).length?' ('+esc(stfKids(r).map(x=>x.name.split(' ')[0]).join(', '))+' stay under it)':''}</label><div class="sm" style="margin:0 0 4px">Unticked: ${stfKids(r).length?'the people under them move up to ':'nothing moves; their spot just goes. Lines go to '}${esc(((typeof cocUp==='function'&&cocUp(r))||{}).name||'the person above')}.</div>`:''}
    <div class="sm">Their sign-ins stop${live?' and they come off the Google Sheet':' (on the real hub they also come off the Google Sheet)'}. Anything ticked above under "outside the hub" goes on your To-do.</div></div>`:''}
  ${r&&r.status==='Gone'&&r.handedTo?`<p class="sub" style="margin:4px 0 0">Their work went to ${esc(r.handedTo)}.</p>`:''}
  <div class="axbar" style="margin:16px 0 0"><span style="flex:1"></span><button class="btn red sm" data-stfdo="save" ${STF.saving?'disabled':''}>${STF.saving?'Saving…':isNew?'Add':'Save'}</button></div>
  <p class="sub" style="margin:8px 0 0;${/^Not/.test(STF.msg)?'color:var(--red)':''}">${esc(STF.msg||'')}</p></div>`}
function stfGrab(){const E=STF.ed;if(!E)return;const g=id=>document.getElementById(id);
  if(g('stfName'))E.name=g('stfName').value.trim().replace(/\s+/g,' ');if(g('stfTitle'))E.title=g('stfTitle').value.trim();if(g('stfEmails'))E.emails=g('stfEmails').value;if(g('stfWork'))E.work=g('stfWork').value.trim();
  const rr=document.querySelector('input[name=stfRole]:checked');if(rr)E.role=rr.value;const st=document.querySelector('input[name=stfSt]:checked');if(st)E.status=st.value;
  if(g('stfAsg'))E.assign=g('stfAsg').checked;if(g('stfAtt'))E.att=g('stfAtt').checked;if(g('stfAppr'))E.approver=g('stfAppr').value;if(g('stfUntil'))E.until=g('stfUntil').value;if(g('stfOwn'))E.own=g('stfOwn').value;
  if(g('stfHand'))E.hand=g('stfHand').value;if(g('stfHandG'))E.handGroups=g('stfHandG').checked;
  if(g('stfBoss'))E.boss=g('stfBoss').value;if(g('stfSeat'))E.leaveSeat=g('stfSeat').checked;if(g('stfGive'))E.giveSeat=g('stfGive').value;
  document.querySelectorAll('[data-stfjob]').forEach(c=>{c.checked?E.jobs.add(c.dataset.stfjob):E.jobs.delete(c.dataset.stfjob)});
  if(E.seat&&!E.name)E.name=E.seatName;
  document.querySelectorAll('[data-stfpg]').forEach(c=>{c.checked?E.pages.add(c.dataset.stfpg):E.pages.delete(c.dataset.stfpg)});
  document.querySelectorAll('[data-stfvw]').forEach(c=>{c.checked&&E.pages.has(c.dataset.stfvw)?E.view.add(c.dataset.stfvw):E.view.delete(c.dataset.stfvw)});
  document.querySelectorAll('[data-stfout]').forEach(c=>{E.outside[c.dataset.stfout]=c.checked});
  document.querySelectorAll('[data-stfgrp]').forEach(c=>{c.checked?E.groups.add(c.dataset.stfgrp):E.groups.delete(c.dataset.stfgrp)})}
/* take a sign-in off the 640 – Operations sheet (real hub only); false if it couldn't */
async function stfUnshare(em){const x=(ACC.list||[]).find(p=>stfLo(p.emailAddress)===em);if(!x)return !!ACC.list;if(x.role==='owner')return true;
  if(PREVIEW||typeof DB_LIVE==='undefined'||!DB_LIVE)return false;try{await accFetch('/'+x.id+'?supportsAllDrives=true',{method:'DELETE'});logAccess(em,x.role==='writer'?'Can use the hub':'View only','Removed');ACC.list=ACC.list.filter(p=>p!==x);return true}catch(e){return false}}
/* hand a leaving person's open work to someone: tasks, open Driver Issues, driver exceptions and (optionally) their groups */
async function stfHandOff(r,to,giveGroups){const W=stfWork(r),T=stfOfName(to),toEm=T&&(T.emails||[])[0]?stfLo(T.emails[0]):'',ems=(r.emails||[]).map(stfLo),done=[];
  if(W.tasks.length&&toEm){const w=W.tasks.map(t=>({range:`Tasks!D${t.row}`,values:[[[...new Set(t.to.map(e=>ems.includes(e)?toEm:e))].join('; ')]]}));await write(w);W.tasks.forEach(t=>{t.to=[...new Set(t.to.map(e=>ems.includes(e)?toEm:e))]});done.push(W.tasks.length+' task'+(W.tasks.length>1?'s':''))}
  if(W.issues.length){await write(W.issues.map(i=>({range:`'Driver Issues'!G${i.row}`,values:[[to]]})));W.issues.forEach(i=>i.mgr=to);done.push(W.issues.length+' Driver Issue'+(W.issues.length>1?'s':''))}
  if(W.exc){const X=mgExc();Object.keys(X).forEach(d=>{X[d]=[...new Set(X[d].map(n=>mgK(n)===mgK(r.name)?to:n))]});await setCfg('Driver manager exceptions',JSON.stringify(X));S.cfg['driver manager exceptions']=JSON.stringify(X);done.push(W.exc+' exception'+(W.exc>1?'s':''))}
  if(giveGroups&&W.groups.length&&T&&T.role==='Manager'){const g=[...new Set([...(T.groups||[]),...W.groups])];if(!PREVIEW){const {error}=await DBC.from('staff').update({groups:g}).eq('id',T.id);if(error)throw error}else T.groups=g;done.push('groups '+W.groups.join(', '))}
  return done}
async function stfSave(){stfGrab();const E=STF.ed,isNew=E.id==='__new',err=m=>{STF.msg='Not saved: '+m;render()};if(STF.fallback&&!PREVIEW)return err('the Staff records didn\'t load. Refresh and try again.');
  if(!/\S+\s+\S+/.test(E.name))return err('type their first and last name.');
  if((STF.rows||[]).some(r=>r.id!==E.id&&r.status!=='Open'&&mgK(r.name)===mgK(E.name)))return err(E.name+' is already on the list.');
  const stayOpen=E.seat&&E.name===E.seatName;if(E.seat)E.status=stayOpen?'Open':'Active';
  if(E.boss){const M={};(STF.rows||[]).forEach(x=>M[x.id]=x);if(E.boss===E.id)return err('they can\'t report to themselves.');let b=M[E.boss],k=0;while(b&&k++<40){if(b.id===E.id)return err((M[E.boss]||{}).name+' already reports up to '+E.name+'. Change that first.');b=M[b.boss]}}
  const ems=[...new Set(E.emails.split(/[\s,;]+/).map(stfLo).filter(Boolean))];const bad=ems.find(e=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));if(bad)return err(bad+' isn\'t an email.');
  const dup=ems.map(e=>[e,stfOfEmail(e)]).find(([,o])=>o&&o.id!==E.id);if(dup)return err(dup[0]+' already belongs to '+dup[1].name+'.');
  if(E.work&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(E.work))return err('the work email doesn\'t look right.');
  if(E.role==='Manager'&&!E.groups.size)return err('pick the group(s) they manage.');
  if(E.role!=='Full access'&&E.status!=='Gone'&&!stayOpen&&!E.pages.size)return err('tick at least one page, or mark them Gone.');
  const me_=stfOfEmail(me);if(me_&&me_.id===E.id&&(E.status==='Gone'||E.role!=='Full access'||!ems.includes(stfLo(me))||(E.until&&E.until<stfIso())))return err('you can\'t take away your own full access here.');
  if(E.until&&E.status!=='Gone'&&E.until<stfIso())return err('the access end date has already passed. Pick a later date, clear it, or mark them Gone.');
  if(E.approver&&E.role==='Full access')E.approver='';
  const old=isNew?null:(STF.rows||[]).find(r=>r.id===E.id),leaving=old&&old.status!=='Gone'&&E.status==='Gone';
  if(leaving){const W=stfWork(old);if((W.tasks.length||W.issues.length||W.exc||W.groups.length)&&!E.hand)return err('pick who gets their open work under "Before they go".');}
  /* sign-ins that stop now: taken off, or all of them when someone leaves */
  const gone=!old?[]:leaving?(old.emails||[]).map(stfLo):old.status==='Gone'?[]:(old.emails||[]).map(stfLo).filter(e=>!ems.includes(e));
  const view=E.role==='Full access'?[]:[...E.view].filter(k=>E.pages.has(k));
  const rec={name:E.name,role:E.role,title:E.title||null,status:E.status,groups:E.role==='Full access'?stfGroupsAll():[...E.groups],reports_to:E.boss||null,jobs:[...E.jobs],emails:ems,work_email:E.work||null,
    pages:E.role==='Full access'?(E.pages.has('thd')?['thd']:[]):[...E.pages],view_pages:view,full_access:E.role==='Full access',can_assign:E.role==='Full access'||!!E.assign,on_staff_att:!!E.att,
    approver_until:E.approver||null,access_until:E.until||null,own_only:E.role==='Full access'||E.own===''?null:E.own==='yes',outside:{...E.outside}};
  STF.saving=true;STF.msg='';render();
  try{let handNote='';
    if(leaving&&E.hand){const d=await stfHandOff(old,E.hand,E.handGroups);rec.handed_to=E.hand;if(d.length)handNote=' Handed to '+E.hand+': '+d.join(', ')+'.'}
    /* the Sheet: take off sign-ins that stopped; anything that couldn't be done stays on the To-do */
    let sheetNote='';if(gone.length){const ok=[];for(const em of gone)ok.push(await stfUnshare(em));if(ok.every(Boolean))rec.outside.sheet=false;else{rec.outside.sheet=true;sheetNote=(typeof DB_LIVE!=='undefined'&&DB_LIVE)?' Couldn\'t take them off the Google Sheet yet; it\'s on your To-do.':' Test site: the Google Sheet isn\'t changed, so it\'s on your To-do to check.'}}
    if(PREVIEW){if(old)Object.assign(old,{...rec,work:rec.work_email,view:rec.view_pages,full:rec.full_access,assign:rec.can_assign,staffAtt:rec.on_staff_att,approverUntil:rec.approver_until,accessUntil:rec.access_until,ownOnly:rec.own_only,handedTo:rec.handed_to||old.handedTo,boss:rec.reports_to,jobs:rec.jobs});else STF.rows.push({id:'p'+Date.now(),...rec,work:rec.work_email,view:rec.view_pages,full:rec.full_access,assign:rec.can_assign,staffAtt:rec.on_staff_att,approverUntil:rec.approver_until,accessUntil:rec.access_until,ownOnly:rec.own_only,boss:rec.reports_to,jobs:rec.jobs})}
    else{const q=isNew?DBC.from('staff').insert({id:crypto.randomUUID(),...rec,extra:{}}):DBC.from('staff').update(rec).eq('id',E.id);const {error}=await q;if(error)throw error}
    /* a renamed manager keeps their old records: issues, steps and exceptions that carry the old name are updated too */
    /* a renamed manager: the database carries the new name to their issues, missed check-ins, Staff Attendance, task labels and Settings by itself (12/23) */
    if(leaving)handNote+=await stfSeatOnLeave(old,E.leaveSeat);
    if(typeof stfFormsAfter==='function'&&old&&old.status!=='Open'&&(leaving||String(old.title||'')!==String(E.title||'')))setTimeout(()=>stfFormsAfter({status:old.status,title:old.title,name:old.name},{status:E.status,title:E.title,name:E.name}),400);
    if(!PREVIEW){await stfLoad(true);await stfWriteDerived()}else stfApply();
    /* new sign-ins also get the 640 – Operations sheet shared, as before (needs the one-time access permission) */
    const add=E.status==='Gone'?[]:ems.filter(e=>!old||!(old.emails||[]).map(stfLo).includes(e)||old.status==='Gone');let shareNote='';
    if(add.length&&typeof accFetch==='function'&&!PREVIEW&&typeof DB_LIVE!=='undefined'&&DB_LIVE){for(const em of add){try{if(!(ACC.list||[]).some(x=>stfLo(x.emailAddress)===em)){await accFetch('?sendNotificationEmail=true&emailMessage='+encodeURIComponent('You now have access to the 640 Operations hub: https://dmathews371.github.io/640-hub/ . Sign in with this email.'),{method:'POST',body:JSON.stringify({type:'user',role:'writer',emailAddress:em})});logAccess(em,'','Can use the hub')}}catch(e){shareNote=' The sheet wasn\'t shared with '+em+' ('+(e.message==='need'?'allow managing access first':e.message)+').'}}}
    if(typeof syncLocks==='function'&&!PREVIEW)try{await syncLocks()}catch(e){}
    STF.saving=false;STF.sel=isNew?((STF.rows||[]).find(r=>mgK(r.name)===mgK(E.name))||{}).id||'':E.id;STF.ed=null;STF.msg='Saved. Everyone sees it the next time their hub reloads.'+handNote+sheetNote+shareNote;render()}
  catch(e){STF.saving=false;STF.msg='Not saved: '+(e.message||e);render()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-stfsel],[data-stfdo]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.stfsel!==undefined){STF.sel=b.dataset.stfsel;STF.ed=null;STF.msg='';render();return}
  const a=b.dataset.stfdo;if(a==='save'){stfSave();return}
  if(a==='giveseat'||a==='rmseat'){stfGrab();stfSeatDo(a);return}
  if(a==='unshare'){const r=(STF.rows||[]).find(x=>x.id===STF.sel);if(!r)return;(async()=>{if(!ACC.list&&typeof loadAccess==='function')try{await loadAccess()}catch(e){}
    const ok=[];for(const em of (r.emails||[]).map(stfLo))ok.push(await stfUnshare(em));
    if(ok.every(Boolean)){const out={...(r.outside||{}),sheet:false};const {error}=await DBC.from('staff').update({outside:out}).eq('id',r.id);if(error){STF.msg='Not saved: '+error.message;render();return}await stfLoad(true);STF.ed=null;STF.msg='Taken off the Google Sheet.'}
    else STF.msg='Not saved: still couldn\'t take them off the Sheet'+(ACC.state==='need'?' (allow managing access first, at the top of this page)':'')+'.';render()})();return}
  if(a==='mkmgr'){stfGrab();const t=prompt('New title for '+(STF.ed.name||'them')+':',/manager|supervisor/i.test(STF.ed.title)?STF.ed.title:'Driver Supervisor');if(t===null)return;STF.ed.role='Manager';STF.ed.title=t.trim()||'Driver Supervisor';STF.msg='Pick the group(s) they manage, then Save.';render()}},true);
/* redraw the panel when a choice changes what it shows (role, status, a page box, view only) */
document.addEventListener('change',e=>{if(!STF.ed)return;const t=e.target;if(t.name==='stfRole'||t.name==='stfSt'||t.dataset.stfpg||t.dataset.stfvw){stfGrab();render()}});

/* ===== Chain of command on the Staff card (Dave 12/26) ===== */
const STF_JOBS=['Admin','Premium report','Equipment'];
function stfKids(r){return r?(STF.rows||[]).filter(x=>x.status!=='Gone'&&x.boss===r.id):[]}
function stfCocBox(E,r,isNew){if(typeof cocRows!=='function')return '';const M={};cocRows().forEach(x=>M[x.id]=x);
  const under=new Set();if(r){const walk=id=>cocRows().forEach(x=>{if(x.boss===id&&!under.has(x.id)){under.add(x.id);walk(x.id)}});walk(r.id)}
  const opts=cocRows().filter(x=>(!r||x.id!==r.id)&&!under.has(x.id)).sort((a,b)=>(b.full-a.full)||a.name.localeCompare(b.name));
  const kids=r?stfKids(r):[],b=M[E.boss],up=b&&b.status==='Open'?cocUp(b,M):b;
  const path=[E.name||'They',...(up?cocPath(up.name):[])].map(n=>n.split(' ')[0]);
  const full=E.role==='Full access',mgr=E.role==='Manager',jobs=[...new Set([...STF_JOBS,...E.jobs])];
  return `<div class="cocbox"><div class="axlab" style="margin-top:0">Chain of command</div>
  <label class="axlab" for="stfBoss" style="margin-top:4px">Reports to</label><select class="in" id="stfBoss" style="width:100%"><option value="">Nobody (top)</option>${opts.map(x=>`<option value="${esc(x.id)}" ${E.boss===x.id?'selected':''}>${esc(x.status==='Open'?'Open seat ('+(x.title||'')+')':x.name)}${x.title&&x.status!=='Open'?' · '+esc(x.title):''}</option>`).join('')}</select>
  <div class="sm" style="margin-top:4px">Who reports to them: ${kids.length?esc(kids.map(x=>x.status==='Open'?'Open seat':x.name).join(', ')):'nobody yet'}</div>
  ${!full&&!mgr?`<div class="axlab">Groups</div>${stfGroupsAll().map(g=>`<label class="axcb"><input type="checkbox" data-stfgrp="${esc(g)}" ${E.groups.has(g)?'checked':''}> ${esc(g)}</label>`).join('')}<p class="sub" style="margin:2px 0 0">Shows on the chain of command. What a clerk sees on the To-do still comes from their pages.</p>`:''}
  ${full?'':`<div class="axlab">Other jobs</div>${jobs.map(j=>`<label class="axcb"><input type="checkbox" data-stfjob="${esc(j)}" ${E.jobs.has(j)?'checked':''}> ${esc(j)}</label>`).join('')}`}
  <div class="cocpath"><b>If something sits 24 hours:</b> ${esc(path.join(' → 24 hrs → '))}${!full&&typeof cocCopy==='function'?`<div class="sm">${cocCopy()?'Dave and Erik see it from the start (switch on the Chain of command page).':'Dave and Erik see it only when it reaches them.'}</div>`:''}</div></div>`}
/* when someone leaves: keep an open seat (people under it stay put) or move everyone up a level; group ownership follows */
async function stfSeatOnLeave(old,keep){if(PREVIEW||typeof cocRows!=='function')return '';const kids=stfKids(old),O=cocOwnersCfg(),owned=Object.keys(O).filter(g=>O[g]===old.id);
  const mgrish=old.role==='Manager'||old.full||kids.length||owned.length;if(!keep||!mgrish){
    for(const k of kids){const {error}=await DBC.from('staff').update({reports_to:old.boss||null}).eq('id',k.id);if(error)throw error}
    if(owned.length){owned.forEach(g=>delete O[g]);await setCfg('Group owners',JSON.stringify(O));S.cfg['group owners']=JSON.stringify(O)}
    return kids.length?' '+kids.map(k=>k.name.split(' ')[0]).join(', ')+' now report'+(kids.length===1?'s':'')+' to '+((STF.rows||[]).find(x=>x.id===old.boss)||{name:'nobody'}).name+'.':''}
  const id=crypto.randomUUID(),title=old.title||old.role||'Manager';
  const seat={id,name:'Open seat · '+title+' · was '+old.name.split(' ')[0],role:old.full?'Manager':old.role,title,status:'Open',groups:old.full?[]:(old.groups||[]),jobs:old.jobs||[],reports_to:old.boss||null,
    emails:[],pages:[],view_pages:[],full_access:false,can_assign:false,on_staff_att:false,outside:{},extra:{seat_of:old.name}};
  {const {error}=await DBC.from('staff').insert(seat);if(error)throw error}
  for(const k of kids){const {error}=await DBC.from('staff').update({reports_to:id}).eq('id',k.id);if(error)throw error}
  if(owned.length){owned.forEach(g=>O[g]=id);await setCfg('Group owners',JSON.stringify(O));S.cfg['group owners']=JSON.stringify(O)}
  return ' Their seat stays open on the chain of command'+(owned.length?' (it still owns '+owned.join(', ')+'; lines go to the person above until it\'s filled)':'')+'.'}
/* an open seat: give it to someone already here, or take it off the chart */
async function stfSeatDo(a){const r=(STF.rows||[]).find(x=>x.id===STF.sel);if(!r||r.status!=='Open')return;const E=STF.ed,kids=stfKids(r),O=cocOwnersCfg(),owned=Object.keys(O).filter(g=>O[g]===r.id);
  const to=a==='giveseat'?(STF.rows||[]).find(x=>x.id===E.giveSeat):null;if(a==='giveseat'&&!to){STF.msg='Not saved: pick who gets the seat.';render();return}
  if(to){let b=(STF.rows||[]).find(x=>x.id===r.boss),k=0;while(b&&k++<40){if(b.id===to.id){STF.msg='Not saved: '+to.name+' is above this seat. Pick someone else, or remove the seat.';render();return}b=(STF.rows||[]).find(x=>x.id===b.boss)}}
  if(a==='rmseat'&&!confirm('Remove this open seat?'+(kids.length?' '+kids.map(x=>x.name).join(', ')+' will report to '+(((STF.rows||[]).find(x=>x.id===r.boss))||{name:'nobody'}).name+'.':'')))return;
  STF.saving=true;render();
  try{const dest=to?to.id:(r.boss||null);
    if(to){const g=[...new Set([...(to.groups||[]),...(to.role==='Manager'?(r.groups||[]):[])])];const {error}=await DBC.from('staff').update({reports_to:r.boss||null,groups:g}).eq('id',to.id);if(error)throw error}
    for(const k of kids.filter(x=>!to||x.id!==to.id)){const {error}=await DBC.from('staff').update({reports_to:dest}).eq('id',k.id);if(error)throw error}
    if(owned.length){owned.forEach(g=>{if(to)O[g]=to.id;else delete O[g]});await setCfg('Group owners',JSON.stringify(O));S.cfg['group owners']=JSON.stringify(O)}
    {const {error}=await DBC.from('staff').update({removed_at:new Date().toISOString(),removed_by:me}).eq('id',r.id);if(error)throw error}
    await stfLoad(true);await stfWriteDerived();STF.saving=false;STF.sel=to?to.id:'';STF.ed=null;STF.msg=to?to.name+' took the seat'+(kids.length?'; '+kids.map(x=>x.name.split(' ')[0]).join(', ')+' now report to them':'')+(owned.length?'; they own '+owned.join(', '):'')+'.':'Seat removed.';render()}
  catch(e){STF.saving=false;STF.msg='Not saved: '+(e.message||e);render()}}
