/* ===== Settings › Access: one list of everyone, click a person to set their pages, manager rights and contact line ===== */
/* Manager rights live here, in one list. Anything made manager-only later gets a line here and shows on the page. */
const MGR_RIGHTS=['Mark repairs Fixed on Repairs to send (Loves repairs are also checked off the Loves tracker)','Change which vendor a repair goes to (Send to)','Close repairs on the sheet itself: the Defects tab\'s Closed by and Closed at columns are locked to managers'];
const ACC_GROUPS=[['Today',['att','routes','checkin','plan']],['Drivers',['people','lookup','issues','points']],['Equipment',['equip']],['THD',['thd']],['Pay',['pay']]];
const AX={sel:'',q:'',f:'all',ed:null,busy:false,msg:''};
const pgLabel=k=>(PAGES.find(p=>p[0]===k)||[k,k])[1];
function accPeople(){const pa=pageAccess(),adm=admins(),sh=new Map((ACC.list||[]).map(x=>[String(x.emailAddress||'').toLowerCase(),x]));
  const ems=[...new Set([...adm,...sh.keys(),...Object.keys(pa)].map(x=>String(x).toLowerCase()).filter(Boolean))];
  return ems.map(em=>{const s=sh.get(em),a=adm.includes(em),pages=(pagesFor(em)||[]).filter(k=>k!=='mgr'&&k!=='mail'&&k!=='asg'),flags=[];
    if(!a&&!s&&ACC.list)flags.push('not shared on the sheet');if(!a&&s&&!pages.length&&s.role!=='owner')flags.push('has the sheet but no pages');if(s&&s.role==='reader'&&pages.length)flags.push('view-only on the sheet');
    return {em,a,s,owner:s&&s.role==='owner',pages,mgr:isMgr(em),flags}}).sort((x,y)=>(y.a-x.a)||x.em.localeCompare(y.em))}
/* the old per-email access list; replaced by Settings › People & access (hub-staffdir.js peopleCard). Kept only for reference. */
function accPeopleCardOld(){if(!ACC.state){let had='';try{had=localStorage.getItem('hubAcc')||''}catch(e){}if(had||PREVIEW)setTimeout(loadAccess,0);else ACC.state='need'}
  if(ACC.state==='need')return `<div class="card spad"><h2 class="sh">People with access</h2><p class="sub">The hub needs one more Google permission to see and change who has access. One time only, for you and Erik.</p><button class="btn red" data-act="accGrant">Allow managing access</button></div>`;
  if(!ACC.list)return `<div class="card spad"><h2 class="sh">People with access</h2><p class="sub">${ACC.state==='err'?'Could not load the list: '+esc(ACC.msg):'Loading who has access…'}</p></div>`;
  let ng=[];try{ng=JSON.parse((S.cfg&&S.cfg['check-in needs gmail'])||'[]')}catch(e){}
  const P=accPeople(),q=AX.q.trim().toLowerCase(),att=P.filter(p=>p.flags.length).length+ng.length;
  const L=P.filter(p=>(!q||p.em.includes(q))&&(AX.f==='all'||(AX.f==='mgr'&&p.mgr)||(AX.f==='att'&&p.flags.length)));
  const row=p=>`<button type="button" class="axr ${AX.sel===p.em?'sel':''}" data-axsel="${esc(p.em)}"><span><b>${esc(p.em)}</b><span class="sm">${workEmails()[p.em]?esc(workEmails()[p.em])+' · ':(p.mgr||p.a)?'<span style="color:var(--red)">no work email</span> · ':''}${p.a?'Admin · every page':p.pages.length+' page'+(p.pages.length===1?'':'s')}${p.flags.length?' · <span style="color:var(--red)">'+esc(p.flags.join(' · '))+'</span>':''}</span></span><span>${p.a?'<span class="axt dk">Admin</span>':p.mgr?'<span class="axt gd">Manager</span>':''}</span></button>`;
  const ngRow=n=>(AX.f!=='mgr'&&(!q||n.name.toLowerCase().includes(q)))?`<div class="axr" style="cursor:default"><span><b>${esc(n.name)}</b><span class="sm">${esc(n.note||'')}</span></span><span class="axt rd">Needs a Gmail</span></div>`:'';
  return `<div class="card spad" style="${AX.sel?'margin-right:430px':''}"><div class="axbar" style="margin:0"><h2 class="sh" style="margin:0;flex:1">People with access <span style="font-size:13px;color:#777;font-weight:400">(${P.length})</span></h2><button class="btn red sm" data-axsel="__new">+ Add person</button></div>
  <p class="sub" style="margin:4px 0 8px">Admins (Dave, Erik) see everything. Click a person to set their pages, manager rights and contact line, or to remove them.</p>
  <div class="axbar" style="margin:0 0 8px"><input class="in" id="axQ" placeholder="Search email" value="${esc(AX.q)}" style="width:220px">${[['all','All'],['mgr','Managers'],['att','Needs attention'+(att?' '+att:'')]].map(([k,l])=>`<button class="chip ${AX.f===k?'on':''}" data-axf="${k}">${l}</button>`).join('')}</div>
  <div class="axlist">${L.map(row).join('')}${ng.map(ngRow).join('')}${!L.length?'<p class="sub" style="padding:10px">Nobody matches.</p>':''}</div></div>${AX.sel?accPanel():''}`}
