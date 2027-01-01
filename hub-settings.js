/* ===== Settings (Dave and Erik only) ===== */
const ADMIN_FALLBACK=[];
function admins(){const v=(S.cfg&&S.cfg['admin emails'])||'';const l=v.split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);return l.length?l:ADMIN_FALLBACK}
function isAdmin(){return PREVIEW||admins().includes(String(me||'').toLowerCase())}
/* ===== Hiring email check (reads EmailLog from OneDrive folder) ===== */
/* parser: hub-hireparse.js */
async function hRows(file){await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());const ws=wb.worksheets[0],out=[];
  ws.eachRow((row,i)=>{if(i<2)return;const v=j=>{const c=row.getCell(j).value;return c&&typeof c==='object'&&!(c instanceof Date)?(c.text||c.result||(c.richText||[]).map(x=>x.text).join('')||''):c};
    const tv=v(1),t=tv instanceof Date?tv.toISOString():hn(tv);out.push({t,s:hn(v(3)),p:hn(v(4))})});return out}
const hIdb=()=>new Promise((ok,no)=>{const r=indexedDB.open('hub640',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function hGet(k){try{const d=await hIdb();return await new Promise(ok=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)})}catch(e){return null}}
async function hSet(k,v){try{const d=await hIdb();d.transaction('kv','readwrite').objectStore('kv').put(v,k)}catch(e){}}
function hMonths(){const d=new Date(),f=x=>`EmailLog_${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}.xlsx`;return [f(new Date(d.getFullYear(),d.getMonth()-1,1)),f(d)]}
function hPickFiles(){return new Promise(ok=>{const i=document.createElement('input');i.type='file';i.accept='.xlsx';i.multiple=true;i.onchange=()=>ok([...i.files]);i.click()})}
let hBusy=false;
/* database mode: one email reader only, the inbox script (every 5 minutes). The button just shows what it saved (Dave 12/23). */
async function hireScanDb(){if(hBusy)return;hBusy=true;const st=document.getElementById('hireMsg');const say=m=>{if(st)st.textContent=m};
  try{say('Reading the hiring emails the inbox saved…');await loadAll();const inc=S.inc||[];let hr=null;try{hr=JSON.parse((S.cfg&&S.cfg['hiring read'])||'null')}catch(e){}
    const found=inc.map(x=>({key:x.key||String(x.name).toLowerCase(),name:x.name,epos:x.epos,group:x.group,pos:x.pos,via:x.via,loc:x.loc,status:x.status,start:x.start,last:String(x.last||'').slice(0,10),ds:x.ds,chg:''}));
    const when=hr&&hr.at?new Date(hr.at).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
    say(when?`Inbox last read hiring emails ${when}${hr.err?' (error: '+hr.err+')':''}.`:'');hireReview(found,[],[],hr)}
  catch(e){say('Not done: '+e.message)}finally{hBusy=false}}
/* The OneDrive EmailLog is the reader that matters: hiring emails are [encrypt] secure mail, and only Outlook's copy (the EmailLog)
   has the words. The Gmail copy the inbox script reads is just "You have a secure message", so it only knows the name (Dave 12/23). */
async function hireScan(pickNew){if(hBusy)return;hBusy=true;const st=document.getElementById('hireMsg');const say=m=>{if(st)st.textContent=m};
  try{let files=[];
    if(window.showDirectoryPicker){let dir=pickNew?null:await hGet('emaillogDir');
      if(dir&&(await dir.queryPermission({mode:'read'}))!=='granted'&&(await dir.requestPermission({mode:'read'}))!=='granted')dir=null;
      if(!dir){say('Pick your EmailLog folder in OneDrive…');dir=await window.showDirectoryPicker({id:'emaillog',mode:'read'});await hSet('emaillogDir',dir)}
      for(const n of hMonths()){try{files.push(await (await dir.getFileHandle(n)).getFile())}catch(e){}}
      if(!files.length)throw new Error(`No ${hMonths()[1]} in that folder. Click "Change folder" and pick EmailLog.`)}
    else{say('Pick this month\'s EmailLog file…');files=await hPickFiles();if(!files.length){say('');return}}
    say('Reading '+files.map(f=>f.name).join(' and ')+'…');let rows=[];for(const f of files)rows=rows.concat(await hRows(f));
    let adds=null;const found=hiresFromRows(rows);const inc=S.inc||(S.inc=[]);let next=inc.reduce((m,x)=>Math.max(m,x.row),1)+1,added=0,changed=0,back=0;const data=[];
    for(const h of found){const x=inc.find(y=>y.key===h.key||y.name.toLowerCase()===h.key);if(x&&hSetKeep(x.dec,x.when,h.last))h.status=x.status;const vals=[h.key,h.name,h.epos,h.group,h.pos,h.via,h.loc,h.status,h.start,h.last];
      h.chg=!x?'New':(x.status!==h.status?'Was '+x.status:'');
      if(x){if(x.status!==h.status||x.start!==h.start||x.last!==h.last){Object.assign(x,{status:h.status,start:h.start,last:h.last});data.push({range:`Incoming!A${x.row}:J${x.row}`,values:[vals]});changed++}
        if(h.ds&&x.ds!==h.ds){x.ds=h.ds;data.push({range:`Incoming!N${x.row}`,values:[[h.ds]]})}
        const wi=mdyIso(x.when);
        if((String(x.dec).startsWith('Not coming')||(x.dec==='Removed - checked'&&h.status!=='Removed'))&&wi&&h.last>wi){const d=`Back in process (was ${x.dec} ${x.when})`;Object.assign(x,{dec:d,by:'',when:''});data.push({range:`Incoming!K${x.row}:M${x.row}`,values:[[d,'','']]});back++}}
      /* new people are appended, not written to a row number: the database has no row 68 until it's added (Dave 12/23) */
      else{const x={row:next,...h,dec:'',by:'',when:'',conf:'',hs:'',_new:1};inc.push(x);(adds=adds||[]).push([x,[...vals,'','','',h.ds||'']]);next++;added++}}
    if(data.length)await write(data);
    if(adds&&adds.length){await appendRows("'Incoming'!A:N",adds.map(a=>a[1]));await loadAll()}
    const t=new Date().toLocaleString();await hSet('hireLast',t);try{await setCfg('Hiring scan',String(Date.now()))}catch(e){}
    say(`Done ${t}: ${added} new, ${changed} updated${back?`, ${back} back in process`:''}, ${incReady().length} ready to add.`);toast(`Hiring emails checked: ${added} new, ${changed} updated${back?`, ${back} back`:''}`);hireReview(found,files.map(f=>f.name),rows)}
  catch(e){say(e.name==='AbortError'?'Cancelled.':'Not done: '+e.message)}finally{hBusy=false}}
/* After each check: who was found, grouped by what needs doing, one card per person with the next step on it.
   Nothing is saved by opening this; the buttons do the same as on Incoming hires. */
function hireReview(found,names,rows,hr){const cut=new Date(Date.now()-30*864e5).toISOString().slice(0,10),inc=S.inc||[];
  const late=rows.reduce((m,r)=>r.t>m?r.t:m,''),lt=late?new Date(late).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  const recent=found.filter(h=>h.last>=cut),rowOf=h=>inc.find(y=>y.key===h.key)||null;
  const G={start:[],proc:[],on:[],done:[],gone:[]};
  recent.forEach(h=>{const x=rowOf(h),p=incOnPeople(h);
    if(h.status==='Removed')G.gone.push(h);else if(p)G.on.push(h);else if(x&&incClosed(x))G.done.push(h);
    else if(h.ds||HS_ON.includes(h.status))G.start.push(h);else G.proc.push(h)});
  const canOf=h=>{const x=rowOf(h);return x?hsCan(x):(h.start||(h.ds?hNextBiz(h.ds):''))};
  G.start.sort((a,b)=>(pd(canOf(a))||9e15)-(pd(canOf(b))||9e15));G.proc.sort((a,b)=>b.last.localeCompare(a.last));
  const card=(h,kind)=>{const x=rowOf(h),p=incOnPeople(h),can=canOf(h),cd=pd(can),due=cd&&cd<=pd(todayStr());
    const when=kind==='start'?(cd?`<div class="hrWhen ${due?'due':''}">${due?(can===todayStr()?'Can start today':'Could have started '+esc(hsDay(can))):'Can start '+esc(hsDay(can))}</div><div class="hrWhy">${esc(x?hsWhy(x):h.ds?'DocuSign sent '+hsDay(h.ds):'start date from the hiring email')}</div>`:'<div class="hrWhen">No start date yet</div>'):'';
    const btn=kind==='start'&&x?`<button class="btn red sm" data-hrgo="add" data-k="${x.row}">Add to People</button><button class="btn ghost sm" data-hrgo="hs" data-k="${x.row}">Set start date</button>`
      :kind==='on'&&p&&p.row?`<button class="btn ghost sm" data-hrgo="person" data-k="${p.row}">Open on People</button>`:'';
    const stb=x&&isAdmin()?`<button class="btn ghost sm" data-hst="${x.row}">Status</button>`:'';
    return `<div class="hrCard${h.chg?' hrNew':''}" data-hrk="${esc(h.key)}"><div class="hrTop"><b>${esc(h.name)}</b>${h.chg?`<span class="hrTag">${esc(h.chg)}</span>`:''}</div>
      <div class="hrJob">${esc(h.group)} · ${esc(POSLABEL[h.pos]||h.pos)}${h.loc?' · '+esc(h.loc):''}</div>
      <div class="hrMeta"><span class="tag ${h.status==='Removed'?'bad':h.status==='Start date set'||h.status==='Started'?'warn':''}">${esc(h.status)}</span> <span>${esc(h.via)}</span> <span>Last email ${esc(hsDay(mdyFromIso(h.last)))}</span>${kind==='on'&&p?` <span>${p.staff?'On Staff':p.near?'On People as '+esc(p.real.name):'On People · '+esc(p.status)}</span>`:''}${kind==='done'&&x?` <span>${esc(x.dec)}</span>`:''}</div>
      ${when}${btn||stb?`<div class="hrBtns">${btn}${stb}</div>`:''}</div>`};
  const sec=(k,t,sub,open)=>G[k].length?`<details class="hrSec" ${open?'open':''}><summary><b>${t}</b> <span class="n">${G[k].length}</span><span class="sub">${sub}</span></summary><div class="hrGrid">${G[k].map(h=>card(h,k)).join('')}</div></details>`:'';
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer hrRev" data-stop><h2>Hiring emails</h2>
    ${!rows.length?`<p class="sub">From the hiring emails the inbox reads every 5 minutes${hr&&hr.at?', last at '+esc(new Date(hr.at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})):''}. ${found.length} people on Incoming.${hr&&hr.skip&&hr.skip.length?` ${hr.skip.length} email${hr.skip.length===1?'':'s'} it couldn't read in the last 2 weeks.`:''}</p>`:''}<p class="sub" ${rows.length?'':'hidden'}>Read ${rows.length.toLocaleString()} emails (${esc(names.join(', '))}), newest ${esc(lt)}. Found ${found.length} people in 640 hiring emails, ${recent.length} with an email in the last 30 days.</p>
    ${sec('start','Starting, not on People yet','Paperwork is out. Add them the day they show up, or set the real start date.',true)}
    ${sec('proc','Still in process','Background, safety or drug test not done yet.',true)}
    ${sec('on','Already on People','',false)}
    ${sec('done','Handled','Marked not coming or cleared.',false)}
    ${sec('gone','Removed','',false)}
    <p class="sub hrFoot">Someone missing? Their email subject may be in a format the hub doesn't know yet. Send Claude the subject line.</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Close</button></div></div></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-hrgo]');if(!b)return;e.stopPropagation();const k=+b.dataset.k,a=b.dataset.hrgo;
  if(a==='hs'){hsForm(k);return}closeDim();
  if(a==='add'){const x=(S.inc||[]).find(y=>y.row===k);if(!x)return;incAdding=x.row;const c=pd(hsCan(x)),started=x.status==='Started'||(c&&c<=new Date());
    openDim(personForm({name:x.name,status:started?'Active':'Offered',group:x.group,position:x.pos,via:x.via,hire:started?incHireDay(x):hsCan(x),review:'Added from hiring email - finish their info'}))}
  else if(a==='person'){const p=S.people.find(z=>z.row===k);if(p){view.who=p.name;view.tab='lookup';render()}}},true);
