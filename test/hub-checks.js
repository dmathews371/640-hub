/* ===== Checks (Dave, 12/21/2026): the "common sense" checks the hub runs on itself.
   Settings → Checks has four cards, and anything wrong shows on Dave and Erik's to-do:
   1. Automatic feeds: each email / script the hub reads, when it last came in, and which ones are late.
   2. Names that don't match: names on route files, resource sheets, Fleetio and reports that aren't anyone on People.
      "This is ___" links the name to the right person for good (Settings "Name links").
   3. Data check: duplicates, attendance before hire / after termination, unknown codes, CDL / DOT dates,
      write-up points that don't match, Incoming vs People, people on both resource sheets.
   4. Edits made straight in the Google Sheet (logged by the Apps Script, shown here and in History). ===== */

/* ---------- 1. automatic feeds ---------- */
const FD_DEF=[
  {k:'routes',n:'Route files (640 ROUTES)',re:/640 ROUTES/i,maxH:30,when:'every evening'},
  {k:'dfs',n:'DFS Combined',re:/DFS Combined/i,due:10,when:'by 10 AM'},
  {k:'call',n:'ESTES CALL (THD)',re:/ESTES CALL/i,due:10,days:[1,2,3,4,5],when:'by 10 AM, weekdays'},
  {k:'dlm',n:'Driver Level Metrics',re:/Driver Level Metrics/i,due:11,when:'by 11 AM'},
  {k:'dvir',n:'DVIR report',re:/DVIR/i,due:10,when:'by 10 AM'},
  {k:'ci',n:'Driver Check In',re:/Driver Check In/i,due:7,days:[1,2,3,4,5,6],when:'by 7 AM, Mon to Sat'},
  {k:'veh',n:'Vehicle Report',re:/Vehicle Report/i,maxH:30,when:'every day'},
  {k:'eod',n:'End Of Day (Dallas FDC)',re:/End Of Day/i,info:1,when:'when THD sends it'},
  /* added 12/23 audit */
  {k:'pm',n:'Service Reminders (Fleetio PM)',re:/Service Reminders/i,maxH:30,when:'every evening'},
  {k:'rcf',n:'Morning Recap · FDC',re:/FDC.*Morning Rec/i,due:10,days:[1,2,3,4,5,6],when:'by 10 AM, Mon to Sat'},
  {k:'rcd',n:'Morning Recap · DFS',re:/DFS.*Morning Rec/i,due:10,days:[1,2,3,4,5,6],when:'by 10 AM, Mon to Sat'},
  {k:'wpl',n:'Weekly FLAT plan (THD)',re:/FLAT Operational Plan/i,maxH:8*24,when:'every week'},
  {k:'h1',n:'Half-year plan or truck change (THD)',re:/\b[12] ?H\b.*(plan|change)/i,info:1,when:'when THD sends one'}];
const FD={list:null,at:0,busy:false,odd:[]};
/* 1/1 (Dave): an email whose subject carries today's date counts for today even if it came in last night (Driver Check In 01/01 arrives the evening before) */
function fdForToday(subj,now){const m=String(subj||'').match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)||String(subj||'').match(/\b(\d{4})-(\d{2})-(\d{2})\b/);if(!m)return false;
  const iso=m[0].includes('-');const mo=+(iso?m[2]:m[1]),d=+(iso?m[3]:m[2]);let y=iso?m[1]:m[3];if(y){y=+y;if(y<100)y+=2000;if(y!==now.getFullYear())return false}return mo===now.getMonth()+1&&d===now.getDate()}
/* ===== a late email feed can be marked "Not sent today" or "Loaded by hand" (audit 12/23 #5). Settings "Feeds handled": [{k,how,why,by,at,until}].
   It clears the feed until it's next due; script problems (backup, email fetch) can't be marked, they need fixing. ===== */
