/* ===== Change log: filters + paging on Settings, and the History sub-tab on Driver Lookup =====
   Loads only when someone opens the Change log tab or a driver's History. Default: last 7 days, 100 at a time. */
const LG={page:'',who:'',rng:'7',q:'',n:100,from:'',to:''};      // Settings › Change log
const LH={page:'',rng:'7',n:50};                                   // Driver Lookup › History
function logWhen(x){const d=new Date(String(x.when||'').replace(',',''));return isNaN(d)?null:d}
/* every hub page that saves changes, in sidebar order, and the log sheets each one writes */
const LG_PAGES=[['Attendance',/^Attendance/],['Check-in',/^Check-ins$/],['Routing',/^Route(s| changes)$/],['Weekly Plan',/^Weekly Plan$/],['People',/^(People|Incoming)$/],['Driver Issues',/^Driver Issues$/],
  ['Equipment',/^(Loves tracker|Equipment notes)$/],['Repairs',/^Repairs$/],['Forms',/^Forms$/],['THD FDC Call',/^THD Notes$/],['Staff Attendance',/^(Staff|Issues)$/],['Approvals',/^Approvals$/],['Settings',/^(Settings|Hub access|Lists)$/]];
function logPage(s){s=String(s||'');const m=LG_PAGES.find(([,re])=>re.test(s));return m?m[0]:s}
function logWho(w){return String(w||'').split('@')[0]}
/* managers see the day-to-day; Dave and Erik see everything */
function logMgrOk(x){if(isAdmin())return true;
  if(['Settings','Staff Attendance','Approvals'].includes(logPage(x.sheet))||/pay/i.test(x.sheet))return false;
  if(x.sheet==='Driver Issues'&&x.was&&!x.now)return false;                 // removed issues
  if(/override|escalat/i.test(String(x.was)+' '+String(x.now)))return false;
  return true}
/* one line per event for pages that don't go through write(): check-ins, repairs, the Loves tracker */
function logAdd(rows){if(PREVIEW||!rows||!rows.length)return;
  const when=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),who=me||'';
  const out=rows.map(r=>[when,who,r[0],String(r[1]??''),r[2],String(r[3]??''),String(r[4]??'')]);
  api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:out})}).catch(()=>{});
  if(S.log)S.log.push(...out.map(x=>({when:x[0],who:x[1],sheet:x[2],rec:x[3],field:x[4],was:x[5],now:x[6]})))}
function logInRange(st){const now=new Date();let a=null,b=null;
  if(st.rng==='today'){a=new Date(now);a.setHours(0,0,0,0)}
  else if(st.rng==='7'||st.rng==='30'){a=new Date(now);a.setDate(a.getDate()-(+st.rng));a.setHours(0,0,0,0)}
  else if(st.rng==='pick'){a=st.from?new Date(st.from+'T00:00'):null;b=st.to?new Date(st.to+'T23:59:59'):null}
  return x=>{if(st.rng==='all')return true;const d=logWhen(x);return !!d&&(!a||d>=a)&&(!b||d<=b)}}
function logNeedLoad(st){if(S.log)return false;if(!st.ld){st.ld=1;st.err='';loadLog().then(()=>{st.ld=0;render()}).catch(e=>{st.ld=0;st.err=e.message;render()})}return true}
const LG_RNG=[['today','Today'],['7','Last 7 days'],['30','Last 30 days'],['all','All time'],['pick','Pick dates']];
function logRngCtl(st,k){return `<select class="in" data-${k}="rng">${LG_RNG.map(([v,l])=>`<option value="${v}" ${st.rng===v?'selected':''}>${l}</option>`).join('')}</select>${st.rng==='pick'?` <input class="in" type="date" data-${k}="from" value="${esc(st.from||'')}"> to <input class="in" type="date" data-${k}="to" value="${esc(st.to||'')}">`:''}`}
function logChange(x){const w=String(x.was||''),n=String(x.now||'');if(!w&&!n)return '';
  return w&&n?`<span class="lgwas">${esc(w)}</span> → ${esc(n)}`:n?esc(n):`<span class="lgwas">${esc(w)}</span> → <i>blank</i>`}