function hireCard(){return `<div class="card spad"><h2 class="sh">Hiring emails</h2><p class="sub" style="margin:0 0 10px">Reads this month's and last month's EmailLog from your OneDrive and updates People → Incoming hires. Pick the EmailLog folder the first time on each computer; after that it's one click. The hiring emails are encrypted, so this is the only place the hub sees what they say (status, start dates, DocuSign).</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn red" data-act="hireScan">Check hiring emails</button>${window.showDirectoryPicker?'<button class="btn ghost" data-act="hireFolder">Change folder</button>':''}<span id="hireMsg" class="sub" style="margin:0"></span></div></div>`}
/* 6 tabs instead of 9: related cards share a tab. Old saved tab keys map to their new home. */
const SG_TABS=[['access','People & access','The one place for every manager, clerk and admin: sign-ins, role, title, groups, pages and work email.'],['mgr','Managers','Who manages each group (set on People & access), driver exceptions, scorecard issues and the manager to-do.'],
  ['lists','Lists','The drop-down lists: statuses, groups, positions, start times, term reasons, issue types and actions, and what each attendance code does.'],
  ['rules','Rules','Routes we run each day, when something is stuck, when attendance is due, and how far back points count.'],
  ['pay','Pay','Pay by position, people with their own rate, training pay, and the fiscal calendar.'],['mail','Email groups & vendors','Who each hub email goes to, and the repair vendors.'],
  ['chk','Checks','Feeds and when they last came in, the attendance notes check, records that don\'t add up, names that don\'t match, and edits made straight in the sheet.'],['log','History','Every change made in the hub, and what each manager has been doing.']];