const FD_MARK=new Set([...FD_DEF.filter(f=>!f.info).map(f=>f.k),'hmail','res']);
function fdOkList(){try{const L=JSON.parse((S.cfg&&S.cfg['feeds handled'])||'[]');return Array.isArray(L)?L:[]}catch(e){return []}}
function fdOkFor(k){const n=Date.now();return fdOkList().find(o=>o.k===k&&+o.until>n)||null}
function fdUntil(k){const f=FD_DEF.find(x=>x.k===k),d=new Date();if(f&&f.due){d.setHours(23,59,59,999);return +d}if(f&&f.maxH)return Date.now()+f.maxH*3600000;return Date.now()+3*864e5}
async function fdOkSave(L){const v=JSON.stringify(L.filter(o=>+o.until>Date.now()-7*864e5).slice(-200));await setCfg('Feeds handled',v);S.cfg['feeds handled']=v}
function fdOkForm(k){const f=(FD.list||[]).find(x=>x.k===k)||{n:k};
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>${esc(f.n)}</h2><p class="sub" style="margin:2px 0 10px">${esc(f.why||'Late')}</p>
  <label class="axcb"><input type="radio" name="fdHow" value="not sent" checked> Not sent today (THD skipped it, a holiday)</label><label class="axcb"><input type="radio" name="fdHow" value="by hand"> Loaded by hand (I got it another way)</label>
  <label class="sub" for="fdWhy" style="display:block;margin-top:8px">Note</label><textarea class="in" id="fdWhy" rows="2" style="width:100%" placeholder="e.g. THD closed for Christmas"></textarea>
  <p class="sub" style="margin:6px 0 0">Clears it until it's next due. If the email comes in after all, the hub reads it as usual.</p>
  <div class="actions"><button class="btn red" data-fdok="${esc(k)}">Save</button><button class="btn ghost" data-act="closeDim">Cancel</button></div></div></div>`);setTimeout(()=>{const t=document.getElementById('fdWhy');if(t)t.focus()},50)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fdok],[data-fdmk],[data-fdun]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.fdmk){fdOkForm(b.dataset.fdmk);return}
  if(b.dataset.fdun){const k=b.dataset.fdun,o=fdOkFor(k);fdOkSave(fdOkList().filter(x=>!(x.k===k&&+x.until>Date.now()))).then(()=>{if(typeof logAdd==='function')logAdd([['Settings','Feeds handled',k,o?o.how+': '+(o.why||''):'','Undone']]);FD.list=null;return fdRefresh()}).then(()=>{toast('Back to late');render()}).catch(er=>toast('Not saved: '+er.message));return}
  const k=b.dataset.fdok,how=(document.querySelector('input[name=fdHow]:checked')||{}).value||'not sent',why=((document.getElementById('fdWhy')||{}).value||'').trim();if(why.length<3){toast('Add a short note');return}b.disabled=true;
  const o={k,how,why,by:whoName(me)||me,at:new Date().toLocaleString('en-US'),until:fdUntil(k)};
  fdOkSave([...fdOkList().filter(x=>x.k!==k),o]).then(()=>{if(typeof logAdd==='function')logAdd([['Settings','Feeds handled',k,'',(how==='by hand'?'Loaded by hand: ':'Not sent today: ')+why]]);FD.list=null;closeDim();return fdRefresh()}).then(()=>{toast('Marked: '+(how==='by hand'?'loaded by hand':'not sent today'));render();if(typeof tdRedraw==='function')tdRedraw()}).catch(er=>{b.disabled=false;toast('Not saved: '+er.message)})},true);
const fdAgo=ts=>{if(!ts)return 'never';const m=Math.round((Date.now()-ts)/60000);return m<60?m+' min ago':m<48*60?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'};
const fdWhen=ts=>ts?new Date(ts).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'never';
function fdJson(k){try{return JSON.parse((S.cfg&&S.cfg[k])||'null')}catch(e){return null}}
async function fdRefresh(){if(FD.busy||!isAdmin())return;if(PREVIEW){FD.list=FD.list||[];return}FD.busy=true;
  /* the scripts write their status into Settings all day; re-read it so the page doesn't judge them by the copy from when it opened */
  try{const [x]=await batchGet(['Settings!A2:B']);(x||[]).forEach(r=>{const k=String(r[0]||'').trim().toLowerCase();if(/^(inbox status|hiring read|afm read)$/.test(k))S.cfg[k]=String(r[1]||'').trim()})}catch(e){}
  /* database size (free plan: 500 MB). Warn at 400 MB (Dave 12/22) */
  if(typeof ibDb==='function'&&ibDb())try{const {data,error}=await DBC.rpc('hub_db_size');if(!error&&data)FD.db=+data}catch(e){}
  try{const out=[],now=new Date(),day=now.getDay(),mid=new Date(now);mid.setHours(0,0,0,0);
    /* the scripts */
    const ib=fdJson('inbox status');out.push({k:'ibs',n:'Email fetch script (about every 15 min)',last:ib&&ib.at,when:'every 5 min',
      late:!ib||Date.now()-ib.at>45*60000||!!ib.err,why:!ib?'Never ran':ib.err?'Error: '+ib.err:Date.now()-ib.at>45*60000?'Has not run in '+fdAgo(ib.at).replace(' ago',''):''});
    const hr=fdJson('hiring read');out.push({k:'hir',n:'Hiring email reader (every 5 min)',last:hr&&hr.at,when:'every 5 min',
      late:!hr||Date.now()-hr.at>45*60000||!!hr.err,why:!hr?'Never ran':hr.err?'Error: '+hr.err:Date.now()-hr.at>45*60000?'Has not run in '+fdAgo(hr.at).replace(' ago',''):''});
    /* the backup to the Google Sheet (12/23 audit): the backup script stamps the database every run */
    if(typeof ibDb==='function'&&ibDb())try{const {data}=await DBC.rpc('hub_beats');const ok=data&&data['backup ok'],run=data&&data['backup run'],b=ok||run,at=b?+b.at:0;
      out.push({k:'bk',n:'Backup to the Google Sheet (every 5 min)',last:at,when:'every 5 min',late:!at||Date.now()-at>45*60000,why:!at?'No backup run recorded yet':Date.now()-at>45*60000?'Has not run in '+fdAgo(at).replace(' ago',''):'',subj:ok&&ok.info?ok.info:''})}catch(e){}
    /* hiring news: the newest hiring email the reader saved on Incoming (Mon to Fri; quiet 4+ business days is worth a look) */
    try{const ds=(S.inc||[]).map(x=>Date.parse(String(x.last||'').slice(0,10)+'T12:00:00')).filter(Boolean).sort((a,b)=>b-a),last=ds[0]||0;let bd=0;const d=new Date(last);while(last&&d<now){d.setDate(d.getDate()+1);if(d.getDay()>0&&d.getDay()<6)bd++}
      out.push({k:'hmail',n:'Hiring emails (640 Hiring to Gmail flow)',last,when:'when recruiters send them',late:!last||bd>4,why:!last?'None saved yet':bd>4?`No hiring email in ${bd} business days. Check the flow is on, or recruiting is just quiet.`:''})}catch(e){}
    if(typeof T!=='undefined'&&T.trkErr)out.push({k:'loves',n:'Loves repair tracker',late:true,why:T.trkErr});
    /* the emails */
    let meta=[];if(typeof inboxOn==='function'&&(ibDb()||inboxOn())){try{meta=await ibMeta()}catch(e){out.push({k:'ib',n:'Hub inbox',late:true,why:e.message})}}
    FD_DEF.forEach(f=>{const hit=meta.filter(m=>f.re.test(m.subj)).sort((a,b)=>b.ts-a.ts),last=hit[0]?hit[0].ts:0;let late=false,why='';
      const hol=typeof holOn==='function'&&holOn(now),holY=typeof holOn==='function'&&holOn(new Date(now.getTime()-864e5));
      if(f.due&&!hol&&(!f.days||f.days.includes(day))&&now.getHours()>=f.due&&last<mid.getTime()&&!hit.some(m=>fdForToday(m.subj,now))){late=true;why=`Not in yet today (due ${f.when})`}
      if(f.maxH&&Date.now()-last>(f.maxH+(hol||holY?24:0))*3600000){late=true;why=last?'Last one came '+fdAgo(last):'None in the last 2 weeks'}
      out.push({k:f.k,n:f.n,last,when:f.when,late:f.info?false:late,why,subj:hit[0]&&hit[0].subj})});
    /* emails that look like ours but nothing reads */
    const cut=Date.now()-3*864e5;FD.odd=meta.filter(m=>m.ts>cut&&/dallas|640|fdc|estes/i.test(m.subj)&&!FD_DEF.some(f=>f.re.test(m.subj))&&!/plan|hiring/i.test(m.subj)).slice(0,10);
    /* Fleetio and the resource sheet (only once those pages have loaded this session) */
    if(typeof EQ!=='undefined'&&(EQ.fleet||EQ.err))out.push({k:'eq',n:'Fleetio vehicle list',last:EQ.at,when:'daily',late:!!EQ.err||(EQ.at&&Date.now()-EQ.at>3*864e5),why:EQ.err||(EQ.at&&Date.now()-EQ.at>3*864e5?'Last one came '+fdAgo(EQ.at):'')});
    if(typeof R!=='undefined'&&R.resState==='err')out.push({k:'res',n:'Resource sheet',late:true,why:R.resMsg||'Could not read it'});
    try{const rc=await resCopyCheck();if(rc)out.push({k:'rescopy',n:'Resource sheet copy',last:rc.at||0,when:'every 20 min',late:!!rc.why,why:rc.why||''})}catch(e){}
    out.forEach(f=>{const o=FD_MARK.has(f.k)&&fdOkFor(f.k);if(o){f.handled=o;if(f.late){f.late=false;f.wasLate=f.why}}});
    FD.list=out;FD.at=Date.now()}
  catch(e){console.warn('feeds',e)}finally{FD.busy=false}}
/* hiring emails the reader skipped. Gone from the list once someone marks them handled (Settings "Hiring skip done"),
   or once the reader's parser can read that subject (the person was then added by hand or on the next email). */
function fdSkipKey(x){return String(x.t)+'|'+String(x.s).slice(0,60)}
function fdSkipDone(){try{return JSON.parse((S.cfg&&S.cfg['hiring skip done'])||'[]')}catch(e){return []}}
function fdSkip(){const h=fdJson('hiring read'),done=new Set(fdSkipDone());
  /* Jazmine's daily ProHub email ("640 - ProHub · Tue, 12/29", replies too) isn't a hiring email: don't list it as one the reader couldn't read (Dave 12/29) */
  const notHire=t=>/^\s*((re|fw|fwd)\s*:\s*)*640\s*-\s*ProHub\b[^|]*?(·|\battendance\b)/i.test(String(t||''));   /* 12/30: "640 - ProHub Attendance · Wed, 12/30" too */
  /* job-posting threads ("640 ProHub CDL A Flatbed", "640 ProHub (helper position)"): talk about the posting, no person in them (Dave 12/30) */
  const posThread=t=>/^\s*((re|fw|fwd)\s*:\s*)*640\s*-?\s*pro\s*hub\b[^-·|]*$/i.test(String(t||''));
  return ((h&&h.skip)||[]).filter(x=>{if(done.has(fdSkipKey(x))||notHire(x.s)||posThread(x.s))return false;try{if(typeof hMsg==='function'&&hMsg({t:x.t,s:String(x.s),p:''},{}))return false}catch(e){}return true})}
async function fdSkipClear(key){const L=fdSkipDone().filter(k=>Date.now()-Date.parse(k.split('|')[0])<30*864e5);if(!L.includes(key))L.push(key);
  await setCfg('Hiring skip done',JSON.stringify(L));toast('Marked handled');render();if(document.getElementById('tdBox'))tdRedraw()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fdskip]');if(!b)return;e.preventDefault();e.stopPropagation();b.disabled=true;fdSkipClear(b.dataset.fdskip).catch(x=>{b.disabled=false;toast(x.message)})},true);
/* run / check buttons on their feed row (Settings tidy 12/24: the Email fetch and Hiring emails cards were the same feeds twice) */
function fdBtns(k){if(k==='ibs')return '<div style="margin-top:4px"><button class="btn ghost sm" data-ib="run" title="Runs on its own every 5 minutes. Use this if something just came in.">Run now</button></div>';
  if(k==='hmail')return `<div style="margin-top:4px"><button class="btn ghost sm" data-act="hireScan" title="Reads this month's and last month's EmailLog and updates Incoming hires">Check hiring emails</button>${window.showDirectoryPicker?' <button class="lnk sm" data-act="hireFolder">change folder</button>':''} <span id="hireMsg" class="sub" style="margin:0"></span></div>`;return ''}
function fdCard(){const l=FD.list,sk=fdSkip();
  return `<div class="card spad" id="sFeeds"><h2 class="sh">Automatic feeds</h2><p class="sub" style="margin:0 0 10px">Every email and script the hub reads on its own, and when each last came in. Late ones also go on your to-do.${FD.db?` Database: <b style="${FD.db>=DB_WARN?'color:var(--red)':''}">${Math.round(FD.db/1048576)} MB of 500 MB</b> (free plan; your to-do warns at 400 MB).`:''}</p>
  ${!l?'<p class="sub">Checking…</p>':`<table class="tbl"><thead><tr><th>Feed</th><th>Expected</th><th>Last one</th><th></th></tr></thead><tbody>${l.map(f=>`<tr><td><b>${esc(f.n)}</b>${f.subj?`<div class="sub" style="margin:0">${esc(String(f.subj).slice(0,70))}</div>`:''}</td><td>${esc(f.when||'')}</td><td>${f.last?esc(fdWhen(f.last))+' <span class="sub">('+fdAgo(f.last)+')</span>':'<span class="sub">—</span>'}</td><td>${f.late?`<b style="color:var(--red)">${esc(f.why||'Late')}</b>${FD_MARK.has(f.k)?`<div style="margin-top:4px"><button class="btn ghost sm" data-fdmk="${esc(f.k)}">Not sent / by hand</button></div>`:''}`:f.handled?`<span class="sub"><b>${f.handled.how==='by hand'?'Loaded by hand':'Not sent today'}</b> · ${esc(f.handled.by)}, ${esc(String(f.handled.at).replace(/:\d\d (AM|PM)/,' $1'))}${f.handled.why?' · '+esc(f.handled.why):''}</span> <button class="lnk sm" data-fdun="${esc(f.k)}">undo</button>`:'<span class="ok">OK</span>'}${fdBtns(f.k)}</td></tr>`).join('')}</tbody></table>`}
  ${sk.length?`<h3 style="margin:14px 0 6px">Hiring emails the reader couldn't understand (${sk.length})</h3><p class="sub" style="margin:0 0 6px">These came in but didn't update Incoming. Check each by hand (add or update them on Incoming hires), then click Handled.</p><ul style="margin:0;padding-left:18px">${sk.slice().reverse().map(x=>`<li style="margin-bottom:4px">${esc(fdWhen(Date.parse(x.t)))} · ${esc(x.s)} <button class="btn ghost sm" data-fdskip="${esc(fdSkipKey(x))}">Handled</button></li>`).join('')}</ul>`:''}
  ${FD.odd.length?`<h3 style="margin:14px 0 6px">Emails nothing reads (last 3 days)</h3><p class="sub" style="margin:0 0 6px">They reached the hub inbox but no page uses them. Fine if they're not needed.</p><ul style="margin:0;padding-left:18px">${FD.odd.map(m=>`<li>${esc(fdWhen(m.ts))} · ${esc(m.subj)}</li>`).join('')}</ul>`:''}
  <button class="btn ghost" data-fd="1" style="margin-top:10px">Check again</button></div>`}

/* ---------- 2. names that don't match ---------- */
const NL={miss:new Map()};
/* "LAST, FIRST" (THD reports) and "First Last" are the same key */
function nlKey(n){let s=String(n||'');const m=s.match(/^\s*([^,]+),\s*(.+)$/);if(m)s=m[2]+' '+m[1];return s.toLowerCase().replace(/[^a-z' -]/g,' ').replace(/\s+/g,' ').trim()}
let NL_C={s:null,v:{}};function nlLinks(){const s=(S.cfg&&S.cfg['name links'])||'{}';if(NL_C.s===s)return NL_C.v;let v={};try{v=JSON.parse(s)}catch(e){}NL_C={s,v};return v}  /* parsed once per change (speed, Dave 12/28) */
const NL_NOT=/^(flat|relay|shuttle|open|unassigned|pool|tbd|none|n a|vacant|extra|spare|helper|driver|yard|shop|penske|loves)\b/;
const byName0=byName;
const BN_C={s:null,m:new Map()};
byName=function(n,src){const st=S.people.length+'|'+((S.cfg&&S.cfg['name links'])||'')+'|'+Math.floor(Date.now()/3000);if(BN_C.s!==st){BN_C.s=st;BN_C.m=new Map()}const ck=String(n)+'\u0001'+(src||'');if(BN_C.m.has(ck)){const c=BN_C.m.get(ck);if(c)return c}const r=byName1(n,src);BN_C.m.set(ck,r);return r};  /* same name asked again within 3 s: same answer (speed, Dave 12/28) */
function byName1(n,src){const k=nlKey(n),L=nlLinks()[k];if(L==='-')return null;
  if(L){const p=S.people.find(x=>x.name===L);if(p)return p}
  const p=byName0(n);if(!p&&k.split(' ').length>=2&&k.length<=40&&!NL_NOT.test(k)){const o=NL.miss.get(k)||{n:String(n).replace(/\s+/g,' ').trim(),c:0,src:new Set()};o.c++;if(src)o.src.add(src);NL.miss.set(k,o)}
  return p};
/* run the names from every loaded source through byName, so the list fills even if those pages weren't opened */
function nlScan(){try{
  if(typeof R!=='undefined'){(R.routes||[]).forEach(r=>{if(r.name&&!(typeof byKey==='function'&&byKey(r.key)))byName(r.name,'route file')});
    const d=R.res&&R.res.map&&R.res.map[R.date||todayStr()];(d||[]).forEach(x=>x.name&&byName(x.name,'resource sheet'))}
  if(typeof EQ!=='undefined')(EQ.fleet||[]).forEach(z=>{const n=z.op||z.driver||'';if(n)byName(n,'Fleetio')});
  if(typeof DM!=='undefined'&&DM.rows){const wk=DM.rows.slice(-200);wk.forEach(r=>{const n=r.name||r.driver||'';if(n)byName(n,'THD report')})}}catch(e){}}
/* managers and office staff aren't on People, so they aren't a mismatch */
const NL_MGRS=[];   /* 12/23: staff names come from Settings › People & access (stfActive) */
function nlStaff(n){const l=[...NL_MGRS,...(typeof stfActive==='function'?stfActive().map(r=>r.name):[]),...((S.lists&&S.lists.managers)||[]),...(typeof mgGroups==='function'?Object.values(mgGroups()).flat():[]),...((typeof ST!=='undefined'&&ST.staff)||[]).map(x=>x.name)];return l.some(m=>m&&nameMatch(String(m),n))}
function nlList(){nlScan();const L=nlLinks();return [...NL.miss.entries()].filter(([k,o])=>o.src.size&&!L[k]&&!byName0(o.n)&&!nlStaff(o.n)).map(([k,o])=>({k,...o})).sort((a,b)=>b.c-a.c)}
function nlCard(){const l=nlList(),L=nlLinks(),linked=Object.entries(L);
  const opts=S.people.filter(p=>p.status!=='Removed').map(p=>p.name).sort();
  return `<div class="card spad" id="sNames"><h2 class="sh">Names that don't match</h2><p class="sub" style="margin:0 0 10px">Names on route files, resource sheets, Fleetio and THD reports that the hub couldn't tie to anyone on People. Those rows don't count toward that person (routes, check-ins, scorecards). Pick who it is once and it sticks. "Not ours" hides it.</p>
  ${l.length?`<table class="tbl"><thead><tr><th>Name as written</th><th>Seen on</th><th>This is</th><th></th></tr></thead><tbody>${l.slice(0,40).map(x=>`<tr data-nlk="${esc(x.k)}"><td><b>${esc(x.n)}</b></td><td>${esc([...x.src].join(', ')||'—')}</td><td><select class="in nlSel"><option value="">Pick a person…</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select></td><td style="white-space:nowrap"><button class="btn red" data-nl="link">Save</button> <button class="btn ghost" data-nl="not">Not ours</button></td></tr>`).join('')}</tbody></table>`:'<p class="ok" style="margin:0">Every name the hub has seen this session matches someone on People.</p>'}
  ${linked.length?`<details style="margin-top:10px"><summary class="sub">Saved links (${linked.length})</summary><ul style="margin:6px 0 0;padding-left:18px">${linked.map(([k,v])=>`<li>${esc(k)} → ${v==='-'?'not ours':esc(v)} <button class="btn ghost" data-nl="undo" data-nlk="${esc(k)}" style="padding:2px 8px">Remove</button></li>`).join('')}</ul></details>`:''}</div>`}
async function nlSave(k,v){const L=nlLinks();if(v==null)delete L[k];else L[k]=v;const s=JSON.stringify(L);await setCfg('Name links',s);S.cfg['name links']=s;
  logAdd([['Settings','Name links',k,'',v==null?'(removed)':v==='-'?'Not ours':v]]);NL.miss.delete(k);toast(v==null?'Link removed.':v==='-'?'Hidden.':`Saved: "${k}" is ${v}.`);render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-nl]');if(!b)return;const tr=b.closest('[data-nlk]'),k=(tr||b).dataset.nlk;if(!k)return;
  if(b.dataset.nl==='undo'){nlSave(k,null).catch(x=>toast(x.message));return}
  if(b.dataset.nl==='not'){nlSave(k,'-').catch(x=>toast(x.message));return}
  const v=tr.querySelector('.nlSel').value;if(!v){toast('Pick who this is first.');return}nlSave(k,v).catch(x=>toast(x.message))});

/* ---------- 3. data check ---------- */
const DC_DAYS=30;
/* "This is right": a flag Dave or Erik checked and the record is correct (Dave 12/23: a right hire date had no way off the to-do).
   Saved by its exact wording, so if the record or the email changes, it comes back. */
const dcKey=x=>[x.t,x.b,x.m].join('|');
function dcOk(){try{return new Set(JSON.parse((S.cfg&&S.cfg['data check ok'])||'[]'))}catch(e){return new Set()}}
async function dcOkAdd(k){const s=[...dcOk(),k].slice(-500);if(!PREVIEW)await setCfg('Data check ok',JSON.stringify(s));else{S.cfg=S.cfg||{};S.cfg['data check ok']=JSON.stringify(s)}}
function dcList(){const all=dcList0(),ok=dcOk();return all.filter(x=>!ok.has(dcKey(x)))}
function dcList0(){if(!S.people||!S.att||!S.lists)return [];const out=[],L=S.lists,today=pd(todayStr()),soon=new Date(today);soon.setDate(soon.getDate()+DC_DAYS);
  const add=(t,b,m,go)=>out.push({t,b,m,go:go||['pedit',b]});
  /* People */
  const gN={},gI={};S.people.filter(p=>p.status!=='Removed').forEach(p=>{(gN[normK(p.name)]=gN[normK(p.name)]||[]).push(p);if(String(p.empId).trim())(gI[String(p.empId).trim()]=gI[String(p.empId).trim()]||[]).push(p)});
  Object.values(gN).filter(x=>x.length>1).forEach(x=>add('People listed twice',x[0].name,`${x.length} rows (rows ${x.map(p=>p.row).join(', ')})`,['tab','people']));
  Object.entries(gI).filter(([,x])=>x.length>1).forEach(([id,x])=>add('Same employee ID on two people',x.map(p=>p.name).join(' / '),'ID '+id,['tab','people']));
  S.people.filter(p=>p.status==='Active'&&/(^|\s)[a-z]/.test(p.name)).forEach(p=>add('Name not capitalized',p.name,'Fix the spelling on People'));
  /* CDL / DOT on active drivers */
  S.people.filter(p=>p.status==='Active'&&/driver/i.test(p.position||'')&&!/helper/i.test(p.position||'')).forEach(p=>{
    [['cdl','CDL'],['dot','DOT medical card']].forEach(([f,lab])=>{const v=String(p[f]||'').trim(),d=pd(v);
      if(!v)add(lab+' date missing',p.name,'Active '+(p.position||'driver')+' with no '+lab+' date');
      else if(d&&d<today)add(lab+' expired',p.name,lab+' expired '+fd(d)+'. Can\'t drive until renewed.');
      else if(d&&d<=soon)add(lab+' expiring soon',p.name,lab+' expires '+fd(d))})});
  /* attendance */
  const seen={};S.att.forEach(a=>{if(!a.name||!a.date)return;const k=normK(a.name)+'|'+isoOf(a.date);(seen[k]=seen[k]||[]).push(a)});
  Object.values(seen).filter(x=>x.length>1).forEach(x=>add('Attendance entered twice',x[0].name,`${x[0].date}: ${x.map(a=>(a.code||'blank')+(a.arch?' (archive)':'')).join(' / ')}`,['att',x[0].date]));
  S.att.forEach(a=>{if(!a.code)return;if(!L.codes[a.code]&&!(typeof CODES!=='undefined'&&CODES.includes(a.code))){add('Attendance code the hub doesn\'t know',a.name,`${a.date}: "${a.code}"`,['att',a.date]);return}
    if(!(L.codes[a.code]||{}).worked)return;const p=person(a.name);if(!p)return;const d=pd(a.date),h=pd(p.hire||p.start),t=pd(p.term);
    /* more than 30 days before the hire date = an earlier stint (rehire), not a date mistake */
    if(h&&d&&d<h&&(h-d)<=30*864e5)add('Worked before their hire date',a.name,`${a.code} on ${a.date}, hired ${p.hire||p.start}`,['att',a.date]);
    if(t&&d&&d>t)add('Worked after their termination date',a.name,`${a.code} on ${a.date}, terminated ${p.term}`,['att',a.date])});
  /* write-ups: points in the text vs points now */
  if(S.archLoaded&&typeof dsAsOf==='function')(S.issues||[]).filter(i=>isStep(i)).forEach(i=>{const m=/^Attendance: ([\d.]+) points/.exec(i.what||'');if(!m)return;const s=dsAsOf(i.name,i.date);
    if(Math.abs(+m[1]-s.pts)>=0.01)add('Write-up points don\'t match attendance',i.name,`${i.action} ${i.date} says ${m[1]}, attendance shows ${s.pts.toFixed(1)}`,['dcfix',i.name])});
  /* Driver Issues entered twice */
  const di={};(S.issues||[]).forEach(i=>{const k=[normK(i.name),isoOf(i.date),i.type,i.action||'',normK(i.what)].join('|');(di[k]=di[k]||[]).push(i)});
  Object.values(di).filter(x=>x.length>1).forEach(x=>add('Driver Issue entered twice',x[0].name,`${x[0].date} ${x[0].type}${x[0].action?' '+x[0].action:''} (rows ${x.map(i=>i.row).join(', ')})`,['tab','issues']));
  /* Incoming vs People */
  (S.inc||[]).forEach(x=>{const p=typeof incOnPeople==='function'?incOnPeople(x):null,st=String(x.status||'');
    if(st==='Started'&&!p&&!/^(Not coming|Removed)/.test(x.dec||''))add('Started but not on People',x.name,'Incoming says started'+(x.start?' '+x.start:'')+'. Add them to People.',['tab','people']);
    if(p&&p.status==='Terminated'&&/Offered|Cleared|Start date|Pending/i.test(st)&&!/Not coming|Removed/.test(x.dec||''))add('Terminated on People, still in process on Incoming',x.name,'Incoming: '+st,['tab','people']);
    /* spelled differently on People (Dave 12/23) */
    {const q=p&&!p.staff?(p.real||p):null;if(q&&mgK(q.name)!==mgK(x.name)&&!/^(Not coming|Removed)/.test(x.dec||'')&&x.status!=='Removed')add('Name spelled differently on People',x.name,`Hiring emails say "${x.name}", People says "${q.name}". Fix the one that's wrong`,['who',q.name])}
    /* hire date on People far from the hiring email's start */
    {const q=p&&!p.staff?(p.real||p):null,exp=pd(x.conf)||pd(mdyFromIso(x.start))||(x.ds?pd(hNextBiz(x.ds)):null),h=q&&pd(q.hire);
     if(q&&exp&&h&&Math.abs(h-exp)>3*864e5&&x.last>=new Date(Date.now()-90*864e5).toISOString().slice(0,10)&&!/^(Not coming|Removed)/.test(x.dec||''))
       add('Hire date doesn\'t match the hiring email',q.name,`People says hired ${q.hire}, the hiring email points to ${exp.getMonth()+1}/${exp.getDate()}/${exp.getFullYear()}`,['who',q.name])}});
  /* on both resource sheets today */
  if(typeof R!=='undefined'&&R.res&&R.res.map&&typeof resBoth==='function'){const d=todayStr();if(R.res.map[d])S.people.filter(p=>p.status==='Active').forEach(p=>{const b=resBoth(p.name,d);if(b)add('On both resource sheets today',p.name,b.replace('On both resource sheets: ',''),['tab','routes'])})}
  return out}
