/* ===== Equipment: everything Fleetio has assigned to 640, checked against what's actually used =====
   Source: Fleetio's nightly "640 and 642 Vehicle Report" (forwarded to Gmail by the "640 Fleetio to Gmail" flow).
   Use: THD's morning check-in sheet (trailers) + hub check-ins (tractors, trailers, moffetts, box trucks).
   'Equipment notes' tab: A Date, B Unit, C Issue, D Action, E Note, F By — what someone did about a mismatch. */
const EQ={fleet:null,at:0,err:'',busy:false,notes:null,cat:'Trailers',q:'',open:{}};
const EQ_DAYS=14;
const eqCat=t=>/TRACTOR/i.test(t)?'Tractors':/PUP/i.test(t)?'Pup':/TRAILER/i.test(t)?'Trailers':/MOFFETT/i.test(t)?'Moffetts':/TRUCK BOX/i.test(t)?'Box trucks':/TRUCK FLAT/i.test(t)?'Straight trucks':/CAR/i.test(t)?'Cars':'Other';
const eqLoves=t=>/TRAILER FLAT|TRUCK FLAT/i.test(t);          /* Loves repairs trailers and straight trucks only */
const eqFdcHome=l=>!l||/5824|FDC|GRAND PRAI/i.test(l);
const eqDown=s=>/out of service|major repair/i.test(s);   /* Unseated = no operator assigned, not broken */
async function eqLoad(force){if(EQ.busy||(EQ.fleet&&!force))return;EQ.busy=true;
  try{if(!EQ.notes&&!PREVIEW){const [n]=await batchGet(["'Equipment notes'!A2:F"]);EQ.notes=(n||[]).map(r=>({date:String(r[0]||''),unit:String(r[1]||'').trim().toUpperCase(),issue:r[2]||'',action:r[3]||'',note:r[4]||'',by:r[5]||''})).filter(x=>x.unit)}
    if(!mailOn())throw new Error('Gmail isn\'t connected on this hub');
    const r=await mfetch(`${GM}/messages?q=${encodeURIComponent('subject:"Vehicle Report" newer_than:30d')}&maxResults=5`);if(!r.ok)throw new Error('mail '+r.status);
    const id=(((await r.json()).messages)||[])[0]?.id;if(!id){EQ.err='none';return}
    const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),e=await gmAttach(m),f=e&&(e.csv||[])[0];if(!f)throw new Error('no CSV on the Fleetio email');
    eqParse(new TextDecoder().decode(f.bytes));
    EQ.at=+m.internalDate||Date.now();EQ.err=''}
  catch(e){EQ.err=e.message}finally{EQ.busy=false}}
function eqParse(text){
  const rows=csvRows(text),h=rows[0].map(x=>String(x).replace(/^\uFEFF/,'').trim()),c=n=>h.findIndex(x=>x.toLowerCase().startsWith(n.toLowerCase()));
    const I={name:c('Name'),loc:c('Domiciled'),grp:c('Group'),year:c('Year'),make:c('Make'),model:c('Model'),type:c('Type'),status:c('Status'),op:c('Operator'),mgr:c('Manager'),own:c('Ownership'),rent:c('Rental Type'),oos:c('OOS')};
    EQ.fleet=rows.slice(1).map(r=>({unit:String(r[I.name]||'').trim().toUpperCase(),loc:String(r[I.loc]||'').trim(),grp:r[I.grp]||'',ymm:[r[I.year],r[I.make],r[I.model]].filter(Boolean).join(' '),type:r[I.type]||'',status:r[I.status]||'',op:String(r[I.op]||'').trim(),mgr:String(r[I.mgr]||'').trim(),own:r[I.own]||'',rent:r[I.rent]||'',oos:String(r[I.oos]||'').trim()}))
      .filter(x=>x.unit&&/640/.test(x.grp)&&!/turned in/i.test(x.status));
}
/* who used which unit which day: THD check-in (trailers) + hub check-ins (everything) */
function eqUse(){const U={},add=(u,date,name,src)=>{u=String(u||'').trim().toUpperCase();if(!u||!date)return;(U[u]=U[u]||[]).push({date,name,src})};
  (typeof trAll==='function'&&TR.rows?trAll():[]).forEach(x=>{if(x.trailer&&!x.note)add(x.trailer,x.date,x.name,'THD')});
  (CI.rows||[]).forEach(x=>{['tractor','trailer','trailer2','moffett','box'].forEach(k=>add(x[k],x.date,x.name,'Check-in'))});
  Object.values(U).forEach(L=>L.sort((a,b)=>pd(b.date)-pd(a.date)));return U}
