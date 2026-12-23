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
  STF.busy=(async()=>{try{const {data,error}=await DBC.rpc('hub_staff_dir');if(!error&&Array.isArray(data)&&data.length){STF.rows=data;STF.fallback=false;STF.at=Date.now();stfApply()}}catch(e){console.warn('staff',e)}finally{STF.busy=null}})();return STF.busy}
/* what the rest of the hub reads, worked out from the Staff records */
function stfDerived(){const A=stfActive(),names={},pages={},work={},groups={},adm=[];
  A.forEach(r=>{const pg=[...(r.pages||[]).filter(k=>!['mgr','asg'].includes(k)),...(r.role==='Manager'?['mgr']:[]),...(r.assign?['asg']:[])];
    (r.emails||[]).forEach(e=>{e=stfLo(e);if(!e)return;names[e]=r.name;if(!r.full||pg.length)pages[e]=r.full?pg.filter(k=>k==='thd'):pg;if(r.work)work[e]=r.work;if(r.full)adm.push(e)});
    if(r.role==='Manager')(r.groups||[]).forEach(g=>(groups[g]=groups[g]||[]).push(r.name))});
  let G=[];try{G=JSON.parse((S.cfg&&S.cfg['email groups'])||'[]')}catch(e){}const g=G.find(x=>stfLo(x.name)==='640 managers');
  if(g)g.people=A.filter(r=>r.role==='Manager'&&r.work).map(r=>({n:r.name,e:r.work,r:r.title||''}));
  return {'manager names':JSON.stringify(names),'page access':JSON.stringify(pages),'work emails':JSON.stringify(work),'managers by group':JSON.stringify(groups),'admin emails':adm.join(', '),'email groups':JSON.stringify(G)}}