/* Settings tidy 12/24: Approvals & records and Integrity folded into Checks; old saved tab keys map to their new home. */
const SG_OLD={eg:'mail',inbox:'chk',rep:'mail',act:'log',appr:'chk',int:'chk'};
function sgNow(){const k=SG_OLD[view.sg]||view.sg;return SG_TABS.some(x=>x[0]===k)?k:'access'}
function rSettings(){
  if(!isAdmin())return '<h1>Settings</h1><p class="sub">Only Dave and Erik can open settings.</p>';
  const L=S.lists,pos=['Default',...L.position.filter(p=>p!=='Default')];
  const rates=Object.entries(S.rates||{}).map(([k,v])=>({pos:v.label||k,base:v.base,comp:v.comp}));
  const ov=Object.values(S.overrides||{});
  const active=S.people.filter(p=>p.status==='Active').map(p=>p.name).sort();
  const sel=(opts,v,cls)=>`<select class="in ${cls}">${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  const rateRow=r=>`<tr class="srow"><td>${sel(r.pos?pos:['',...pos],r.pos,'s-pos')}</td><td><span class="cur">$</span><input class="in s-base" inputmode="decimal" value="${esc(r.base)}"></td><td><span class="cur">$</span><input class="in s-comp" inputmode="decimal" value="${esc(r.comp)}"></td><td class="pday">${money((+r.base||0)/6)} / ${money((+r.comp||0)/6)}</td><td><button class="xbtn" data-act="srowDel" title="Remove">×</button></td></tr>`;
  const ovRow=o=>`<tr class="orow"><td><b>${esc(o.name)}</b><input type="hidden" class="o-name" value="${esc(o.name)}"></td><td><span class="cur">$</span><input class="in o-base" inputmode="decimal" value="${esc(o.base)}"></td><td><span class="cur">$</span><input class="in o-comp" inputmode="decimal" value="${esc(o.comp)}"></td><td><input class="in o-note" value="${esc(o.note||'')}" placeholder="Why"></td><td><button class="xbtn" data-act="srowDel" title="Remove">×</button></td></tr>`;
  const set=k=>(S.lists.raw||[]).find(r=>r[16]===k)?.[17]??'';
  return `<h1>Settings</h1><p class="sub">Only you and Erik see this page. Pay changes apply to Weekly Pay and the export as soon as you save.</p>
  <div class="sgtabs">${SG_TABS.map(([k,t,d])=>{const n=k==='chk'?(S.appr||[]).filter(x=>x.status==='Pending').length:0;return `<button type="button" class="${sgNow()===k?'on':''}" data-sg="${k}" title="${esc(d)}">${t}${n?` <span class="n">${n}</span>`:''}</button>`}).join('')}</div>
  <p class="sub sgdesc">${esc((SG_TABS.find(x=>x[0]===sgNow())||[])[2]||'')}</p>
  <div class="sgwrap sg-${sgNow()}">
  <div data-sgp="access"><div id="sAcc">${peopleCard()}</div></div>
  <div data-sgp="mgr">${mgCard()+sciCard()}</div>
  <div data-sgp="lists">${sgNow()==='lists'&&typeof listsPane==='function'?listsPane():''}</div>
  <div data-sgp="rules">${sgNow()==='rules'?rulesPane():''}</div>
  <div data-sgp="mail">${egCard()}${venCard()}${typeof onbLinksCard==='function'?onbLinksCard():''}</div>
  <div data-sgp="chk">${sgNow()==='chk'?chkPane():''}</div>
  <div data-sgp="log">${sgNow()==='log'?logCard()+actCard():''}</div>
  <div data-sgp="pay"><div class="card spad" id="sPay"><h2 class="sh">Pay by position</h2><p class="sub" style="margin:0 0 10px">Weekly amounts, paid by the day over 6 days. Anyone whose position isn't listed gets Default.</p>
    <table class="t stab" id="rateTab"><thead><tr><th>Position</th><th>Weekly base</th><th>Weekly compliance</th><th>Per day</th><th></th></tr></thead><tbody>${rates.map(rateRow).join('')}</tbody></table>
    <button class="btn ghost sm" data-act="addRate">Add a position</button></div>
  <div class="card spad" id="sOv"><h2 class="sh">People with their own rate</h2><p class="sub" style="margin:0 0 10px">A different rate for one person. It replaces their position rate until you remove it.</p>
    <table class="t stab" id="ovTab"><thead><tr><th>Name</th><th>Weekly base</th><th>Weekly compliance</th><th>Note</th><th></th></tr></thead><tbody>${ov.map(ovRow).join('')}</tbody></table>
    ${ov.length?'':'<p class="sub" id="ovNone" style="margin:4px 0 8px">Nobody has their own rate. Everyone is paid by position.</p>'}
    <div class="bar" style="margin:6px 0 0"><select class="in" id="ovPick" style="width:auto;min-width:220px"><option value="">Add a person…</option>${active.filter(n=>!ov.some(o=>o.name===n)).map(n=>`<option>${esc(n)}</option>`).join('')}</select></div></div>
  <div class="card spad" id="sOther"><h2 class="sh">Training pay</h2>
    <div class="sgrid"><label>Training pay per day<span><span class="cur">$</span><input class="in" id="setTrain" inputmode="decimal" value="${esc(num(set('Daily training pay'))||150)}"></span></label></div></div>
  <div class="bar" style="justify-content:flex-end"><button class="btn red" data-act="saveSettings">Save pay</button></div>
  ${sgNow()==='pay'?`<details class="fyd"${FYC.open?' open':''}><summary>Fiscal calendar (THD weeks): only needed if THD changes the year's start</summary>${fyCard()}</details>`:''}</div></div>
  <template id="tplRate">${rateRow({pos:'',base:'',comp:''})}</template>`;
}
/* Settings › Rules (12/24): routes each day, the overdue rule, attendance due-by and points look-back in one place */
function rulesPane(){const set=k=>(S.lists.raw||[]).find(r=>r[16]===k)?.[17]??'';
  return (typeof rsCard==='function'?rsCard():'')+(typeof odCard==='function'?odCard():'')+`<div class="card spad" id="sAttRule"><h2 class="sh">Attendance</h2>
  <div class="sgrid"><label>Attendance due by (hour, 24h)<span><input class="in" id="setDue" inputmode="numeric" value="${esc(set('Attendance due by (hour, 24h)')||10)}"></span></label>
  <label>Points look back (days)<span><input class="in" id="setLook" inputmode="numeric" value="${esc(set('Points look back (days)')||365)}"></span></label></div>
  <p class="sub" style="margin:6px 0 10px">Attendance not coded by this hour shows as late on Home and the to-do. Points older than the look-back drop off.</p><button class="btn red" data-act="saveRulesAtt">Save</button></div>
  <div class="card spad" id="sHol"><h2 class="sh">Holidays</h2>
  <p class="sub" style="margin:0 0 8px">One per line: date and name, like <b>12/25/2026 Christmas</b>. That day everyone is coded Scheduled Off with a "Holiday" note, except the positions below, and the morning reports aren't marked late.</p>
  <textarea class="in" id="setHol" rows="4" style="width:100%" placeholder="12/25/2026 Christmas">${esc(String(set('Holidays')||'').split(/;\s*/).join('\n'))}</textarea>
  <label class="sub" style="display:block;margin-top:8px">Positions that still work on a holiday (comma between)<input class="in" id="setHolW" style="width:100%" value="${esc(set('Holiday: who works')===''&&(S.lists.raw||[]).some(r=>r[16]==='Holiday: who works')?'':(set('Holiday: who works')||'Shuttle'))}"></label>
  <button class="btn red" data-act="saveRulesHol" style="margin-top:10px">Save holidays</button></div>`}
async function saveRulesHol(){const raw=S.lists.raw||[];const lines=document.getElementById('setHol').value.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const bad=lines.find(s=>!/^\d{1,2}\/\d{1,2}\/\d{4}(\s|$)/.test(s));if(bad){toast('Start each line with the date, like 12/25/2026 Christmas: "'+bad+'"');return}
  const vals=[['Holidays',lines.join('; ')],['Holiday: who works',document.getElementById('setHolW').value.trim()]];let free=2;const data=[];
  vals.forEach(([k,v])=>{let i=raw.findIndex(r=>r[16]===k);let r=i<0?null:i+1;if(!r){while(raw[free-1]&&raw[free-1][16])free++;r=free++;data.push({range:`Lists!Q${r}:R${r}`,values:[[k,v]]})}else data.push({range:`Lists!R${r}`,values:[[v]]})});
  try{await write(data);toast('Holidays saved');await loadAll()}catch(e){toast('Not saved: '+e.message)}}
async function saveRulesAtt(){const raw=S.lists.raw||[],rowOf=k=>{const i=raw.findIndex(r=>r[16]===k);return i<0?null:i+1};
  const due=parseInt(document.getElementById('setDue').value,10),look=parseInt(document.getElementById('setLook').value,10);
  if(!(due>=0&&due<=23)){toast('Due by: an hour from 0 to 23.');return}if(!(look>=30&&look<=1095)){toast('Look back: 30 to 1095 days.');return}
  const data=[];[['Attendance due by (hour, 24h)',due],['Points look back (days)',look]].forEach(([k,v])=>{const r=rowOf(k);if(r)data.push({range:`Lists!R${r}`,values:[[v]]})});
  try{await write(data);toast('Saved');await loadAll()}catch(e){toast('Not saved: '+e.message)}}
document.addEventListener('change',e=>{if(e.target.id!=='ovPick'||!e.target.value)return;const n=e.target.value;
  document.querySelector('#ovTab tbody').insertAdjacentHTML('beforeend',`<tr class="orow"><td><b>${esc(n)}</b><input type="hidden" class="o-name" value="${esc(n)}"></td><td><span class="cur">$</span><input class="in o-base" inputmode="decimal"></td><td><span class="cur">$</span><input class="in o-comp" inputmode="decimal"></td><td><input class="in o-note" placeholder="Why"></td><td><button class="xbtn" data-act="srowDel" title="Remove">×</button></td></tr>`);
  [...e.target.options].find(o=>o.value===n)?.remove();e.target.value='';const z=document.getElementById('ovNone');if(z)z.remove()});
async function saveSettings(){
  const rates=[...document.querySelectorAll('#rateTab .srow')].map(r=>[r.querySelector('.s-pos').value,num(r.querySelector('.s-base').value),num(r.querySelector('.s-comp').value)]).filter(r=>r[0]);
  const ov=[...document.querySelectorAll('#ovTab .orow')].map(r=>[r.querySelector('.o-name').value,num(r.querySelector('.o-base').value),num(r.querySelector('.o-comp').value),r.querySelector('.o-note').value.trim()]).filter(r=>r[0]);
  const dup=rates.map(r=>r[0]).find((p,i,a)=>a.indexOf(p)!==i)||ov.map(r=>r[0]).find((p,i,a)=>a.indexOf(p)!==i);
  if(dup){toast(dup+' is listed twice. Remove one.');return}
  if(!rates.some(r=>r[0]==='Default')){toast('Keep a Default row so everyone has a rate.');return}
  const pad=(rows,n,w)=>rows.concat(Array.from({length:n-rows.length},()=>Array(w).fill('')));
  const raw=S.lists.raw||[],rowOf=k=>{const i=raw.findIndex(r=>r[16]===k);return i<0?null:i+1};
  const data=[{range:'Settings!D2:F60',values:pad(rates,59,3)},{range:'Settings!H2:K300',values:pad(ov,299,4)}];
  [['Daily training pay','setTrain']].forEach(([k,id])=>{const r=rowOf(k);if(r)data.push({range:`Lists!R${r}`,values:[[document.getElementById(id).value.trim()]]})});
  try{await write(data);toast('Settings saved');R.res=null;R.resState='';await loadAll()}catch(e){toast('Not saved: '+e.message)}
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;const k=a.dataset.act;
  if(k==='addRate'){document.querySelector('#rateTab tbody').insertAdjacentHTML('beforeend',document.getElementById('tplRate').innerHTML)}
  else if(k==='srowDel')a.closest('tr').remove();
  else if(k==='toggleLeft'){view.left=!view.left;render()}
  else if(k==='attAll'){view.attAll=!view.attAll;render()}
  else if(k==='weekSummary')weekSummary();
  else if(k==='hideHist'){view.logHide=true;render()}
  else if(k==='showHist'){view.logHide=false;toast('Loading changes…');loadLog().then(render).catch(er=>toast('Could not load the change log: '+er.message))}
  else if(k==='hireScan')hireScan(false);
  else if(k==='hireFolder')hireScan(true);
  else if(k==='saveSettings')saveSettings();
  else if(k==='saveRulesAtt')saveRulesAtt();else if(k==='saveRulesHol')saveRulesHol();
  else if(k==='driveGrant')grantDrive();
  else if(k==='accGrant')grantAccess();
  else if(k==='accReload')loadAccess();
  else if(k==='paAdd'){const v=(document.getElementById('paEmail').value||'').trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){toast('Type a full email address.');return}view.paAdd=[...(view.paAdd||[]),v];render();setTimeout(()=>{const e=document.getElementById('sPages');e&&e.scrollIntoView()},0)}
  else if(k==='paAll'||k==='paNone'){const tr=document.querySelector(`tr[data-pa="${CSS.escape(a.dataset.em)}"]`);tr&&tr.querySelectorAll('.pa-cb:not([data-k="mgr"])').forEach(c=>c.checked=k==='paAll')}
  else if(k==='paSave'){const adm=admins(),o=pageAccess();document.querySelectorAll('tr[data-pa]').forEach(tr=>{const em=tr.dataset.pa;if(adm.includes(em)){o[em]=tr.querySelector('.pa-cb[data-k="thd"]').checked?['thd']:[];return}o[em]=[...tr.querySelectorAll('.pa-cb')].filter(c=>c.checked).map(c=>c.dataset.k)});
    a.disabled=true;setCfg('Page access',JSON.stringify(o)).then(async()=>{view.paAdd=[];let lk='';try{lk=await syncLocks()}catch(e){lk='err:'+e.message}toast(lk==='ok'?'Page access saved, and the sheet tabs are locked to match. It takes effect the next time each person loads the hub.':lk==='nolist'?'Page access saved. Tab locks not updated: open "Who can use the hub" above first so the hub knows everyone, then save again.':lk.startsWith('err:')?'Page access saved, but the tab locks didn\'t update: '+lk.slice(4):'Page access saved.');render()}).catch(e=>{a.disabled=false;toast('Not saved: '+e.message)})}
  else if(k==='accAdd')addAccess();
  else if(k==='accDel'){ACC.del=a.dataset.id;render()}
  else if(k==='accDelNo'){ACC.del='';render()}
  else if(k==='accDelYes')removeAccess(a.dataset.id);
  else if(k==='gmailGrant')grantGmail();
  else if(k==='gmailPull')pullGmail(true);});

/* ===== Who can use the hub (sharing on the 640 - Operations sheet) ===== */
const ACC_SCOPE='https://www.googleapis.com/auth/drive';
const ACC={list:null,state:'',msg:'',del:''};
function grantAccess(){if(!tokenClient)return;let h='';try{h=localStorage.getItem('hubWho')||''}catch(e){}
  tokenWait=new Promise(ok=>{window.__tokOk=ok});tokenClient.requestAccessToken({scope:SCOPES+' '+ACC_SCOPE,prompt:'',login_hint:h});
  tokenWait.then(()=>{try{localStorage.setItem('hubAcc','1')}catch(e){}return loadAccess()})}
async function accFetch(path,opt={}){const r=await fetch('https://www.googleapis.com/drive/v3/files/'+SHEET_ID+'/permissions'+path,{...opt,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}});
  if(r.status===403||r.status===401){ACC.state='need';throw new Error('need')}if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(e){}throw new Error(m||('Google said '+r.status))}return r.status===204?null:r.json()}
async function loadAccess(){if(PREVIEW){ACC.list=[{id:'1',emailAddress:'you@example.com',role:'owner'},{id:'2',emailAddress:'manager@example.com',role:'writer'}];ACC.state='ok';render();return}
  ACC.state='loading';render();
  try{const j=await accFetch('?fields=permissions(id,emailAddress,role,displayName,type)&supportsAllDrives=true');ACC.list=(j.permissions||[]).filter(x=>x.type==='user');ACC.state='ok'}
  catch(e){if(e.message!=='need'){ACC.state='err';ACC.msg=e.message}}render()}
async function addAccess(){const em=String(document.getElementById('accEmail').value||'').trim().toLowerCase(),role=document.getElementById('accRole').value;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){toast('Type a full email address, like name@gmail.com');return}
  if((ACC.list||[]).some(x=>String(x.emailAddress).toLowerCase()===em)){toast(em+' already has access.');return}
  if(PREVIEW){ACC.list.push({id:String(Date.now()),emailAddress:em,role});render();return}
  toast('Adding '+em+'…');
  try{await accFetch('?sendNotificationEmail=true&emailMessage='+encodeURIComponent('You now have access to the 640 Operations hub: https://dmathews371.github.io/640-hub/ . Sign in with this email.'),{method:'POST',body:JSON.stringify({type:'user',role,emailAddress:em})});
    await dbAccess(em,true);logAccess(em,'',role==='writer'?'Can use the hub':'View only');toast(em+' added. Google emailed them an invite.');await loadAccess()}
  catch(e){toast(e.message==='need'?'Allow access management first (button above).':'Could not add: '+e.message);render()}}
/* the database has its own list of who may sign in: keep it in step with sheet access */
async function dbAccess(em,on){if(typeof DBC==='undefined')return;em=String(em||'').trim().toLowerCase();if(!em)return;
  const {error}=on?await DBC.from('app_users').upsert({email:em,is_manager:true,active:true},{onConflict:'email'}):await DBC.from('app_users').update({active:false}).eq('email',em);
  if(error)toast('Sheet access changed, but the database list was not: '+error.message)}
async function removeAccess(id){const x=(ACC.list||[]).find(p=>p.id===id);if(!x)return;
  if(PREVIEW){ACC.list=ACC.list.filter(p=>p.id!==id);ACC.del='';render();return}
  try{await accFetch('/'+id+'?supportsAllDrives=true',{method:'DELETE'});await dbAccess(x.emailAddress,false);logAccess(x.emailAddress,x.role==='writer'?'Can use the hub':'View only','Removed');ACC.del='';toast(x.emailAddress+' removed.');await loadAccess()}
  catch(e){toast('Could not remove: '+e.message)}}
function logAccess(em,was,now){try{const r=[[new Date().toLocaleString('en-US'),me||'',"Hub access",em,'Access',was,now]];
  fetch('https://sheets.googleapis.com/v4/spreadsheets/'+SHEET_ID+'/values/'+encodeURIComponent("'Change Log'!A:G")+':append?valueInputOption=RAW',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({values:r})})}catch(e){}}
function accessCard(){
  if(!ACC.state){let had='';try{had=localStorage.getItem('hubAcc')||''}catch(e){}if(had||PREVIEW)setTimeout(loadAccess,0);else ACC.state='need'}
  const head='<h2 class="sh">Who can use the hub</h2><p class="sub" style="margin:0 0 10px">Everyone here can sign in to the hub with that Google email. Adding someone shares the 640 – Operations sheet with them and Google emails them an invite. Removing them takes their access away right away.</p>';
  if(ACC.state==='need')return `<div class="card spad">${head}<p class="sub">The hub needs one more Google permission to see and change who has access. One time only, for you and Erik.</p><button class="btn red" data-act="accGrant">Allow managing access</button></div>`;
  if(ACC.state==='loading'||!ACC.list)return `<div class="card spad">${head}<p class="sub">${ACC.state==='err'?'Could not load the list: '+esc(ACC.msg):'Loading who has access…'}</p></div>`;
  const lbl={owner:'Owner',writer:'Can use the hub',reader:'View only',commenter:'View only'};
  const rows=ACC.list.slice().sort((a,b)=>(a.role==='owner'?-1:b.role==='owner'?1:0)||String(a.emailAddress).localeCompare(b.emailAddress)).map(x=>`<tr><td><b>${esc(x.emailAddress||x.displayName||'')}</b>${x.displayName&&x.displayName!==x.emailAddress?`<div class="sub" style="margin:0;font-size:12px">${esc(x.displayName)}</div>`:''}</td><td>${esc(lbl[x.role]||x.role)}</td><td style="text-align:right">${x.role==='owner'?'':ACC.del===x.id?`<span class="sub" style="margin:0 6px 0 0">Remove ${esc(x.emailAddress)}?</span><button class="btn red sm" data-act="accDelYes" data-id="${esc(x.id)}">Yes, remove</button> <button class="btn ghost sm" data-act="accDelNo">Keep</button>`:`<button class="btn ghost sm" data-act="accDel" data-id="${esc(x.id)}">Remove</button>`}</td></tr>`).join('');
  return `<div class="card spad">${head}<table class="t stab"><thead><tr><th>Email</th><th>Access</th><th></th></tr></thead><tbody>${rows}</tbody></table>
  <div class="bar" style="margin:10px 0 0"><input class="in" type="email" id="accEmail" placeholder="name@gmail.com" style="width:260px"><select class="in" id="accRole" style="width:auto"><option value="writer">Can use the hub</option><option value="reader">View only</option></select><button class="btn red" data-act="accAdd">Add</button><button class="btn ghost sm" data-act="accReload">Refresh</button></div></div>`}

/* ===== Resource sheet from the Market Resources folder ===== */
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.metadata.readonly';
function folderId(){return (String((S.cfg&&S.cfg['resource folder'])||'').match(/folders\/([\w-]+)/)||[])[1]||''}
function grantDrive(){if(!tokenClient)return;let h='';try{h=localStorage.getItem('hubWho')||''}catch(e){}
  tokenWait=new Promise(ok=>{window.__tokOk=ok});tokenClient.requestAccessToken({scope:SCOPES+' '+DRIVE_SCOPE,prompt:'',login_hint:h});
  tokenWait.then(()=>{R.res=null;R.resState='';return loadRes()}).then(render)}
function weekOf(name){const m=String(name).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!m)return null;return {from:new Date(+m[3],m[1]-1,+m[2]),to:new Date(+m[6],m[4]-1,+m[5])}}
async function pickResourceFile(when,strict){
  const fid=folderId();if(!fid)throw new Error('No resource folder set. Dave or Erik can add it in Settings.');
  const q=encodeURIComponent(`'${fid}' in parents and trashed=false and mimeType='application/vnd.google-apps.spreadsheet'`);
  const r=await gfetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`);
  if(r.status===403||r.status===401){const t=await r.text();if(/insufficient|scope|PERMISSION/i.test(t)){R.resState='needDrive';return null}if(/has not been used|disabled/i.test(t))throw new Error('Drive access isn\'t switched on for the hub yet.');throw new Error('Can\'t open the resource folder.')}
  const files=((await r.json()).files||[]).map(f=>({...f,w:weekOf(f.name)})).filter(f=>f.w);
  const d=pd(when||R.date)||new Date();d.setHours(12);
  const hit=files.find(f=>d>=f.w.from&&d<=new Date(f.w.to.getTime()+86399000))||(strict?null:files.filter(f=>f.w.from<=d).sort((a,b)=>b.w.from-a.w.from)[0]);
  if(!hit&&strict)return null;
  if(!hit)throw new Error('No resource sheet in the folder covers '+(R.date||'that day')+'.');
  return hit.id}


