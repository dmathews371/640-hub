/* ===== Premium earlies from the end-of-day reports -> Driver Issues (review) ===== */
const PE_TYPE='Premium early - review',PE_WHY='Delivered early to a premium / 10-2 window';
/* 1/1/2027: pending earlies, the report emails already read, and the ones removed are kept in the database (Settings),
   so they follow you to another computer. The database is the only copy (second review): a browser's old list is
   added once, the first time that browser opens the hub after this change, and never again. Removed ones are
   remembered by order number, so an old copy can't bring them back. */
function peJ(k){try{const v=JSON.parse((S.cfg&&S.cfg[k])||'[]');return Array.isArray(v)?v:[]}catch(e){return []}}
function peL(k){try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch(e){return []}}
function peGone(){return new Set(peJ('premium removed'))}
function peSeen(){return peJ('premium seen')}
function pePend(){const g=peGone();return peJ('premium pending').filter(x=>x&&!g.has(x.wo))}
/* saves add to the newest copy in the database (read it first), so Dave and Erik saving at once can't wipe out each other's changes */
async function peFresh(key){try{if(typeof DBC==='undefined'||PREVIEW)return null;const {data,error}=await DBC.from('sheet_grid').select('cells').eq('tab','Settings');if(error||!data)return null;
  const r=data.find(x=>String((x.cells||{}).A||'').trim().toLowerCase()===key.toLowerCase());const v=r?JSON.parse((r.cells||{}).B||'[]'):[];return Array.isArray(v)?v:[]}catch(e){return null}}
async function peSave(key,add,keep){const k=key.toLowerCase(),f=await peFresh(key),base=f||peJ(k),id=x=>typeof x==='object'?x.wo:x,seen=new Set(),out=[];
  [...base,...add].forEach(x=>{const i=id(x);if(!i||seen.has(i))return;seen.add(i);if(!keep||keep(x))out.push(x)});const s=JSON.stringify(out.slice(-500));if(S.cfg)S.cfg[k]=s;
  if(f&&JSON.stringify(f)===s)return;if(typeof setCfg==='function')try{await setCfg(key,s)}catch(e){toast('Premium earlies not saved: '+e.message)}}
/* pending: add new ones; anything removed or already on Driver Issues drops out */
async function peSetPend(a){const f=await peFresh('Premium removed'),g=new Set([...(f||[]),...peGone()]);if(f&&S.cfg)S.cfg['premium removed']=JSON.stringify([...g]);return peSave('Premium pending',a,x=>!g.has(x.wo)&&!peHas(x.wo))}
function peSetSeen(a){return peSave('Premium seen',a)}
async function peDrop(wo){await peSave('Premium removed',[wo])}
/* one time per browser: move what this browser had into the database, then forget the browser copy */
function peMigrate(){try{if(localStorage.getItem('peMoved'))return;const P=peL('pePend'),Sn=peL('peSeen');localStorage.setItem('peMoved','1');
  if(Sn.length)peSetSeen([...new Set([...peSeen(),...Sn])]);const have=new Set(pePend().map(x=>x.wo)),g=peGone(),add=P.filter(x=>x&&x.wo&&!have.has(x.wo)&&!g.has(x.wo)&&!peHas(x.wo));
  if(add.length)peSetPend(pePend().concat(add));localStorage.removeItem('pePend');localStorage.removeItem('peSeen')}catch(e){}}
function peHas(wo){const re=new RegExp('order '+String(wo).replace(/[^\w-]/g,'')+'\\b','i');return (S.issues||[]).some(i=>re.test(String(i.what||'')))}
function peMatch(n){n=String(n||'').trim().toLowerCase().replace(/\s+/g,' ');if(!n)return null;const flip=n.includes(',')?n.split(',').map(x=>x.trim()).reverse().join(' '):n;
  const fl=x=>{const w=x.replace(/[^a-z ]/g,'').split(' ').filter(Boolean);return w.length>1?w[0]+' '+w[w.length-1]:x};
  return (S.people||[]).find(p=>{const q=p.name.toLowerCase();return q===n||q===flip})||(S.people||[]).find(p=>fl(p.name.toLowerCase())===fl(flip))||null}
