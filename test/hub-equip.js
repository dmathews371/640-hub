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
    const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${encodeURIComponent('subject:"Vehicle Report" newer_than:30d')}&maxResults=5`);if(!r.ok)throw new Error('mail '+r.status);
    const id=(((await r.json()).messages)||[])[0]?.id;if(!id){EQ.err='none';return}
    const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),e=await gmAttach(m),f=e&&(e.csv||[])[0];if(!f)throw new Error('no CSV on the Fleetio email');
    eqParse(new TextDecoder().decode(f.bytes));
    EQ.at=+m.internalDate||Date.now();EQ.up=/\[Uploaded\]/.test(((m.payload&&m.payload.headers)||[]).map(h=>h.value).join(' '));EQ.err=''}
  catch(e){EQ.err=e.message}finally{EQ.busy=false}}
/* Fleetio "Time in Status Since" (Central time): 07/03/2023 01:11:24 PM -> ms, 0 if blank */
function eqSince(v){const m=String(v||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?/i);if(!m)return 0;
  let h=+m[4];if(m[7]){h%=12;if(/p/i.test(m[7]))h+=12}const y=m[3].length===2?2000+(+m[3]):+m[3];return new Date(y,m[1]-1,+m[2],h,+m[5],+(m[6]||0)).getTime()}
function eqSinceTxt(f){if(!f||!f.since)return '';const d=new Date(f.since),n=Math.floor((Date.now()-f.since)/864e5);return 'since '+(d.getMonth()+1)+'/'+d.getDate()+'/'+String(d.getFullYear()).slice(2)+(n>=1?' ('+n+' day'+(n===1?'':'s')+')':' (today)')}
function eqParse(text){
  const rows=csvRows(text),h=rows[0].map(x=>String(x).replace(/^\uFEFF/,'').trim()),c=n=>{const e=h.findIndex(x=>x.toLowerCase()===n.toLowerCase());return e>=0?e:h.findIndex(x=>x.toLowerCase().startsWith(n.toLowerCase()))};
    const I={oc:h.findIndex(x=>x.toLowerCase()==='ownership custom'),name:c('Name'),loc:c('Domiciled'),grp:c('Group'),year:c('Year'),make:c('Make'),model:c('Model'),type:c('Type'),status:c('Status'),op:c('Operator'),mgr:c('Manager'),own:c('Ownership'),rent:c('Rental Type'),oos:c('OOS'),vin:c('VIN'),plate:c('License'),since:c('Time in Status Since'),svc:c('Serviced By'),link:c('Linked Vehicles')};
    EQ.fleet=rows.slice(1).map(r=>({unit:String(r[I.name]||'').trim().toUpperCase(),loc:String(r[I.loc]||'').trim(),grp:r[I.grp]||'',ymm:[r[I.year],r[I.make],r[I.model]].filter(Boolean).join(' '),type:r[I.type]||'',status:r[I.status]||'',op:String(r[I.op]||'').trim(),mgr:String(r[I.mgr]||'').trim(),own:r[I.own]||'',rent:r[I.rent]||'',oos:String(r[I.oos]||'').trim(),vin:String(r[I.vin]||'').trim().toUpperCase(),plate:String(r[I.plate]||'').trim(),owner:I.oc>=0?String(r[I.oc]||'').trim():'',since:I.since>=0?eqSince(r[I.since]):0,svc:I.svc>=0?String(r[I.svc]||'').trim():'',link:I.link>=0?String(r[I.link]||'').trim():''}))
      .filter(x=>x.unit&&/640/.test(x.grp)&&!/turned in|^sold$|for sale/i.test(x.status))   /* not part of the fleet anymore (Dave 12/22) */;
}
/* who used which unit which day: THD check-in (trailers) + hub check-ins (everything) */
/* drivers often type a moffett or leased unit without Fleetio's letter prefix (070158B for WS070158B): map those to the Fleetio unit */
function eqAlias(){const F=EQ.fleet||[];if(EQ._al&&EQ._alN===F.length)return EQ._al;const m={},dup=new Set();
  F.forEach(x=>{const k=(x.unit.match(/^[A-Z]{1,4}(\d{4,}[A-Z]?)$/)||[])[1];if(k){if(m[k]&&m[k]!==x.unit)dup.add(k);else m[k]=x.unit}});dup.forEach(k=>delete m[k]);
  const have=new Set(F.map(x=>x.unit));Object.keys(m).forEach(k=>{if(have.has(k))delete m[k]});EQ._al=m;EQ._alN=F.length;return m}
let EQ_UC=null;function eqUse(){const tr=typeof TR!=='undefined'?TR.rows:null,ci=typeof CI!=='undefined'?CI.rows:null,st=[tr,tr&&tr.length,ci,ci&&ci.length,(EQ.fleet||[]).length];
  if(EQ_UC&&EQ_UC.st.every((x,i)=>x===st[i])&&Date.now()-EQ_UC.t<10000)return EQ_UC.U;const U=eqUse0();EQ_UC={st,U,t:Date.now()};return U}  /* speed: same inputs, same answer (Dave 12/28) */
function eqUse0(){const U={},al=eqAlias(),add=(u,date,name,src)=>{u=String(u||'').trim().toUpperCase();u=al[u]||u;if(!u||!date)return;(U[u]=U[u]||[]).push({date,name,src})};
  (typeof trAll==='function'&&TR.rows?trAll():[]).forEach(x=>{if(x.trailer&&!x.note)add(x.trailer,x.date,x.name,'THD')});
  (CI.rows||[]).forEach(x=>{['tractor','trailer','trailer2','moffett','box'].forEach(k=>add(x[k],x.date,x.name,'Check-in'))});
  Object.values(U).forEach(L=>L.sort((a,b)=>pdn(b.date)-pdn(a.date)));return U}
function eqNote(unit,issue){const L=(EQ.notes||[]).filter(x=>x.unit===unit&&x.issue===issue);return L[L.length-1]||null}
const eqData=memoT(eqData0,2000,()=>[EQ.fleet,(EQ.fleet||[]).length,(EQ.notes||[]).length,EQ.at,typeof CI!=='undefined'?(CI.rows||[]).length:0,typeof TR!=='undefined'?(TR.rows||[]).length:0,S.people.length]);
function eqData0(){const F=EQ.fleet||[],by=Object.fromEntries(F.map(x=>[x.unit,x])),U=eqUse(),now=Date.now(),cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-EQ_DAYS);
  const cutN=cut.getTime(),recent=u=>(U[u]||[]).filter(x=>pdn(x.date)>=cutN),repDay=EQ.at?new Date(EQ.at):null,handled=(u,iss)=>{const n=eqNote(u,iss);return n&&repDay&&pd(n.date)>=new Date(repDay.getFullYear(),repDay.getMonth(),repDay.getDate())?n:null};
  const grpOf=n=>{const p=byName(n);return p?p.group:''};
  /* 1. used at FDC but Fleetio has it with a DFS driver or a store */
  /* trailers and moffetts are an FDC pool (nobody assigned); tractors are assigned to drivers, so only a DFS operator counts there */
  const pool=x=>/Trailers|Moffetts/.test(eqCat(x.type));
  const dfs=F.filter(x=>x.type&&!/CAR/i.test(x.type)&&eqCat(x.type)!=='Pup'&&recent(x.unit).length&&((x.op&&grpOf(x.op)==='DFS')||(pool(x)&&!eqFdcHome(x.loc))))
    .map(x=>({x,use:recent(x.unit),og:x.op?grpOf(x.op)||'not in People':'',done:handled(x.unit,'dfs'),last:eqNote(x.unit,'dfs')}));
  /* 2. down on the Loves tracker but THD still sent it out after the date down */
  const trk=T.trk||[],going=trk.map(o=>{const d=pd(o['Date Down']),u=String(o['Unit #']).toUpperCase(),n=eqNote(u,'going'),sd=n&&n.action==='Still down'?pd(n.date):null,base=sd&&d&&sd>d?sd:d;
    return {o,u,f:by[u],sd:sd?n:null,days:(U[u]||[]).filter(y=>y.src==='THD'&&base&&pd(y.date)>base)}}).filter(z=>z.days.length&&!(EQ.fixed||{})[trkKey(z.o)]);
  /* 3. Fleetio vs Loves */
  const onTrk=new Set(trk.map(o=>String(o['Unit #']).toUpperCase())),fvl=[];
  const goingU=new Set(going.map(z=>z.u));
  trk.forEach(o=>{const u=String(o['Unit #']).toUpperCase(),f=by[u];if(goingU.has(u))return;if(!f)fvl.push({u,what:`On the Loves tracker (down ${o['Date Down']}), not in Fleetio's 640 list`});else if(!eqDown(f.status))fvl.push({u,what:`Down on the Loves tracker since ${o['Date Down']}, Fleetio says ${f.status}`})});
  F.filter(x=>eqLoves(x.type)&&eqDown(x.status)&&!onTrk.has(x.unit)).forEach(x=>fvl.push({u:x.unit,what:`${x.status} in Fleetio${x.oos?' ('+x.oos.slice(0,70)+')':''}, not on the Loves tracker`,add:true}));
  /* 4. used but not in Fleetio (e.g. absorbed units) */
  const nf=Object.entries(U).filter(([u,L])=>!by[u]&&L.some(y=>pd(y.date)>=cut)&&/^\w{4,}$/.test(u)).map(([u,L])=>({u,n:L.filter(y=>pd(y.date)>=cut).length,last:L[0],done:handled(u,'fleetio'),lastNote:eqNote(u,'fleetio')}));
  /* 5. rentals and spare leases nobody used in 14+ days */
  const idle=F.filter(x=>!/CAR|EXPENSE/i.test(x.type)&&eqCat(x.type)!=='Pup'&&(/rental/i.test(x.own)||/spare/i.test(x.status))&&!eqDown(x.status)&&!recent(x.unit).length).map(x=>({x,last:(U[x.unit]||[])[0]}));
  /* 6. down units repaired outside Loves (tractors, moffetts, box trucks) */
  const other=F.filter(x=>!eqLoves(x.type)&&eqDown(x.status)&&eqCat(x.type)!=='Cars');
  const fix=dfs.filter(z=>!z.done).length+going.length+fvl.length+nf.filter(z=>!z.done).length;
  /* 7. same problem on the same unit twice in 7 days, not fixed */
  const rg={},c7=Date.now()-7*864e5;(CI.defs||[]).filter(x=>x.status!=='Fixed'&&x.prob&&pd(x.date)>=c7).forEach(x=>{const k=x.unit+'|'+x.prob;(rg[k]=rg[k]||[]).push(x)});
  const rep=Object.values(rg).filter(L=>L.length>1).map(L=>({u:L[0].unit,type:L[0].type,prob:L[0].prob,L}));
  const td=todayStr(),fixedToday=(EQ.notes||[]).filter(n=>n.date===td).length;
  return {F,U,by,dfs,going,fvl,nf,idle,other,rep,fix:fix+rep.length,fixedToday,grpOf}}