/* ===== Sync People with the resource sheet (Dave and Erik only) ===== */
let SY={items:[],busy:false,msg:''};
function resWeek(res){res=res||R.res;
  const by={};
  Object.entries((res&&res.map)||{}).forEach(([d,list])=>list.forEach(x=>{const k=x.name.toLowerCase();const o=by[k]=by[k]||{name:x.name,tabs:{},times:{},term:'',work:0};
    const t=normTime(x.val);o.all=o.all||{};o.all[x.tab]=(o.all[x.tab]||0)+1;if(t){o.tabs[x.tab]=(o.tabs[x.tab]||0)+1;o.times[t]=(o.times[t]||0)+1;o.work++}
    if(/\bterm/i.test(x.val)&&(!o.term||pd(d)<pd(o.term)))o.term=d}));
  return Object.values(by).map(o=>{const top=m=>Object.entries(m).sort((a,b)=>b[1]-a[1])[0];const tb=top(o.tabs)||top(o.all||{}),tm=top(o.times);
    return {...o,tab:tb?tb[0]:'',group:tb?tabGroup(tb[0]):'',start:tm?tm[0]:''}})}
const resName=n=>{const m=String(n).match(/^\s*([^,]+),\s*(.+)$/);return m?(m[2]+' '+m[1]).replace(/\s+/g,' ').trim():String(n).trim()};
function keptHas(p,key){return String(p.keep||'').split(';').map(s=>s.trim()).includes(key)}
function staffNames(){const out=[];try{Object.values(JSON.parse((S.cfg&&S.cfg['manager names'])||'{}')).forEach(n=>out.push(String(n).replace(/\s*\(.*\)$/,'')))}catch(e){}
  try{JSON.parse((S.cfg&&S.cfg['email groups'])||'[]').filter(g=>/640 (managers|admin)/i.test(g.name)).forEach(g=>g.people.forEach(p=>{if(!/inbox|list|dispatch|management|fdc 640/i.test(p.n))out.push(p.n)}))}catch(e){}
  if(typeof ST!=='undefined')(ST.staff||[]).forEach(x=>out.push(x.name));return [...new Set(out.filter(Boolean))]}
