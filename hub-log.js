/* ===== Change log: filters + paging on Settings, and the History sub-tab on Driver Lookup =====
   Loads only when someone opens the Change log tab or a driver's History. Default: last 7 days, 100 at a time. */
const LOGC={want:(()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-7);return d.getTime()})(),since:null};   // log loaded from (ms; 0 = all)
const LG={page:'',who:'',rng:'7',q:'',n:100,from:'',to:''};      // Settings › Change log
const LH={page:'',rng:'7',n:50};                                   // Driver Lookup › History
function logWhen(x){const d=new Date(String(x.when||'').replace(',',''));return isNaN(d)?null:d}
/* every hub page that saves changes, in sidebar order, and the log sheets each one writes */
const LG_PAGES=[['Attendance',/^Attendance/],['Check-in',/^Check-ins$/],['Routing',/^Route(s| changes)$/],['Weekly Plan',/^Weekly Plan$/],['People',/^(People|Incoming)$/],['Driver Issues',/^Driver Issues$/],
  ['Equipment',/^(Loves tracker|Equipment notes)$/],['Repairs',/^Repairs$/],['Forms',/^Forms$/],['THD FDC Call',/^THD Notes$/],['Staff Attendance',/^(Staff|Issues)$/],['Approvals',/^Approvals$/],['Settings',/^(Settings|Hub access|Lists|People & access)$/]];
function logPage(s){s=String(s||'');const m=LG_PAGES.find(([,re])=>re.test(s));return m?m[0]:s}
function logWho(w){const s=String(w||'');if(/^Claude/.test(s))return s;return whoName(s)||s.split('@')[0]}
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
/* how far back a range needs the log: ms of its first day, 0 = everything */
function logSince(st){const d=new Date();d.setHours(0,0,0,0);
  if(st.rng==='today')return d.getTime();if(st.rng==='7'||st.rng==='30'){d.setDate(d.getDate()-(+st.rng));return d.getTime()}
  if(st.rng==='pick')return st.from?new Date(st.from+'T00:00').getTime():0;return 0}
/* loads (or widens) the log so the range picked is all there, not just the newest rows */
function logNeedLoad(st){const want=logSince(st);
  if(S.log&&LOGC.since!=null&&(LOGC.since===0||(want&&LOGC.since<=want)))return false;
  if(LOGC.busy){LOGC.busy.then(()=>render(),()=>{});return true}
  if(!st.ld){st.ld=1;st.err='';LOGC.want=Math.min(want===0?0:want,S.log&&LOGC.since?LOGC.since:Infinity);if(LOGC.want===Infinity)LOGC.want=want;
    S.log=null;LOGC.busy=loadLog();LOGC.busy.then(()=>{if(LOGC.since==null)LOGC.since=0;LOGC.busy=null;st.ld=0;render()}).catch(e=>{LOGC.busy=null;st.ld=0;st.err=e.message;render()})}return true}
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
  return `<details class="card spad lgcard" data-lgcard="log" ${LG_OPEN.__log===false?'':'open'}><summary class="bar" style="margin:0 0 8px"><h2 class="sh" style="margin:0;flex:1">Change log</h2><button class="btn ghost sm" data-lg="reload">↻ Refresh</button></summary>
  <p class="sub" style="margin:0 0 10px">Every change made in the hub: who, when, what it was and what it is now. Click a driver or unit to see all of its history. Driver Lookup, Points and Weekly Pay save into Attendance and Driver Issues, so their changes show under those.</p>
  <div class="lgf"><select class="in" data-lg="page"><option value="">All pages (${base.length})</option>${[...LG_PAGES.map(x=>x[0]).filter(p=>isAdmin()||!['Settings','Staff Attendance','Approvals'].includes(p)),...Object.keys(cnt).filter(p=>!LG_PAGES.some(x=>x[0]===p))].map(p=>`<option value="${esc(p)}" ${LG.page===p?'selected':''}>${esc(p)} (${cnt[p]||0})</option>`).join('')}</select>
    <select class="in" data-lg="who"><option value="">Anyone</option>${who.map(w=>`<option value="${esc(w)}" ${LG.who===w?'selected':''}>${esc(w.startsWith('Claude')?w:whoName(w))}</option>`).join('')}</select>
    ${logRngCtl(LG,'lg')}
    <input class="in" type="search" id="lgQ" placeholder="Driver, unit or word" value="${esc(LG.q)}"></div>
  <p class="sub" style="margin:8px 0 6px">${L.length} change${L.length===1?'':'s'}${L.length>shown.length?` · showing newest ${shown.length}`:''}</p>
  ${shown.length?(()=>{const days=[];shown.forEach(x=>{const d=String(x.when).split(',')[0];let g=days[days.length-1];if(!g||g.d!==d){g={d,L:[]};days.push(g)}g.L.push(x)});
    return days.map((g,i)=>{const op=LG_OPEN[g.d]!==undefined?LG_OPEN[g.d]:i===0;const dt=pd(g.d);
      return `<details class="lgday" data-lgday="${esc(g.d)}" ${op?'open':''}><summary><b>${esc(dt?dt.toLocaleDateString('en-US',{weekday:'long',month:'numeric',day:'numeric'}):g.d)}</b> <span class="tag">${g.L.length} change${g.L.length===1?'':'s'}</span> <span class="sub">${esc([...new Set(g.L.map(x=>logWho(x.who)))].slice(0,4).join(', '))}${new Set(g.L.map(x=>logWho(x.who))).size>4?' …':''}</span></summary>
      <div class="scroll"><table class="t"><thead><tr><th>Time</th><th>By</th><th>Record</th><th>What</th><th>Change</th></tr></thead><tbody>${g.L.map(x=>`<tr><td style="white-space:nowrap">${esc(String(x.when).split(',').slice(1).join(',').trim()||x.when)}</td><td>${esc(logWho(x.who))}</td><td><span class="lgpg">${esc(logPage(x.sheet))}</span> <a href="#" class="lgrec" data-lgrec="${esc(x.rec)}">${esc(x.rec)}</a></td><td>${esc(x.field)}</td><td>${logChange(x)}</td></tr>`).join('')}</tbody></table></div></details>`}).join('')})():'<div class="empty">No changes match. Try a longer date range or clear a filter.</div>'}
  ${L.length>shown.length?`<div style="text-align:center;margin:10px 0 0"><button class="btn ghost" data-lg="more">Show 100 more</button></div>`:''}</details>`}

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