/* whose unit: the Fleetio driver's group on People; no driver = FDC pool */
/* fleet count (Dave 12/22): every kind of unit, how many, whose, and how many are down */
function eqFleetCount(F,D){const cats=['Tractors','Straight trucks','Box trucks','Trailers','Pup','Moffetts','Cars','Other'],cols=[...groupsAll().map(g=>[g,g]),['pool','No driver'],['Other','Not in People']];
  const rows=cats.map(c=>{const L=F.filter(x=>eqCat(x.type)===c);if(!L.length)return null;const by={};L.forEach(x=>{const g=eqGrp(x,D);by[g]=(by[g]||0)+1});
    return {c,n:L.length,by,down:L.filter(x=>eqDown(x.status)).length,rent:L.filter(x=>/rental/i.test(x.own)).length}}).filter(Boolean);
  const tot=k=>rows.reduce((a,r)=>a+(k==='n'?r.n:k==='down'?r.down:k==='rent'?r.rent:(r.by[k]||0)),0),z=n=>n?n:'<span class="sub">0</span>';
  const op=EQ.open.count!==undefined?EQ.open.count:true;
  return `<details class="card eqsec" data-eqsec="count" ${op?'open':''}><summary><b>Fleet count</b> <span class="tag">${tot('n')} units</span></summary>
   <div class="scroll"><table class="t"><thead><tr><th>Type</th><th>Total</th>${cols.map(([,l])=>`<th>${l}</th>`).join('')}<th>Down</th><th>Rentals</th></tr></thead><tbody>
   ${rows.map(r=>`<tr><td><a href="#" data-eqtile="${esc(r.c)}" style="color:inherit"><b>${esc(r.c==='Pup'?'Pup trailers':r.c)}</b></a></td><td><b>${r.n}</b></td>${cols.map(([k])=>`<td>${z(r.by[k]||0)}</td>`).join('')}<td>${r.down?`<span style="color:var(--red);font-weight:600">${r.down}</span>`:z(0)}</td><td>${z(r.rent)}</td></tr>`).join('')}
   <tr style="border-top:2px solid var(--line,#ddd)"><td><b>All units</b></td><td><b>${tot('n')}</b></td>${cols.map(([k])=>`<td><b>${tot(k)}</b></td>`).join('')}<td><b>${tot('down')}</b></td><td><b>${tot('rent')}</b></td></tr></tbody></table></div>
   <p class="sub" style="margin:6px 0 0">From the Fleetio report, Turned In left out. "Whose" goes by the operator Fleetio shows; "No driver" is the FDC pool. Down = out of service or in major repair. Click a type to see the units.</p></details>`}