function syncBuild(res){
  const items=[],seen=new Set(),wk=resWeek(res);
  wk.forEach(r=>{
    const c=S.people.filter(p=>nameMatch(p.name,r.name)),p=c.find(x=>x.status==='Active')||c[0];
    if(!p&&staffNames().some(n=>nameMatch(n,r.name)))return;/* managers and clerks filling in a seat aren't drivers */
    if(!p){if(r.work)items.push({kind:'add',name:resName(r.name),what:'On the resource sheet, not on People',ppl:'Not on People',res:`${r.group}${r.start?', '+r.start:''} (${r.tab} tab)`,r});return}
    seen.add(p.row);
    const add=(f,what,ppl,res,key,val)=>{if(keptHas(p,key))return;const sc=schedFor(p,f,val);
      if(sc)items.push({kind:'sched',f,p,name:p.name,what,ppl,res:res+' · changes '+sc.on,sc,r});else items.push({kind:'chg',f,p,name:p.name,what,ppl,res,key,r,val})};
    /* Floaters move between tabs by design: their group isn't checked */
    if(r.work&&r.group&&p.group!==r.group&&!/floater/i.test(p.position||''))add('group','Group',p.group||'blank',r.group+' ('+r.tab+' tab)','group='+r.group,r.group);
    /* more than one start time in the week = it's just the schedule: shown, nothing to change */
    const tms=Object.keys(r.times||{});
    if(tms.length>1){items.push({kind:'info',p,name:p.name,what:'Start time varies this week',ppl:p.start||'blank',res:tms.sort((a,b)=>mins(a)-mins(b)).map(t=>t+' ('+r.times[t]+' day'+(r.times[t]>1?'s':'')+')').join(', '),r})}
    else if(r.start&&mins(r.start)!==mins(p.start))add('start','Start time',p.start||'blank',r.start,'start='+r.start,r.start);
    if(r.term&&!r.work&&p.status==='Active')add('term','Status','Active','Term ('+r.term+')','status=Term','Terminated');
    else if(r.work&&['Terminated','Never started','Offered'].includes(p.status))add('active','Status',p.status,'Working '+(r.start||''),'status=Working','Active');
  });
  const gs=new Set(wk.map(r=>r.group));S.people.filter(p=>p.status==='Active'&&gs.has(p.group)&&!seen.has(p.row)&&!keptHas(p,'listed=no')).forEach(p=>items.push({kind:'miss',p,name:p.name,what:'Not on the resource sheet',ppl:`Active, ${p.group}`,res:'Not listed on any 640 tab',key:'listed=no'}));
  const ord={chg:0,add:1,miss:2,sched:3,info:4};items.sort((a,b)=>ord[a.kind]-ord[b.kind]||a.name.localeCompare(b.name));
  return items}