/* ---------- Settings › Manager activity (Dave and Erik only) ----------
   Built from the change log: who did what in the hub, how often, what time of day, and how soon after the day they code attendance.
   Times are each person's own computer clock. Names come from Settings "Manager names" (email → name), set right here. */
const MA={rng:'7',edit:''};
function maNames(){try{return JSON.parse((S.cfg&&S.cfg['manager names'])||'{}')||{}}catch(e){return {}}}
function maName(em){const n=maNames()[String(em).toLowerCase()];return n||String(em).split('@')[0]}
const maHr=h=>h===0?'12 AM':h<12?h+' AM':h===12?'12 PM':(h-12)+' PM';
function maStats(){
  const inR=logInRange({rng:MA.rng}),L=S.log.filter(x=>inR(x)&&x.who&&!/^Claude/.test(x.who)),P={};
  const acc=pageAccess(),adm=admins();
  Object.keys(acc).forEach(em=>{const pg=acc[em]||[];if(pg.length&&!(pg.length===1&&['checkin','thd','plan'].includes(pg[0])))P[em.toLowerCase()]=null});
  const one=em=>P[em]||(P[em]={em,acts:new Set(),days:new Set(),hrs:[],codes:0,notes:0,lag:[],iss:0,forms:0,rep:new Set(),ci:0,routes:new Set(),people:new Set(),eq:0,last:null});
  L.forEach(x=>{const em=String(x.who).toLowerCase(),s=one(em),d=logWhen(x);
    s.acts.add(x.when+'|'+x.sheet+'|'+x.rec);if(d){s.days.add(d.toDateString());s.hrs.push(d.getHours());if(!s.last||d>s.last)s.last=d}
    if(/^Attendance/.test(x.sheet)){if(x.field==='Code'&&x.now){s.codes++;const m=String(x.rec).match(/\((\d+\/\d+\/\d{4})\)\s*$/);const day=m&&pd(m[1]);if(day&&d){const h=(d-day)/36e5;if(h>-24&&h<24*14)s.lag.push(h)}}if(x.field==='Note'&&x.now)s.notes++}
    else if(x.sheet==='Driver Issues'&&x.field==='Name'&&!x.was&&x.now)s.iss++;
    else if(x.sheet==='Forms')s.forms++;
    else if(x.sheet==='Repairs')s.rep.add(x.rec+'|'+x.field);
    else if(x.sheet==='Check-ins'&&x.field!=='Brought over')s.ci++;
    else if(/^Route(s| changes)$/.test(x.sheet))s.routes.add(x.when+'|'+x.rec);
    else if(x.sheet==='People'||x.sheet==='Incoming')s.people.add(x.when+'|'+x.rec);
    else if(/^(Loves tracker|Equipment notes)$/.test(x.sheet))s.eq++});
  Object.keys(P).forEach(em=>one(em));
  const med=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)]};
  /* 10th to 90th percentile hour; night owls wrap past midnight (11 PM to 12 AM, not 12 AM to 11 PM) */
  const hrRange=a=>{if(!a.length)return '';let best=null;[0,12].forEach(sh=>{const b=a.map(h=>(h+sh)%24).sort((x,y)=>x-y),lo=b[Math.floor(b.length*.1)],hi=b[Math.min(b.length-1,Math.floor(b.length*.9))];if(!best||hi-lo<best[1]-best[0])best=[lo,hi,sh]});
    const lo=(best[0]-best[2]+24)%24,hi=(best[1]-best[2]+24)%24;return lo===hi?maHr(lo):maHr(lo)+' to '+maHr(hi)};
  return Object.values(P).map(s=>({...s,n:s.acts.size,nd:s.days.size,hr:hrRange(s.hrs),lagM:med(s.lag),adm:adm.includes(s.em)}))
    .sort((a,b)=>(a.adm-b.adm)||(b.n-a.n))}
