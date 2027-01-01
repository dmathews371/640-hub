/* ===== Check-in (FDC and ProHub, at the door when drivers come back) =====
   Tabs: 'Check-ins' A Record, B Date, C Time, D Checked in by, E By email, F Driver, G Employee key, H Group, I Route ID, J Route,
         K Tractor, L Trailer, M Trailer turn 2, N Moffett, O Box / straight truck, P Paperwork, Q Route checked, R Defects, S Moffett came from, T Notes, U Source
         'Defects' A Defect, B Record, C Date, D Unit type, E Unit, F Severity, G What's wrong, H Photo, I Reported by, J Driver, K Status, L Loves tracker, M Closed by, N Closed at
   Prefill: route and trailer from dispatch + THD's check-in sheet (after Change covers/swaps); tractor, moffett and box unit from the driver's last check-in. */
const CI={rows:null,defs:null,busy:false,q:'',f:null};
const CI_GROUPS={includes:g=>grpIs(g,'checkin')}   /* groups that check in: GROUP_KIND in hub-core */;
const ciTagSpot=t=>t==='Trailer'?'on the glad hand':t==='Moffett'?'on the steering wheel':'on the driver side door handle';
const CI_SEV=['Cosmetic','Needs repair','Out of service'];
const CI_UNITS=['Tractor','Trailer','Moffett','Box truck','Straight truck'];
const ciNum=v=>String(v||'').trim().toUpperCase();
async function ciLoad(force){if(CI.rows&&!force)return;if(PREVIEW){CI.rows=CI.rows||[];CI.defs=CI.defs||[];return}
  try{const [a,d]=await batchGet(["'Check-ins'!A2:V","'Defects'!A2:W"]);CI.at=Date.now();
    CI.rows=(a||[]).map((r,i)=>({row:i+2,id:r[0]||'',date:String(r[1]||''),time:String(r[2]||''),by:r[3]||'',byEm:r[4]||'',name:r[5]||'',key:r[6]||'',group:r[7]||'',rid:String(r[8]||''),route:r[9]||'',tractor:ciNum(r[10]),trailer:ciNum(r[11]),trailer2:ciNum(r[12]),moffett:ciNum(r[13]),box:ciNum(r[14]),paper:r[15]||'',checked:r[16]||'',defects:r[17]||'',mofFrom:r[18]||'',notes:r[19]||'',src:r[20]||'',edited:r[21]||''})).filter(x=>x.name&&x.date).filter((x,i,A)=>A.findIndex(y=>y.id===x.id)===i);  /* a record id counts once even if it was saved twice */
    CI.defs=(d||[]).map((r,i)=>({row:i+2,id:r[0]||'',rec:r[1]||'',date:String(r[2]||''),type:r[3]||'',unit:ciNum(r[4]),sev:r[5]||'',what:r[6]||'',by:r[8]||'',name:r[9]||'',status:r[13]?'Fixed':r[16]?'Sent':(r[10]==='Fixed'?'Fixed':'Open'),loves:r[11]||'',closedBy:r[12]||'',closedAt:String(r[13]||''),prob:r[14]||'',vendor:r[15]||'',sentBy:r[16]||'',sentAt:r[17]||'',tag:r[18]||'',loc:r[19]||'',stage:r[20]||'',eta:String(r[21]||''),hist:String(r[22]||'')})).filter(x=>x.unit);
    CI.err=''}catch(e){CI.err=e.message;CI.at=Date.now();CI.rows=CI.rows||[];CI.defs=CI.defs||[]}}   /* 12/26: a failed read waits a minute before trying again (it used to retry twice a second all night: 401s at 6:28 PM 12/25) */
async function ciRowOf(id){const [a]=await batchGet(["'Check-ins'!A2:A"]);const i=(a||[]).findIndex(r=>r[0]===id);if(i<0)throw new Error('that check-in is no longer on the sheet');return i+2}
/* who should check in today: routed FDC/ProHub drivers (after covers) */
/* 12/23 review: a route-file name written "Last, First" shows as "First Last"; managers on the Staff list are never expected to check in;
   a cover on turn 2 only puts the cover driver on the list too (they check in for that turn) */