/* ---------- Settings › Change log ---------- */
function logCard(){
  if(logNeedLoad(LG))return `<div class="card spad"><h2 class="sh">Change log</h2><p class="sub">${LG.err?'Could not load the change log: '+esc(LG.err):'Loading changes…'}</p></div>`;
  const q=LG.q.toLowerCase(),inR=logInRange(LG);
  const base=S.log.filter(x=>logMgrOk(x)&&inR(x)&&(!LG.who||logWho(x.who)===LG.who)&&(!q||[x.who,x.rec,x.field,x.sheet,x.was,x.now].join(' ').toLowerCase().includes(q)));
  const cnt={};base.forEach(x=>{const p=logPage(x.sheet);cnt[p]=(cnt[p]||0)+1});
  const L=base.filter(x=>!LG.page||logPage(x.sheet)===LG.page).slice().reverse(),shown=L.slice(0,LG.n);
  const who=[...new Set(S.log.map(x=>logWho(x.who)).filter(Boolean))].sort();
  return `<div class="card spad"><div class="bar" style="margin:0 0 8px"><h2 class="sh" style="margin:0;flex:1">Change log</h2><button class="btn ghost sm" data-lg="reload">↻ Refresh</button></div>
  <p class="sub" style="margin:0 0 10px">Every change made in the hub: who, when, what it was and what it is now. Click a driver or unit to see all of its history. Driver Lookup, Points and Weekly Pay save into Attendance and Driver Issues, so their changes show under those.</p>
  <div class="lgf"><select class="in" data-lg="page"><option value="">All pages (${base.length})</option>${[...LG_PAGES.map(x=>x[0]).filter(p=>isAdmin()||!['Settings','Staff Attendance','Approvals'].includes(p)),...Object.keys(cnt).filter(p=>!LG_PAGES.some(x=>x[0]===p))].map(p=>`<option value="${esc(p)}" ${LG.page===p?'selected':''}>${esc(p)} (${cnt[p]||0})</option>`).join('')}</select>
    <select class="in" data-lg="who"><option value="">Anyone</option>${who.map(w=>`<option ${LG.who===w?'selected':''}>${esc(w)}</option>`).join('')}</select>
    ${logRngCtl(LG,'lg')}
    <input class="in" type="search" id="lgQ" placeholder="Driver, unit or word" value="${esc(LG.q)}"></div>
  <p class="sub" style="margin:8px 0 6px">${L.length} change${L.length===1?'':'s'}${L.length>shown.length?` · showing newest ${shown.length}`:''}</p>
  ${shown.length?`<div class="scroll"><table class="t"><thead><tr><th>When</th><th>By</th><th>Record</th><th>What</th><th>Change</th></tr></thead><tbody>${shown.map(x=>`<tr><td style="white-space:nowrap">${esc(x.when)}</td><td>${esc(logWho(x.who))}</td><td><span class="lgpg">${esc(logPage(x.sheet))}</span> <a href="#" class="lgrec" data-lgrec="${esc(x.rec)}">${esc(x.rec)}</a></td><td>${esc(x.field)}</td><td>${logChange(x)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No changes match. Try a longer date range or clear a filter.</div>'}
  ${L.length>shown.length?`<div style="text-align:center;margin:10px 0 0"><button class="btn ghost" data-lg="more">Show 100 more</button></div>`:''}</div>`}

/* ---------- Driver Lookup › History ---------- */
function logForPerson(name){const keys=new Set(),k=x=>x.when+'|'+x.sheet+'|'+x.rec;
  S.log.forEach(x=>{if(x.rec===name||String(x.rec).startsWith(name+' (')||x.was===name||x.now===name)keys.add(k(x))});
  return S.log.filter(x=>keys.has(k(x))&&logMgrOk(x))}
function histCard(name){
  if(logNeedLoad(LH))return `<div class="empty">${LH.err?'Could not load history: '+esc(LH.err):'Loading history…'}</div>`;
  const all=logForPerson(name),inR=logInRange(LH),r=all.filter(inR),cnt={};r.forEach(x=>{const p=logPage(x.sheet);cnt[p]=(cnt[p]||0)+1});
  const L=r.filter(x=>!LH.page||logPage(x.sheet)===LH.page).slice().reverse(),shown=L.slice(0,LH.n);
  const chip=(v,l,n)=>`<button type="button" class="chip ${LH.page===v?'on':''}" data-lh="page" data-v="${esc(v)}">${esc(l)}${n!==undefined?` <span class="fct">${n}</span>`:''}</button>`;
  return `<section class="card blk"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px"><h3 style="margin:0;flex:1;border:0">History</h3>${logRngCtl(LH,'lh')}</div>
  <p class="sub" style="margin:0 0 8px">Every change to ${esc(name)}: attendance, issues, routes, check-ins and their People record.${isAdmin()?'':' Some changes are only shown to Dave and Erik.'}</p>
  <div class="seg" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px">${chip('','All',r.length)}${Object.keys(cnt).sort().map(p=>chip(p,p,cnt[p])).join('')}</div>
  ${shown.length?`<div class="scroll"><table class="t"><thead><tr><th>When</th><th>By</th><th>What</th><th>Change</th></tr></thead><tbody>${shown.map(x=>`<tr><td style="white-space:nowrap">${esc(x.when)}</td><td>${esc(logWho(x.who))}</td><td>${esc(logPage(x.sheet))}${x.rec!==name?' '+esc(String(x.rec).replace(name+' ','')):''} · ${esc(x.field)}</td><td>${logChange(x)}</td></tr>`).join('')}</tbody></table></div>`
    :`<div class="empty">No changes ${LH.rng==='all'?'on record':'in this range'}${all.length&&LH.rng!=='all'?`. ${all.length} older change${all.length===1?'':'s'}: pick All time.`:'.'}</div>`}
  ${L.length>shown.length?`<div style="text-align:center;margin:10px 0 0"><button class="btn ghost" data-lh="more">Show 50 more</button></div>`:''}</section>`}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-lg],[data-lh],[data-lgrec]');if(!b||b.tagName==='SELECT'||b.tagName==='INPUT')return;
  if(b.dataset.lgrec!==undefined){e.preventDefault();e.stopPropagation();const rec=b.dataset.lgrec,nm=rec.replace(/ \(.*\)$/,'');
    if(typeof person==='function'&&person(nm)){view.who=person(nm).name;view.tab='lookup';view.lkt='hist';LH.page='';LH.n=50;render();window.scrollTo(0,0)}
    else{LG.q=rec;LG.n=100;render()}return}
  e.stopPropagation();
  if(b.dataset.lg==='more'){LG.n+=100;render()}else if(b.dataset.lg==='reload'){S.log=null;render()}
  else if(b.dataset.lh==='more'){LH.n+=50;render()}else if(b.dataset.lh==='page'){LH.page=b.dataset.v||'';LH.n=50;render()}},true);
document.addEventListener('change',e=>{const t=e.target,a=t.dataset&&(t.dataset.lg||t.dataset.lh);if(!a||t.tagName==='BUTTON')return;const st=t.dataset.lg?LG:LH;
  if(['page','who','rng','from','to'].includes(a)){st[a]=t.value;st.n=st===LG?100:50;render()}});
document.addEventListener('input',e=>{if(e.target.id!=='lgQ')return;LG.q=e.target.value;LG.n=100;clearTimeout(LG.t);
  LG.t=setTimeout(()=>{const pos=e.target.selectionStart;render();const n=document.getElementById('lgQ');if(n){n.focus();n.setSelectionRange(pos,pos)}},250)});