function stfApply(){if(!STF.rows||!S.cfg)return;Object.assign(S.cfg,stfDerived());if(S.lists)S.lists.managers=stfManagers();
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

/* ---------- Settings › People & access ---------- */
/* no database answer (preview, or an error): build the records once from the old Settings rows so the page still works */
function stfFromCfg(){let N={},P={},W={},G={};try{N=JSON.parse(S.cfg['manager names']||'{}');P=JSON.parse(S.cfg['page access']||'{}');W=JSON.parse(S.cfg['work emails']||'{}');G=JSON.parse(S.cfg['managers by group']||'{}')}catch(e){}
  const adm=typeof admins==='function'?admins():[],by={};[...Object.keys(N),...Object.keys(P),...adm].forEach(e=>{e=stfLo(e);const n=String(N[e]||e.split('@')[0]).replace(/\s*\(.*\)$/,'');const r=by[n]=by[n]||{id:'cfg:'+n,name:n,role:'Clerk',title:'',status:'Active',groups:[],emails:[],work:'',pages:[],full:false,assign:false,staffAtt:true};
    if(!r.emails.includes(e))r.emails.push(e);if(W[e])r.work=W[e];(P[e]||[]).forEach(k=>{if(!r.pages.includes(k))r.pages.push(k)});if(adm.includes(e)){r.full=true;r.role='Full access'}});
  Object.entries(G).forEach(([g,L])=>L.forEach(n=>{const r=by[n];if(r){if(!r.full)r.role='Manager';if(!r.groups.includes(g))r.groups.push(g)}}));return Object.values(by)}
function peopleCard(){if(!STF.rows&&!STF.tried){STF.tried=1;stfLoad(true).then(()=>{if(view.tab==='settings')render()});return '<div class="card spad"><h2 class="sh">People &amp; access</h2><p class="sub">Loading staff…</p></div>'}
  if(!STF.rows){STF.rows=stfFromCfg();STF.fallback=true}
  const L=(STF.rows||[]).slice().sort((a,b)=>(a.status==='Gone')-(b.status==='Gone')||(b.full-a.full)||(a.role===b.role?0:a.role==='Manager'?-1:b.role==='Manager'?1:0)||a.name.localeCompare(b.name));
  const row=r=>`<button type="button" class="axr ${STF.sel===r.id?'sel':''}" data-stfsel="${esc(r.id)}"><span><b>${esc(r.name)}</b><span class="sm">${esc([r.title,(r.groups||[]).join(', ')].filter(Boolean).join(' · '))}${(r.emails||[]).length?'':' · <span style="color:var(--red)">no sign-in</span>'}</span></span><span class="axt ${r.status==='Gone'?'':r.full?'rd':''}">${esc(r.status==='Gone'?'Gone':STF_ROLES.find(x=>x[0]===r.role)?.[1]||r.role||'')}</span></button>`;
  return `<div class="card spad" style="${STF.sel?'margin-right:430px':''}"><div class="axbar" style="margin:0"><h2 class="sh" style="margin:0;flex:1">People &amp; access <span style="font-size:13px;color:#777;font-weight:400">(${stfActive().length})</span></h2><button class="btn red sm" data-stfsel="__new">+ Add a person</button></div>
  ${STF.fallback?'<p class="sub" style="margin:4px 0;color:var(--red)">Couldn\'t load the Staff records from the database; showing the old lists. Saving is off until it loads.</p>':''}<p class="sub" style="margin:4px 0 8px">The one place to add, change or remove a manager, clerk or admin. Their sign-ins, pages, groups, work email and title are set here, and every list in the hub reads from it.</p>
  <div class="axlist">${L.map(row).join('')}</div></div>${STF.sel?stfPanel():''}`}
function stfGroupsAll(){const s=new Set([...((S.lists&&S.lists.group)||[]),'FDC','DFS','ProHub']);stfActive().forEach(r=>(r.groups||[]).forEach(g=>s.add(g)));return [...s].filter(Boolean)}
function stfPanel(){const isNew=STF.sel==='__new',r=isNew?null:(STF.rows||[]).find(x=>x.id===STF.sel);if(!isNew&&!r)return '';
  if(!STF.ed||STF.ed.id!==STF.sel)STF.ed={id:STF.sel,name:r?r.name:'',role:r?r.role||'Clerk':'Clerk',title:r?r.title||'':'',status:r?r.status||'Active':'Active',groups:new Set(r?r.groups||[]:[]),
    emails:(r?r.emails||[]:[]).join('\n'),work:r?r.work||'':'',pages:new Set(r?(r.pages||[]).filter(k=>!['mgr','asg'].includes(k)):['checkin']),assign:r?!!r.assign:false,att:r?r.staffAtt!==false:true,con:''};
  const E=STF.ed,full=E.role==='Full access',mgr=E.role==='Manager';
  const cb=(k,l,on,dis)=>`<label class="axcb"><input type="checkbox" data-stfpg="${k}" ${on?'checked':''} ${dis?'disabled':''}> ${esc(l)}</label>`;
  return `<div class="axpanel" role="dialog" aria-label="Staff record"><div class="axbar" style="margin:0"><span class="sm" style="flex:1">${isNew?'New person':esc(E.role)}</span><button class="btn ghost sm" data-stfsel="">Close</button></div>
  <label class="axlab" for="stfName">Name</label><input class="in" id="stfName" value="${esc(E.name)}" placeholder="First Last" style="width:100%">
  <div class="axlab">Role</div>${STF_ROLES.map(([k,l])=>`<label class="axcb"><input type="radio" name="stfRole" value="${k}" ${E.role===k?'checked':''}> ${esc(l)}</label>`).join('')}
  ${E.role==='Clerk'&&!isNew?`<button class="btn ghost sm" data-stfdo="mkmgr" style="margin-top:4px">Make manager</button>`:''}
  <p class="sub" style="margin:4px 0 0">Only managers (and you and Erik) can be picked as a driver's manager on a Driver Issue or write-up step.</p>
  <label class="axlab" for="stfTitle">Title</label><input class="in" id="stfTitle" value="${esc(E.title)}" placeholder="Driver Supervisor" style="width:100%">
  ${mgr?`<div class="axlab">Manages</div>${stfGroupsAll().map(g=>`<label class="axcb"><input type="checkbox" data-stfgrp="${esc(g)}" ${E.groups.has(g)?'checked':''}> ${esc(g)}</label>`).join('')}<p class="sub" style="margin:2px 0 0">Their drivers, to-do lines and scorecard list come from these groups. A driver who reports to someone else is set under Managers › Exceptions.</p>`:''}
  <label class="axlab" for="stfEmails">Sign-in Gmail${full?'s':'(s)'}</label><textarea class="in" id="stfEmails" rows="2" style="width:100%" placeholder="name@gmail.com, one per line">${esc(E.emails)}</textarea>
  <p class="sub" style="margin:2px 0 0">Each one can sign in to the hub as this person. Take one off and it loses access.</p>
  <label class="axlab" for="stfWork">Work email (Estes)</label><input class="in" id="stfWork" value="${esc(E.work)}" placeholder="First.Last@estes-express.com" style="width:100%">
  ${full?'<div class="axlab">Pages</div><p class="sub" style="margin:0">Full access sees every page.</p>':`<div class="axlab">Pages</div>${ACC_GROUPS.map(([g,ks])=>`<div class="axgh">${esc(g)}</div>${ks.map(k=>cb(k,pgLabel(k),E.pages.has(k))).join('')}`).join('')}
  <div class="axlab">Extras</div>${cb('mail','Email button in the top bar',E.pages.has('mail'))}<label class="axcb"><input type="checkbox" id="stfAsg" ${E.assign?'checked':''}> Can assign tasks to others</label>`}
  <div class="axlab">Staff Attendance</div><label class="axcb"><input type="checkbox" id="stfAtt" ${E.att?'checked':''}> Track their attendance on Staff Attendance</label>
  <div class="axlab">Status</div><label class="axcb"><input type="radio" name="stfSt" value="Active" ${E.status!=='Gone'?'checked':''}> Active</label><label class="axcb"><input type="radio" name="stfSt" value="Gone" ${E.status==='Gone'?'checked':''}> Gone (takes away every sign-in)</label>
  <div class="axbar" style="margin:16px 0 0"><span style="flex:1"></span><button class="btn red sm" data-stfdo="save" ${STF.saving?'disabled':''}>${STF.saving?'Saving…':isNew?'Add':'Save'}</button></div>
  <p class="sub" style="margin:8px 0 0;${/^Not/.test(STF.msg)?'color:var(--red)':''}">${esc(STF.msg||'')}</p></div>`}
function stfGrab(){const E=STF.ed;if(!E)return;const g=id=>document.getElementById(id);
  if(g('stfName'))E.name=g('stfName').value.trim().replace(/\s+/g,' ');if(g('stfTitle'))E.title=g('stfTitle').value.trim();if(g('stfEmails'))E.emails=g('stfEmails').value;if(g('stfWork'))E.work=g('stfWork').value.trim();
  const rr=document.querySelector('input[name=stfRole]:checked');if(rr)E.role=rr.value;const st=document.querySelector('input[name=stfSt]:checked');if(st)E.status=st.value;
  if(g('stfAsg'))E.assign=g('stfAsg').checked;if(g('stfAtt'))E.att=g('stfAtt').checked;
  document.querySelectorAll('[data-stfpg]').forEach(c=>{c.checked?E.pages.add(c.dataset.stfpg):E.pages.delete(c.dataset.stfpg)});
  document.querySelectorAll('[data-stfgrp]').forEach(c=>{c.checked?E.groups.add(c.dataset.stfgrp):E.groups.delete(c.dataset.stfgrp)})}
async function stfSave(){stfGrab();const E=STF.ed,isNew=E.id==='__new',err=m=>{STF.msg='Not saved: '+m;render()};if(STF.fallback&&!PREVIEW)return err('the Staff records didn\'t load. Refresh and try again.');
  if(!/\S+\s+\S+/.test(E.name))return err('type their first and last name.');
  if((STF.rows||[]).some(r=>r.id!==E.id&&mgK(r.name)===mgK(E.name)))return err(E.name+' is already on the list.');
  const ems=[...new Set(E.emails.split(/[\s,;]+/).map(stfLo).filter(Boolean))];const bad=ems.find(e=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));if(bad)return err(bad+' isn\'t an email.');
  const dup=ems.map(e=>[e,stfOfEmail(e)]).find(([,o])=>o&&o.id!==E.id);if(dup)return err(dup[0]+' already belongs to '+dup[1].name+'.');
  if(E.work&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(E.work))return err('the work email doesn\'t look right.');
  if(E.role==='Manager'&&!E.groups.size)return err('pick the group(s) they manage.');
  const me_=stfOfEmail(me);if(me_&&me_.id===E.id&&(E.status==='Gone'||E.role!=='Full access'||!ems.includes(stfLo(me))))return err('you can\'t take away your own full access here.');
  const old=isNew?null:(STF.rows||[]).find(r=>r.id===E.id);
  const rec={name:E.name,role:E.role,title:E.title||null,status:E.status,groups:E.role==='Manager'?[...E.groups]:E.role==='Full access'?stfGroupsAll():[],emails:ems,work_email:E.work||null,
    pages:E.role==='Full access'?[]:[...E.pages],full_access:E.role==='Full access',can_assign:E.role==='Full access'||!!E.assign,on_staff_att:!!E.att};
  STF.saving=true;STF.msg='';render();
  try{if(PREVIEW){Object.assign(old||{},rec)}else{const q=isNew?DBC.from('staff').insert({id:crypto.randomUUID(),...rec,extra:{}}):DBC.from('staff').update(rec).eq('id',E.id);const {error}=await q;if(error)throw error}
    /* a renamed manager keeps their old records: issues, steps and exceptions that carry the old name are updated too */
    if(old&&old.name!==E.name&&!PREVIEW){try{await DBC.from('driver_issues').update({manager:E.name}).eq('manager',old.name)}catch(e){}
      try{const X=mgExc();let ch=false;Object.keys(X).forEach(d=>{X[d]=X[d].map(n=>{if(n===old.name){ch=true;return E.name}return n})});if(ch)await setCfg('Driver manager exceptions',JSON.stringify(X))}catch(e){}}
    await stfLoad(true);await stfWriteDerived();
    /* new sign-ins also get the 640 – Operations sheet shared, as before (needs the one-time access permission) */
    const add=ems.filter(e=>!old||!(old.emails||[]).map(stfLo).includes(e));let shareNote='';
    if(add.length&&typeof accFetch==='function'&&!PREVIEW&&typeof DB_LIVE!=='undefined'&&DB_LIVE){for(const em of add){try{if(!(ACC.list||[]).some(x=>stfLo(x.emailAddress)===em))await accFetch('?sendNotificationEmail=true&emailMessage='+encodeURIComponent('You now have access to the 640 Operations hub: https://dmathews371.github.io/640-hub/ . Sign in with this email.'),{method:'POST',body:JSON.stringify({type:'user',role:'writer',emailAddress:em})})}catch(e){shareNote=' The sheet wasn\'t shared with '+em+' ('+(e.message==='need'?'allow managing access first':e.message)+').'}}}
    if(typeof syncLocks==='function'&&!PREVIEW)try{await syncLocks()}catch(e){}
    STF.saving=false;STF.sel=isNew?((STF.rows||[]).find(r=>mgK(r.name)===mgK(E.name))||{}).id||'':E.id;STF.ed=null;STF.msg='Saved. Everyone sees it the next time their hub reloads.'+shareNote;render()}
  catch(e){STF.saving=false;STF.msg='Not saved: '+(e.message||e);render()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-stfsel],[data-stfdo]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.stfsel!==undefined){STF.sel=b.dataset.stfsel;STF.ed=null;STF.msg='';render();return}
  const a=b.dataset.stfdo;if(a==='save'){stfSave();return}
  if(a==='mkmgr'){stfGrab();const t=prompt('New title for '+(STF.ed.name||'them')+':',/manager|supervisor/i.test(STF.ed.title)?STF.ed.title:'Driver Supervisor');if(t===null)return;STF.ed.role='Manager';STF.ed.title=t.trim()||'Driver Supervisor';STF.msg='Pick the group(s) they manage, then Save.';render()}},true);
document.addEventListener('change',e=>{if(e.target.name==='stfRole'&&STF.ed){stfGrab();render()}});