function actCard(){
  if(logNeedLoad(MA))return `<div class="card spad"><h2 class="sh">Manager activity</h2><p class="sub">${MA.err?'Could not load the change log: '+esc(MA.err):'Loading…'}</p></div>`;
  const R=maStats(),c=v=>v?`<b>${v}</b>`:'<span class="ma0">0</span>',rngTxt=(LG_RNG.find(x=>x[0]===MA.rng)||[])[1]||'';
  const lag=h=>h==null?'<span class="ma0">-</span>':h<1?'under 1 hr':h<24?Math.round(h)+' hrs':(Math.round(h/24*10)/10)+' days';
  const row=s=>`<tr class="${s.adm?'maadm':''}"><td><b>${esc(maName(s.em))}</b>${MA.edit===s.em?`<div style="margin-top:4px;display:flex;gap:4px"><input class="in" id="maNm" value="${esc(maNames()[s.em]||'')}" placeholder="Name" style="width:140px"><button class="btn sm" data-ma="savename" data-em="${esc(s.em)}">Save</button></div>`:''}<div class="sub" style="margin:0;font-size:11px">${esc(s.em)}</div>${!s.n?'<span class="tag bad">Nothing '+(MA.rng==='all'?'yet':esc(rngTxt.toLowerCase()))+'</span>':''}</td>
    <td>${c(s.nd)}</td><td class="nt">${esc(s.hr)||'<span class="ma0">-</span>'}</td><td>${c(s.codes)}</td><td>${lag(s.lagM)}</td><td>${c(s.notes)}</td><td>${c(s.iss)}</td><td>${c(s.forms)}</td><td>${c(s.rep.size)}</td><td>${c(s.ci)}</td><td>${c(s.routes.size)}</td><td>${c(s.people.size)}</td><td>${c(s.eq)}</td>
    <td class="nt">${s.last?esc(s.last.toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})):'<span class="ma0">never</span>'}</td></tr>`;
  return `<details class="card spad lgcard" data-lgcard="act" ${LG_OPEN.__act===false?'':'open'}><summary class="bar" style="margin:0 0 8px"><h2 class="sh" style="margin:0;flex:1">Manager activity</h2>
    <select class="in" data-ma="rng">${LG_RNG.filter(x=>x[0]!=='pick').map(([v,l])=>`<option value="${v}" ${MA.rng===v?'selected':''}>${l}</option>`).join('')}</select>
    <button class="btn ghost sm" data-lg="reload">↻ Refresh</button></summary>
    <p class="sub" style="margin:0 0 10px">Who did what in the hub, from the change log. <b>Time to code</b> is how long after the day starts their attendance codes usually go in (night shuttle rows run about a day behind by design). Times come from each person's own computer clock.</p>
    <div class="scroll"><table class="t matab"><thead><tr><th>Who</th><th>Days active</th><th>Usual hours</th><th>Attendance codes</th><th>Time to code</th><th>Notes</th><th>Issues logged</th><th>Forms</th><th>Repairs</th><th>Check-ins</th><th>Route changes</th><th>People edits</th><th>Equipment</th><th>Last active</th></tr></thead>
    <tbody>${R.map(row).join('')||'<tr><td colspan="14" class="empty">No activity.</td></tr>'}</tbody></table></div></details>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ma]');if(!b||b.tagName==='SELECT')return;
  if(b.dataset.ma==='name'){MA.edit=b.dataset.em;render();setTimeout(()=>{const i=document.getElementById('maNm');i&&i.focus()},0)}
  else if(b.dataset.ma==='savename'){const em=b.dataset.em,v=(document.getElementById('maNm')||{}).value||'',o=maNames();if(v.trim())o[em]=v.trim();else delete o[em];const j=JSON.stringify(o);
    setCfg('Manager names',j).then(()=>{S.cfg['manager names']=j;MA.edit='';render();toast('Saved')}).catch(er=>toast('Not saved: '+niceErr(er)))}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.ma==='rng'){MA.rng=t.value;render()}});

/* History: fold the two cards and each day (Dave 12/22: they take too much room). Remembered on this computer. */
const LG_OPEN=(()=>{try{return JSON.parse(localStorage.getItem('lgOpen')||'{}')}catch(e){return {}}})();
document.addEventListener('toggle',e=>{const d=e.target;if(!d.dataset)return;const k=d.dataset.lgday||(d.dataset.lgcard?'__'+d.dataset.lgcard:'');if(!k)return;LG_OPEN[k]=d.open;try{localStorage.setItem('lgOpen',JSON.stringify(LG_OPEN))}catch(x){}},true);
document.addEventListener('click',e=>{if(e.target.closest('summary button[data-lg]'))e.preventDefault()},false);