async function syncOpen(next){
  if(!isAdmin())return;SY.next=!!next;
  if(next){if(!R.resNext){openDim(syncShell('<div class="empty" style="padding:24px">Loading next week\'s resource sheet…</div>'));await loadResNext();closeDim()}SY.items=R.resNext?syncBuild(R.resNext):[];SY.msg=R.resNext?'':(R.resNextMsg||'No resource sheet for next week yet.');openDim(syncShell(syncBody()));return}
  if(!R.res){openDim(syncShell('<div class="empty" style="padding:24px">Loading the resource sheet…</div>'));await loadRes();closeDim()}
  SY.items=R.res?syncBuild(R.res):[];SY.msg='';openDim(syncShell(syncBody()))}
function syncShell(inner){return `<div class="dim" data-act="closeDim"><div class="drawer" data-stop style="width:min(860px,100%)" id="syncBox">${inner}</div></div>`}
function syncBody(){
  const RS=SY.next?R.resNext:R.res;
  if(SY.next&&!RS)return `<h2>Next week's resource sheet</h2><p class="sub">${esc(SY.msg)}</p><div class="actions"><button class="btn ghost" data-act="closeDim">Done</button></div>`;
  if(!RS)return `<h2>Sync with resource sheet</h2>${R.resState==='needDrive'?`<p class="sub">The hub needs permission to see the file names in the Market Resources folder. One time only.</p><button class="btn red" data-act="syncGrant">Allow folder access</button>`:`<p class="sub">${esc(R.resMsg||'No resource sheet found.')}</p>`}<div class="actions"><button class="btn ghost" data-act="closeDim">Close</button></div>`;
  const its=SY.items,nChg=its.filter(x=>x.kind==='chg'&&!x.done).length;
  const row=(x,i)=>`<tr class="${x.kind==='info'||x.kind==='sched'?'rinfo':x.kind==='chg'&&x.f!=='start'?'rbad':x.kind==='miss'?'':'rwarn'}"><td><b>${esc(x.name)}</b></td><td>${esc(x.what)}</td><td>${esc(x.ppl)}</td><td><b>${esc(x.res)}</b></td>
    <td style="white-space:nowrap">${x.kind==='info'?'<span class="sub" style="margin:0">No change needed</span>':x.kind==='sched'?`<span class="sub" style="margin:0">Scheduled</span> <button class="btn ghost sm" data-act="syUnsched" data-i="${i}">Cancel</button>`:x.kind==='chg'?`<button class="btn red sm" data-act="syUse" data-i="${i}">${SY.next?'Change it Monday':'Use resource sheet'}</button> <button class="btn ghost sm" data-act="syKeep" data-i="${i}">Keep People</button>`:x.kind==='add'?`<button class="btn red sm" data-act="syAdd" data-i="${i}">Add to People</button> <button class="btn ghost sm" data-act="sySkip" data-i="${i}">Skip</button>`:`<button class="btn ghost sm" data-act="syKeep" data-i="${i}">OK, leave it</button>`}</td></tr>`;
  return `<h2>Sync with resource sheet</h2><p class="sub">Comparing People with <b>${esc(RS.title)}</b>${SY.next?' (next week)':''}, using what each person has for most of the week. Pick what's right for each line. ${SY.next?'Change it Monday saves the change and the hub makes it on People when the week starts. Keep People means it stays as is. Floaters aren\'t checked for group, and a start time that changes during the week is shown but needs nothing.':'Keep People stops a line coming back until the resource sheet changes. A start time that changes during the week is shown but needs nothing.'}</p>
  <div class="bar" ${!nChg&&!SY.msg?'style="display:none"':''}>${nChg?`<button class="btn red" data-act="syAll">${SY.next?'Change all '+nChg+' on Monday':'Use resource sheet for all '+nChg+' changes'}</button>`:''}<span class="spacer"></span><span class="sub" style="margin:0" id="syMsg">${esc(SY.msg)}</span></div>
  ${its.some(x=>!x.done)?`<div class="card scroll"><table class="t rt"><thead><tr><th>Name</th><th>What's different</th><th>People has</th><th>Resource sheet has</th><th></th></tr></thead><tbody>${its.map((x,i)=>x.done?'':row(x,i)).join('')}</tbody></table></div>`:'<div class="card empty" style="padding:24px">People matches the resource sheet. Nothing to change.</div>'}
  <div class="actions"><button class="btn ghost" data-act="closeDim">Done</button></div>`}
/* ===== Scheduled People changes: accepted from next week's resource sheet, made on People when that week starts ===== */
function scheds(){try{const a=JSON.parse((S.cfg&&S.cfg['scheduled changes'])||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function schedFor(p,f,val){return scheds().find(s=>s.pid===(p.id||p.name)&&s.f===f&&String(s.val)===String(val))}
function schedDay(){const d=(R.resNext&&R.resNext.dates||[]).map(pd).filter(Boolean).sort((a,b)=>a-b)[0];return d?fd(d):''}
async function schedAdd(x){const on=schedDay();if(!on)throw new Error('Can\'t tell when next week starts');const a=scheds().filter(s=>!(s.pid===(x.p.id||x.p.name)&&s.f===x.f));
  a.push({pid:x.p.id||x.p.name,name:x.p.name,f:x.f,val:x.val,on,from:x.ppl,by:syBy(),at:todayStr()});await setCfg('Scheduled changes',JSON.stringify(a));
  logAdd([['People',x.p.name,'Scheduled '+x.f,x.ppl,x.val+' on '+on]])}
async function syUnsched(i){const x=SY.items[i];if(!x||!x.sc)return;const a=scheds().filter(s=>!(s.pid===x.sc.pid&&s.f===x.sc.f));
  try{await setCfg('Scheduled changes',JSON.stringify(a));x.done=true;SY.msg=`Canceled: ${x.name}`;logAdd([['People',x.name,'Canceled scheduled '+x.sc.f,'','']])}catch(e){SY.msg='Not saved: '+e.message}syRedraw();render()}
/* runs when the hub loads: anything due today or earlier gets made on People, then comes off the list */
let SCHED_BUSY=false;
/* 12/23: the database now makes these itself every 5 minutes (private.sched_apply, pg_cron), so the hub no longer does it on load */
const SCHED_IN_DB=true;
async function schedApply(){if(SCHED_IN_DB||SCHED_BUSY||PREVIEW||!(isAdmin()||canTab('people')))return;const due=scheds().filter(s=>pd(s.on)&&pd(s.on)<=pd(todayStr()));if(!due.length)return;SCHED_BUSY=true;
  try{const done=[];for(const s of due){const p=S.people.find(x=>(x.id||x.name)===s.pid)||S.people.find(x=>x.name===s.name);if(!p){done.push(s);continue}
      const row=p.row,data=[];let txt='';if(typeof pFresh==='function')await pFresh(p);
      if(s.f==='group'){txt=`Group ${p.group||'blank'} to ${s.val}`;p.group=s.val;data.push({range:`People!D${row}`,values:[[s.val]]})}
      else if(s.f==='start'){txt=`Start ${p.start||'blank'} to ${s.val}`;p.start=s.val;data.push({range:`People!F${row}`,values:[[s.val]]})}
      else if(s.f==='active'){txt=`Status ${p.status} to Active`;p.status='Active';data.push({range:`People!C${row}`,values:[['Active']]})}
      else if(s.f==='term'){txt='Status Active to Terminated';p.status='Terminated';data.push({range:`People!C${row}`,values:[['Terminated']]})}
      p.notes=(p.notes?p.notes+'\n':'')+`${todayStr()} hub: ${txt} (scheduled ${s.at} by ${s.by} from next week's resource sheet)`;data.push({range:`People!Z${row}`,values:[[p.notes]]});
      await write(data);done.push(s)}
    const ids=new Set(done.map(s=>s.pid+'|'+s.f));await setCfg('Scheduled changes',JSON.stringify(scheds().filter(s=>!ids.has(s.pid+'|'+s.f))));
    if(done.length)toast(`Made ${done.length} scheduled People change${done.length>1?'s':''} from the resource sheet.`);render()}catch(e){}SCHED_BUSY=false}