function accPanel(){const isNew=AX.sel==='__new',P=accPeople(),p=isNew?null:P.find(x=>x.em===AX.sel);if(!isNew&&!p)return '';
  if(!AX.ed||AX.ed.em!==AX.sel)AX.ed={em:AX.sel,email:'',pages:new Set(p?p.pages:[]),mgr:p?p.mgr&&!p.a:false,mail:p?(pagesFor(p.em)||[]).includes('mail'):false,asg:p?(pagesFor(p.em)||[]).includes('asg'):false,con:(rpContacts()[AX.sel]||''),work:(workEmails()[AX.sel]||''),arm:false};
  const E=AX.ed,a=p&&p.a,cb=(k,dis)=>`<label class="axcb"><input type="checkbox" data-axpg="${k}" ${E.pages.has(k)||(a&&k!=='thd')?'checked':''} ${dis?'disabled':''}> ${esc(pgLabel(k))}</label>`;
  return `<div class="axpanel" role="dialog" aria-label="Access"><div class="axbar" style="margin:0"><span class="sm" style="flex:1">${isNew?'New person':a?'Admin':''}</span><button class="btn ghost sm" data-axsel="">Close</button></div>
  ${isNew?`<h2 style="margin:4px 0 2px">Add a person</h2><input class="in" id="axEmail" placeholder="their Gmail: name@gmail.com" value="${esc(E.email)}" style="width:100%">`:`<h2 style="margin:4px 0 2px;word-break:break-all">${esc(p.em)}</h2>${p.flags.length?`<p class="sub" style="margin:0;color:var(--red)">${esc(p.flags.join(' · '))}</p>`:''}`}
  ${a?'<p class="note" style="margin-top:10px">Admins see every page and have manager rights. Only THD FDC Call is optional.</p>':`<label class="sub" style="display:block;margin:12px 0 0">Copy pages from<select class="in" id="axCopy" style="width:100%;margin-top:4px"><option value="">Pick someone…</option>${P.filter(x=>!x.a&&x.em!==AX.sel&&x.pages.length).map(x=>`<option value="${esc(x.em)}">${esc(x.em)} (${x.pages.length} page${x.pages.length===1?'':'s'}${x.mgr?', manager':''})</option>`).join('')}</select></label>`}
  <div class="axlab">Pages</div>${ACC_GROUPS.map(([g,ks])=>`<div class="axgh">${g}</div>${ks.map(k=>cb(k,a&&k!=='thd')).join('')}`).join('')}
  <div class="axlab">Email button</div>${a?'<p class="sub" style="margin:0">Always, as an admin.</p>':`<label class="axcb" style="font-weight:600"><input type="checkbox" id="axMail" ${E.mail?'checked':''}> Email button in the top bar</label><p class="sub" style="margin:2px 0 0">Opens a blank Outlook email with people picked from the email groups.</p>`}
  <div class="axlab">Manager</div>${a?'<p class="sub" style="margin:0">Always, as an admin.</p>':`<label class="axcb" style="font-weight:600"><input type="checkbox" id="axMgr" ${E.mgr?'checked':''}> Manager</label>`}
  <div class="axlab">Assign tasks</div>${a?'<p class="sub" style="margin:0">Always, as an admin.</p>':`<label class="axcb" style="font-weight:600"><input type="checkbox" id="axAsg" ${E.asg?'checked':''}> Can assign tasks to others from the To-do</label>`}
  <div class="note" style="margin-top:6px"><b>Managers can:</b><ul style="margin:4px 0 0 18px;padding:0">${MGR_RIGHTS.map(r=>`<li>${esc(r)}</li>`).join('')}</ul><div style="margin-top:4px">Manager doesn't add pages; pages come only from the boxes above.</div></div>
  <div class="axlab">Work email (Estes, for Outlook)</div><input class="in" id="axWork" value="${esc(E.work)}" placeholder="First.Last@estes-express.com" style="width:100%"><p class="sub" style="margin:2px 0 0">Used to fill To on update requests, and Dave and Erik's go on Cc of every email the hub opens.</p>
  <div class="axlab">Estes contact on vendor emails</div><input class="in" id="axCon" value="${esc(E.con)}" placeholder="Name · phone · email (blank = their Outlook signature)" style="width:100%">
  <div class="axbar" style="margin:16px 0 0">${isNew||(p&&(p.a||p.owner))?'':(E.arm?`<span style="color:var(--red);font-weight:600;margin-right:8px">Remove ${esc(AX.sel)} from the hub?</span><button class="btn red sm" data-axdo="remove">Yes, remove</button> <button class="btn ghost sm" data-axdo="norm">Cancel</button>`:`<button class="btn ghost sm" data-axdo="remove" style="color:var(--red);border-color:var(--red)">Remove access</button>`)}<span style="flex:1"></span><button class="btn red" data-axdo="save" ${AX.busy?'disabled':''}>${AX.busy?'Saving…':isNew?'Add':'Save'}</button></div>
  <p class="sub" style="margin:8px 0 0">${esc(AX.msg||(isNew?'Adding shares the 640 – Operations sheet with them, emails them a link, and sets their pages.':'Save updates their pages, the sheet locks and their inbox view right away. Remove takes away their pages and their access to the sheet.'))}</p></div>`}