function peText(x){return `Order ${x.wo} (${x.ord}) · ${x.ch} · arrived ${x.arr}, window closes ${x.win}${x.rc?' · THD reason: '+x.rc:''}${x.nt?' - '+x.nt:''}`}
async function peAdd(x,name){if(peHas(x.wo))return;const r=await appendRows("'Driver Issues'!A:B",[[x.day,name]]);
  const what=peText(x);await write([{range:`'Driver Issues'!D${r}:I${r}`,values:[[PE_TYPE,what,'','','Open','']]}]);
  S.issues.push({row:r,date:x.day,name,type:PE_TYPE,what,action:'',mgr:'',open:'Open',closed:''})}
async function peScan(force){if(PREVIEW||!isAdmin()||!mailOn()||typeof thdOwner!=='function'||!thdOwner())return;peMigrate();
  let last=0;try{last=+localStorage.getItem('peLast')||0}catch(e){}if(!force&&Date.now()-last<30*60e3)return;
  try{const q=encodeURIComponent('subject:"640 THD" subject:"End Of Day Report" newer_than:8d');const rr=await mfetch(`${GM}/messages?q=${q}&maxResults=50`);if(!rr.ok)return;const j=await rr.json();
    const seen=new Set(peSeen()),pend=pePend();let added=0;
    for(const {id} of (j.messages||[])){if(seen.has(id))continue;
      const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();const sj=((m.payload&&m.payload.headers)||[]).find(h=>/^subject$/i.test(h.name));const subj=sj?sj.value:'';
      if(!/Dallas (FDC|DFS)/i.test(subj)){seen.add(id);continue}
      const e=await gmAttach(m);if(!e||!e.html)continue; /* body not saved yet: try again next time */const d=parseEod(e),iso=subj.match(/(\d{4})-(\d{2})-(\d{2})/),day=iso?fd(new Date(+iso[1],iso[2]-1,+iso[3])):'';
      const ch=/Dallas DFS/i.test(subj)?'DFS':'FDC';
      for(const r of d.prem){const a=Date.parse(r.arr),w=Date.parse(r.win);if(!(a&&w&&a<w))continue; /* a premium violation before the window closes = early */
        const x={wo:r.wo,ord:r.ord,arr:r.arr,win:r.win,rc:r.rc,nt:r.nt,day,ch,drv:r.drv};if(peHas(x.wo)||pend.some(p=>p.wo===x.wo))continue;
        if(peGone().has(x.wo))continue;const p=peMatch(r.drv);if(p){await peAdd(x,p.name);added++}else pend.push(x)}
      seen.add(id)}
    try{localStorage.setItem('peLast',String(Date.now()))}catch(e){}peSetSeen([...seen]);peSetPend(pend.filter(p=>!peHas(p.wo)));
    if(added){toast(added+' premium earl'+(added>1?'ies':'y')+' added to Driver Issues');render()}}
  catch(e){console.warn('premium scan',e)}}