const ciFlip=n=>String(n||'').replace(/^\s*([^,]+),\s*(.+?)\s*$/,'$2 $1');
const ciStaff=n=>{const k=mgK(ciFlip(n));return (typeof staffNames==='function'?staffNames():[]).concat(typeof ST!=='undefined'&&ST.staff?ST.staff.map(x=>x.name):[]).some(s=>mgK(s)===k)};
function ciRouted(date){const h=(R.hist||{})[date];if(!h||!h.routes)return [];const out=new Map();
  h.routes.forEach(r=>{if(!r.id)return;const p=byKey(r.key)||byName(r.name)||byName(ciFlip(r.name)),rid=String(r.id);
    const turns=(typeof trAt==='function'?trAt(date,rid):[]).filter(x=>!x.note).sort((a,b)=>a.turn-b.turn),nt=Math.max(1,new Set(turns.map(x=>x.turn)).size);
    const base=p?p.name:ciFlip(r.name),who=new Map();
    for(let t=1;t<=nt;t++){const c=typeof rcFor==='function'?rcFor(date,rid,t):null,cov=c&&c.driver&&c.driver!==(c.orig||'')?c.driver:'';const n=cov||base;if(!who.has(n))who.set(n,!!cov)}
    /* a manager or other staff running a route (on the route file or as the cover) checks in like a driver (Dave 12/24: Alton on a relay) */
    who.forEach((isCov,name)=>{const pp=person(name)||(isCov?null:p),st=!pp&&ciStaff(name);if(st)name=ciShow(name);
      if(pp&&!CI_GROUPS.includes(pp.group)&&!/RELAY|FDC/i.test(String(r.truck||r.route||r.id||'')))return;/* a DFS floater on an FDC route checks in like anyone else */
      const o=out.get(name)||{name,p:pp,routes:[],cover:isCov,staff:st};
      o.routes.push({rid,label:shortRoute(r.truck)||rid,start:r.start||'',t1:turns[0]?turns[0].trailer:'',t2:turns[1]?turns[1].trailer:''});out.set(name,o)})});
  return [...out.values()]}
/* trailers across all of a driver's routes, in order: a relay's two turns can be two routes (DAL3T1 + DAL3T2) (1/1: turn 2 trailer was never saved) */
function ciTrl(x){const L=[];(x&&x.routes||[]).forEach(r=>[r.t1,r.t2].forEach(t=>{if(t)L.push(t)}));return L}
function ciLast(name,field){const L=(CI.rows||[]).filter(x=>x.name===name&&x[field]).sort((a,b)=>pd(b.date)-pd(a.date)||String(b.time).localeCompare(String(a.time)));return L[0]?L[0][field]:''}
function ciLastHolder(field,unit,notName){if(!unit)return null;const L=(CI.rows||[]).filter(x=>x[field]===unit).sort((a,b)=>pd(b.date)-pd(a.date)||String(b.time).localeCompare(String(a.time)));const x=L[0];return x&&x.name!==notName?x:null}
function ciToday(){const d=todayStr();return (CI.rows||[]).filter(x=>x.date===d)}
/* routed drivers with no check-in for a past day (or today after 5 PM): used by Routing and the to-do */
/* only days since the hub took over check-in count (the old app missed most returns) */
function ciStart(){const h=(CI.rows||[]).filter(x=>x.src==='Hub').map(x=>pd(x.date)).filter(Boolean);return h.length?new Date(Math.min(...h)):null}
function ciMissing(date){if(!CI.rows)return [];const d=pd(date),now=new Date(),st=ciStart();if(!d||!st||d<st)return [];const today=pd(todayStr());if(d>today||(+d===+today&&now.getHours()<17))return [];
  /* 12/23 review: someone coded off that day (called out, sick, off…) isn't a missed check-in; Routing shows "Called out, no cover entered" for them */
  const done=new Set(CI.rows.filter(x=>x.date===date).map(x=>x.name)),OFF=codesOf('out','away','gone');
  return ciRouted(date).filter(x=>{if(done.has(x.name))return false;const a=S.att.find(y=>y.name===x.name&&y.date===date);return !(a&&OFF.includes(a.code))})}