function eqNote(unit,issue){const L=(EQ.notes||[]).filter(x=>x.unit===unit&&x.issue===issue);return L[L.length-1]||null}
function eqData(){const F=EQ.fleet||[],by=Object.fromEntries(F.map(x=>[x.unit,x])),U=eqUse(),now=Date.now(),cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-EQ_DAYS);
  const recent=u=>(U[u]||[]).filter(x=>pd(x.date)>=cut),repDay=EQ.at?new Date(EQ.at):null,handled=(u,iss)=>{const n=eqNote(u,iss);return n&&repDay&&pd(n.date)>=new Date(repDay.getFullYear(),repDay.getMonth(),repDay.getDate())?n:null};
  const grpOf=n=>{const p=byName(n);return p?p.group:''};
  /* 1. used at FDC but Fleetio has it with a DFS driver or a store */
  /* trailers and moffetts are an FDC pool (nobody assigned); tractors are assigned to drivers, so only a DFS operator counts there */
  const pool=x=>/Trailers|Moffetts/.test(eqCat(x.type));
  const dfs=F.filter(x=>x.type&&!/CAR/i.test(x.type)&&eqCat(x.type)!=='Pup'&&recent(x.unit).length&&((x.op&&grpOf(x.op)==='DFS')||(pool(x)&&!eqFdcHome(x.loc))))
    .map(x=>({x,use:recent(x.unit),og:x.op?grpOf(x.op)||'not in People':'',done:handled(x.unit,'dfs'),last:eqNote(x.unit,'dfs')}));
  /* 2. down on the Loves tracker but THD still sent it out after the date down */
  const trk=T.trk||[],going=trk.map(o=>{const d=pd(o['Date Down']),u=String(o['Unit #']).toUpperCase(),n=eqNote(u,'going'),sd=n&&n.action==='Still down'?pd(n.date):null,base=sd&&d&&sd>d?sd:d;
    return {o,u,sd:sd?n:null,days:(U[u]||[]).filter(y=>y.src==='THD'&&base&&pd(y.date)>base)}}).filter(z=>z.days.length&&!(EQ.fixed||{})[trkKey(z.o)]);
  /* 3. Fleetio vs Loves */
  const onTrk=new Set(trk.map(o=>String(o['Unit #']).toUpperCase())),fvl=[];
  trk.forEach(o=>{const u=String(o['Unit #']).toUpperCase(),f=by[u];if(!f)fvl.push({u,what:`On the Loves tracker (down ${o['Date Down']}), not in Fleetio's 640 list`});else if(!eqDown(f.status))fvl.push({u,what:`Down on the Loves tracker since ${o['Date Down']}, Fleetio says ${f.status}`})});
  F.filter(x=>eqLoves(x.type)&&eqDown(x.status)&&!onTrk.has(x.unit)).forEach(x=>fvl.push({u:x.unit,what:`${x.status} in Fleetio${x.oos?' ('+x.oos.slice(0,70)+')':''}, not on the Loves tracker`,add:true}));
  /* 4. used but not in Fleetio (e.g. absorbed units) */
  const nf=Object.entries(U).filter(([u,L])=>!by[u]&&L.some(y=>pd(y.date)>=cut)&&/^\w{4,}$/.test(u)).map(([u,L])=>({u,n:L.filter(y=>pd(y.date)>=cut).length,last:L[0],done:handled(u,'fleetio'),lastNote:eqNote(u,'fleetio')}));
  /* 5. rentals and spare leases nobody used in 14+ days */
  const idle=F.filter(x=>!/CAR|EXPENSE/i.test(x.type)&&eqCat(x.type)!=='Pup'&&(/rental/i.test(x.own)||/spare/i.test(x.status))&&!eqDown(x.status)&&!recent(x.unit).length).map(x=>({x,last:(U[x.unit]||[])[0]}));
  /* 6. down units repaired outside Loves (tractors, moffetts, box trucks) */
  const other=F.filter(x=>!eqLoves(x.type)&&eqDown(x.status)&&eqCat(x.type)!=='Cars');
  const fix=dfs.filter(z=>!z.done).length+going.length+fvl.length+nf.filter(z=>!z.done).length;
  return {F,U,by,dfs,going,fvl,nf,idle,other,fix}}