/* pick a driver for an early with no (or an unknown) name */
function pePick(wo){const x=pePend().find(p=>p.wo===wo);if(!x)return;const ppl=(S.people||[]).filter(p=>p.status!=='Never started').map(p=>p.name).sort();
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Premium early · who was the driver?</h2><p class="sub" style="margin:0 0 10px">${esc(peText(x))}${x.drv?`<br>The report says "${esc(x.drv)}", which isn't on People.`:'<br>The report has no driver name.'}</p>
  <input class="in" id="peDrv" list="pePpl" style="width:100%" placeholder="Type a name"><datalist id="pePpl">${ppl.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-pe="drop" data-wo="${esc(wo)}">Not ours, remove</button><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-pe="pick" data-wo="${esc(wo)}">Add to Driver Issues</button></div></div></div>`)}
/* who may decide a premium early: Dave/Erik (admins) plus the driver's managers (Settings › Managers, or the driver's exception) */
function peChan(i){const m=String(i.what||'').match(/· (DFS|FDC) ·/);return m?m[1]:''}
function peWho(i){return mgrOf(i.name,peChan(i)).list}
function peCan(i){return isAdmin()||mgIsMine(i.name,peChan(i))||(typeof stfApprover==='function'&&stfApprover()&&i.action===PE_PEND)}
const PE_PEND='Excuse pending';
function peOpen(){return (S.issues||[]).filter(i=>i.open==='Open'&&i.type===PE_TYPE)}
function peMine(){return peOpen().filter(i=>i.action!==PE_PEND&&peCan(i))}
function peAge(i){const d=pd(i.date);return d?Math.floor((new Date()-d)/864e5):0}
function peOver(i){return i.action!==PE_PEND&&peAge(i)>=1}   /* 12/27 Dave: 24 hours */
/* pay week (Sun–Sat) a date falls in, and whether that week is already exported */
function peSat(d){d=new Date(d);d.setDate(d.getDate()+(6-d.getDay()));return d}
function pePaidMax(){const l=paidWeeks().map(pd).filter(Boolean);return l.length?new Date(Math.max(...l)):null}
function pePaid(dt){const m=pePaidMax();return !!m&&peSat(dt)<=m}
function peNextOpen(){let s=peSat(new Date());const m=pePaidMax();while(m&&s<=m)s.setDate(s.getDate()+7);return s}
/* manager decision on an open premium early */
function peDecide(row){const i=S.issues.find(x=>x.row===row);if(!i)return;if(!peCan(i)){toast('Only '+(peWho(i).join(' or ')||'Dave or Erik')+', Dave or Erik can decide this one');return}
  if(i.action===PE_PEND){if(!(typeof isApprover==='function'?isApprover():isAdmin())){toast('Waiting on Dave or Erik to approve the excuse');return}return peApprove(row)}
  const ed=pd(i.date),paid=ed&&pePaid(ed),nx=peNextOpen(),ns=new Date(nx);ns.setDate(ns.getDate()-6);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Premium early · ${esc(i.name)}</h2><p class="sub" style="margin:0 0 10px">${esc(i.date)} · ${esc(i.what)}</p>
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 12px"><legend style="font-weight:600;font-size:13px">Take compliance</legend>
   <label style="display:block;font-size:13px;margin-bottom:4px" for="peStep">Step given</label><select class="in" id="peStep" style="width:100%"><option value="">Pick the step…</option>${['Coaching','Verbal','Written','Final'].map(x=>`<option>${x}</option>`).join('')}</select>
   ${typeof coachSlot==='function'?sgnSlot('')+coachSlot({name:i.name,rk:'premium',ssel:'#peStep',step:''}):''}
   ${paid?`<div class="mwarn" style="margin:8px 0 0">Pay for the week of ${esc(i.date)} is already done. The compliance day comes out of the next open pay week, <b>${mdShort(ns)}–${fd(nx)}</b>. The early date stays on the record.</div>`:''}
   <div style="text-align:right;margin-top:8px"><button class="btn red" data-pe="take" data-row="${row}">Take compliance</button></div></fieldset>
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0"><legend style="font-weight:600;font-size:13px">Excuse it</legend>
   <label style="display:block;font-size:13px;margin-bottom:4px" for="peWhy">Reason</label><input class="in" id="peWhy" style="width:100%" placeholder="e.g. customer asked for early delivery">
   <p class="sub" style="margin:6px 0 0">Dave or Erik approve excuses. It stays open until they do.</p>
   <div style="text-align:right;margin-top:8px"><button class="btn ghost" data-pe="exc" data-row="${row}">${(typeof isApprover==='function'?isApprover():isAdmin())?'Excuse it':'Send for approval'}</button></div></fieldset>
  <p class="err" id="peErr" style="margin:8px 0 0"></p><div style="text-align:right;margin-top:8px"><button class="btn ghost" data-act="closeDim">Cancel</button></div></div></div>`)}