function rCheckin(){if(!CI.rows){ciLoad().then(()=>{if(view.tab==='checkin')render()});return '<h1>Check-in</h1><p class="sub">Loading…</p>'}
  if(typeof rpLovesSync==='function')rpLovesSync();
  if(CI.f)return ciForm();
  if(CI.view==='repairs')return rRepairs();
  const d=todayStr(),routed=ciRouted(d),done=ciToday(),doneN=new Set(done.map(x=>x.name)),q=CI.q.trim().toLowerCase();
  const out=routed.filter(x=>!doneN.has(x.name)).sort((a,b)=>String(a.routes[0].start).localeCompare(String(b.routes[0].start))||a.name.localeCompare(b.name));
  const total=new Set([...routed.map(x=>x.name),...doneN]).size,pct=total?Math.round(doneN.size/total*100):0;
  const hit=x=>!q||x.name.toLowerCase().includes(q)||x.routes.some(r=>r.label.toLowerCase().includes(q)||r.t1.includes(q.toUpperCase()));
  const others=q?S.people.filter(p=>p.status==='Active'&&CI_GROUPS.includes(p.group)&&!doneN.has(p.name)&&!routed.some(x=>x.name===p.name)&&p.name.toLowerCase().includes(q)).slice(0,6):[];
  const card=(x)=>`<button class="cid" data-ci="open" data-n="${esc(x.name)}"><span><b>${esc(ciShow(x.name))}</b><span class="sub">${x.routes.map(r=>`${esc(r.label)}${r.t1?' · Trailer '+esc(r.t1):''}${r.t2?' · T2 '+esc(r.t2):''}`).join(' / ')}${x.cover?' · covering':''}</span></span><span class="tag warn">Out</span></button>`;
  const had=(CI.rows||[]).some(x=>x.src==='Old app'),old=isAdmin()&&!(CI.rows||[]).some(x=>x.src==='Hub'&&pd(x.date)<pd(todayStr()));
  const rpN=typeof rpToSend==='function'?rpToSend(false).length:0;
  return `<div class="bar" style="margin:0"><h1 style="margin:0;flex:1">Check-in</h1><button class="btn ${rpN?'red':'ghost'} sm" data-rp="open">Repairs to send${rpN?' ('+rpN+')':''}</button></div><p class="sub">${esc(new Date().toLocaleDateString('en-US',{weekday:'long',month:'numeric',day:'numeric'}))} · FDC and ProHub · DFS doesn't check in</p>
  ${CI.err?`<div class="card" style="border-left:4px solid var(--red);padding:10px 14px">Couldn't load check-ins: ${esc(CI.err)}</div>`:''}
  ${old?`<div class="card" style="padding:10px 14px;display:flex;gap:10px;align-items:center"><span class="sub" style="margin:0;flex:1">${had?'Old check-ins are in. If anyone still checked drivers in on the old app today, bring those over too (nothing gets doubled).':'Bring the old check-in app\'s records (since 11/19) into the hub so driver and moffett history doesn\'t start empty.'} Only you and Erik see this, and it goes away after the first full day on the hub.</span><button class="btn ghost sm" data-ci="import">${CI.imp?esc(CI.imp):had?'Bring over newer ones':'Bring over old check-ins'}</button></div>`:''}
  <div class="ciprog"><b>${doneN.size} of ${total}</b><div class="cibar"><i style="width:${pct}%"></i></div><span class="sub" style="margin:0">checked in</span></div>
  <input class="in ciq" id="ciQ" placeholder="Find a driver, route or trailer" value="${esc(CI.q)}" autocomplete="off">
  ${!R.hist||!R.hist[d]?'<p class="sub">Today\'s routes aren\'t loaded yet. You can still find any FDC or ProHub driver by name.</p>':''}
  ${out.filter(hit).length?`<div class="cisec">Still out (${out.filter(hit).length})</div>${out.filter(hit).map(card).join('')}`:routed.length&&!q?'<div class="card" style="padding:12px 14px">Everyone routed today is checked in.</div>':''}
  ${others.length?`<div class="cisec">Not routed today</div>${others.map(p=>`<button class="cid" data-ci="open" data-n="${esc(p.name)}"><span><b>${esc(p.name)}</b><span class="sub">${esc(p.group)} · ${esc(p.position)}</span></span></button>`).join('')}`:''}
  ${done.length?`<div class="cisec">Checked in (${done.length})</div>${done.filter(x=>!q||x.name.toLowerCase().includes(q)).sort((a,b)=>String(b.time).localeCompare(String(a.time))).map(x=>`<button class="cid done" data-ci="edit" data-id="${esc(x.id)}" title="Open to change"><span><b>${esc(x.name)}</b><span class="sub">${esc(x.time)} · ${esc(ciBy(x))}${x.trailer?' · Trailer '+esc(x.trailer):''}${x.paper==='Missing'?' · paperwork missing':''}</span></span>${+x.defects?`<span class="tag bad">${x.defects} defect${+x.defects>1?'s':''}</span>`:'<span class="tag ok">In</span>'}${x.edited?'<span class="tag" title="'+esc(x.edited)+'">edited</span>':''}</button>`).join('')}`:''}`}
function ciEdit(id){const r=(CI.rows||[]).find(x=>x.id===id);if(!r)return;const x=ciRouted(r.date).find(y=>y.name===r.name),rt=x&&x.routes[0],p=person(r.name),tl=ciTrl(x);
  CI.f={edit:id,name:r.name,p,x,date:r.date,rid:r.rid,route:r.route,start:rt?rt.start:'',thd1:tl[0]||'',thd2:tl[1]||'',tractor:r.tractor,trailer:r.trailer,trailer2:r.trailer2,moffett:r.moffett,box:r.box,isBox:!!r.box&&!r.tractor,
    paper:r.paper||'Turned in',checked:r.checked||'Yes',def:false,defs:[],notes:r.notes||''};render();window.scrollTo(0,0)}
function ciOpen(name){const d=todayStr(),x=ciRouted(d).find(y=>y.name===name),p=person(name);
  const r=x&&x.routes[0],box=p&&/box|bopis/i.test(p.position),tl=ciTrl(x);
  CI.f={name,p,x,date:d,rid:r?r.rid:'',route:x?x.routes.map(y=>y.label).join(' + '):'',start:r?r.start:'',
    thd1:tl[0]||'',thd2:tl[1]||'',tractor:box?'':ciLast(name,'tractor'),trailer:tl[0]||'',trailer2:tl[1]||'',moffett:box?'':ciLast(name,'moffett'),box:box?ciLast(name,'box'):'',isBox:!!box,
    paper:'Turned in',checked:'Yes',def:null,defs:[],notes:''};
  render();window.scrollTo(0,0);if(!T.trk&&!T.trkBusy)thdTracker().then(()=>{if(CI.f&&CI.f.name===name)ciKeep()}).catch(()=>{});if(typeof eqLoad==='function'&&!EQ.fleet)eqLoad().then(()=>{if(CI.f&&CI.f.name===name)ciKeep()})}
/* redraw the form without losing the box the cursor is in */
function ciKeep(){const a=document.activeElement,k=a&&a.dataset&&a.dataset.cif,pos=a&&a.selectionStart;render();if(k){const n=document.querySelector(`[data-cif="${k}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}}}
/* unit dropdowns: Fleetio's 640 units for that kind of equipment, plus units used lately that Fleetio doesn't have yet (absorbed equipment) */
const CI_KIND={tractor:['Tractors','Straight trucks'],trailer:['Trailers'],trailer2:['Trailers'],moffett:['Moffetts'],box:['Box trucks']};
function ciDL(k){const F=(typeof EQ!=='undefined'&&EQ.fleet)||[],seen=new Set(),o=[];
  F.filter(x=>CI_KIND[k].includes(eqCat(x.type))).sort((a,b)=>eqDown(a.status)-eqDown(b.status)||a.unit.localeCompare(b.unit,undefined,{numeric:true}))
    .forEach(x=>{seen.add(x.unit);o.push(`<option value="${esc(x.unit)}">${esc([x.status,x.op||x.loc].filter(Boolean).join(' · '))}</option>`)});
  const key=k==='trailer2'?'trailer':k,cut=Date.now()-30*864e5;
  (CI.rows||[]).filter(x=>pd(x.date)>=cut).forEach(x=>[x[key],key==='trailer'?x.trailer2:''].forEach(u=>{u=ciNum(u);if(u&&!seen.has(u)){seen.add(u);o.push(`<option value="${esc(u)}">${F.length?'Not in Fleetio':'Used lately'}</option>`)}}));
  return `<datalist id="cidl-${k}">${o.join('')}</datalist>`}
function ciUnitTag(u){u=ciNum(u);if(!u)return '';
  const tk=(T.trk||[]).find(o=>String(o['Unit #']).toUpperCase()===u);if(tk)return `<span class="tag bad">Down on the Loves tracker since ${esc(String(tk['Date Down']).replace(/\/\d{4}$/,''))}${tk['Reason / Complaint']?', '+esc(String(tk['Reason / Complaint']).slice(0,40)):''}. Don't send it.</span>`;
  const offTrk=x=>x.vendor===LOVES&&T.trk&&!T.trkErr&&T.trk.length&&!T.trk.some(o=>String(o['Unit #']).toUpperCase()===x.unit);
  const df=(CI.defs||[]).filter(x=>x.unit===u&&x.sev==='Out of service'&&x.status!=='Fixed'&&!offTrk(x)).pop();if(df)return `<span class="tag bad">Reported out of service ${esc(df.date.replace(/\/\d{4}$/,''))}: ${esc((df.prob||df.what).slice(0,40))}. Don't send it unless it's fixed.</span>`;
  const F=(typeof EQ!=='undefined'&&EQ.fleet)||null;if(!F)return '';const x=F.find(y=>y.unit===u);
  return !x?'<span class="tag off">not in Fleetio</span>':eqDown(x.status)?`<span class="tag bad">${esc(x.status)} in Fleetio</span>`:''}
function ciForm(){const f=CI.f,mh=ciLastHolder('moffett',ciNum(f.moffett),f.name);
  const fld=(k,l,src)=>`<label class="ciu"><span>${l}</span><input class="in" data-cif="${k}" value="${esc(f[k]||'')}" list="cidl-${k}" placeholder="Pick or type" autocapitalize="characters" autocomplete="off">${ciUnitTag(f[k])}${src||''}${ciDL(k)}</label>`;
  const m=(a,b)=>a&&b&&ciNum(a)===ciNum(b)?'<span class="tag ok">match</span>':'';
  const seg=(k,opts)=>`<div class="ciseg">${opts.map(o=>`<button type="button" class="${f[k]===o?'on':''}${o==='Missing'||o==='No'?' neg':''}" data-cis="${k}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
  return `<div class="cihead"><button class="btn ghost sm" data-ci="back">‹ Back</button><h1 style="margin:0">${f.edit?'Change check-in: ':'Check in '}${esc(ciShow(f.name))}</h1></div>${f.edit?(()=>{const r=CI.rows.find(x=>x.id===f.edit)||{};return `<p class="sub">Checked in ${esc(r.time||'')} by ${esc(r.by||'')}${r.edited?' · edited '+esc(r.edited):''}. Defects already reported stay as they are; add new ones below.</p>`})():''}
  <div class="card cicard"><p class="sub" style="margin:0 0 6px">${f.route?`${esc(f.route)}${f.start?' · routed '+esc(f.start):''} · filled from dispatch and THD's check-in sheet`:'Not routed today'}</p>
  ${f.isBox?fld('box','Box truck',''):fld('tractor','Tractor / truck','')}
  ${f.isBox?'':fld('trailer','Trailer',m(f.trailer,f.thd1))}${f.thd2||f.trailer2||(f.x&&f.x.routes.length>1)?fld('trailer2','Trailer turn 2',m(f.trailer2,f.thd2)):''}
  ${f.isBox?'':fld('moffett','Moffett',mh?`<span class="tag warn">last: ${esc(mh.name)} ${esc(mh.date.replace(/\/\d{4}$/,''))}</span>`:'')}
  <p class="sub" style="margin:4px 0 0">Change a unit only if it's different: tap the box for the list of 640 units, or type one that isn't listed.${f.thd1?' A different trailer than THD\'s sheet saves as a swap.':''}</p>
  <div class="cil">Paperwork</div>${seg('paper',['Turned in','Missing'])}
  <div class="cil">Route checked</div>${seg('checked',['Yes','No'])}
  <div class="cil">${f.edit?'Any new defects?':'Anything broken?'}</div><div class="ciseg"><button type="button" class="${f.def===false?'on':''}" data-ci="nodef">No defects</button><button type="button" class="${f.def?'on neg':''}" data-ci="yesdef">Yes</button></div>
  ${f.def?f.defs.map((d,i)=>`<div class="cidef"><div class="bar" style="margin:0 0 6px"><b style="font-size:13px">Defect ${i+1}</b><span style="flex:1"></span>${f.defs.length>1?`<button class="btn ghost sm" data-ci="deldef" data-i="${i}">Remove</button>`:''}</div>
    <div class="ciseg">${CI_UNITS.filter(u=>f.isBox?u!=='Tractor'&&u!=='Moffett':u!=='Box truck').map(u=>`<button type="button" class="${d.type===u?'on':''}" data-cid="${i}" data-k="type" data-v="${u}">${u}</button>`).join('')}</div>
    <div class="ciseg">${CI_PROB.map(o=>`<button type="button" class="${d.prob===o?'on':''}" data-cid="${i}" data-k="prob" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>
    <div class="ciseg">${CI_SEV.map(s=>`<button type="button" class="${d.sev===s?'on'+(s==='Out of service'?' neg':''):''}" data-cid="${i}" data-k="sev" data-v="${s}">${s}</button>`).join('')}</div>
    <input class="in" data-cidt="${i}" placeholder="What's wrong" value="${esc(d.what||'')}" style="width:100%">
    ${d.sev==='Out of service'?`<p class="sub" style="margin:6px 0 0;color:var(--red)">Red tag it: ${ciTagSpot(d.type)}, with today's date, a short description and your name. Only the tech takes it off.</p><div class="ciseg" style="margin-top:4px">${['Red tagged','Not tagged yet'].map(o=>`<button type="button" class="${d.tag===o?'on'+(o!=='Red tagged'?' neg':''):''}" data-cid="${i}" data-k="tag" data-v="${o}">${o}</button>`).join('')}</div>`:''}
  ${venFor(d)===LOVES?`<label class="sub" style="display:block;margin:6px 0 0">Goes on the Loves tracker as<select class="in" data-cidc="${i}" style="width:100%;margin-top:4px">${['<option value="">Repair category</option>',...(T.eqCats||[]).map(c=>`<option ${d.cat===c?'selected':''}>${esc(c)}</option>`)].join('')}</select></label>`:venFor(d)?`<p class="sub" style="margin:6px 0 0">Goes to <b>${esc(venFor(d))}</b>. A manager sends it from Repairs to send.</p>`:d.sev&&d.prob&&d.sev!=='Cosmetic'?'<p class="sub" style="margin:6px 0 0">No vendor set for this one. It shows under Repairs to send › No vendor set.</p>':''}
  </div>`).join('')+`<button class="btn ghost sm" data-ci="adddef" style="margin-top:6px">+ Another defect</button>`:''}
  <div class="cil">Notes (optional)</div><input class="in" data-cif="notes" value="${esc(f.notes)}" style="width:100%">
  <div class="err" id="ciErr"></div>
  <button class="btn red cigo" data-ci="save">${CI.busy?'Saving…':'Check in'}</button></div>`}
/* names from dispatch come as "Last, First" when they aren't on People (managers covering a route): show them the normal way */
function ciShow(n){n=String(n||'');const m=n.match(/^([^,]+),\s*(.+)$/);return m&&!person(n)?m[2]+' '+m[1]:n}
/* who checked in: their name from Settings > Access when the sheet only has their email handle */
function ciBy(x){const b=String(x.by||'').trim();if(b&&/\s/.test(b))return b;return (x.byEm&&whoName(x.byEm))||(b&&whoName(b))||b}
async function ciSave(){const f=CI.f,err=document.getElementById('ciErr');if(!f||CI.busy)return;
  if(!ciNum(f.tractor)&&((f.p&&f.p.group==='FDC')||/FDC|relay/i.test(String(f.route||'')))){err.textContent='Add the tractor. Tap the box for the list, or type the unit number.';return}
  if(f.def===null){err.textContent='Tap No defects or Yes.';return}
  if(f.def){for(const d of f.defs){if(!d.type||!d.prob||!d.sev||!String(d.what||'').trim()){err.textContent='Each defect needs the unit, the problem, how bad, and what\'s wrong.';return}
    if(d.sev==='Out of service'&&!d.tag){err.textContent='Tap Red tagged or Not tagged yet on each out-of-service defect.';return}
    if(venFor(d)===LOVES&&!d.cat){err.textContent='Pick the repair category for the Loves tracker.';return}}}
  CI.busy=true;render();
  /* someone else may have checked this driver in since the page loaded: look at the sheet, not the page */
  if(!PREVIEW&&!f.edit){try{await ciLoad(true);const dup=CI.rows.find(x=>x.date===f.date&&x.name===f.name);
    if(dup){CI.busy=false;render();const er=document.getElementById('ciErr');if(er)er.textContent=`${f.name} was already checked in at ${dup.time} by ${dup.by}. Go back and tap them under Checked in to change it.`;return}}catch(e){CI.busy=false;render();const er=document.getElementById('ciErr');if(er)er.textContent='Couldn\'t check whether '+f.name+' is already checked in ('+e.message+'). Nothing was saved. Try again.';return}}
  const old=f.edit?(CI.rows||[]).find(x=>x.id===f.edit):null;
  if(f.edit&&!old){CI.busy=false;render();const er=document.getElementById('ciErr');if(er)er.textContent='That check-in is gone from the sheet. Refresh the page.';return}
  const now=new Date(),d=f.date,id=f.edit||'CI-'+(([m,dd,y])=>y+m.padStart(2,'0')+dd.padStart(2,'0'))(d.split('/'))+'-'+Math.random().toString(16).slice(2,8).toUpperCase();
  const by=String(me||'').split('@')[0],time=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const mh=ciLastHolder('moffett',ciNum(f.moffett),f.name),notes=[];
  try{const row=[id,d,time,by,me,f.name,f.p?f.p.key:'',f.p?f.p.group:'',f.rid,f.route,ciNum(f.tractor),ciNum(f.trailer),ciNum(f.trailer2),ciNum(f.moffett),ciNum(f.box),f.paper,f.checked,f.def?f.defs.length:0,mh?`${mh.name} ${mh.date}`:'',f.notes,'Hub'];
    const nOld=old?(+old.defects||0):0;
    const ciSum=r=>[r[9]&&'route '+r[9],r[10]&&'tractor '+r[10],r[11]&&'trailer '+r[11],r[12]&&'trailer 2 '+r[12],r[13]&&'moffett '+r[13],r[14]&&'box '+r[14],r[15]&&'paperwork '+r[15]].filter(Boolean).join(', ');
    const was0=old?ciSum([0,0,0,0,0,0,0,0,0,old.route,old.tractor,old.trailer,old.trailer2,old.moffett,old.box,old.paper]):'';
    if(old&&!f.def&&ciSum(row)===was0&&String(f.checked||'')===String(old.checked||'')&&String(f.notes||'')===String(old.notes||'')){CI.busy=false;render();const er=document.getElementById('ciErr');if(er)er.textContent='Nothing changed.';return}
    if(old){/* edit: keep who/when it was first checked in, update the rest, stamp the edit */
      row[1]=old.date;row[2]=old.time;row[3]=old.by;row[4]=old.byEm;row[17]=nOld+(f.def?f.defs.length:0);row[18]=old.mofFrom||row[18];row[20]=old.src||'Hub';
      const ed=`${todayStr().replace(/\/\d{4}$/,'')} ${time} by ${by}`;if(!PREVIEW){const r0=await ciRowOf(old.id);
      await write([{range:`'Check-ins'!K${r0}:T${r0}`,values:[row.slice(10,20)]},{range:`'Check-ins'!V${r0}`,values:[[old.edited?old.edited+'; '+ed:ed]]}],{log:false});}
      Object.assign(old,{tractor:row[10],trailer:row[11],trailer2:row[12],moffett:row[13],box:row[14],paper:f.paper,checked:f.checked,defects:String(row[17]),notes:f.notes,edited:old.edited?old.edited+'; '+ed:ed})}
    if(old)logAdd([['Check-ins',f.name,'Check-in '+old.date+' edited',was0,ciSum(row)]]);
    else{await appendRows("'Check-ins'!A:U",[row],{log:false});logAdd([['Check-ins',f.name,'Checked in '+d,'',ciSum(row)]]);
    CI.rows.push({id,date:d,time,by,byEm:me,name:f.name,key:row[6],group:row[7],rid:f.rid,route:f.route,tractor:row[10],trailer:row[11],trailer2:row[12],moffett:row[13],box:row[14],paper:f.paper,checked:f.checked,defects:String(row[17]),mofFrom:row[18],notes:f.notes,src:'Hub'})}
    if(f.def&&f.defs.length){const unitOf=t=>t==='Tractor'?ciNum(f.tractor):t==='Trailer'?ciNum(f.trailer):t==='Moffett'?ciNum(f.moffett):ciNum(f.box||f.tractor);
      const drows=f.defs.map((x,i)=>[id+'-D'+(nOld+i+1),id,d,x.type,unitOf(x.type),x.sev,x.what.trim(),'',by,f.name,'Open','','','',x.prob,venFor(x),'','',x.sev==='Out of service'?(x.tag==='Red tagged'?'Yes':'No'):'',RP_FDC]);
      for(let i=0;i<f.defs.length;i++){const x=f.defs[i];if(venFor(x)===LOVES&&drows[i][4]){
        try{await trkAddUnit(drows[i][4],x.cat,d,x.what.trim()+' (check-in)');drows[i][11]='Added '+d}catch(e){drows[i][11]='Not added: '+e.message;notes.push('Loves tracker: '+e.message)}}}
      /* defects go in without touching the managers-only close-out columns (M:N) */
      for(const r of drows){const ir=await appendRows("'Defects'!A:L",[r.slice(0,12)],{log:false});await write([{range:`'Defects'!O${ir}:T${ir}`,values:[r.slice(14,20)]}],{log:false})}logAdd(drows.map(r=>['Repairs',r[3]+' '+r[4],'Reported at check-in','',[r[14],r[5],r[15]].filter(Boolean).join(' · ')+' ('+f.name+')']));drows.forEach((r,i)=>CI.defs.push({id:r[0],rec:id,date:d,type:r[3],unit:r[4],sev:r[5],what:r[6],by,name:f.name,status:'Open',loves:r[11],prob:r[14],vendor:r[15],tag:r[18],loc:r[19]}))}
    /* a different trailer than THD's sheet = a swap, same as Change on Routing */
    const sw=[[f.thd1,f.trailer,'1',old&&old.trailer],[f.thd2,f.trailer2,'2',old&&old.trailer2]].filter(([a,b,,was])=>a&&b&&ciNum(a)!==ciNum(b)&&(!old||ciNum(b)!==ciNum(was)));
    for(const [a,b,t] of sw){try{const turn=f.thd2?t:'Both',rr=[d,f.rid,f.route,turn,f.name,f.name,'',a,ciNum(b),'Other','Different trailer at check-in',by,time];
      await appendRows("'Route changes'!A:M",[rr],{log:false});logAdd([['Route changes',f.name,'Trailer swap at check-in ('+(f.route||f.rid)+')',a,ciNum(b)]]);RC.ver++;RC.rows.push({row:0,date:d,rid:f.rid,route:f.route,turn,orig:f.name,driver:f.name,typed:false,thd:a,trailer:ciNum(b),why:'Other',note:'Different trailer at check-in',by,at:time})}catch(e){notes.push('Swap not saved: '+e.message)}}
    if(f.paper==='Missing'&&!(old&&old.paper==='Missing')){try{const ir=await appendRows("'Driver Issues'!A:B",[[d,f.name]]);await write([{range:`'Driver Issues'!D${ir}:I${ir}`,values:[['Driver issue',`Paperwork not turned in at check-in${f.route?' ('+f.route+')':''}`,'None',by,'Open','']]}]);
      S.issues.push({row:ir,date:d,name:f.name,type:'Driver issue',what:'Paperwork not turned in at check-in',action:'None',mgr:by,open:'Open',closed:'',note:''})}catch(e){notes.push('Driver Issue not saved: '+e.message)}}
    if(old&&old.paper==='Missing'&&f.paper==='Turned in')notes.push('Paperwork now turned in: close the Driver Issue on Driver Issues');
    /* checked in = worked; only fills a blank attendance code */
    if(!old)try{const a=S.att.find(x=>x.name===f.name&&x.date===d);if(a&&!a.code&&!attLocked(d))await applyAtt(f.name,d,{code:'Routed',min:'',exc:false,doc:false,note:'From check-in'},me)}catch(e){}
    CI.busy=false;CI.f=null;CI.q='';toast(notes.length?(old?'Saved. ':'Checked in. ')+notes.join(' · '):f.name+(old?' updated':' checked in'),notes.length?8000:2400);render()}
  catch(e){CI.busy=false;render();const er=document.getElementById('ciErr');if(er)er.textContent='Not saved: '+e.message}}
/* one-time: bring the old check-in app's records over */
const CI_OLD='1UIFV4smmtEOxWbGCnWnKoepGtI2uGOwhNt7LvYXS6_M';
async function ciImport(){if(CI.imp)return;CI.imp='Reading the old app…';render();
  try{const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${CI_OLD}/values:batchGet?ranges=${encodeURIComponent('CheckIns!A2:W')}&ranges=${encodeURIComponent('Defects!A2:S')}`);if(!r.ok)throw new Error('old app sheet '+r.status);
    await ciLoad(true);/* compare against the sheet as it is now, so a second click (or a second person) can't bring rows over twice */
    const j=await r.json(),rows=(j.valueRanges[0].values||[]).filter(x=>x[0]&&x[5]),have=new Set((CI.rows||[]).map(x=>x.id));
    const iso=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${+m[2]}/${+m[3]}/${m[1]}`:String(s||'')};
    const tm=s=>{const m=String(s||'').match(/(\d{1,2}):(\d{2})/);if(!m)return '';let h=+m[1];const ap=h>=12?'PM':'AM';h=h%12||12;return `${h}:${m[2]} ${ap}`};
    const nm=n=>{const p=byName(String(n).replace(/\s+/g,' ').trim());return p?p.name:String(n).replace(/\s+/g,' ').trim()};
    const out=rows.filter(x=>!have.has(x[0])).map(x=>{const p=person(nm(x[5]));const defs=['16','17','18'].filter(i=>/^y/i.test(x[+i]||'')).length;
      return [x[0],iso(x[1]),tm(x[2]),x[3]||'',x[4]||'',nm(x[5]),x[6]||'',p?p.group:(x[7]||''),'',x[8]||'',ciNum(x[13]),ciNum(x[14]),'',ciNum(x[15]),ciNum(x[21]),x[10]||'',x[11]||'',defs,'',String(x[22]||'').trim(),'Old app']});
    for(let i=0;i<out.length;i+=200){CI.imp=`Saving ${Math.min(i+200,out.length)} of ${out.length}…`;render();await appendRows("'Check-ins'!A:U",out.slice(i,i+200),{log:false})}
    const hd=new Set((CI.defs||[]).map(x=>x.id)),od=(j.valueRanges[1].values||[]).filter(x=>x[0]&&x[4]&&!hd.has(x[0])).map(x=>[x[0],x[1]||'',iso(x[2]),x[3]||'',ciNum(x[4]),x[7]||'',x[8]||'',x[9]||'',x[10]||'',x[11]||'',x[13]||'Open','','','']);
    if(od.length)await appendRows("'Defects'!A:N",od,{log:false});logAdd([['Check-ins','Old check-in app','Brought over','',out.length+' check-ins'+(od.length?', '+od.length+' defects':'')]]);
    CI.imp='';await ciLoad(true);toast(`Brought over ${out.length} old check-ins${od.length?' and '+od.length+' defects':''}`)}
  catch(e){CI.imp='';toast('Not brought over: '+e.message)}render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ci],[data-cis],[data-cid]');if(!b)return;e.stopPropagation();const f=CI.f;
  if(b.dataset.cis){f[b.dataset.cis]=b.dataset.v;render();return}
  if(b.dataset.cid!==undefined){const d=f.defs[+b.dataset.cid];d[b.dataset.k]=b.dataset.v;if(venFor(d)===LOVES&&!T.eqCats)ciCats();render();return}
  const a=b.dataset.ci;
  if(a==='open')ciOpen(b.dataset.n);else if(a==='edit')ciEdit(b.dataset.id);else if(a==='back'){CI.f=null;render()}
  else if(a==='nodef'){f.def=false;f.defs=[];render()}else if(a==='yesdef'){f.def=true;if(!f.defs.length)f.defs=[{}];render()}
  else if(a==='adddef'){f.defs.push({});render()}else if(a==='deldef'){f.defs.splice(+b.dataset.i,1);render()}
  else if(a==='save')ciSave();else if(a==='import')ciImport()},true);
document.addEventListener('input',e=>{const t=e.target;if(t.id==='ciQ'){CI.q=t.value;const pos=t.selectionStart;render();const n=document.getElementById('ciQ');if(n){n.focus();n.setSelectionRange(pos,pos)}return}
  if(!CI.f)return;if(t.dataset.cif)CI.f[t.dataset.cif]=t.value;else if(t.dataset.cidt!==undefined)CI.f.defs[+t.dataset.cidt].what=t.value});
document.addEventListener('change',e=>{const t=e.target;if(CI.f&&t.dataset.cidc!==undefined)CI.f.defs[+t.dataset.cidc].cat=t.value;
  if(CI.f&&CI_KIND[t.dataset.cif]){CI.f[t.dataset.cif]=ciNum(t.value);if(ciPress)return;render()}});
/* leaving a unit box by tapping a button (Check in, No defects…) fires change first: redrawing then would swallow that tap, so let the button's own click redraw */
let ciPress=null;document.addEventListener('pointerdown',e=>{ciPress=e.target.closest&&e.target.closest('button');if(ciPress)setTimeout(()=>{ciPress=null},600)},true);
async function ciCats(){try{const r=await gfetch(`${TRK}/values/${encodeURIComponent('Lists!A2:A200')}`);if(r.ok){T.eqCats=((await r.json()).values||[]).map(x=>String(x[0]||'').trim()).filter(Boolean);render()}}catch(e){}}