function axGrab(){const E=AX.ed;if(!E)return;const g=id=>document.getElementById(id);if(g('axEmail'))E.email=g('axEmail').value.trim().toLowerCase();if(g('axCon'))E.con=g('axCon').value;if(g('axWork'))E.work=g('axWork').value.trim();if(g('axMgr'))E.mgr=g('axMgr').checked;if(g('axMail'))E.mail=g('axMail').checked;if(g('axAsg'))E.asg=g('axAsg').checked;
  document.querySelectorAll('[data-axpg]').forEach(c=>{if(!c.disabled){c.checked?E.pages.add(c.dataset.axpg):E.pages.delete(c.dataset.axpg)}})}
async function axSave(){axGrab();const E=AX.ed,isNew=AX.sel==='__new',em=isNew?E.email:AX.sel,adm=admins().includes(em);
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){AX.msg='Type their full email, like name@gmail.com.';return render()}
  if(isNew&&accPeople().some(p=>p.em===em)){AX.sel=em;AX.ed=null;AX.msg='Already on the list. Set them up here.';return render()}
  AX.busy=true;AX.msg='';render();
  try{const sh=(ACC.list||[]).find(x=>String(x.emailAddress).toLowerCase()===em);
    if(!sh&&!adm&&!PREVIEW){await accFetch('?sendNotificationEmail=true&emailMessage='+encodeURIComponent('You now have access to the 640 Operations hub: https://dmathews371.github.io/640-hub/ . Sign in with this email.'),{method:'POST',body:JSON.stringify({type:'user',role:'writer',emailAddress:em})});logAccess(em,'','Can use the hub');await loadAccess()}
    const o=pageAccess();o[em]=adm?(E.pages.has('thd')?['thd']:[]):[...E.pages,...(E.mgr?['mgr']:[]),...(E.mail?['mail']:[]),...(E.asg?['asg']:[])].filter((k,i,A)=>A.indexOf(k)===i);await setCfg('Page access',JSON.stringify(o));
    const C=rpContacts();if(String(E.con||'').trim())C[em]=String(E.con).trim();else delete C[em];await setCfg('Repair contacts',JSON.stringify(C));
    if(E.work&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(E.work))throw new Error('Work email doesn\'t look right: '+E.work);
    const W=workEmails();if(E.work)W[em]=E.work;else delete W[em];await setCfg('Work emails',JSON.stringify(W));
    let lk='';try{lk=await syncLocks()}catch(e){lk='err:'+e.message}
    AX.busy=false;AX.sel=em;AX.ed=null;AX.msg=lk==='ok'||lk==='preview'?'Saved. They see the change the next time they load the hub.':lk.startsWith('err:')?'Saved, but the sheet locks didn\'t update: '+lk.slice(4):'Saved.';render()}
  catch(e){AX.busy=false;AX.msg=e.message==='need'?'Allow managing access first.':'Not saved: '+e.message;render()}}