function dcGroups(l){const g={};l.forEach(x=>(g[x.t]=g[x.t]||[]).push(x));return g}
function dcCard(){const l=dcList(),g=dcGroups(l);
  return `<div class="card spad" id="sData"><h2 class="sh">Data check</h2><p class="sub" style="margin:0 0 10px">The sheet checked against itself: duplicates, dates that don't line up, CDL / DOT, write-up points, Incoming vs People. Runs every time the hub loads; anything here is also on your to-do.${S.archLoaded?'':' Older attendance is still loading, so archive checks come next.'}</p>
  ${l.length?Object.entries(g).map(([t,x])=>`<h3 style="margin:12px 0 4px">${esc(t)} (${x.length})</h3><ul style="margin:0;padding-left:18px">${x.slice(0,25).map(i=>`<li><a href="#" data-dcgo='${esc(JSON.stringify(i.go))}'><b>${esc(i.b)}</b></a> · ${esc(i.m)} ${isAdmin()?`<button type="button" class="lnk" data-dcok="${esc(dcKey(i))}" title="The record is correct: take this off the list">This is right</button>`:''}</li>`).join('')}${x.length>25?`<li class="sub">…and ${x.length-25} more</li>`:''}</ul>`).join(''):'<p class="ok" style="margin:0">Nothing found.</p>'}</div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dcok]');if(!b)return;e.preventDefault();e.stopPropagation();b.disabled=true;
  try{await dcOkAdd(b.dataset.dcok);logAdd([['Checks',b.dataset.dcok.split('|')[1]||'','Marked right','',b.dataset.dcok.split('|')[0]]]);toast('Taken off the list.');render();if(typeof tdRedraw==='function')tdRedraw()}catch(er){toast('Not saved: '+er.message);b.disabled=false}},true);
document.addEventListener('click',e=>{const a=e.target.closest('[data-dcgo]');if(!a)return;e.preventDefault();try{tdGo(JSON.parse(a.dataset.dcgo))}catch(x){}});

/* ---------- 4. edits made straight in the sheet ---------- */
const SE_RE=/\(edited in the sheet\)/;
function seList(days){if(!S.log)return null;const cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-(days||0));
  return S.log.filter(x=>SE_RE.test(x.field||'')&&(logWhen(x)||0)>=cut)}
function seCard(){const l=seList(7);
  return `<div class="card spad" id="sEdits"><h2 class="sh">Edits made in the Google Sheet</h2><p class="sub" style="margin:0 0 10px">Changes typed straight into the 640 – Operations sheet instead of the hub (last 7 days). They skip the hub's checks, so look them over. They're also in History.</p>
  ${!l?'<p class="sub">Loading…</p>':l.length?`<table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Tab</th><th>Row</th><th>What</th><th>Was</th><th>Now</th></tr></thead><tbody>${l.slice().reverse().slice(0,60).map(x=>`<tr><td>${esc(x.when)}</td><td>${esc(logWho(x.who))}</td><td>${esc(x.sheet)}</td><td>${esc(x.rec)}</td><td>${esc(String(x.field).replace(SE_RE,'').trim())}</td><td>${esc(x.was)}</td><td>${esc(x.now)}</td></tr>`).join('')}</tbody></table>`:'<p class="ok" style="margin:0">No edits made straight in the sheet this week.</p>'}</div>`}

/* ---------- Settings tab + to-do ---------- */
function gdCards(){if(!isAdmin())return '';if(!FD.list&&!FD.busy&&!FD.tried){FD.tried=1;fdRefresh().then(()=>{if(view.tab==='settings'&&FD.list)render()})}if(!S.log&&typeof loadLog==='function'&&!SE_LD.on){SE_LD.on=1;loadLog().then(()=>{if(view.tab==='settings')render()}).catch(()=>{})}
  if(!UL.rows&&!UL.busy&&!UL.tried){UL.tried=1;ulLoad().then(()=>{if(view.tab==='settings'&&UL.rows)render()})}
  /* Settings tidy 12/24: feeds first, then the attendance notes check, then everything about records that don't add up together.
     Routes each day and the overdue rule moved to Settings › Rules. */
  const pend=(S.appr||[]).some(x=>x.status==='Pending');
  return (pend&&typeof apprCard==='function'?apprCard():'')+fdCard()+(typeof ncCard==='function'?ncCard():'')
    +(typeof fuCard==='function'?fuCard():'')+'<h2 class="sgsec">Records that don\'t add up</h2>'+dcCard()+nlCard()+ulCard()+(typeof igCard==='function'?igCard():'')+rfCard()}
/* where the weekly resource sheets are (was under Pay › Other settings) */
function rfCard(){return `<div class="card spad" id="sFolder"><h2 class="sh">Resource sheets folder</h2><p class="sub" style="margin:0 0 10px">The Google Drive folder the Resource sheet feed reads from.</p>
  <div class="bar" style="margin:0"><input class="in" id="setFolder" value="${esc((S.cfg&&S.cfg['resource folder'])||'')}" placeholder="Google Drive folder link" style="flex:1;min-width:240px"><button class="btn red sm" data-rf="save">Save</button></div></div>`}
/* Resource folder (Dave 12/30): the copy script only reads a FOLDER. A sheet link here stopped the copy for two days (12/28-12/30) with no warning.
   A folder link is saved as is. A sheet link is swapped for the folder that sheet sits in. Anything else is refused. */
async function rfNormalize(v){if(!v)return {v:''};if(/drive\.google\.com\/.*folders\/[\w-]+/.test(v))return {v};
  const m=v.match(/\/(?:spreadsheets\/d|file\/d|document\/d)\/([\w-]+)/)||v.match(/[?&]id=([\w-]+)/);
  if(!m)return {err:'That isn\'t a Google Drive folder link. Open the resource folder in Drive and copy the link from the address bar.'};
  try{const r=await gfetch(`https://www.googleapis.com/drive/v3/files/${m[1]}?fields=name,parents&supportsAllDrives=true`);
    if(!r.ok)throw new Error(r.status);const j=await r.json(),p=(j.parents||[])[0];if(!p)throw new Error('no folder');
    let fn='';try{const r2=await gfetch(`https://www.googleapis.com/drive/v3/files/${p}?fields=name&supportsAllDrives=true`);if(r2.ok)fn=(await r2.json()).name||''}catch(e){}
    return {v:'https://drive.google.com/drive/folders/'+p,note:`That was a link to a sheet (${j.name||'resource sheet'}). Saved the folder it's in${fn?' ("'+fn+'")':''} instead.`}}
  catch(e){return {err:'That\'s a link to a sheet, not the folder. Paste the folder link (it has /folders/ in it): open the sheet, File › Move shows the folder, or find it in Drive.'}}}