function peApprove(row){const i=S.issues.find(x=>x.row===row);if(!i)return;const m=String(i.what).match(/· Excuse asked by ([^:]+): (.*)$/);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Approve excuse · ${esc(i.name)}</h2><p class="sub" style="margin:0 0 10px">${esc(i.date)} · ${esc(i.what.replace(/ · Excuse asked by .*$/,''))}</p>
  <p style="margin:0 0 12px"><b>${esc(m?m[1]:i.mgr)}</b> asks to excuse it: ${esc(m?m[2]:'')}</p>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-pe="deny" data-row="${row}">Deny, back to the manager</button><button class="btn red" data-pe="appr" data-row="${row}">Approve</button></div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pe]');if(!b)return;e.stopPropagation();const by=whoName(me),d=todayStr();
  try{if(b.dataset.pe==='open'){peDecide(+b.dataset.row);return}
    if(b.dataset.pe==='pick'||b.dataset.pe==='drop'){const wo=b.dataset.wo,P=pePend(),x=P.find(p=>p.wo===wo);if(!x)return;
      if(b.dataset.pe==='pick'){const p=peMatch(document.getElementById('peDrv').value);if(!p){toast('Pick a name from the list');return}await peAdd(x,p.name)}
      if(b.dataset.pe==='drop')await peDrop(wo);await peSetPend(P.filter(p=>p.wo!==wo));closeDim();toast(b.dataset.pe==='pick'?'Added to Driver Issues':'Removed');render();return}
    const row=+b.dataset.row,i=S.issues.find(x=>x.row===row);if(!i)return;if(!peCan(i)){toast('You can\'t decide this one');return}
    const err=t=>{const el=document.getElementById('peErr');if(el)el.textContent=t};
    if(b.dataset.pe==='exc'){const why=document.getElementById('peWhy').value.trim();if(!why){err('Type the reason it is excused.');return}
      if((typeof isApprover==='function'?isApprover():isAdmin())){const what=i.what+' · Excused by '+by+': '+why;await write([{range:`'Driver Issues'!E${row}:I${row}`,values:[[what,'Excused',by,'Closed',d]]}]);Object.assign(i,{what,action:'Excused',mgr:by,open:'Closed',closed:d});closeDim();toast('Excused');render();return}
      const what=i.what+' · Excuse asked by '+by+': '+why;await write([{range:`'Driver Issues'!E${row}:H${row}`,values:[[what,PE_PEND,by,'Open']]}]);Object.assign(i,{what,action:PE_PEND,mgr:by});closeDim();toast('Sent to Dave and Erik to approve');render()}
    else if(b.dataset.pe==='appr'||b.dataset.pe==='deny'){if(!(typeof isApprover==='function'?isApprover():isAdmin()))return;if(!isAdmin()&&new RegExp('Excuse asked by '+String(whoName(me)||'~').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+':').test(i.what)){toast('Someone else has to approve your own request');return}const base=i.what.replace(/ · Excuse asked by ([^:]+): (.*)$/,(x,who,why)=>b.dataset.pe==='appr'?` · Excused (asked by ${who}, approved by ${by}): ${why}`:` · Excuse denied by ${by} (asked by ${who}: ${why})`);
      if(b.dataset.pe==='appr'){await write([{range:`'Driver Issues'!E${row}:I${row}`,values:[[base,'Excused',i.mgr,'Closed',d]]}]);Object.assign(i,{what:base,action:'Excused',open:'Closed',closed:d});toast('Excuse approved')}
      else{await write([{range:`'Driver Issues'!E${row}:H${row}`,values:[[base,'','','Open']]}]);Object.assign(i,{what:base,action:'',mgr:''});toast('Sent back to the manager')}closeDim();render()}
    else if(b.dataset.pe==='take'){const step=document.getElementById('peStep').value;if(!step){err('Pick the step given.');return}
      const sgn=sgnVal(b.closest('.modal')),needSgn=sgnNeeded(step);if(needSgn&&!sgn){err('Pick whether the driver signed the write-up.');return}
      const ed=pd(i.date);let pw='';if(ed&&pePaid(ed)){const nx=peNextOpen();pw=` (taken from pay week ending ${fd(nx)}; the early was ${i.date})`}
      const what=`${PE_WHY}: ${i.what.replace(/^Order /,'order ')} (lost: 1 day)${pw} - ${step} by ${by}`;
      await write([{range:`'Driver Issues'!D${row}:I${row}`,values:[['Compliance',what,step,by,'Closed',d]]}]);Object.assign(i,{type:'Compliance',what,action:step,mgr:by,open:'Closed',closed:d});if(needSgn)await sgnAfter(row,i.name,step,sgn);closeDim();toast('Compliance taken');render()}}
  catch(er){toast('Not saved: '+er.message)}},true);