async function axRemove(){const E=AX.ed;if(!E.arm){E.arm=true;render();return}
  const em=AX.sel;AX.busy=true;render();
  try{const sh=(ACC.list||[]).find(x=>String(x.emailAddress).toLowerCase()===em);if(sh&&!PREVIEW){await accFetch('/'+sh.id+'?supportsAllDrives=true',{method:'DELETE'});logAccess(em,sh.role==='writer'?'Can use the hub':'View only','Removed')}else if(sh&&PREVIEW)ACC.list=ACC.list.filter(x=>x!==sh);
    const o=pageAccess();delete o[em];await setCfg('Page access',JSON.stringify(o));const C=rpContacts();if(C[em]){delete C[em];await setCfg('Repair contacts',JSON.stringify(C))}
    if(!PREVIEW)await loadAccess();try{await syncLocks()}catch(e){}
    AX.busy=false;AX.sel='';AX.ed=null;toast(em+' removed');render()}catch(e){AX.busy=false;AX.msg='Not removed: '+e.message;render()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-axsel],[data-axf],[data-axdo]');if(!b)return;e.stopPropagation();e.preventDefault();
  if(b.dataset.axsel!==undefined){AX.sel=b.dataset.axsel;AX.ed=null;AX.msg='';render();return}
  if(b.dataset.axf){AX.f=b.dataset.axf;render();return}
  if(b.dataset.axdo==='save')axSave();else if(b.dataset.axdo==='remove')axRemove();else if(b.dataset.axdo==='norm'){AX.ed.arm=false;render()}},true);
document.addEventListener('change',e=>{const t=e.target;if(!AX.ed)return;
  if(t.id==='axCopy'&&t.value){axGrab();AX.ed.pages=new Set(pagesFor(t.value).filter(k=>k!=='mgr'&&k!=='mail'&&k!=='asg'));AX.ed.mgr=isMgr(t.value);render()}
  else if(t.dataset&&t.dataset.axpg||t.id==='axMgr'||t.id==='axMail')axGrab()});
document.addEventListener('input',e=>{if(e.target.id==='axQ'){AX.q=e.target.value;const pos=e.target.selectionStart;render();const n=document.getElementById('axQ');if(n){n.focus();n.setSelectionRange(pos,pos)}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&AX.sel&&view.tab==='settings'){AX.sel='';AX.ed=null;render()}});