function eqGrp(x,D){if(!x)return 'pool';if(!x.op)return 'pool';return D.grpOf(x.op)||'Other'}
const EQ_G={all:'Everyone',FDC:'FDC',DFS:'DFS',ProHub:'ProHub',pool:'FDC pool (no driver)'};
const eqGTag=g=>g==='pool'?'':`<button type="button" class="eqg ${g==='DFS'?'dfs':g==='FDC'?'fdc':g==='ProHub'?'ph':''}" data-eqg="${esc(g)}" title="Show only ${esc(g)}">${esc(g==='Other'?'not in People':g)}</button>`;
const eqKind=t=>({Trailers:'Trailer',Tractors:'Tractor',Moffetts:'Moffett',Pup:'Pup trailer','Box trucks':'Box truck','Straight trucks':'Straight truck',Cars:'Car'})[eqCat(t)]||String(t||'').toLowerCase();
function eqCount(){if(!EQ.fleet)return 0;try{return eqData().fix}catch(e){return 0}}
function rEquipOld(){if(!PREVIEW&&CI.rows&&!CI.rl&&Date.now()-(CI.at||0)>60000){CI.rl=1;ciLoad(true).finally(()=>{CI.rl=0;if(view.tab==='equip')render()})}if(!EQ.fleet&&!EQ.busy&&EQ.err!=='none'&&!EQ.err){eqLoad().then(()=>{if(view.tab==='equip')render()})}
  if(!T.trk&&!T.trkErr&&!T.trkBusy)thdTracker().catch(()=>{});if(!CI.rows)ciLoad().then(()=>{if(view.tab==='equip')render()});if(!TR.rows)trLoad().then(()=>{if(view.tab==='equip')render()});
  const head=`<h1>Equipment</h1><p class="sub">${EQ.at?`Fleetio report from ${esc(new Date(EQ.at).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}))} · `:''}What Fleetio has assigned to 640 (Turned In left out), checked against THD's check-in sheet and hub check-ins.</p>`;
  if(EQ.busy&&!EQ.fleet)return head+'<div class="card" style="padding:14px">Reading the Fleetio report…</div>';
  if(EQ.err==='none')return head+'<div class="card" style="padding:14px">No Fleetio Vehicle Report in Gmail yet. It comes in every evening around 8 PM, and the hub reads it within 15 minutes of that.</div>';
  if(EQ.err)return head+`<div class="card" style="padding:14px;border-left:4px solid var(--red)">Couldn't read the Fleetio report: ${esc(EQ.err)}. <button class="btn ghost sm" data-eq="reload">Try again</button></div>`;
  const D=eqData(),F=D.F,G=EQ.grp||'all',q=EQ.q.trim().toUpperCase(),sub=EQ.sub||'fix';
  /* filters: group chip + search, on every tab */
  const okX=(x,u,who)=>(G==='all'||eqGrp(x,D)===G)&&(!q||String(u||'').includes(q)||String(who||'').toUpperCase().includes(q)||(x&&x.op.toUpperCase().includes(q)));
  const okNF=z=>{const p=z.last&&byName(z.last.name),g=p?p.group:'pool';return (G==='all'||g===G)&&(!q||z.u.includes(q)||String(z.last&&z.last.name||'').toUpperCase().includes(q))};
  const going=D.going.filter(z=>okX(z.f,z.u,(z.days[z.days.length-1]||{}).name)),dfs=D.dfs.filter(z=>okX(z.x,z.x.unit)),fvl=D.fvl.filter(z=>okX(D.by[z.u],z.u)),nf=D.nf.filter(okNF),idle=D.idle.filter(z=>okX(z.x,z.x.unit)),other=D.other.filter(x=>okX(x,x.unit));
  const rep=D.rep.filter(z=>okX(D.by[z.u],z.u)),nFix=rep.length+going.length+dfs.filter(z=>!z.done).length+fvl.length+nf.filter(z=>!z.done).length;
  const cnt=c=>F.filter(x=>eqCat(x.type)===c),st=L=>{const g={};L.forEach(x=>{g[x.status]=(g[x.status]||0)+1});return Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([k,v])=>v+' '+k.toLowerCase()).join(' · ')};
  const kp=(l,L,cat)=>`<button type="button" class="stat eqtile" data-eqtile="${cat}"><div class="k">${l}</div><div class="v">${L.length}</div><div class="sub" style="margin:0;font-size:12px">${esc(st(L))}</div></button>`;
  const sec=(k,t,n,bad,body,note,dflt)=>{const op=EQ.open[k]!==undefined?EQ.open[k]:dflt;return `<details class="card eqsec" data-eqsec="${k}" ${op?'open':''}><summary><b>${t}</b> <span class="tag ${n?bad?'bad':'':'ok'}">${n}</span></summary>${note?`<p class="sub" style="margin:4px 0 8px">${note}</p>`:''}${n?body:'<p class="sub" style="margin:4px 0 0">Nothing here.</p>'}</details>`};
  const tbl=(hd,rows)=>`<div class="scroll"><table class="t"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const dl=L=>L.slice(0,8).map(y=>y.date.replace(/\/\d{4}$/,'')).join(' ')+(L.length>8?' …':'');
  const U_=u=>`<button type="button" class="lnk eqU" data-equ="${esc(u)}"><b>${esc(u)}</b></button>`,P_=n=>n?`<button type="button" class="lnk" data-eqq="${esc(n)}" title="Show everything with ${esc(n)}">${esc(n)}</button>`:'';
  const fixSel=(u,iss,opts)=>`<select class="in" data-eqfix="${esc(u)}" data-iss="${iss}" style="max-width:220px"><option value="">Mark what was done…</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`;
  const tabs=[['fix','To fix',nFix],['all','All equipment',0],['idle','Idle & rentals',idle.length],['other','Repairs outside Loves',other.length]];
  let out=head+`<div class="summary" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${kp('Tractors',cnt('Tractors'),'Tractors')}${kp('Trailers',cnt('Trailers'),'Trailers')}${kp('Moffetts / Palfingers',cnt('Moffetts'),'Moffetts')}${kp('Box / straight trucks',[...cnt('Box trucks'),...cnt('Straight trucks')],'Box trucks')}
    <button type="button" class="stat eqtile ${D.fix?'bad':''}" data-eqtile="fix"><div class="k">To fix</div><div class="v" style="${D.fix?'color:var(--red)':''}">${D.fix}</div><div class="sub" style="margin:0;font-size:12px">${D.fixedToday?`Marked today: ${D.fixedToday}`:'mismatches'}</div></button>
    <button type="button" class="stat eqtile" data-eqtile="idle"><div class="k">Idle ${EQ_DAYS}+ days</div><div class="v">${D.idle.length}</div><div class="sub" style="margin:0;font-size:12px">${D.idle.filter(z=>/rental/i.test(z.x.own)).length} rentals</div></button></div>
  ${eqFleetCount(F,D)}
  <div class="eqtabs">${tabs.map(([k,l,n])=>`<button type="button" class="${sub===k?'on':''}" data-eqsub="${k}">${l}${n?` <span class="n ${k==='fix'?'bad':''}">${n}</span>`:''}</button>`).join('')}<span style="flex:1"></span><button class="btn red sm" data-rp="addu" data-u="">+ Report a problem</button> <button class="btn ghost sm" data-eq="reload">${EQ.busy?'Reading…':'↻ Re-read Fleetio'}</button></div>
  <div class="bar" style="margin:0 0 10px">${Object.entries(EQ_G).map(([k,l])=>`<button class="chip ${G===k?'on':''}" data-eqg="${k}">${l}</button>`).join('')}<span style="flex:1"></span><input class="in" id="eqQ" placeholder="Search a unit or driver" value="${esc(EQ.q)}" style="width:220px">${EQ.q?'<button class="btn ghost sm" data-eq="clearq">Clear</button>':''}</div>`;
  if(sub==='fix'){
    const byMgr={};dfs.forEach(z=>{(byMgr[z.x.mgr||'No manager']=byMgr[z.x.mgr||'No manager']||[]).push(z)});
    const dfsRows=Object.entries(byMgr).sort((a,b)=>b[1].length-a[1].length).flatMap(([m,L])=>[`<tr class="eqmgr"><td colspan="4">${esc(m)} · ${L.filter(z=>!z.done).length} open</td></tr>`,...L.map(z=>`<tr style="${z.done?'opacity:.55':''}"><td>${U_(z.x.unit)}<div class="sub" style="margin:0">${esc(eqKind(z.x.type))}</div></td><td>${z.use.length} day${z.use.length>1?'s':''}<div class="sub" style="margin:0">${esc(dl(z.use))}</div></td><td>${z.x.op?`${P_(z.x.op)} ${eqGTag(eqGrp(z.x,D))}`:'No driver'}<div class="sub" style="margin:0">${esc(z.x.loc||'no home')}</div></td><td>${z.last?`<span class="tag warn">${esc(z.last.action)} · ${esc(z.last.date)}</span><br>`:''}${fixSel(z.x.unit,'dfs',['Moved it to 5824 - FDC in Fleetio','Wrong unit number on the check-in','Other'])}</td></tr>`)]);
    out+=sec('going','Down on the Loves tracker but still going out',going.length,true,tbl(['Trailer','Down since','Went out after that','Fleetio',''],going.map(z=>`<tr><td>${U_(z.u)}</td><td>${esc(z.o['Date Down'])} · ${esc(z.o['Reason / Complaint']||z.o['Repair Category']||'')}${z.sd?`<div class="sub" style="margin:0">Marked still down ${esc(z.sd.date)} by ${esc(z.sd.by)}, used again since</div>`:''}</td><td><span class="tag bad">${esc(dl(z.days))}</span><div class="sub" style="margin:0">${esc((z.days[0]||{}).name||'')}</div></td><td class="sub">${z.f?'says '+esc(z.f.status):'not in Fleetio'}</td>
      <td style="white-space:nowrap"><button class="btn ghost sm" data-eq="stilldown" data-u="${esc(z.u)}" data-k="${esc(trkKey(z.o))}">Still down</button> <button class="btn ghost sm" data-eq="fixed" data-u="${esc(z.u)}" data-k="${esc(trkKey(z.o))}">${EQ.arm===trkKey(z.o)?'Tap again: take it off the tracker':'It\'s fixed'}</button></td></tr>`)),'<b>Still down</b> keeps it on the tracker and notes that drivers were told not to pull it. It comes back here only if it goes out again. <b>It\'s fixed</b> checks it off on the tracker, which moves it to the Archive tab.',true)
    +sec('rep','Same problem reported twice in 7 days',rep.length,true,tbl(['Unit','Problem','Reports'],rep.map(z=>`<tr><td>${U_(z.u)}<div class="sub" style="margin:0">${esc(z.type)}</div></td><td>${esc(z.prob)}</td><td>${z.L.map(x=>`${esc(x.date.replace(/\/\d{4}$/,''))} · ${esc(x.name||'')} · ${esc(x.status==='Sent'?'sent to vendor':'not sent')}<div class="sub" style="margin:0">${esc(x.what)}</div>`).join('')}</td></tr>`)),'Reported again and still not marked fixed. Either the repair didn\'t happen or it didn\'t hold.',true)
    +sec('dfs','Used at FDC but assigned to DFS in Fleetio',dfs.filter(z=>!z.done).length,true,tbl(['Unit','Used at FDC (last 14 days)','Fleetio has it as',''],dfsRows),'Anyone can pull these at the FDC, so Fleetio should show them in the FDC pool (no driver, home 5824) unless a DFS driver really has them. Grouped by Fleetio manager. Marking what was done hides it until the next Fleetio report; if Fleetio still shows it wrong, it comes back.',true)
    +sec('fvl','Fleetio vs the Loves tracker',fvl.length,true,tbl(['Unit','Problem',''],fvl.map(z=>`<tr><td>${U_(z.u)}</td><td>${esc(z.what)}</td><td>${z.add?`<button class="btn ghost sm" data-eq="trkadd" data-u="${esc(z.u)}">Add to tracker</button>`:''}</td></tr>`)),'Trailers and straight trucks only. Tractors, moffetts and box trucks go to their own repair vendor.',false)
    +sec('nf','Used but not in Fleetio\'s 640 list',nf.filter(z=>!z.done).length,false,tbl(['Unit','Used (last 14 days)','Last',''],nf.map(z=>`<tr style="${z.done?'opacity:.55':''}"><td>${U_(z.u)}</td><td>${z.n} time${z.n>1?'s':''}</td><td>${esc(z.last.date)} · ${P_(z.last.name||'')}</td><td>${z.lastNote?`<span class="tag warn">${esc(z.lastNote.action)} · ${esc(z.lastNote.date)}</span><br>`:''}${fixSel(z.u,'fleetio',['Asked to add to Fleetio','Wrong unit number (typo)','Other'])}</td></tr>`)),'Includes the equipment taken over from the other carrier until it shows up in Fleetio. Group here is the last driver who used it.',false)}
  else if(sub==='idle'){const L=idle.slice().sort((a,b)=>(/rental/i.test(b.x.own)-/rental/i.test(a.x.own))||a.x.unit.localeCompare(b.x.unit,undefined,{numeric:true}));
    out+=`<div class="card" style="padding:12px 14px"><p class="sub" style="margin:0 0 8px">Rentals and spare leases nobody has used in ${EQ_DAYS}+ days. Rentals first, since those cost money sitting. Leases in use are left out.</p>${L.length?tbl(['Unit','Kind','Status','Owned','Last used'],L.map(z=>`<tr><td>${U_(z.x.unit)}${/rental/i.test(z.x.own)?' <span class="tag warn">Rental</span>':''}</td><td>${esc(eqKind(z.x.type))}</td><td>${esc(z.x.status)}</td><td>${esc(z.x.own)}${z.x.rent?' · '+esc(z.x.rent):''}</td><td>${z.last?esc(z.last.date)+' · '+P_(z.last.name||''):'<span class="sub" style="margin:0">Never checked in on the hub</span>'}</td></tr>`)):'<p class="sub">Nothing here.</p>'}</div>`}
  else if(sub==='other'){out+=`<div class="card" style="padding:12px 14px"><p class="sub" style="margin:0 0 8px">Tractors, moffetts, Palfingers and box trucks that are down. These go to their own vendor with a separate email, not the Loves tracker.</p>${other.length?tbl(['Unit','Kind','Status','Fleetio note','Manager'],other.map(x=>`<tr><td>${U_(x.unit)}</td><td>${esc(eqKind(x.type))}</td><td><span class="tag bad">${esc(x.status)}</span></td><td class="nt">${esc(x.oos)}</td><td>${esc(x.mgr)}</td></tr>`)):'<p class="sub">Nothing here.</p>'}</div>`}
  else{const catL=['Trailers','Tractors','Moffetts','Box trucks','Straight trucks','Cars'];
    const inG=F.filter(x=>okX(x,x.unit,((D.U[x.unit]||[])[0]||{}).name)),all=inG.filter(x=>q||eqCat(x.type)===EQ.cat).sort((a,b)=>a.unit.localeCompare(b.unit,undefined,{numeric:true}));
    out+=`<div class="card" style="padding:12px 14px"><div class="bar" style="margin:0 0 8px">${catL.map(c=>`<button class="chip ${EQ.cat===c?'on':''}" data-eqcat="${c}">${c} <span class="fct">${inG.filter(x=>eqCat(x.type)===c).length}</span></button>`).join('')}</div>
    ${all.length?(q?`<p class="sub" style="margin:0 0 8px">Searching every kind of equipment for "${esc(EQ.q)}": the Fleetio driver, or the last person who used it.</p>`:'')+tbl(['Unit','Status','Year / make','Home','Fleetio driver','Last used'],all.map(x=>{const L=D.U[x.unit]||[];return `<tr><td>${U_(x.unit)}${q?`<div class="sub" style="margin:0">${esc(eqKind(x.type))}</div>`:''}${/rental/i.test(x.own)?' <span class="tag warn">Rental</span>':''}</td><td><span class="tag ${eqDown(x.status)?'bad':/spare|unseated/i.test(x.status)?'':'ok'}">${esc(x.status)}</span></td><td>${esc(x.ymm)}</td><td class="sub" style="margin:0">${esc(x.loc)}</td><td>${x.op?`${P_(x.op)} ${eqGTag(eqGrp(x,D))}`:'<span class="sub" style="margin:0">FDC pool</span>'}</td><td>${L[0]?`${esc(L[0].date)} · ${P_(L[0].name||'')}`:''}</td></tr>`})):'<p class="sub">Nothing matches.</p>'}</div>`}
  return out+(EQ.unit?eqPanel(EQ.unit,D):'')}
/* one unit's story: Fleetio, the tracker, who used it, defects, notes */
function eqPanel(u,D){const x=D.by[u],L=[],P_=n=>n?`<button type="button" class="lnk" data-eqq="${esc(n)}" title="Show everything with ${esc(n)}">${esc(n)}</button>`:'';   /* 12/23 audit: P_ was only defined in the list view, so a unit with a Fleetio driver couldn't open */
  (D.U[u]||[]).forEach(y=>L.push({d:y.date,t:y.src==='THD'?'THD check-in sheet':'Hub check-in',w:y.name||''}));
  (CI.defs||[]).filter(y=>y.unit===u).forEach(y=>L.push({d:y.date,t:'Defect at check-in',w:`${y.sev} · ${y.what}${y.name?' ('+y.name+')':''}`,bad:y.sev==='Out of service'}));
  (EQ.notes||[]).filter(y=>y.unit===u).forEach(y=>L.push({d:y.date,t:'Marked: '+y.action,w:[y.note,y.by].filter(Boolean).join(' · ')}));
  const tk=(T.trk||[]).filter(o=>String(o['Unit #']).toUpperCase()===u);tk.forEach(o=>L.push({d:o['Date Down'],t:'Down on the Loves tracker',w:[o['Repair Category'],o['Reason / Complaint']].filter(Boolean).join(' · '),bad:1}));
  L.sort((a,b)=>pdn(b.d)-pdn(a.d));const kv=(k,v)=>v?`<span>${k}</span><span>${v}</span>`:'';
  return `<div class="eqpanel" role="dialog" aria-label="Unit ${esc(u)}"><div style="display:flex;align-items:center;gap:8px"><span class="sub" style="margin:0;flex:1">${x?esc(eqKind(x.type)):'Not in Fleetio'}</span><button class="btn red sm" data-rp="addu" data-u="${esc(u)}">Report a problem</button><button class="btn ghost sm" data-eq="closeu">Close</button></div>
    <h2 style="margin:2px 0 0">${esc(u)}</h2><p class="sub" style="margin:0 0 8px">${x?esc(x.ymm):'Used by 640 but not on Fleetio\'s 640 list'}</p>
    <div class="trkro">${x?kv('Fleetio',`<span class="tag ${eqDown(x.status)?'bad':'ok'}">${esc(x.status)}</span>`)+kv('Driver',x.op?`${P_(x.op)} ${eqGTag(eqGrp(x,D))}`:'FDC pool (no driver)')+kv('Home',esc(x.loc))+kv('Manager',esc(x.mgr))+kv('Owned',esc([x.own,x.rent].filter(Boolean).join(' · ')))+kv('Fleetio note',esc(x.oos)):''}
    ${kv('Loves tracker',tk.length?tk.map(o=>`<span style="color:var(--red);font-weight:700">Down since ${esc(o['Date Down'])}</span> ${esc(o['Repair Status']||'')}`).join('<br>'):'Not on it')}</div>
    <b style="display:block;margin:12px 0 4px">History${L.length>40?' (last 40)':''}</b>${L.length?`<div class="eqtl">${L.slice(0,40).map(y=>`<div><b>${esc(String(y.d).replace(/\/(\d{4})$/,(m,yy)=>yy==String(new Date().getFullYear())?'':m))} · ${esc(y.t)}</b>${y.w?`<span class="${y.bad?'bad':''}">${esc(y.w)}</span>`:''}</div>`).join('')}</div>`:'<p class="sub">Nothing recorded yet. Check-ins and THD\'s sheet fill this in.</p>'}</div>`}
function eqOpenUnit(u){EQ.unit=String(u||'').trim().toUpperCase();view.tab='equip';render()}
async function eqFix(unit,iss,action,note0){if(!action)return;let note=note0||'';if(action==='Other'){note=prompt('What was done?')||'';if(!note)return}
  const row=[todayStr(),unit,iss,action,note,String(me||'').split('@')[0]];
  try{if(!PREVIEW)await appendRows("'Equipment notes'!A:F",[row],{log:false});logAdd([['Equipment notes',unit,action+(iss?' ('+iss+')':''),'',note]]);(EQ.notes=EQ.notes||[]).push({date:row[0],unit,issue:iss,action,note,by:row[5]});toast('Saved');render()}catch(e){toast('Not saved: '+e.message)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq],[data-eqcat],[data-eqg],[data-eqsub],[data-equ],[data-eqq],[data-eqtile]');if(!b)return;e.stopPropagation();e.preventDefault();
  const d=b.dataset;
  if(d.eqcat){EQ.cat=d.eqcat;render();return}
  if(d.eqg){EQ.grp=d.eqg;render();return}
  if(d.eqsub){EQ.sub=d.eqsub;render();return}
  if(d.equ){EQ.unit=EQ.unit===d.equ?'':d.equ;render();return}
  if(d.eqq){EQ.q=d.eqq;EQ.sub='all';EQ.grp='all';EQ.cat=(()=>{const x=(EQ.fleet||[]).find(y=>y.op===d.eqq);return x?eqCat(x.type):EQ.cat})();render();return}
  if(d.eqtile){if(d.eqtile==='fix'||d.eqtile==='idle')EQ.sub=d.eqtile;else{EQ.sub='all';EQ.cat=d.eqtile}render();window.scrollTo(0,0);return}
  const a=b.dataset.eq;if(a==='closeu'){EQ.unit='';render()}else if(a==='clearq'){EQ.q='';render()}else if(a==='reload'){EQ.err='';eqLoad(true).then(render);render()}
  else if(a==='stilldown')eqStillDown(b.dataset.u,b.dataset.k);
  else if(a==='fixed'){if(EQ.arm!==b.dataset.k){EQ.arm=b.dataset.k;render();setTimeout(()=>{if(EQ.arm===b.dataset.k){EQ.arm='';render()}},5000)}else{EQ.arm='';eqFixed(b.dataset.u,b.dataset.k)}}
  else if(a==='trkadd'){trkAddForm().then(()=>{const i=document.getElementById('taU');if(i){i.value=b.dataset.u;trkAddList()}})}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.eqfix)eqFix(t.dataset.eqfix,t.dataset.iss,t.value)});
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.eqsec){EQ.open[d.dataset.eqsec]=d.open;try{localStorage.setItem('eqOpen',JSON.stringify(EQ.open))}catch(x){}}},true);
try{Object.assign(EQ.open,JSON.parse(localStorage.getItem('eqOpen')||'{}'))}catch(e){}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&EQ.unit&&view.tab==='equip'){EQ.unit='';render()}});
document.addEventListener('input',e=>{if(e.target.id==='eqQ'){EQ.q=e.target.value;const pos=e.target.selectionStart;render();const n=document.getElementById('eqQ');if(n){n.focus();n.setSelectionRange(pos,pos)}}});
/* Driver Lookup: moffetts and tractors the driver had, from check-ins */
function ciLookupCard(name){if(!CI.rows){ciLoad().then(()=>{if(view.tab==='lookup')render()});return '<div class="empty">Loading check-ins…</div>'}
  const rng=CI.rng||30,cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-(rng==='all'?99999:rng));
  const L=CI.rows.filter(x=>x.name===name&&pd(x.date)>=cut).sort((a,b)=>pd(b.date)-pd(a.date)||String(b.time).localeCompare(String(a.time))),tot=CI.rows.filter(x=>x.name===name).length;
  const mk=u=>{const f=EQ.fleet&&EQ.fleet.find(x=>x.unit===u);return f&&f.ymm?` <span class="sub" style="margin:0">${esc(f.ymm.split(' ').slice(1,2).join(''))}</span>`:''};
  return `<section class="card blk"><h3>Moffetts and tractors</h3><p class="sub" style="margin:0 0 8px">From check-ins. Anyone can pull any moffett or trailer at the FDC, so this is who had which unit, which day.</p>
  <div class="bar"><div class="seg">${[[30,'Last 30 days'],[90,'Last 90 days'],['all','All']].map(([k,t])=>`<button class="btn ${rng===k?'dark':'ghost'} sm" data-cirng="${k}">${t}</button>`).join(' ')}</div><span class="sub" style="margin:0">${L.length} of ${tot}</span></div>
  ${L.length?`<div class="scroll" style="max-height:520px"><table class="t sticky"><thead><tr><th>Date</th><th>Moffett</th><th>Tractor / truck</th><th>Trailer</th><th>Checked in by</th><th>Notes</th></tr></thead><tbody>
  ${L.map(x=>`<tr><td>${esc(x.date)}</td><td>${x.moffett?`<b>${esc(x.moffett)}</b>${mk(x.moffett)}`:''}</td><td>${esc(x.tractor||x.box)}</td><td>${esc(x.trailer)}${x.trailer2?' / '+esc(x.trailer2):''}</td><td>${esc(ciBy(x))}</td><td>${x.mofFrom?`<span class="tag warn">moffett came from ${esc(x.mofFrom)}</span> `:''}${+x.defects?`<span class="tag bad">${x.defects} defect${+x.defects>1?'s':''}</span> `:''}${x.paper==='Missing'?'<span class="tag bad">paperwork missing</span> ':''}${esc(x.notes)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub" style="margin:0">No check-ins for this range.</p>'}</section>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cirng]');if(!b)return;e.stopPropagation();const v=b.dataset.cirng;CI.rng=v==='all'?'all':+v;render()},true);

/* down on the tracker but still going out: keep it down, or call it fixed */
/* Still down: the note goes on the shared Loves tracker (THD and Loves read it), so ask in the hub's own box and sign with the person's name */
function eqStillDown(u,k){openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop style="max-width:440px" role="dialog" aria-label="Still down"><h2 style="margin-top:0">${esc(u)} stays down</h2>
  <p class="sub">This line goes on the Loves tracker under Estes Manager Update, signed with your name.</p>
  <label>Note (optional)<input class="in" id="eqSdNote" value="Told drivers not to pull it" maxlength="200"></label>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn dark" id="eqSdGo">Save</button></div></div></div>`);
  const i=document.getElementById('eqSdNote');i.focus();i.select();const go=()=>{const why=i.value.trim();closeDim();eqStillDownSave(u,k,why)};
  document.getElementById('eqSdGo').onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()}}
async function eqStillDownSave(u,k,why){
  const by=meName(),d=todayStr();
  try{const f=await trkFresh(),hit=f.rows.filter(x=>trkKey(x.o)===k),cu=f.h.indexOf('Estes Manager Update')+1;
    if(hit.length===1&&cu){const old=String(hit[0].o['Estes Manager Update']||'').trim(),line=`${d} still down, ${why||'pulled from use'} (${by})`;
      await trkPut([{range:`'Repair Tracker'!${colL(cu)}${hit[0].row}`,values:[[old?old+'\n'+line:line]]}])}
    logAdd([['Loves tracker',u,'Still down','',why||'pulled from use']]);await eqFix(u,'going','Still down',why);setTimeout(()=>thdTracker(),1500)}
  catch(e){toast('Not saved: '+e.message)}}
/* the tracker only archives a repair Loves has finished (Dave 12/23): say so before saving */
function trkDoneOrThrow(o){const st=String((o&&o['Repair Status'])||'').trim();if(!/ready for pickup|returned to service/i.test(st))throw new Error(`Loves still shows ${st||'no status'}. It can be checked off once Loves marks it Ready for Pickup or Returned to Service. Add a note in Estes Manager Update instead`)}
async function eqFixed(u,k){try{const f=await trkFresh(),hit=f.rows.filter(x=>trkKey(x.o)===k);if(hit.length!==1)throw new Error(hit.length?'that unit is on the tracker twice for the same date, fix it in the sheet':'that unit is no longer on the tracker');
    const cc=f.h.findIndex(x=>/^estes (check-?off|review)/i.test(x))+1;if(!cc)throw new Error('no Estes Check-Off column on the tracker');trkDoneOrThrow(hit[0].o);
    await trkPut([{range:`'Repair Tracker'!${colL(cc)}${hit[0].row}`,values:[['Yes']]}]);logAdd([['Loves tracker',u,'Estes Check-Off','','Yes (It\'s fixed)']]);
    (EQ.fixed=EQ.fixed||{})[k]=1;T.trkArch=T.trkArch||{};T.trkArch[k]=Date.now();await eqFix(u,'going','Fixed');toast(u+' checked off. It moves to the Archive tab within a minute.');if(typeof eqFleetAsk==='function'){const f=(EQ.fleet||[]).find(y=>y.unit===u);setTimeout(()=>eqFleetAsk([[f?eqKind(f.type):'Unit',u]],'Active'),400)}setTimeout(()=>thdTracker(),70000)}
  catch(e){toast('Not saved: '+e.message)}}

/* ===== Equipment, simplified (Dave 12/22/2026) =====
   One page, four lists named after the job, not after which system disagrees:
   1 went out today while down · 2 down: get it back (Loves AND outside vendors, one list) · 3 repairs to send · 4 records to clean up (Dave and Erik).
   The to-do uses the same lists (eqWork) in one Equipment card. */
function eqDays(s){const d=pd(s);return d?Math.max(0,Math.round((pd(todayStr())-d)/864e5)):0}
function eqWork(mine){const ok=u=>!mine||eqMine(String(u||'').toUpperCase());let D=null;try{D=eqData()}catch(e){}
  const by=D?D.by:{},today=pd(todayStr()),kindOf=(u,def)=>by[u]?eqKind(by[u].type):def;
  /* 1. went out today while down */
  const out=[];
  if(D)D.going.filter(z=>ok(z.u)).forEach(z=>{const last=z.days[0]||{};out.push({kind:'loves',u:z.u,label:kindOf(z.u,'Trailer')+' '+z.u,why:(z.o['Reason / Complaint']||z.o['Repair Category']||'Down')+', down since '+z.o['Date Down'],who:last.name||'',when:'went out '+String(last.date||'').replace(/\/\d{4}$/,''),k:trkKey(z.o)})});
  (typeof ruInUse==='function'?ruInUse():[]).filter(o=>ok(o.d.unit)&&!out.some(x=>x.u===o.d.unit)).forEach(o=>out.push({kind:'def',u:o.d.unit,label:o.d.type+' '+o.d.unit,why:[o.d.prob||o.d.what,o.why].filter(Boolean).join(' · '),who:o.c.name||'',when:'checked in today',id:o.d.id}));
  /* 2. down: get it back */
  const down=[],seen=new Set();
  (T.trk||[]).filter(o=>!(EQ.fixed||{})[trkKey(o)]).forEach(o=>{const u=String(o['Unit #']).toUpperCase();if(!ok(u))return;const etc=pd(o['ETC Date']),st=(o['THD Approval']||'')+' '+(o['Repair Status']||'');
    seen.add(u);down.push({kind:'loves',u,label:kindOf(u,'Trailer')+' '+u,what:o['Reason / Complaint']||o['Repair Category']||'',who:'Loves',whoSub:/pend|wait/i.test(st)&&/approv|pending/i.test(st)?'waiting on THD approval':(o['Repair Status']||''),
      days:eqDays(o['Date Down']),upd:etc?('ETC '+o['ETC Date'].replace(/\/\d{4}$/,'')+(etc<today?' passed':'')):'No ETC',late:!etc||etc<today,k:trkKey(o)})});
  (CI.defs||[]).filter(x=>x.status==='Sent'&&x.vendor&&x.vendor!==LOVES&&ok(x.unit)).forEach(x=>{const late=typeof ruEtaPast==='function'&&!!ruEtaPast(x);seen.add(String(x.unit).toUpperCase());
    down.push({kind:'def',u:x.unit,label:x.type+' '+x.unit,what:[x.prob,x.what].filter(Boolean).join(' · '),who:x.vendor,whoSub:'emailed '+String(x.sentAt||'').split(',')[0].replace(/\/\d{4}$/,'')+(x.sentBy?' by '+whoName(x.sentBy):''),
      days:eqDays(x.date),upd:x.eta?('Back '+String(x.eta).replace(/\/\d{4}$/,'')+(late?' (late)':'')):(x.stage||'No update yet'),late,x})});
  if(D)D.other.filter(x=>ok(x.unit)&&!seen.has(x.unit)).forEach(x=>down.push({kind:'fleet',u:x.unit,label:eqKind(x.type)+' '+x.unit,what:x.oos||x.status,who:(typeof rpOwner==='function'&&rpOwner(x.unit))||x.mgr||'Not sent to a vendor',whoSub:'from Fleetio',days:-1,upd:x.status,late:false}));
  down.sort((a,b)=>b.days-a.days);
  /* 3. repairs to send */
  /* same unit, same problem, reported on different days = one line (Dave 12/22); each report stays its own row in the database */
  const send0=(CI.defs||[]).filter(x=>x.status==='Open'&&x.vendor&&x.sev!=='Cosmetic'&&ok(x.unit)),sg={};
  send0.forEach(x=>{const k=[String(x.unit).toUpperCase(),x.vendor,String(x.prob||x.what||'').trim().toLowerCase()].join('|');(sg[k]=sg[k]||[]).push(x)});
  const send=Object.values(sg).map(L=>{L.sort((a,b)=>(pd(b.date)||0)-(pd(a.date)||0));const top=L[0];
    return {...top,sev:L.some(x=>x.sev==='Out of service')?'Out of service':top.sev,ids:L.map(x=>x.id).join(','),reps:L,dates:[...new Set(L.map(x=>String(x.date).replace(/\/\d{4}$/,'')))].reverse()}});
  /* trailers swapped off more than once this week (usually something wrong with it) */
  let swaps=[];try{if(typeof rcSwaps==='function'&&typeof RC!=='undefined'&&RC.rows&&RC.rows.length){const sw=rcSwaps();swaps=Object.keys(sw.n).filter(u=>sw.n[u]>1&&ok(u)).map(u=>({u,n:sw.n[u],last:sw.L.find(c=>c.thd===u)}))}}catch(e){}
  /* 4. records to clean up (Dave and Erik) */
  /* grouped so the list reads as: what's wrong, why it matters, what to check (Dave 12/22) */
  const recG=[];if(D&&isAdmin()&&EQ.fleet&&EQ.fleet.length){
    const md=x=>String(x||'').replace(/\/\d{4}$/,''),nm=x=>x?' by '+x:'',G=(k,title,why,check,items)=>{if(items.length)recG.push({k,title,why,check,items})};
    const trk=T.trk||[],onTrk={};trk.forEach(o=>onTrk[String(o['Unit #']).toUpperCase()]=o);
    /* 1/1 (Dave): marked since the given day = handled, drops off; comes back if the records still disagree after that */
    const d0=x=>{const d=x?new Date(x):null;return d&&!isNaN(d)?new Date(d.getFullYear(),d.getMonth(),d.getDate()):null},hd=(u,iss,since)=>{const n=eqNote(u,iss),d=d0(since);return n&&d&&pd(n.date)>=d?n:null},
      ag=(u,iss,still)=>{const n=eqNote(u,iss);return n&&n.action?`${n.action} by ${whoName(n.by)} on ${md(n.date)}, but ${still}.`:''};
    /* A. Loves tracker and Fleetio disagree on whether it can run */
    const A=[];trk.forEach(o=>{const u=String(o['Unit #']).toUpperCase(),f=D.by[u];if(D.going.some(z=>z.u===u))return;const why=o['Reason / Complaint']||o['Repair Category']||'';
      if(!f)A.push({u,label:'Unit '+u,t:`Down on the Loves tracker${o['Date Down']?' since '+md(o['Date Down']):''}${why?' ('+why+')':''}. It isn't in Fleetio's 640 list at all.`,todo:'Find out whose unit it is. If it\'s ours, get it added to Fleetio under 640.'});
      else if(!eqDown(f.status))A.push({u,label:eqKind(f.type)+' '+u,t:`Down on the Loves tracker${o['Date Down']?' since '+md(o['Date Down']):''}${why?' ('+why+')':''}. Fleetio still says ${f.status}.`,todo:'Set it to Out of Service in Fleetio. If it\'s actually fixed, take it off the Loves tracker instead.'})});
    (EQ.fleet||[]).filter(x=>eqLoves(x.type)&&eqDown(x.status)&&!onTrk[x.unit]).forEach(x=>A.push({u:x.unit,label:eqKind(x.type)+' '+x.unit,t:`Fleetio says ${x.status}${x.oos?' ('+x.oos.slice(0,70)+')':''}, but it's not on the Loves tracker, so Loves doesn't know to fix it.`,todo:'Add it to the Loves tracker, or set it back to In Use in Fleetio if it runs.',add:true}));
    A.forEach(r=>{if(!r.add)r.ctl=['fvl',['Set Out of Service in Fleetio','Took it off the Loves tracker','Other']];r.again=ag(r.u,'fvl','the Fleetio report and the Loves tracker still disagree')});
    const Af=A.filter(r=>r.add||!hd(r.u,'fvl',EQ.at));
    G('fvl','Down on one list, running on the other','Fleetio and the Loves tracker don\'t agree on whether these can run. Someone checking Fleetio will send out a unit that\'s down, or a good unit sits.','Make both say the same thing.',Af);
    /* B. pulled at the FDC but Fleetio has it with a DFS driver or a store */
    G('dfs','Used at the FDC, but Fleetio has it somewhere else','Fleetio says these belong to a DFS driver or a store, but they keep getting pulled at the FDC. Until Fleetio matches, PMs, repairs and damage get charged to the wrong place.','Is it an FDC unit now? Move it to 5824 - FDC in Fleetio. If the check-in has the wrong unit number, fix the check-in.',
      D.dfs.filter(z=>!z.done).sort((a,b)=>b.use.length-a.use.length).map(z=>({u:z.x.unit,label:eqKind(z.x.type)+' '+z.x.unit,t:`Pulled at the FDC ${z.use.length} day${z.use.length>1?'s':''} in the last 2 weeks (last ${md(z.use[0]&&z.use[0].date)}${nm(z.use[0]&&z.use[0].name)}). Fleetio has it at ${z.x.loc||'no location'}${z.x.op?' with '+z.x.op+(z.og?' ('+z.og+')':''):', no driver'}.`,
        again:z.last&&z.last.action?`${z.last.action} by ${whoName(z.last.by)} on ${md(z.last.date)}, but last night's Fleetio report still shows it this way.`:'',ctl:['dfs',['Moved it to 5824 - FDC in Fleetio','Wrong unit number on the check-in','Other']]})));
    /* C. checked in but not in Fleetio */
    G('nf','Drivers use it, but it isn\'t in Fleetio','Drivers checked these in, but they aren\'t in Fleetio\'s 640 list. Nobody is tracking their PMs, inspections or repairs.','Check the number first (it may be a typo). If it\'s ours, get it added to Fleetio under 640.',
      D.nf.filter(z=>!z.done).sort((a,b)=>b.n-a.n).map(z=>({u:z.u,label:'Unit '+z.u,t:`Checked in ${z.n===1?"once":z.n+" times"} in the last 2 weeks (last ${md(z.last.date)}${nm(z.last.name)}).`,again:z.lastNote&&z.lastNote.action?`${z.lastNote.action} by ${whoName(z.lastNote.by)} on ${md(z.lastNote.date)}, but it's still not in Fleetio.`:'',ctl:['fleetio',['Asked to add to Fleetio','Wrong unit number (typo)','Other']]})));
    /* D. same problem twice */
    G('rep','Same problem reported again','Drivers reported the same problem twice in a week. The repair didn\'t happen or didn\'t hold.','Call the vendor that did the repair.',
      /* 1/1 (second review): a mark belongs to one problem on one unit and remembers how many reports it covered, so a new report (even the same day) brings it back */
      /* 1/1 (third review): a mark records the exact defect reports it covered (their IDs). Any report not on that list, even the same day,
         brings it back. Reports dropping out of the 7-day window can't make it look covered again. */
      D.rep.map(z=>{const base='rep|'+z.prob+'|',N=(EQ.notes||[]).filter(n=>n.unit===z.u&&String(n.issue).startsWith(base)),last=N[N.length-1],
        cov=new Set(last?String(last.issue).slice(base.length).split(',').filter(Boolean):[]),ids=z.L.map(y=>String(y.id||y.row));
        return {z,last,ok:!!last&&ids.every(i=>cov.has(i)),ids}}).filter(o=>!o.ok).map(({z,last,ids})=>({u:z.u,label:z.type+' '+z.u,t:`${z.prob}: reported ${z.L.length} times since ${md(z.L[0].date)}.`,
        again:last&&last.action?`${last.action} by ${whoName(last.by)} on ${md(last.date)}, but it was reported again after that.`:'',ctl:['rep|'+z.prob+'|'+ids.join(','),['Called the vendor','Sent it back for repair','Other']]})));
    /* E. idle rentals */
    G('idle','Rentals nobody is using','We pay rent on these every day.','Send it back, or put it on a route.',
      D.idle.filter(z=>/rental/i.test(z.x.own)).map(z=>({u:z.x.unit,label:'Rental '+eqKind(z.x.type).toLowerCase()+' '+z.x.unit,t:z.last?`Last used ${md(z.last.date)}${nm(z.last.name)}. Nothing in the last ${EQ_DAYS} days.`:`No check-ins on record in the last ${EQ_DAYS} days.`})))}
  const rec=recG.flatMap(g=>g.items);
  const hot=down.filter(r=>r.days>=overN()),pastEtc=down.filter(r=>r.late).length;
  return {D,out,down,hot,pastEtc,send,swaps,rec,recG}}

function rEquip(){if(!PREVIEW&&CI.rows&&!CI.rl&&Date.now()-(CI.at||0)>60000){CI.rl=1;ciLoad(true).finally(()=>{CI.rl=0;if(view.tab==='equip')render()})}
  if(!EQ.fleet&&!EQ.busy&&EQ.err!=='none'&&!EQ.err){eqLoad().then(()=>{if(view.tab==='equip')render()})}
  if(!T.trk&&!T.trkErr&&!T.trkBusy)thdTracker().then(()=>{if(view.tab==='equip')render()}).catch(()=>{});if(!CI.rows)ciLoad().then(()=>{if(view.tab==='equip')render()});if(!TR.rows)trLoad().then(()=>{if(view.tab==='equip')render()});
  const W=eqWork(false),A=isAdmin(),F=EQ.fleet||[],mgr=typeof rpMgr==='function'&&rpMgr(),q=EQ.q.trim().toUpperCase();
  const B=(attrs,t,red)=>`<button type="button" class="btn ${red?'red':'ghost'} sm" ${attrs}>${t}</button>`;
  const U_=(u,label)=>`<button type="button" class="lnk eqU" data-equ="${esc(String(u).toUpperCase())}"><b>${esc(label)}</b></button>`;
  const sub=t=>t?`<div class="sub" style="margin:0">${esc(t)}</div>`:'';
  const tbl=(hd,rows)=>`<div class="scroll"><table class="t eqt"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const fleetLine=EQ.at?`Fleetio report from ${esc(new Date(EQ.at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'}))}.`:EQ.err&&EQ.err!=='none'?`<span style="color:var(--red)">Couldn't read the Fleetio report (${esc(EQ.err)}).</span> <button class="btn ghost sm" data-eq="reload">Try again</button>`:EQ.busy?'Reading the Fleetio report…':'';
  const downUnits=new Set(W.down.map(r=>r.u)).size,ready=F.filter(x=>!eqDown(x.status)&&eqCat(x.type)!=='Cars').length;
  let o=`<div class="eqhead"><div style="flex:1 1 360px;min-width:0"><h1 style="margin:0">Equipment</h1><p class="sub" style="margin:4px 0 0">What needs doing today, most urgent first. ${fleetLine}</p></div>
    <label class="sr" for="eqQ">Find a unit or driver</label><input class="in" id="eqQ" placeholder="Find a unit or driver" value="${esc(EQ.q)}" style="width:260px">${EQ.q?B('data-eq="clearq"','Clear'):''}
    <button class="btn red" data-rp="addu" data-u="">Report a problem</button></div>
  <div class="eqstats">
    <div class="eqstat"><div class="k">Ready to run</div><div class="v">${F.length?ready:'—'}</div></div>
    <div class="eqstat ${downUnits?'bad':''}"><div class="k">Down</div><div class="v">${downUnits}</div><div class="s">${W.pastEtc?W.pastEtc+' past their ETC or no ETC':'all on schedule'}</div></div>
    <div class="eqstat"><div class="k">Repairs not sent yet</div><div class="v">${W.send.length}</div></div>
    ${A?`<div class="eqstat"><div class="k">Records to clean up</div><div class="v">${F.length?W.rec.length:'—'}</div><div class="s">Dave and Erik</div></div>`:''}</div>`;
  /* a search shows matching units first */
  if(q){const hits=F.filter(x=>x.unit.includes(q)||x.op.toUpperCase().includes(q)||((W.D&&W.D.U[x.unit])||[]).some(y=>String(y.name||'').toUpperCase().includes(q))).slice(0,40);
    o+=`<section class="card eqbox"><h2 class="sh">Search: “${esc(EQ.q)}” <span class="tag">${hits.length}</span></h2>${hits.length?tbl(['Unit','Status','Fleetio driver','Last used'],hits.map(x=>{const L=(W.D&&W.D.U[x.unit])||[];return `<tr><td>${U_(x.unit,eqKind(x.type)+' '+x.unit)}</td><td><span class="tag ${eqDown(x.status)?'bad':'ok'}">${esc(x.status)}</span></td><td>${esc(x.op||'FDC pool')}</td><td>${L[0]?esc(L[0].date+' · '+(L[0].name||'')):'<span class="sub">not in the last check-ins</span>'}</td></tr>`})):'<p class="sub" style="margin:0">No unit or driver matches.</p>'}</section>`}
  /* 1 */
  if(W.out.length)o+=`<section class="card eqbox eqhot"><h2 class="sh" style="color:var(--red)">1. Went out while it's down <span class="tag bad">${W.out.length}</span></h2><p class="sub" style="margin:0 0 8px">Marked down, but a driver took them out after that. Pull them, or if the repair is really done, mark it fixed.</p>
    ${tbl(['Unit','Why it\'s down','Who has it',''],W.out.map(r=>`<tr><td>${U_(r.u,r.label)}</td><td>${esc(r.why)}</td><td>${esc(r.who)}${sub(r.when)}</td><td class="eqact">${r.kind==='loves'?B(`data-eq="stilldown" data-u="${esc(r.u)}" data-k="${esc(r.k)}"`,'Pulled it',1)+' '+B(`data-eq="fixed" data-u="${esc(r.u)}" data-k="${esc(r.k)}"`,EQ.arm===r.k?'Tap again: it\'s fixed':'It\'s actually fixed'):(typeof ruBtn==='function'?ruBtn({id:r.id,status:'Open'}):'')+(mgr?B(`data-rp="fixed" data-id="${esc(r.id)}"`,RP.arm===r.id?'Tap again: fixed':'It\'s actually fixed'):'')}</td></tr>`))}</section>`;
  /* 2 */
  const showAll=!!EQ.allDown,rows=showAll?W.down:W.down.filter(r=>r.days>=2||r.days<0),more=W.down.length-rows.length;
  o+=`<section class="card eqbox"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><h2 class="sh" style="margin:0;flex:1">${W.out.length?'2. ':''}Down: get it back on the road <span class="tag ${W.down.length?'bad':'ok'}">${downUnits}</span></h2>
    ${A&&W.down.some(r=>r.kind==='loves')?B('data-askupd="loves"','Ask Loves for updates'):''} ${A&&W.down.some(r=>r.kind==='def')?B('data-askupd="out"','Ask vendors for updates'):''}</div>
    <p class="sub" style="margin:4px 0 8px">Every down unit in one list, whoever is fixing it. Longest down first. Red means the ETC passed or there isn't one.</p>
    ${W.down.length?tbl(['Unit','What\'s wrong','Who\'s fixing it','Down','Last update',''],rows.map(r=>`<tr><td>${U_(r.u,r.label)}</td><td>${esc(r.what)}</td><td>${esc(r.who)}${sub(r.whoSub)}</td><td>${r.days>=0?`<b>${r.days} day${r.days===1?'':'s'}</b>`:'<span class="sub">—</span>'}</td><td>${r.late?`<b style="color:var(--red)">${esc(r.upd)}</b>`:esc(r.upd)}</td>
      <td class="eqact">${r.kind==='loves'?B(`data-eq="fixed" data-u="${esc(r.u)}" data-k="${esc(r.k)}"`,EQ.arm===r.k?'Tap again: take it off the tracker':'Fixed'):r.kind==='def'?(typeof ruBtn==='function'?ruBtn(r.x):'')+(mgr?B(`data-rp="fixed" data-id="${esc(r.x.id)}"`,RP.arm===r.x.id?'Tap again: fixed':'Fixed'):''):B(`data-rp="addu" data-u="${esc(r.u)}"`,'Report it')}</td></tr>`))+(more?`<p style="margin:8px 0 0"><button class="lnk" data-eq="alldown">Show ${more} more down a day or less</button></p>`:showAll&&W.down.some(r=>r.days<2&&r.days>=0)?`<p style="margin:8px 0 0"><button class="lnk" data-eq="alldown">Show only down 2+ days</button></p>`:''):`<p class="sub" style="margin:0">Nothing is down.${T.trkErr?' (Couldn\'t read the Loves tracker: '+esc(T.trkErr)+')':''}</p>`}</section>`;
  /* 3 */
  o+=`<section class="card eqbox"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><h2 class="sh" style="margin:0;flex:1">Repairs to send <span class="tag ${W.send.length?'bad':'ok'}">${W.send.length}</span></h2><button class="btn ghost sm" data-tab="repairs">Open Repairs</button></div>
    <p class="sub" style="margin:4px 0 8px">Drivers reported these. The hub already picked the vendor. Click Email vendor, paste with Ctrl+V, send. If the vendor already has it (sent another way, or it's sitting at their shop), click Already at vendor: no email, it moves to Down: get it back. Same unit and problem reported on different days shows as one line.</p>
    ${W.send.length?tbl(['Unit','Problem','Reported','Goes to',''],W.send.map(x=>`<tr><td>${U_(x.unit,x.type+' '+x.unit)}</td><td>${esc(x.prob||'')}${x.prob?' · ':''}<span class="tag ${x.sev==='Out of service'?'bad':''}">${esc(x.sev)}</span>${sub(x.what)}${(W.swaps.find(s=>s.u===String(x.unit).toUpperCase())?sub('swapped off '+W.swaps.find(s=>s.u===String(x.unit).toUpperCase()).n+' routes this week'):'')}</td><td>${esc(x.dates.join(', '))}${x.reps.length>1?sub(x.reps.length+' reports, sent as one'):''}${sub([...new Set(x.reps.map(r=>r.name||r.by).filter(Boolean))].join(', '))}</td><td>${esc(x.vendor===LOVES?'Loves (already on the tracker)':x.vendor)}</td><td class="eqact">${mgr?B(`data-rp="mail" data-v="${esc(x.vendor)}" data-id="${esc(x.ids)}"`,'Email vendor',1)+' '+B(`data-rp="atven" data-v="${esc(x.vendor)}" data-id="${esc(x.ids)}"`,'Already at vendor'):'<span class="sub">A manager sends it</span>'}</td></tr>`)):'<p class="sub" style="margin:0">Nothing waiting to be sent.</p>'}
    ${W.swaps.filter(s=>!W.send.some(x=>String(x.unit).toUpperCase()===s.u)).map(s=>`<p class="sub" style="margin:8px 0 0">Trailer <b>${esc(s.u)}</b> was swapped off ${s.n} routes this week${s.last&&s.last.why?' ('+esc(s.last.why)+')':''}. Check it, and report a problem if something's wrong. ${B(`data-rp="addu" data-u="${esc(s.u)}"`,'Report a problem')}</p>`).join('')}</section>`;
  /* 4 */
  if(A&&F.length){const op=!!EQ.open.rec;o+=`<details class="card eqbox eqsec" data-eqsec="rec" ${op?'open':''}><summary><b class="eqsum">Records to clean up</b> <span class="tag ${W.rec.length?'warn':'ok'}">${W.rec.length}</span> <span class="sub" style="margin:0">Dave and Erik only</span></summary>
    <p class="sub" style="margin:8px 0 4px">The trucks may be fine. These are places where Fleetio or the Loves tracker says something different from what's really happening. Mark what you did and it drops off until tonight's Fleetio report. If the report still shows it wrong, it comes back with a note.</p>
    ${W.recG.length?W.recG.map(g=>`<div class="recg"><h3>${esc(g.title)} <span class="tag warn">${g.items.length}</span></h3><p class="sub" style="margin:2px 0 0"><b>Why it matters:</b> ${esc(g.why)}</p><p class="sub" style="margin:2px 0 8px"><b>What to check:</b> ${esc(g.check)}</p>
      ${tbl(['Unit','What the records show','Done'],g.items.map(r=>`<tr><td>${U_(r.u,r.label)}</td><td>${esc(r.t)}${r.todo?sub(r.todo):''}${r.again?`<div class="recagain">${esc(r.again)}</div>`:''}</td><td class="eqact">${r.ctl?`<select class="in" data-eqfix="${esc(r.u)}" data-iss="${esc(r.ctl[0])}" style="max-width:220px"><option value="">Mark what you did…</option>${r.ctl[1].map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:r.add?B(`data-eq="trkadd" data-u="${esc(r.u)}"`,'Add to the Loves tracker'):''}</td></tr>`))}</div>`).join(''):'<p class="sub" style="margin:0">Nothing to clean up.</p>'}</details>`}
  /* fleet at a glance, folded */
  if(W.D&&F.length){if(EQ.open.count===undefined)EQ.open.count=false;o+=eqFleetCount(F,W.D)}
  return o+(EQ.unit&&W.D?eqPanel(EQ.unit,W.D):'')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq="alldown"]');if(!b)return;e.stopPropagation();e.preventDefault();EQ.allDown=!EQ.allDown;render()},true);