function eqCount(){if(!EQ.fleet)return 0;try{return eqData().fix}catch(e){return 0}}
function rEquip(){if(!EQ.fleet&&!EQ.busy&&EQ.err!=='none'&&!EQ.err){eqLoad().then(()=>{if(view.tab==='equip')render()})}
  if(!T.trk&&!T.trkErr&&!T.trkBusy)thdTracker().catch(()=>{});if(!CI.rows)ciLoad().then(()=>{if(view.tab==='equip')render()});if(!TR.rows)trLoad().then(()=>{if(view.tab==='equip')render()});
  const head=`<h1>Equipment</h1><p class="sub">${EQ.at?`Fleetio report from ${esc(new Date(EQ.at).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}))} · `:''}What Fleetio has assigned to 640 (Turned In left out), checked against THD's check-in sheet and hub check-ins.</p>`;
  if(EQ.busy&&!EQ.fleet)return head+'<div class="card" style="padding:14px">Reading the Fleetio report…</div>';
  if(EQ.err==='none')return head+'<div class="card" style="padding:14px">No Fleetio Vehicle Report in Gmail yet. It comes in every evening around 8 PM, and the hub reads it within 15 minutes of that.</div>';
  if(EQ.err)return head+`<div class="card" style="padding:14px;border-left:4px solid var(--red)">Couldn't read the Fleetio report: ${esc(EQ.err)}. <button class="btn ghost sm" data-eq="reload">Try again</button></div>`;
  const D=eqData(),F=D.F,cnt=c=>F.filter(x=>eqCat(x.type)===c),st=L=>{const g={};L.forEach(x=>{g[x.status]=(g[x.status]||0)+1});return Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([k,v])=>v+' '+k.toLowerCase()).join(' · ')};
  const kp=(l,L,bad)=>`<div class="stat ${bad?'bad':''}"><div class="k">${l}</div><div class="v">${L.length}</div><div class="sub" style="margin:0;font-size:12px">${esc(st(L))}</div></div>`;
  const sec=(k,t,n,bad,body,note)=>`<details class="card eqsec" data-eqsec="${k}" ${EQ.open[k]!==false?'open':''}><summary><b>${t}</b> <span class="tag ${n?bad?'bad':'':'ok'}">${n}</span></summary>${note?`<p class="sub" style="margin:4px 0 8px">${note}</p>`:''}${n?body:'<p class="sub" style="margin:4px 0 0">Nothing here.</p>'}</details>`;
  const tbl=(hd,rows)=>`<div class="scroll"><table class="t"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const dl=L=>L.slice(0,8).map(y=>y.date.replace(/\/\d{4}$/,'')).join(' ')+(L.length>8?' …':'');
  const fixSel=(u,iss,opts)=>`<select class="in" data-eqfix="${esc(u)}" data-iss="${iss}" style="max-width:220px"><option value="">Mark what was done…</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`;
  const catL=['Trailers','Tractors','Moffetts','Box trucks','Straight trucks','Cars'],q=EQ.q.trim().toUpperCase();
  const all=F.filter(x=>eqCat(x.type)===EQ.cat&&(!q||x.unit.includes(q)||x.op.toUpperCase().includes(q))).sort((a,b)=>a.unit.localeCompare(b.unit));
  return head+`<div class="summary" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${kp('Tractors',cnt('Tractors'))}${kp('Trailers',cnt('Trailers'))}${kp('Moffetts / Palfingers',cnt('Moffetts'))}${kp('Box / straight trucks',[...cnt('Box trucks'),...cnt('Straight trucks')])}
    <div class="stat ${D.fix?'bad':''}"><div class="k">To fix</div><div class="v" style="${D.fix?'color:var(--red)':''}">${D.fix}</div><div class="sub" style="margin:0;font-size:12px">mismatches below</div></div>
    <div class="stat"><div class="k">Idle ${EQ_DAYS}+ days</div><div class="v">${D.idle.length}</div><div class="sub" style="margin:0;font-size:12px">rentals and spares</div></div></div>
  <div class="bar" style="margin:0 0 10px"><button class="btn ghost sm" data-eq="reload">${EQ.busy?'Reading…':'↻ Re-read Fleetio report'}</button><span class="sub" style="margin:0">Use = THD's check-in sheet and hub check-ins. The pup trailer is left out of the checks.</span></div>
  ${sec('dfs','Used at FDC but assigned to DFS in Fleetio',D.dfs.filter(z=>!z.done).length,true,tbl(['Unit','Used at FDC (last 14 days)','Fleetio has it as','Fleetio manager',''],D.dfs.map(z=>`<tr style="${z.done?'opacity:.55':''}"><td><b>${esc(z.x.unit)}</b><div class="sub" style="margin:0">${esc(eqCat(z.x.type).replace(/s$/,''))}</div></td><td>${z.use.length} day${z.use.length>1?'s':''}<div class="sub" style="margin:0">${esc(dl(z.use))}</div></td><td>${z.x.op?`${esc(z.x.op)} <span class="tag ${z.og==='DFS'?'bad':''}">${esc(z.og)}</span>`:'No operator'}<div class="sub" style="margin:0">${esc(z.x.loc||'no home')}</div></td><td>${esc(z.x.mgr)}</td><td>${z.last?`<span class="tag warn">${esc(z.last.action)} · ${esc(z.last.by)} ${esc(z.last.date)}</span><br>`:''}${fixSel(z.x.unit,'dfs',['Move to FDC pool in Fleetio','Give back to the DFS driver','THD fixes their sheet','Other'])}</td></tr>`)),'Anyone can pull these at the FDC. Fleetio should show them in the FDC pool (no operator, home 5824) unless a DFS driver really has them. Marking what was done hides it until the next Fleetio report; if Fleetio still shows it wrong, it comes back.')}
  ${sec('going','Down on the Loves tracker but still going out',D.going.length,true,tbl(['Trailer','Down since','On THD\'s check-in after that',''],D.going.map(z=>`<tr><td><b>${esc(z.u)}</b></td><td>${esc(z.o['Date Down'])} · ${esc(z.o['Reason / Complaint']||z.o['Repair Category']||'')}${z.sd?`<div class="sub" style="margin:0">Marked still down ${esc(z.sd.date)} by ${esc(z.sd.by)}, used again since</div>`:''}</td><td><span class="tag bad">${esc(dl(z.days))}</span></td>
    <td style="white-space:nowrap"><button class="btn ghost sm" data-eq="stilldown" data-u="${esc(z.u)}" data-k="${esc(trkKey(z.o))}">Still down</button> <button class="btn ghost sm" data-eq="fixed" data-u="${esc(z.u)}" data-k="${esc(trkKey(z.o))}">${EQ.arm===trkKey(z.o)?'Tap again: take it off the tracker':'It\'s fixed'}</button></td></tr>`)),'<b>Still down</b> keeps it on the tracker and notes that drivers were told not to pull it. It comes back here only if it goes out again. <b>It\'s fixed</b> checks it off on the tracker, which moves it to the Archive tab.')}
  ${sec('fvl','Fleetio vs the Loves tracker',D.fvl.length,true,tbl(['Unit','Problem',''],D.fvl.map(z=>`<tr><td><b>${esc(z.u)}</b></td><td>${esc(z.what)}</td><td>${z.add?`<button class="btn ghost sm" data-eq="trkadd" data-u="${esc(z.u)}">Add to tracker</button>`:''}</td></tr>`)),'Trailers and straight trucks only. Tractors, moffetts and box trucks go to their own repair vendor.')}
  ${sec('nf','Used but not in Fleetio\'s 640 list',D.nf.filter(z=>!z.done).length,false,tbl(['Unit','Used (last 14 days)','Last','' ],D.nf.map(z=>`<tr style="${z.done?'opacity:.55':''}"><td><b>${esc(z.u)}</b></td><td>${z.n} time${z.n>1?'s':''}</td><td>${esc(z.last.date)} · ${esc(z.last.name||'')}</td><td>${z.lastNote?`<span class="tag warn">${esc(z.lastNote.action)} · ${esc(z.lastNote.date)}</span><br>`:''}${fixSel(z.u,'fleetio',['Asked to add to Fleetio','Not ours, THD fixes their sheet','Other'])}</td></tr>`)),'Includes the equipment taken over from the other carrier until it shows up in Fleetio.')}
  ${sec('idle',`Rentals and spares not used in ${EQ_DAYS}+ days`,D.idle.length,false,tbl(['Unit','Type','Status','Owned','Last used'],D.idle.map(z=>`<tr><td><b>${esc(z.x.unit)}</b></td><td>${esc(z.x.type)}</td><td>${esc(z.x.status)}</td><td>${esc(z.x.own)}${z.x.rent?' · '+esc(z.x.rent):''}</td><td>${z.last?esc(z.last.date)+' · '+esc(z.last.name||''):'Not seen'}</td></tr>`)),'Leases in use are left out. "Not seen" means no check-in has recorded it; tractors and moffetts only show up once they\'re checked in.')}
  ${sec('other','Down, repaired outside Loves',D.other.length,false,tbl(['Unit','Type','Status','Fleetio note','Manager'],D.other.map(x=>`<tr><td><b>${esc(x.unit)}</b></td><td>${esc(x.type)}</td><td>${esc(x.status)}</td><td class="nt">${esc(x.oos)}</td><td>${esc(x.mgr)}</td></tr>`)),'Tractors, moffetts, Palfingers and box trucks. These go to their own vendor with a separate email.')}
  <div class="card" style="padding:12px 14px"><div class="bar" style="margin:0 0 8px"><b>All equipment</b><span style="flex:1"></span><input class="in" id="eqQ" placeholder="Search a unit or driver" value="${esc(EQ.q)}" style="width:220px"></div>
  <div class="bar" style="margin:0 0 8px">${catL.map(c=>`<button class="chip ${EQ.cat===c?'on':''}" data-eqcat="${c}">${c} <span class="fct">${cnt(c).length}</span></button>`).join('')}</div>
  ${tbl(['Unit','Status','Year / make','Home','Fleetio operator','Last used','By'],all.map(x=>{const L=D.U[x.unit]||[];return `<tr><td><b>${esc(x.unit)}</b>${x.own==='Rental'?' <span class="tag warn">Rental</span>':''}</td><td><span class="tag ${eqDown(x.status)?'bad':/spare/i.test(x.status)?'':'ok'}">${esc(x.status)}</span></td><td>${esc(x.ymm)}</td><td class="sub" style="margin:0">${esc(x.loc)}</td><td>${esc(x.op)}</td><td>${L[0]?esc(L[0].date):''}</td><td>${L[0]&&L[0].name?`<button class="lnk" data-look="${esc(L[0].name)}">${esc(L[0].name)}</button>`:''}</td></tr>`}))}</div>`}
async function eqFix(unit,iss,action,note0){if(!action)return;let note=note0||'';if(action==='Other'){note=prompt('What was done?')||'';if(!note)return}
  const row=[todayStr(),unit,iss,action,note,String(me||'').split('@')[0]];
  try{if(!PREVIEW)await appendRows("'Equipment notes'!A:F",[row],{log:false});(EQ.notes=EQ.notes||[]).push({date:row[0],unit,issue:iss,action,note,by:row[5]});toast('Saved');render()}catch(e){toast('Not saved: '+e.message)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq],[data-eqcat]');if(!b)return;e.stopPropagation();
  if(b.dataset.eqcat){EQ.cat=b.dataset.eqcat;render();return}
  const a=b.dataset.eq;if(a==='reload'){EQ.err='';eqLoad(true).then(render);render()}
  else if(a==='stilldown')eqStillDown(b.dataset.u,b.dataset.k);
  else if(a==='fixed'){if(EQ.arm!==b.dataset.k){EQ.arm=b.dataset.k;render();setTimeout(()=>{if(EQ.arm===b.dataset.k){EQ.arm='';render()}},5000)}else{EQ.arm='';eqFixed(b.dataset.u,b.dataset.k)}}
  else if(a==='trkadd'){trkAddForm().then(()=>{const i=document.getElementById('taU');if(i){i.value=b.dataset.u;trkAddList()}})}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.eqfix)eqFix(t.dataset.eqfix,t.dataset.iss,t.value)});
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.eqsec)EQ.open[d.dataset.eqsec]=d.open},true);
document.addEventListener('input',e=>{if(e.target.id==='eqQ'){EQ.q=e.target.value;const pos=e.target.selectionStart;render();const n=document.getElementById('eqQ');if(n){n.focus();n.setSelectionRange(pos,pos)}}});
/* Driver Lookup: moffetts and tractors the driver had, from check-ins */
function ciLookupCard(name){if(!CI.rows){ciLoad().then(()=>{if(view.tab==='lookup')render()});return '<div class="empty">Loading check-ins…</div>'}
  const rng=CI.rng||30,cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-(rng==='all'?99999:rng));
  const L=CI.rows.filter(x=>x.name===name&&pd(x.date)>=cut).sort((a,b)=>pd(b.date)-pd(a.date)||String(b.time).localeCompare(String(a.time))),tot=CI.rows.filter(x=>x.name===name).length;
  const mk=u=>{const f=EQ.fleet&&EQ.fleet.find(x=>x.unit===u);return f&&f.ymm?` <span class="sub" style="margin:0">${esc(f.ymm.split(' ').slice(1,2).join(''))}</span>`:''};
  return `<section class="card blk"><h3>Moffetts and tractors</h3><p class="sub" style="margin:0 0 8px">From check-ins. Anyone can pull any moffett or trailer at the FDC, so this is who had which unit, which day.</p>
  <div class="bar"><div class="seg">${[[30,'Last 30 days'],[90,'Last 90 days'],['all','All']].map(([k,t])=>`<button class="btn ${rng===k?'dark':'ghost'} sm" data-cirng="${k}">${t}</button>`).join(' ')}</div><span class="sub" style="margin:0">${L.length} of ${tot}</span></div>
  ${L.length?`<div class="scroll" style="max-height:520px"><table class="t sticky"><thead><tr><th>Date</th><th>Moffett</th><th>Tractor / truck</th><th>Trailer</th><th>Checked in by</th><th>Notes</th></tr></thead><tbody>
  ${L.map(x=>`<tr><td>${esc(x.date)}</td><td>${x.moffett?`<b>${esc(x.moffett)}</b>${mk(x.moffett)}`:''}</td><td>${esc(x.tractor||x.box)}</td><td>${esc(x.trailer)}${x.trailer2?' / '+esc(x.trailer2):''}</td><td>${esc(x.by)}</td><td>${x.mofFrom?`<span class="tag warn">moffett came from ${esc(x.mofFrom)}</span> `:''}${+x.defects?`<span class="tag bad">${x.defects} defect${+x.defects>1?'s':''}</span> `:''}${x.paper==='Missing'?'<span class="tag bad">paperwork missing</span> ':''}${esc(x.notes)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub" style="margin:0">No check-ins for this range.</p>'}</section>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cirng]');if(!b)return;e.stopPropagation();const v=b.dataset.cirng;CI.rng=v==='all'?'all':+v;render()},true);

/* down on the tracker but still going out: keep it down, or call it fixed */
async function eqStillDown(u,k){const why=prompt(`${u} stays down. Anything to add? (optional)`,'Told drivers not to pull it');if(why===null)return;
  const by=String(me||'').split('@')[0],d=todayStr();
  try{const f=await trkFresh(),hit=f.rows.filter(x=>trkKey(x.o)===k),cu=f.h.indexOf('Estes Manager Update')+1;
    if(hit.length===1&&cu){const old=String(hit[0].o['Estes Manager Update']||'').trim(),line=`${d} still down, ${why||'pulled from use'} (${by})`;
      await trkPut([{range:`'Repair Tracker'!${colL(cu)}${hit[0].row}`,values:[[old?old+'\n'+line:line]]}])}
    await eqFix(u,'going','Still down',why);setTimeout(()=>thdTracker(),1500)}
  catch(e){toast('Not saved: '+e.message)}}
async function eqFixed(u,k){try{const f=await trkFresh(),hit=f.rows.filter(x=>trkKey(x.o)===k);if(hit.length!==1)throw new Error(hit.length?'that unit is on the tracker twice for the same date, fix it in the sheet':'that unit is no longer on the tracker');
    const cc=f.h.findIndex(x=>/^estes (check-?off|review)/i.test(x))+1;if(!cc)throw new Error('no Estes Check-Off column on the tracker');
    await trkPut([{range:`'Repair Tracker'!${colL(cc)}${hit[0].row}`,values:[['Yes']]}]);
    (EQ.fixed=EQ.fixed||{})[k]=1;T.trkArch=T.trkArch||{};T.trkArch[k]=Date.now();await eqFix(u,'going','Fixed');toast(u+' checked off. It moves to the Archive tab within a minute.');setTimeout(()=>thdTracker(),70000)}
  catch(e){toast('Not saved: '+e.message)}}