function syRedraw(){const b=document.getElementById('syncBox');if(b)b.innerHTML=syncBody()}
const syBy=()=>(me||'').split('@')[0]||'hub';
function syNote(p,txt){return (p.notes?p.notes+'\n':'')+`${todayStr()} ${syBy()}: ${txt} (resource sheet sync)`}
async function syUse(i,quiet){
  const x=SY.items[i];if(!x||x.done)return;
  if(SY.next){try{await schedAdd(x);x.done=true;SY.msg=`${x.p.name}: ${x.what.toLowerCase()} changes ${schedDay()}`}catch(e){SY.msg='Not saved: '+e.message}if(!quiet){syRedraw();render()}return}const p=x.p,row=p.row,data=[];let txt='';if(typeof pFresh==='function')await pFresh(p);
  if(x.f==='group'){txt=`Group ${p.group||'blank'} to ${x.r.group}`;p.group=x.r.group;data.push({range:`People!D${row}`,values:[[p.group]]})}
  else if(x.f==='start'){txt=`Start ${p.start||'blank'} to ${x.r.start}`;p.start=x.r.start;data.push({range:`People!F${row}`,values:[[p.start]]})}
  else if(x.f==='term'){txt=`Status Active to Terminated, last day ${x.r.term}`;p.status='Terminated';p.term=x.r.term;p.reason=p.reason||'Other';data.push({range:`People!C${row}`,values:[['Terminated']]},{range:`People!K${row}:L${row}`,values:[[p.term,p.reason]]})}
  else if(x.f==='active'){txt=`Status ${p.status} to Active`;p.status='Active';data.push({range:`People!C${row}`,values:[['Active']]})}
  p.notes=syNote(p,txt);data.push({range:`People!Z${row}`,values:[[p.notes]]});
  if(x.f==='term'){p.review='Terminated from resource sheet - add the real term reason';data.push({range:`People!AA${row}`,values:[[p.review]]})}
  try{if(!PREVIEW)await write(data);x.done=true;SY.msg=`${p.name}: ${txt}`}catch(e){SY.msg='Not saved: '+e.message}
  if(!quiet){syRedraw();render()}}