document.addEventListener('click',async e=>{if(!e.target.closest('[data-rf]'))return;const raw=document.getElementById('setFolder').value.trim(),old=(S.cfg&&S.cfg['resource folder'])||'';
  const n=await rfNormalize(raw);if(n.err){toast(n.err);return}const v=n.v;
  if(v===old){toast(n.note?n.note.replace(/ instead\.$/,'')+'. That folder is already set.':'Nothing changed.');document.getElementById('setFolder').value=v;return}
  try{await write([{range:'Settings!B3',values:[[v]]}]);S.cfg['resource folder']=v;logAdd([['Settings','Resource folder','Resource sheets folder',old,v]]);toast(n.note||'Saved.');RSC.at=0;render()}catch(x){toast('Not saved: '+x.message)}});
/* Resource sheet copy check (Dave 12/30: warn when the copy fails). The 640 Hub inbox script copies the resource sheets into the database every ~20 min;
   every page compares against that copy, so a stopped copy means stale numbers everywhere. Flags: no folder set, a non-folder link,
   a sheet edited in Drive more than an hour after the hub's copy (when this browser can see the folder), or no copy of this week's sheet. */
const RSC={at:0,res:null,busy:null};
async function resCopyCheck(){if(PREVIEW||typeof DBC==='undefined')return null;if(RSC.res&&Date.now()-RSC.at<10*60000)return RSC.res;if(RSC.busy)return RSC.busy;
  RSC.busy=(async()=>{const v=String((S.cfg&&S.cfg['resource folder'])||'');
    if(!/folders\/[\w-]+/.test(v))return {why:v?'The Resource folder in Settings is a link to a sheet, not the folder, so nothing is being copied. Paste the folder link in Settings › Checks.':'No Resource folder is set in Settings, so nothing is being copied.'};
    const {data,error}=await DBC.from('resource_sheets').select('file_id,title,week_from,week_to,modified,fetched_at').order('week_from',{ascending:false}).limit(8);if(error)return null;
    const rows=data||[],now=new Date(),ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=ymd(now);
    const last=Math.max(0,...rows.map(r=>Date.parse(r.fetched_at)||0));
    let drv=null;try{const fid=folderId();const q=encodeURIComponent(`'${fid}' in parents and trashed=false and mimeType='application/vnd.google-apps.spreadsheet'`);
      const r=await gfetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`);if(r.ok)drv=(await r.json()).files||[]}catch(e){}
    if(drv){const by=new Map(rows.map(r=>[r.file_id,r])),t=Date.now(),H=36e5;
      const bad=drv.map(f=>({f,w:weekOf(f.name),m:Date.parse(f.modifiedTime)||0})).filter(x=>x.w&&x.w.to.getTime()+2*864e5>=t&&x.w.from.getTime()<=t+8*864e5&&t-x.m>H)
        .map(x=>{const r=by.get(x.f.id);if(!r)return `${x.f.name}: in the folder but never copied`;return x.m-(+r.modified||0)>H?`${x.f.name}: edited ${fdAgo(x.m)}, hub copy is from ${fdAgo(Date.parse(r.fetched_at))}`:''}).filter(Boolean);
      return {at:last,why:bad.length?bad.join(' · ')+'. The hub is comparing against an old copy.':''}}
    if(!rows.some(r=>r.week_from<=today&&r.week_to>=today))return {at:last,why:'This week\'s resource sheet hasn\'t been copied into the hub. Check the Resource folder in Settings › Checks.'};
    return {at:last,why:''}})();
  try{RSC.res=await RSC.busy;RSC.at=Date.now();return RSC.res}finally{RSC.busy=null}}
/* ---------- records that name someone the database couldn't link to a person (12/23: every record carries the person's ID) ---------- */
const UL={rows:null,busy:false,at:0};
async function ulLoad(){if(PREVIEW||typeof DBC==='undefined'){UL.rows=UL.rows||[];return}if(!isAdmin()||UL.busy)return;UL.busy=true;try{const {data,error}=await DBC.rpc('hub_unlinked');if(!error)UL.rows=Array.isArray(data)?data:[];UL.at=Date.now()}catch(e){}finally{UL.busy=false}}
/* a name on the list can be marked "not a driver" (kept in People checks ok, same as the other People checks) */
function ulOpen(){return (UL.rows||[]).filter(x=>!pcOk(x.name+'|unlinked'))}
function ulCard(){const L=UL.rows?ulOpen():null,K=pcList().filter(o=>/\|unlinked$/.test(o.k));return `<div class="card spad" id="sUnl"><h2 class="sh">Records not linked to a person</h2><p class="sub" style="margin:0 0 10px">Every record that names a driver carries that person's ID, so a name change on People follows them everywhere. These name someone who isn't on People (a typo, or not added yet). Managers on Staff aren't listed.</p>
  ${!L?'<p class="sub">Checking…</p>':!L.length?'<p class="ok" style="margin:0">Every record is linked to a person.</p>':`<table class="tbl"><thead><tr><th>Name on the record</th><th>Where</th><th>Records</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.t)}</td><td>${x.n}</td><td style="white-space:nowrap"><button class="btn ghost sm" data-look="${esc(x.name)}">Look up</button> <button class="btn ghost sm" data-ulok="${esc(x.name)}" title="Not a driver (a manager, a travel driver, an outside name). Takes it off this list and the to-do.">Not a driver</button></td></tr>`).join('')}</tbody></table><p class="sub" style="margin:8px 0 0">Fix the name on the record, or add the person to People, and it links by itself. If it isn't a driver, click Not a driver.</p>`}
  ${K.length?`<details style="margin-top:10px"><summary class="sub">Marked not a driver (${K.length})</summary>${K.map(o=>`<div class="sub" style="margin:4px 0">${esc(o.k.replace(/\|unlinked$/,''))} · ${esc(o.by||'')} ${esc(o.at||'')} <button class="btn ghost sm" data-ulundo="${esc(o.k)}">Undo</button></div>`).join('')}</details>`:''}</div>`}
document.addEventListener('click',async e=>{const a=e.target.closest('[data-ulok],[data-ulundo]');if(!a)return;
  if(a.dataset.ulok){a.disabled=true;await pcKeep(a.dataset.ulok,'unlinked','Not a driver','Not a driver (records not linked)');toast('Off the list: '+a.dataset.ulok)}
  else{await pcUndo(a.dataset.ulundo);toast('Back on the list')}
  render()})
/* ---------- 6. when something counts as overdue (one place for the whole hub, 12/23) ---------- */
function odCard(){return `<div class="card spad" id="sOver"><h2 class="sh">When something is stuck</h2><p class="sub" style="margin:0 0 10px">Every To-do line, premium early and scorecard review uses the 24-hour rule: whoever has it gets 24 hours, then it goes to the person they report to (Chain of command). These two numbers are only for things waiting on someone outside your team: units down at a vendor, applicants and new hires.</p>
  <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end"><label class="sub" style="display:flex;flex-direction:column;margin:0">Stuck after (days)<input class="in" id="odN" inputmode="numeric" value="${overN()}" style="width:80px"></label>
  <label class="sub" style="display:flex;flex-direction:column;margin:0">Goes to Dave after (days)<input class="in" id="odT" inputmode="numeric" value="${topN()}" style="width:80px"></label><button class="btn red" data-od="save">Save</button></div>
  <p class="sub" style="margin:8px 0 0">Applicants and Safety-approved hires show as stuck at the first number; hires still at Applied or Background at the second. T-191s (3 days out in a row) follow company policy and aren't changed here.</p></div>`}
document.addEventListener('click',async e=>{if(!e.target.closest('[data-od]'))return;const n=parseInt(document.getElementById('odN').value,10),t=parseInt(document.getElementById('odT').value,10);
  if(!(n>=1&&n<=30)||!(t>n&&t<=60)){toast('Overdue after: 1 to 30 days. Goes to Dave after: more than that.');return}
  try{const was=overN()+' / '+topN();if(n===overN()&&t===topN()){toast('Nothing changed.');return}await setCfg('Overdue after',String(n));S.cfg['overdue after']=String(n);await setCfg('Goes to Dave after',String(t));S.cfg['goes to dave after']=String(t);logAdd([['Settings','Overdue rule','Overdue after / goes to Dave',was,n+' / '+t]]);toast('Saved.');render()}catch(x){toast('Not saved: '+x.message)}});
/* ---------- 5. route slots: how many routes of each kind run a day (Home checks routed against these) ---------- */
function rsCard(){const sl=typeof hmSlots==='function'?hmSlots():{};
  return `<div class="card spad" id="sSlots"><h2 class="sh">Routes we run each day</h2><p class="sub" style="margin:0 0 10px">Home checks who's coded Routed against these. FDC and DFS are checked against the route file instead (or THD's plan when there's no file).</p>
  ${Object.entries(sl).map(([g,o])=>`<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin-bottom:8px"><b style="min-width:70px">${esc(g)}</b>${Object.entries(o).map(([k,v])=>`<label class="sub" style="display:flex;flex-direction:column;margin:0">${esc((typeof HM_SLOTLBL!=='undefined'&&HM_SLOTLBL[k])||k)}<input class="in rsIn" data-g="${esc(g)}" data-k="${esc(k)}" inputmode="numeric" value="${esc(v)}" style="width:70px"></label>`).join('')}</div>`).join('')}
  <button class="btn red" data-rs="save">Save</button></div>`}
document.addEventListener('click',async e=>{if(!e.target.closest('[data-rs]'))return;const o={};document.querySelectorAll('.rsIn').forEach(i=>{(o[i.dataset.g]=o[i.dataset.g]||{})[i.dataset.k]=Math.max(0,parseInt(i.value,10)||0)});
  try{const old=(S.cfg&&S.cfg['route slots'])||JSON.stringify(typeof HM_SLOTS!=='undefined'?HM_SLOTS:{}),v=JSON.stringify(o);if(v===old){toast('Nothing changed.');return}await setCfg('Route slots',v);S.cfg['route slots']=v;logAdd([['Settings','Route slots','Routes each day',old,v]]);toast('Saved.');render()}catch(x){toast(x.message)}});

const SE_LD={on:0};
const DB_WARN=400*1048576;
function gdTodo(){if(!isAdmin())return [];const L=[];
  if(FD.db&&FD.db>=DB_WARN)L.push({k:'dbsize',t:'Database almost full',n:1,bad:true,go:['chk','sFeeds','Open Checks'],note:'Free plan limit is 500 MB. Clears when it drops back under 400 MB: clear older data, or move to the paid plan.',items:[{b:Math.round(FD.db/1048576)+' MB of 500 MB',m:'Tell Claude: the hub database is over 400 MB',go:['chk','sFeeds']}]});
  const fl=(FD.list||[]).filter(f=>f.late),sk=fdSkip().filter(x=>Date.now()-Date.parse(x.t)<2*864e5);
  if(fl.length)L.push({k:'feeds',t:'Automatic feeds late',n:fl.length,bad:true,go:['chk','sFeeds','Open Checks'],note:'Clears by itself when the email or script comes in, or when you mark one Not sent today or Loaded by hand.',
    items:fl.map(f=>({b:f.n,m:(f.why||'Late')+(FD_MARK.has(f.k)?' · tap if it wasn\'t sent or you loaded it by hand':''),go:FD_MARK.has(f.k)?['fdok',f.k]:['chk','sFeeds']}))});
  /* hiring emails about a person that the reader couldn't read: their own line, not a late feed (Dave 12/30) */
  if(sk.length)L.push({k:'hireskip',t:'Hiring email to check by hand',n:sk.length,bad:false,go:['chk','sFeeds','Open Checks'],note:'The hiring reader couldn\'t pick up the person or stage from these. Update Incoming hires by hand, then tap it and mark handled.',
    items:sk.map(x=>({b:x.s,m:'Came in '+fdWhen(Date.parse(x.t))+' · tap to mark handled',go:['fdskip',fdSkipKey(x)]}))});
  if(UL.rows&&ulOpen().length)L.push({k:'unl',t:'Records not linked to a person',n:ulOpen().length,bad:true,go:['chk','sUnl','Open Checks'],note:'A record names someone who isn\'t on People. Fix the name or add the person; it links by itself.',items:UL.rows.slice(0,15).map(x=>({b:x.name,m:x.n+' on '+x.t,go:['chk','sUnl']}))});
  else if(!UL.rows&&!UL.busy&&!UL.tried&&!PREVIEW){UL.tried=1;ulLoad().then(()=>{if(UL.rows&&UL.rows.length&&typeof tdRedraw==='function')tdRedraw()})}
  const nl=nlList();if(nl.length)L.push({k:'names',t:'Names that don\'t match People',n:nl.length,bad:false,go:['chk','sNames','Open Checks'],note:'Clears when you pick who each name is on Checks, or mark it Not ours.',items:nl.slice(0,15).map(x=>({b:x.n,m:'Seen on '+([...x.src].join(', ')||'a report'),go:['chk','sNames']}))});
  const dc=dcList().filter(x=>!/^(CDL|DOT medical card) /.test(x.t));if(dc.length){const g=dcGroups(dc);L.push({k:'dc',t:'Data check: records that don\'t line up',n:dc.length,bad:true,go:['chk','sData','Open Checks'],note:'Each one clears when the record is fixed, or when you click This is right next to it on Checks (the record is correct).',items:Object.entries(g).map(([t,x])=>({b:t,m:x.slice(0,6).map(i=>i.b).join(', ')+(x.length>6?` +${x.length-6} more`:''),go:['chk','sData']}))})}
  /* "Edits made in the Google Sheet" is gone (Dave 12/22): the sheet is a locked backup now, nobody edits it */
  return L}
function gdGo(id){view.tab='settings';view.sg='chk';try{localStorage.setItem('hubSg','chk')}catch(e){}render();setTimeout(()=>{const e=document.getElementById(id);if(e)e.scrollIntoView({behavior:'smooth',block:'start'})},120)}
/* admins: check the feeds when the hub loads and every 10 minutes; load the change log once for the sheet-edit list */
setInterval(()=>{if(isAdmin()&&token&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle()))fdRefresh()},10*60000);
setTimeout(function gdBoot(){if(typeof isAdmin!=='function'||!S.people){setTimeout(gdBoot,5000);return}if(!isAdmin())return;
  fdRefresh();if(!S.log&&typeof loadLog==='function'&&!SE_LD.on){SE_LD.on=1;loadLog().catch(()=>{})}},8000);
document.addEventListener('click',e=>{if(!e.target.closest('[data-fd]'))return;FD.list=null;RSC.at=0;FD.tried=1;render();fdRefresh().then(render)});
