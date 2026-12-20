/* ===== Premium earlies from the end-of-day reports -> Driver Issues (review) ===== */
const PE_TYPE='Premium early - review',PE_WHY='Delivered early to a premium / 10-2 window';
function peSeen(){try{return JSON.parse(localStorage.getItem('peSeen')||'[]')}catch(e){return []}}
function pePend(){try{return JSON.parse(localStorage.getItem('pePend')||'[]')}catch(e){return []}}
function peSetPend(a){try{localStorage.setItem('pePend',JSON.stringify(a))}catch(e){}}
function peHas(wo){const re=new RegExp('order '+String(wo).replace(/[^\w-]/g,'')+'\\b','i');return (S.issues||[]).some(i=>re.test(String(i.what||'')))}
function peMatch(n){n=String(n||'').trim().toLowerCase().replace(/\s+/g,' ');if(!n)return null;const flip=n.includes(',')?n.split(',').map(x=>x.trim()).reverse().join(' '):n;
  const fl=x=>{const w=x.replace(/[^a-z ]/g,'').split(' ').filter(Boolean);return w.length>1?w[0]+' '+w[w.length-1]:x};
  return (S.people||[]).find(p=>{const q=p.name.toLowerCase();return q===n||q===flip})||(S.people||[]).find(p=>fl(p.name.toLowerCase())===fl(flip))||null}
function peText(x){return `Order ${x.wo} (${x.ord}) · ${x.ch} · arrived ${x.arr}, window closes ${x.win}${x.rc?' · THD reason: '+x.rc:''}${x.nt?' - '+x.nt:''}`}
async function peAdd(x,name){if(peHas(x.wo))return;const r=await appendRows("'Driver Issues'!A:B",[[x.day,name]]);
  const what=peText(x);await write([{range:`'Driver Issues'!D${r}:I${r}`,values:[[PE_TYPE,what,'','','Open','']]}]);
  S.issues.push({row:r,date:x.day,name,type:PE_TYPE,what,action:'',mgr:'',open:'Open',closed:''})}
async function peScan(force){if(PREVIEW||!isAdmin()||!mailOn()||typeof thdOwner!=='function'||!thdOwner())return;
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
        const p=peMatch(r.drv);if(p){await peAdd(x,p.name);added++}else pend.push(x)}
      seen.add(id)}
    try{localStorage.setItem('peLast',String(Date.now()));localStorage.setItem('peSeen',JSON.stringify([...seen].slice(-300)))}catch(e){}peSetPend(pend.filter(p=>!peHas(p.wo)));
    if(added){toast(added+' premium earl'+(added>1?'ies':'y')+' added to Driver Issues');render()}}
  catch(e){console.warn('premium scan',e)}}
/* pick a driver for an early with no (or an unknown) name */
function pePick(wo){const x=pePend().find(p=>p.wo===wo);if(!x)return;const ppl=(S.people||[]).filter(p=>p.status!=='Never started').map(p=>p.name).sort();
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Premium early · who was the driver?</h2><p class="sub" style="margin:0 0 10px">${esc(peText(x))}${x.drv?`<br>The report says "${esc(x.drv)}", which isn't on People.`:'<br>The report has no driver name.'}</p>
  <input class="in" id="peDrv" list="pePpl" style="width:100%" placeholder="Type a name"><datalist id="pePpl">${ppl.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-pe="drop" data-wo="${esc(wo)}">Not ours, remove</button><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-pe="pick" data-wo="${esc(wo)}">Add to Driver Issues</button></div></div></div>`)}
/* who may decide a premium early: Dave/Erik (admins) plus the driver's group managers */
const PE_WHO={DFS:["Person Name"],FDC:["Person Name","Person Name"],PROHUB:["Person Name"]};
function peGrp(i){const p=(S.people||[]).find(x=>x.name===i.name);const g=String(p&&p.group||'').toUpperCase();if(/PRO/.test(g))return 'PROHUB';if(/DFS/.test(g))return 'DFS';if(/FDC/.test(g))return 'FDC';const m=String(i.what||'').match(/· (DFS|FDC) ·/);return m?m[1]:''}
function peWho(i){return PE_WHO[peGrp(i)]||[]}
function peCan(i){if(isAdmin())return true;const k=x=>String(x||'').toLowerCase().replace(/[^a-z]/g,''),n=k(whoName(me));return !!n&&peWho(i).some(w=>k(w)===n)}
function peMine(){return (S.issues||[]).filter(i=>i.open==='Open'&&i.type===PE_TYPE&&peCan(i))}
/* manager decision on an open premium early */
function peDecide(row){const i=S.issues.find(x=>x.row===row);if(!i)return;if(!peCan(i)){toast('Only '+(peWho(i).join(' or ')||'Dave or Erik')+', Dave or Erik can decide this one');return}
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Premium early · ${esc(i.name)}</h2><p class="sub" style="margin:0 0 10px">${esc(i.date)} · ${esc(i.what)}</p>
  <label style="display:block;font-size:13px;font-weight:600">Reason (needed to excuse it)</label><input class="in" id="peWhy" style="width:100%" placeholder="e.g. two drops at the same address, customer asked">
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-pe="exc" data-row="${row}">Excused</button><button class="btn red" data-pe="take" data-row="${row}">Take compliance</button></div><p class="err" id="peErr" style="margin:8px 0 0"></p></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pe]');if(!b)return;e.stopPropagation();const by=whoName(me),d=todayStr();
  try{if(b.dataset.pe==='open'){peDecide(+b.dataset.row);return}
    if(b.dataset.pe==='pick'||b.dataset.pe==='drop'){const wo=b.dataset.wo,P=pePend(),x=P.find(p=>p.wo===wo);if(!x)return;
      if(b.dataset.pe==='pick'){const p=peMatch(document.getElementById('peDrv').value);if(!p){toast('Pick a name from the list');return}await peAdd(x,p.name)}
      peSetPend(P.filter(p=>p.wo!==wo));closeDim();toast(b.dataset.pe==='pick'?'Added to Driver Issues':'Removed');render();return}
    const row=+b.dataset.row,i=S.issues.find(x=>x.row===row);if(!i)return;if(!peCan(i)){toast('You can\'t decide this one');return}
    if(b.dataset.pe==='exc'){const why=document.getElementById('peWhy').value.trim();if(!why){document.getElementById('peErr').textContent='Type the reason it is excused.';return}
      const what=i.what+' · Excused: '+why;await write([{range:`'Driver Issues'!E${row}:I${row}`,values:[[what,'Excused',by,'Closed',d]]}]);Object.assign(i,{what,action:'Excused',mgr:by,open:'Closed',closed:d});closeDim();toast('Excused');render()}
    else if(b.dataset.pe==='take'){const what=`${PE_WHY}: ${i.what.replace(/^Order /,'order ')} (lost: 1 day) - taken by ${by}`;
      await write([{range:`'Driver Issues'!D${row}:I${row}`,values:[['Compliance',what,'',by,'Closed',d]]}]);Object.assign(i,{type:'Compliance',what,mgr:by,open:'Closed',closed:d});closeDim();toast('Compliance taken');render()}}
  catch(er){toast('Not saved: '+er.message)}},true);