async function syKeep(i){
  const x=SY.items[i];if(!x||x.done)return;const p=x.p,ks=String(p.keep||'').split(';').map(s=>s.trim()).filter(s=>s&&s.split('=')[0]!==x.key.split('=')[0]);ks.push(x.key);p.keep=ks.join('; ');
  try{if(!PREVIEW)await write([{range:`People!AD${p.row}`,values:[[p.keep]]}]);x.done=true;SY.msg=`Kept People for ${p.name}`}catch(e){SY.msg='Not saved: '+e.message}syRedraw()}
async function syAll(){const n=SY.items.filter(x=>x.kind==='chg'&&!x.done).length;SY.msg=`Saving ${n} changes…`;syRedraw();
  for(let i=0;i<SY.items.length;i++)if(SY.items[i].kind==='chg'&&!SY.items[i].done)await syUse(i,true);
  SY.msg=`${n} changes saved to People.`;syRedraw();render()}
function syAdd(i){const x=SY.items[i];if(!x)return;closeDim();
  openDim(personForm({name:x.name,status:'Active',group:x.r.group,start:x.r.start,review:'Added from resource sheet sync - finish their info'}))}
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;const k=a.dataset.act,i=+a.dataset.i;
  if(k==='syncOpen')syncOpen();
  else if(k==='syncGrant'){closeDim();grantDrive();const w=setInterval(()=>{if(R.res||R.resState==='err'){clearInterval(w);syncOpen()}},500);setTimeout(()=>clearInterval(w),60000)}
  else if(k==='syUse')syUse(i);
  else if(k==='syUnsched')syUnsched(i);
  else if(k==='syKeep')syKeep(i);
  else if(k==='sySkip'){SY.items[i].done=true;syRedraw()}
  else if(k==='syAll')syAll();
  else if(k==='syAdd')syAdd(i)});

/* ===== Routing check ===== */
const R={routes:[],date:'',files:[],busy:'',res:null,resState:'',resMsg:'',hist:{},pin:''};
try{const s=JSON.parse(localStorage.getItem('hubRoutes')||'null');if(s&&s.routes){R.routes=s.routes;R.date=s.date;R.files=s.files||[]}}catch(e){}
function saveRoutesLocal(){try{localStorage.setItem('hubRoutes',JSON.stringify({routes:R.routes,date:R.date,files:R.files}))}catch(e){}}
/* routes are shared through the hidden Routes tab, so everyone sees what was loaded */
function dnum(d){const x=pd(d);return x?x.getTime():0}
function takeSharedRoutes(rt){R.hist={};(rt||[]).forEach((r,ix)=>{if(!ix)return;try{const j=JSON.parse(r[0]||'null');if(j&&j.date&&j.routes&&j.routes.length)R.hist[j.date]={...j,row:ix+1}}catch(e){}});
  try{const j=JSON.parse((rt&&rt[0]&&rt[0][0])||'null');if(!j||!j.routes||!j.routes.length)return;
  if(!R.hist[j.date])R.hist[j.date]={...j,row:0};if(R.pin)return;
  if(dnum(j.date)>dnum(R.date)||(j.date===R.date&&(j.at||0)>(R.at||0))){R.routes=j.routes;R.date=j.date;R.files=j.files||[];R.at=j.at||0;R.by=j.by||'';R.res=null;R.resState='';saveRoutesLocal()}}catch(e){}}
async function shareRoutes(){if(PREVIEW||!R.routes.length)return;
  /* the email check runs every 15 min on every open hub: only save (and log) when the routes or files really changed */
  const h0=R.hist[R.date];if(h0&&JSON.stringify(h0.routes)===JSON.stringify(R.routes)&&JSON.stringify(h0.files||[])===JSON.stringify(R.files||[]))return;
  R.at=Date.now();let by='';try{by=localStorage.getItem('hubWho')||''}catch(e){}R.by=by;
  const js=JSON.stringify({date:R.date,files:R.files,routes:R.routes,at:R.at,by}),h=R.hist[R.date];
  const row=h&&h.row?h.row:Math.max(1,...Object.values(R.hist).map(x=>x.row||0))+1;
  const newest=!Object.keys(R.hist).some(d=>dnum(d)>dnum(R.date));
  R.hist[R.date]={date:R.date,files:R.files,routes:R.routes,at:R.at,by,row};
  try{await write([{range:'Routes!A'+row,values:[[js]]}].concat(newest?[{range:'Routes!A1',values:[[js]]}]:[]));logAdd([['Routes','Routes '+R.date,h?'Routes updated':'Routes loaded','',R.routes.length+' routes'+(R.files&&R.files.length?' from '+R.files.length+' file'+(R.files.length===1?'':'s'):'')]]);if(newest&&!R.pin)saveRoutesLocal()}catch(e){toast('Routes loaded here, but not saved for the team: '+e.message)}}


document.addEventListener('click',e=>{const b=e.target.closest('[data-sg]');if(!b)return;e.stopPropagation();view.sg=b.dataset.sg;try{localStorage.setItem('hubSg',view.sg)}catch(x){}render();window.scrollTo(0,0)},true);
try{view.sg=localStorage.getItem('hubSg')||''}catch(e){}

document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('details.fyd'))FYC.open=e.target.open},true);

function chkPane(){return typeof gdCards==='function'?gdCards():''}