/* ===== Email groups (Settings › Access): who shows up in the pick lists under To, everywhere the hub writes an email ===== */
const EG={ed:null,msg:'',busy:false,arm:-1,i:0};
function egLoad(){try{const g=JSON.parse((S.cfg&&S.cfg['email groups'])||'[]');return Array.isArray(g)?g:[]}catch(e){return []}}
function egCard(){if(!EG.ed)EG.ed=JSON.parse(JSON.stringify(egLoad()));const G=EG.ed;
  return `<div class="card spad"><div class="axbar" style="margin:0"><h2 class="sh" style="margin:0;flex:1">Email groups <span style="font-size:13px;color:#777;font-weight:400">(${G.length})</span></h2><button class="btn ghost sm" data-eg="addg">+ Group</button><button class="btn red sm" data-eg="save" ${EG.busy?'disabled':''}>${EG.busy?'Saving…':'Save groups'}</button></div>
  <p class="sub" style="margin:4px 0 10px">The group buttons under To on every email the hub opens. Someone can be in more than one group. ${esc(EG.msg)}</p>
  ${G.length?`<div class="egpills">${G.map((g,i)=>`<button type="button" data-eg="pick" data-i="${i}" class="${i===EG.i?'on':''}">${esc(g.name||'New group')}<span class="n">${g.people.filter(p=>p.e).length}</span></button>`).join('')}</div>`:''}
  ${(()=>{const i=Math.min(EG.i,G.length-1);if(i<0)return '<p class="sub">No groups yet. Click + Group.</p>';const g=G[i];return `<div class="egg"><div class="axbar" style="margin:0 0 6px"><input class="in" data-egn="${i}" value="${esc(g.name)}" style="flex:1;font-weight:600">${EG.arm===i?`<span style="color:var(--red);font-weight:600">Remove this group?</span><button class="btn red sm" data-eg="delg" data-i="${i}">Yes, remove</button><button class="btn ghost sm" data-eg="nodel">Cancel</button>`:`<button class="btn ghost sm" data-eg="delg" data-i="${i}" style="color:var(--red)">Remove group</button>`}</div>
    <table class="t stab"><thead><tr><th>Name</th><th>Email</th><th>What they do</th><th></th></tr></thead><tbody>${g.people.map((p,j)=>`<tr><td><input class="in" data-egp="${i},${j},n" value="${esc(p.n)}"></td><td><input class="in" data-egp="${i},${j},e" value="${esc(p.e)}" style="min-width:220px"></td><td><input class="in" data-egp="${i},${j},r" value="${esc(p.r||'')}"></td><td><button class="btn ghost sm" data-eg="delp" data-i="${i}" data-j="${j}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table>
    <button class="btn ghost sm" data-eg="addp" data-i="${i}" style="margin-top:6px">+ Person</button></div>`})()}</div>`}
document.addEventListener('input',e=>{const t=e.target;if(!EG.ed||!t.dataset)return;
  if(t.dataset.egn!==undefined){const g=EG.ed[+t.dataset.egn];if(g)g.name=t.value}
  else if(t.dataset.egp){const [i,j,f]=t.dataset.egp.split(',');const p=(EG.ed[+i]||{people:[]}).people[+j];if(p)p[f]=t.value}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-eg]');if(!b||!EG.ed)return;e.stopPropagation();const a=b.dataset.eg,i=+b.dataset.i,G=EG.ed;
  if(a==='pick'){EG.i=i;EG.arm=-1;render();return}
  if(a==='nodel'){EG.arm=-1;render();return}
  if(a==='addg'){G.push({name:'New group',people:[{n:'',e:'',r:''}]});EG.i=G.length-1}
  else if(a==='addp'){G[i].people.push({n:'',e:'',r:''})}
  else if(a==='delp'){G[i].people.splice(+b.dataset.j,1)}
  else if(a==='delg'){if(EG.arm!==i){EG.arm=i;render();return}G.splice(i,1);EG.arm=-1;EG.i=Math.max(0,i-1)}
  else if(a==='save'){egSave();return}
  EG.msg='Not saved yet.';render()},true);
async function egSave(){const G=EG.ed.map(g=>({name:String(g.name||'').trim(),people:g.people.map(p=>({n:String(p.n||'').trim(),e:String(p.e||'').trim(),r:String(p.r||'').trim()})).filter(p=>p.e)})).filter(g=>g.name);
  const bad=[];G.forEach(g=>g.people.forEach(p=>{if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.e))bad.push(p.e)}));
  if(bad.length){EG.msg='Fix these emails first: '+bad.join(', ');return render()}
  if(JSON.stringify(G)===String(S.cfg['email groups']||'')){EG.msg='Nothing changed.';render();return}
  EG.busy=true;render();try{const v=JSON.stringify(G);await setCfg('Email groups',v);S.cfg['email groups']=v;EG.ed=JSON.parse(v);EG.msg='Saved. Everyone sees the new groups the next time they open an email.';logAdd([['Settings','Email groups','Groups','',G.length+' groups']])}catch(e){EG.msg='Not saved: '+e.message}EG.busy=false;render()}
