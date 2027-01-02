/* ===== Staff Attendance: 640 managers and clerks. Dave and Erik only. =====
   Data lives in its own Google Sheet that only Dave and Erik can open, so nobody else can read it even outside the hub.
   Same codes and point rules as drivers. Coded by hand. */
const STAFF_ID='1aRIZ0a6KziLlS6DEwBi0qGSXaEtiYsVNeZcfyYCKCjY';
const STAPI='https://sheets.googleapis.com/v4/spreadsheets/'+STAFF_ID;
const ST={loaded:false,busy:false,err:'',staff:[],att:[],iss:[],v:'day',role:'',date:todayStr(),istat:'Open',who:'',all:false};
const ST_CODES=['Worked','Late','Call Out','No Call / No Show','Sick','Vacation','Appointment','Scheduled Off','FMLA','Training','Other'];
const ST_ROLES=['Manager','Clerk'],ST_STAT=['Active','On leave','Gone'],ST_LOC=['FDC','DFS','ProHub','Office']   /* default only; the form uses the Lists tab groups + Office */,ST_ITYPE=['Performance','Attendance','Conduct','Compliance','Other'];
const ST_DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const stCls=c=>c==='Worked'?'ok':(CODECLS[c]||'off');
const ST_CTX={get att(){return ST.att},get iss(){return ST.iss},pts:n=>stPts(n)};
const stBool=v=>v===true||String(v).toUpperCase()==='TRUE';

/* ---- sheet access ---- */
async function sApi(path,opt={}){const r=await gfetch(STAPI+path,{...opt,headers:{'Content-Type':'application/json'}});
  if(!r.ok){const t=await r.text();if(r.status===403||r.status===404)throw new Error('This Google account can\'t open the private staff sheet. Only Dave and Erik have access.');throw new Error(r.status+' '+t.slice(0,160))}return r.json()}
async function sGet(ranges){const q=ranges.map(r=>'ranges='+encodeURIComponent(r)).join('&');
  return (await sApi('/values:batchGet?'+q+'&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING')).valueRanges.map(v=>v.values||[])}
const sFix=rows=>rows.map(r=>r.map(safeV));
async function sAppend(range,rows){if(PREVIEW)return 0;
  const j=await sApi('/values/'+encodeURIComponent(range)+':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS',{method:'POST',body:JSON.stringify({values:sFix(rows)})});
  const m=String(j.updates&&j.updates.updatedRange||'').match(/!([A-Z]+)(\d+)/);if(!m)throw new Error('Google did not say where the new row went');return +m[2]}
/* guard: before writing a row, check it still holds the same record (key columns), so a moved row is never overwritten */
async function sWrite(data,checks=[]){if(PREVIEW)return;
  if(checks.length){const got=await sGet(checks.map(c=>c.range));
    checks.forEach((c,i)=>{const have=((got[i]||[])[0]||[]).map(v=>String(v??'').trim().toLowerCase()),want=c.want.map(v=>String(v??'').trim().toLowerCase());
      if(want.some((w,k)=>have[k]!==w)){ST.loaded=false;throw new Error('That row changed in the sheet. Refresh the staff page and try again.')}})}
  await sApi('/values:batchUpdate',{method:'POST',body:JSON.stringify({valueInputOption:'USER_ENTERED',data:data.map(d=>({...d,values:sFix(d.values)}))})})}
function sLog(tab,rec,change){if(PREVIEW)return;sAppend("'Change Log'!A:E",[[new Date().toLocaleString('en-US'),me,tab,rec,change]]).catch(()=>{})}

async function stLoad(){if(ST.busy)return;ST.busy=true;ST.err='';
  try{if(PREVIEW)stSample();else{const [s0,a,i]=await sGet([stOnDb()?'Staff!A2:K200':'Staff!A2:X200','Attendance!A2:H5000','Issues!A2:I2000']);
      /* 12/27: on the sheet (fallback) Employee ID and Phone are columns W and X; the database hub maps J and K to them */
      const s=stOnDb()?s0:s0.map(r=>{const x=r.slice(0,9);x[9]=r[22];x[10]=r[23];return x});
      ST.staff=s.map((r,ix)=>({row:ix+2,name:String(r[0]||'').trim(),role:r[1]||'',title:r[2]||'',loc:r[3]||'',start:String(r[4]||''),off:String(r[5]||''),status:r[6]||'Active',since:String(r[7]||''),notes:r[8]||'',empNo:String(r[9]??'').replace(/\.0+$/,''),phone:String(r[10]??'')})).filter(x=>x.name&&!(typeof stfOfName==='function'&&(stfOfName(x.name)||{}).staffAtt===false));   /* 12/23: Dave and Erik are on Staff for access, not for attendance */
      ST.att=a.map((r,ix)=>({row:ix+2,date:String(r[0]||''),name:String(r[1]||'').trim(),code:r[2]||'',min:r[3]??'',exc:stBool(r[4]),doc:stBool(r[5]),note:r[6]||'',by:r[7]||''})).filter(x=>x.name&&x.date);
      ST.iss=i.map((r,ix)=>({row:ix+2,date:String(r[0]||''),name:String(r[1]||'').trim(),type:r[2]||'',what:r[3]||'',action:r[4]||'',by:r[5]||'',open:r[6]||'Open',closed:String(r[7]||''),note:String(r[8]||'')})).filter(x=>x.name)}
    ST.loaded=true}
  catch(e){ST.err=e.message}
  ST.busy=false;if(view.tab==='staff')render()}
function stSample(){
  ST.staff=[['Sample Manager One','Manager','Driver Supervisor','FDC','4:00 AM','Sat, Sun'],['Sample Manager Two','Manager','Night Supervisor','FDC','8:00 PM','Fri, Sat'],['Sample Manager Three','Manager','','ProHub','',''],['Sample Clerk One','Clerk','Admin','Office','7:00 AM','Sat, Sun'],['Sample Clerk Two','Clerk','Admin','','','']]
    .map((r,i)=>({row:i+2,name:r[0],role:r[1],title:r[2],loc:r[3],start:r[4],off:r[5],status:'Active',since:'',notes:''}));
  const t=todayStr(),y=new Date();y.setDate(y.getDate()-1);const ys=fd(y);
  ST.att=[[t,'Sample Manager One','Worked'],[t,'Sample Clerk One','Late',20],[ys,'Sample Manager Three','Call Out'],[ys,'Sample Clerk Two','No Call / No Show'],['11/20/2026','Sample Clerk Two','Call Out']]
    .map((r,i)=>({row:i+2,date:r[0],name:r[1],code:r[2],min:r[3]||'',exc:false,doc:false,note:'',by:'sample'}));
  ST.iss=[{row:2,date:ys,name:'Sample Clerk Two',type:'Attendance',what:'No call, no show',action:'Verbal',by:'sample',open:'Open',closed:''}]}

/* ---- rules (same as drivers) ---- */
function stPts(name,asOf=new Date()){const L=S.lists;if(!L)return 0;const from=new Date(asOf);from.setDate(from.getDate()-(L.lookback||365));
  return ST.att.filter(a=>a.name===name&&!a.exc).reduce((s,a)=>{const d=pd(a.date);return d&&d>=from&&d<=asOf?s+((L.codes[a.code]||{}).pts||0):s},0)}
const stOffDay=(p,date)=>{const d=pd(date);return !!d&&(String(p.off||'').split(/[,;\s]+/).map(x=>x.slice(0,3).toLowerCase()).includes(ST_DAYS[d.getDay()].toLowerCase())||(typeof stfOnLeave==='function'&&stfOnLeave(p.name,date)))};   /* 12/27: leave dates on the Staff card count as off */
/* Dave 12/24: the Director and the Sr. Manager (Full access) aren't coded on Staff attendance */
const stCoded=p=>p.role!=='Full access';
const stActive=()=>ST.staff.filter(p=>p.status!=='Gone'&&stCoded(p)&&(!ST.role||p.role===ST.role));
/* the database hub (hub-db.js loaded) or the sheet fallback */
const stOnDb=()=>typeof DBC!=='undefined'&&typeof dbHit==='function';
const stRow=(name,date)=>ST.att.find(a=>a.name===name&&a.date===date);
const stSnap=a=>JSON.stringify([a.code||'',a.code==='Late'?String(a.min??''):'',!!a.exc,!!a.doc,a.note||''])

async function stSaveAtt(name,date,patch,quiet){let a=stRow(name,date);const was=a?stSnap(a):'';
  if(!a){a={row:0,date,name,code:'',min:'',exc:false,doc:false,note:'',by:''};Object.assign(a,patch);a.by=me||'preview';
    a.row=PREVIEW?Math.max(1,...ST.att.map(x=>x.row))+1:await sAppend('Attendance!A:H',[[date,name,a.code,a.code==='Late'?a.min:'',a.exc,a.doc,a.note,a.by]]);ST.att.push(a)}
  else{const old={...a};Object.assign(a,patch);if(a.code!=='Late')a.min='';a.by=me||'preview';
    try{await sWrite([{range:`Attendance!C${a.row}:H${a.row}`,values:[[a.code,a.min,a.exc,a.doc,a.note,a.by]]}],[{range:`Attendance!A${a.row}:B${a.row}`,want:[date,name]}])}catch(e){Object.assign(a,old);throw e}}
  if(stSnap(a)!==was)sLog('Attendance',`${name} (${date})`,`${was?JSON.parse(was)[0]||'blank':'blank'} → ${a.code||'blank'}${a.code==='Late'&&a.min?' '+a.min+' min':''}${a.exc?', excused':''}${a.note?', note: '+a.note:''}`);
  if(!quiet)toast('Saved');return a}

/* ---- page ---- */
function rStaff(){
  if(!ST.loaded&&!ST.busy&&!ST.err)setTimeout(stLoad,0);
  const head=`<h1>Staff Attendance</h1><p class="sub">640 managers and clerks. Only Dave and Erik can see this page and its sheet. Same codes and points as drivers.</p>`;
  if(ST.err)return head+`<div class="mwarn bad">${esc(ST.err)}</div><button class="btn ghost" data-st="reload">Try again</button>`;
  if(!ST.loaded)return head+'<p class="sub">Loading staff…</p>';
  if(ST.who)return head+stPerson();
  const views=[['day','Day'],['week','Week'],['points','Points'],['issues','Issues'],['list','Staff list']];
  const roles=[['','Everyone'],['Manager','Managers'],['Clerk','Clerks']];
  const nav=`<div class="bar">${views.map(([k,l])=>`<button class="chip ${ST.v===k?'on':''}" data-st="v" data-k="${k}">${l}</button>`).join('')}<span class="sp" style="flex:1"></span>
    ${roles.map(([k,l])=>`<button class="chip ${ST.role===k?'on':''}" data-st="role" data-k="${k}">${l}<span class="n">${ST.staff.filter(p=>p.status!=='Gone'&&stCoded(p)&&(!k||p.role===k)).length}</span></button>`).join('')}
    <button class="btn ghost sm" data-st="reload">Refresh</button></div>`;
  const f={day:stDay,week:stWeek,points:stPoints,issues:stIssues,list:stList}[ST.v]||stDay;
  return head+nav+f()}

/* a shift that hasn't started yet isn't coded or counted (Dave 12/22) */
function stNotStarted(p,d){const x=pd(d),m=mins(p.start);if(!x||!(m<9999))return false;x.setMinutes(m);return Date.now()<x.getTime()-3600e3}
function stDay(){const d=ST.date,ppl=stActive().sort((a,b)=>a.role.localeCompare(b.role)||a.name.localeCompare(b.name));
  const todo=ppl.filter(p=>!(stRow(p.name,d)||{}).code&&!stOffDay(p,d)&&!stNotStarted(p,d)).length;
  const opt=v=>['',...ST_CODES].map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('');
  return `<div class="bar"><button class="btn ghost sm" data-st="day" data-k="-1" aria-label="Day before">◀</button><input class="in" type="date" id="stDate" value="${isoOf(d)}" style="width:170px"><button class="btn ghost sm" data-st="day" data-k="1" aria-label="Next day">▶</button>
    ${d!==todayStr()?'<button class="btn ghost sm" data-st="day" data-k="0">Today</button>':''}<b style="margin-left:6px">${ST_DAYS[pd(d).getDay()]} ${esc(d)}</b><span style="flex:1"></span>
    ${todo?`<button class="btn" data-st="rest">Mark rest Worked (${todo})</button>`:''}<button class="btn ghost" data-st="mail">Copy for email</button></div>
  ${todo?`<div class="attn bad"><b>${todo} not coded</b><span>Pick a code for each person, or mark the rest Worked.</span></div>`:'<div class="attn"><span class="ok">Everyone is coded for this day</span></div>'}
  <div class="card scroll"><table class="t sticky"><thead><tr><th>Name</th><th>Role</th><th>Location</th><th>Start</th><th>Code</th><th>Min late</th><th>Excused</th><th>Note</th><th>Entered by</th></tr></thead><tbody>
  ${ppl.map(p=>{const a=stRow(p.name,d)||{},off=stOffDay(p,d),k=esc(p.name);
    return `<tr><td><button class="lnk" data-st="who" data-k="${k}"><b>${k}</b></button>${off?' <span class="tag off">Day off</span>':''}</td><td>${esc(p.role)}</td><td>${esc(p.loc)}</td><td>${esc(p.start)}</td>
    <td><select class="in sm ${a.code?'tag '+stCls(a.code):''}" data-stf="code" data-k="${k}">${opt(a.code||'')}</select></td>
    <td>${a.code==='Late'?`<input class="in" type="number" min="1" style="width:70px" data-stf="min" data-k="${k}" value="${esc(a.min)}">`:''}</td>
    <td>${a.code?`<input type="checkbox" data-stf="exc" data-k="${k}" ${a.exc?'checked':''}>`:''}</td>
    <td>${a.code?`<input class="in" data-stf="note" data-k="${k}" value="${esc(a.note)}" placeholder="Note">`:''}</td><td class="sub">${esc(whoName(a.by))}</td></tr>`}).join('')||'<tr><td colspan="9" class="empty">No staff yet. Add them on the Staff list.</td></tr>'}</tbody></table></div>`}

function stWeek(){const end=pd(weekEndOf(ST.date)),days=[];for(let i=6;i>=0;i--){const x=new Date(end);x.setDate(x.getDate()-i);days.push(fd(x))}
  const ppl=stActive().sort((a,b)=>a.role.localeCompare(b.role)||a.name.localeCompare(b.name));
  return `<div class="bar"><button class="btn ghost sm" data-st="day" data-k="-7" aria-label="Week before">◀</button><b>Week ending ${esc(fd(end))}</b><button class="btn ghost sm" data-st="day" data-k="7" aria-label="Next week">▶</button><span class="sub" style="margin:0 0 0 8px">Click a day to code it.</span></div>
  <div class="card scroll"><table class="t sticky"><thead><tr><th>Name</th><th>Role</th>${days.map(d=>`<th>${ST_DAYS[pd(d).getDay()]} ${d.replace(/\/\d{4}$/,'')}</th>`).join('')}<th>Points</th></tr></thead><tbody>
  ${ppl.map(p=>`<tr><td><button class="lnk" data-st="who" data-k="${esc(p.name)}"><b>${esc(p.name)}</b></button></td><td>${esc(p.role)}</td>${days.map(d=>{const a=stRow(p.name,d);
    return `<td class="click" data-st="goday" data-k="${d}">${a&&a.code?`<span class="tag ${stCls(a.code)}">${esc(a.code)}${a.code==='Late'&&a.min?' '+esc(a.min):''}</span>`:stOffDay(p,d)?'<span class="sub">off</span>':''}</td>`}).join('')}<td><b>${stPts(p.name).toFixed(1)}</b></td></tr>`).join('')||'<tr><td colspan="10" class="empty">No staff.</td></tr>'}</tbody></table></div>`}

function stPoints(){const L=S.lists;const rows=stActive().map(p=>{const pts=stPts(p.name),lv=levelFor(pts),last=ST.att.filter(a=>a.name===p.name&&!a.exc&&(L.codes[a.code]||{}).pts>0).map(a=>pd(a.date)).sort((a,b)=>b-a)[0];return {p,pts,lv,last}}).sort((a,b)=>b.pts-a.pts||a.p.name.localeCompare(b.p.name));
  const n=rows.filter(x=>x.pts>=3).length;
  return `<div class="attn ${n?'bad':''}">${n?`<b>${n} need action</b><span>Coaching or higher.</span>`:'<span class="ok">No one at Coaching or higher</span>'}<span class="sub" style="margin:0">Last ${L.lookback} days. Unexcused Late 0.5, Call Out 1, No Call / No Show 1.</span></div>
  <div class="card scroll"><table class="t sticky"><thead><tr><th>Name</th><th>Role</th><th>Points</th><th>Level</th><th>Last step done</th><th>Step due now</th><th>What to do</th><th>Last occurrence</th></tr></thead><tbody>
  ${rows.map(x=>{const s=stepState(x.p.name,ST_CTX);return `<tr class="click" data-st="who" data-k="${esc(x.p.name)}"><td><b>${esc(x.p.name)}</b></td><td>${esc(x.p.role)}</td><td><b>${x.pts.toFixed(1)}</b></td><td><span class="lv ${esc(x.lv.level)}">${esc(x.lv.level)}</span></td><td>${stepLast(s)}</td><td>${stepNow(x.p.name,'staff',s)}</td><td>${esc(stepTodo(s,x.lv))}</td><td>${x.last?fd(x.last):''}</td></tr>`}).join('')}</tbody></table></div>`}

function stIssueRows(list,showName){return list.map(i=>`<tr>${showName?`<td><button class="lnk" data-st="who" data-k="${esc(i.name)}"><b>${esc(i.name)}</b></button></td>`:''}<td>${esc(i.date)}</td><td>${esc(i.type)}</td><td class="nt">${esc(i.what)}</td><td>${esc(i.action)}</td>
  <td>${i.open==='Open'?`<span class="tag warn">Open</span> <button class="btn ghost sm" data-st="iclose" data-k="${i.row}">Close it</button>`:'<span class="tag">Closed</span>'}</td><td><button class="btn ghost sm" data-st="iedit" data-k="${i.row}">Edit</button>${typeof fmFormOf==='function'&&fmFormOf(i)?` <button class="btn ghost sm" data-stf="wu" data-k="${i.row}">Make the ${fmFormOf(i)==='written'?'T-175':'T-170'}</button>`:''}</td></tr>`).join('')}
function stIssues(){const names=new Set(stActive().map(p=>p.name).concat(ST.role?[]:ST.staff.map(p=>p.name)));
  const base=ST.iss.filter(i=>names.has(i.name)),list=base.filter(i=>ST.istat==='All'||i.open===ST.istat).sort((a,b)=>pdn(b.date)-pdn(a.date));
  return `<div class="bar">${['Open','Closed','All'].map(k=>`<button class="chip ${ST.istat===k?'on':''}" data-st="istat" data-k="${k}">${k}<span class="n">${k==='All'?base.length:base.filter(i=>i.open===k).length}</span></button>`).join('')}<span style="flex:1"></span><button class="btn red" data-st="inew">Log an issue</button></div>
  <div class="card scroll"><table class="t sticky"><thead><tr><th>Name</th><th>Date</th><th>Type</th><th>What happened</th><th>Action taken</th><th>Status</th><th></th></tr></thead><tbody>
  ${stIssueRows(list,true)||'<tr><td colspan="7" class="empty">Nothing here.</td></tr>'}</tbody></table></div>`}

function stList(){const ppl=ST.staff.filter(p=>(ST.all||p.status!=='Gone')&&(!ST.role||p.role===ST.role)).sort((a,b)=>(a.status==='Gone')-(b.status==='Gone')||a.role.localeCompare(b.role)||a.name.localeCompare(b.name));
  const gone=ST.staff.filter(p=>p.status==='Gone').length;
  return `<div class="bar"><span class="sub" style="margin:0">Not part of People, so staff never show in driver counts, pay, THD or the plan.</span><span style="flex:1"></span>${gone?`<button class="chip ${ST.all?'on':''}" data-st="all">Show gone<span class="n">${gone}</span></button>`:''}<button class="btn red" data-st="pnew">Add a person</button></div>
  <div class="card scroll"><table class="t sticky"><thead><tr><th>Name</th><th>Role</th><th>Title</th><th>Location</th><th>Start time</th><th>Days off</th><th>Status</th><th>Start date</th><th>Notes</th><th></th></tr></thead><tbody>
  ${ppl.map(p=>`<tr><td><button class="lnk" data-st="who" data-k="${esc(p.name)}"><b>${esc(p.name)}</b></button></td><td>${esc(p.role)}</td><td>${esc(p.title)}</td><td>${esc(p.loc)||'<span class="sub">Not set</span>'}</td><td>${esc(p.start)||'<span class="sub">Not set</span>'}</td><td>${esc(p.off)}</td>
  <td>${p.status==='Active'?'<span class="tag ok">Active</span>':`<span class="tag off">${esc(p.status)}</span>`}</td><td>${esc(p.since)}</td><td class="nt">${esc(p.notes)}</td><td><button class="btn ghost sm" data-st="pedit" data-k="${esc(p.name)}">Edit</button></td></tr>`).join('')||'<tr><td colspan="10" class="empty">No staff.</td></tr>'}</tbody></table></div>`}

function stPerson(){const p=ST.staff.find(x=>x.name===ST.who);if(!p){ST.who='';return stDay()}
  const pts=stPts(p.name),lv=levelFor(pts),from=new Date();from.setDate(from.getDate()-((S.lists&&S.lists.lookback)||365));
  const rows=ST.att.filter(a=>a.name===p.name&&a.code).sort((a,b)=>pdn(b.date)-pdn(a.date)),yr=rows.filter(a=>pd(a.date)>=from);
  const c=k=>yr.filter(a=>a.code===k).length,iss=ST.iss.filter(i=>i.name===p.name).sort((a,b)=>pdn(b.date)-pdn(a.date));
  return `<div class="bar"><button class="btn ghost sm" data-st="back">◀ Back</button><h2 style="margin:0 8px">${esc(p.name)}</h2><span class="tag ${p.status==='Active'?'ok':'off'}">${esc(p.status)}</span><span style="flex:1"></span>
    <button class="btn ghost sm" data-st="pedit" data-k="${esc(p.name)}">Edit details</button><button class="btn ghost sm" data-st="inew" data-k="${esc(p.name)}">Log an issue</button><button class="btn ghost sm" data-stf="forms" data-k="${esc(p.name)}">Forms</button></div>
  <div class="summary lk"><div class="stat"><div class="k">Role</div><div class="v">${esc(p.role)}${p.title?' · '+esc(p.title):''}</div></div><div class="stat"><div class="k">Location</div><div class="v">${esc(p.loc)||'Not set'}</div></div>
    <div class="stat"><div class="k">Start time</div><div class="v">${esc(p.start)||'Not set'}</div></div><div class="stat"><div class="k">Days off</div><div class="v">${esc(p.off)||'Not set'}</div></div>
    <div class="stat"><div class="k">Points (365 days)</div><div class="v">${pts.toFixed(1)} <span class="lv ${esc(lv.level)}">${esc(lv.level)}</span></div></div></div>
  <div class="summary">${['Worked','Late','Call Out','No Call / No Show','Sick','Vacation'].map(k=>`<div class="stat ${c(k)?'':'zero'}"><div class="k">${k}</div><div class="v">${c(k)}</div></div>`).join('')}</div>
  ${p.notes?`<p class="sub">Notes: ${esc(p.notes)}</p>`:''}
  ${stepsCard(p.name,'staff')}
  <section class="card blk"><h3>Attendance</h3><div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Code</th><th>Min late</th><th>Excused</th><th>Note</th><th>Entered by</th></tr></thead><tbody>
  ${rows.slice(0,ST.all?9999:60).map(a=>`<tr class="click" data-st="goday" data-k="${esc(a.date)}"><td>${esc(a.date)}</td><td><span class="tag ${stCls(a.code)}">${esc(a.code)}</span></td><td>${a.code==='Late'?esc(a.min):''}</td><td>${a.exc?'Yes':''}</td><td class="nt">${esc(a.note)}</td><td class="sub">${esc(whoName(a.by))}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No attendance yet</td></tr>'}</tbody></table></div>
  ${rows.length>60&&!ST.all?`<button class="btn ghost sm" data-st="all">Show all ${rows.length}</button>`:''}</section>
  <section class="card blk"><h3>Issues</h3><div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Type</th><th>What happened</th><th>Action taken</th><th>Status</th><th></th></tr></thead><tbody>
  ${stIssueRows(iss,false)||'<tr><td colspan="6" class="empty">No issues logged</td></tr>'}</tbody></table></div></section>`}

/* ---- forms ---- */
const stSel=(f,list,v,blank=true)=>`<select class="in" data-sf="${f}">${(blank?['',...list]:list).concat(v&&!list.includes(v)?[v]:[]).map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
function stDrawer(title,body,act,k){return `<div class="dim" data-st="dimbg"><div class="drawer"><h2>${title}</h2><div class="form">${body}</div><div class="err" id="stErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-st="${act}" data-k="${esc(k||'')}">Save</button></div></div></div>`}
function stPersonForm(p){p=p||{status:'Active',role:'Manager'};const offs=String(p.off||'').split(/[,;\s]+/).map(x=>x.slice(0,3).toLowerCase());
  const starts=(S.lists&&S.lists.start)||[];
  openDim(stDrawer(p.name?'Edit '+esc(p.name):'Add a person',`<label class="full">Name<input class="in" data-sf="name" value="${esc(p.name||'')}"></label>
    <label>Role${stSel('role',ST_ROLES,p.role,false)}</label><label>Title<input class="in" data-sf="title" value="${esc(p.title||'')}" placeholder="Driver Supervisor, Admin…"></label>
    <label>Location${stSel('loc',[...groupsAll(),'Office'],p.loc)}</label><label>Start time<input class="in" data-sf="start" list="stStarts" value="${esc(p.start||'')}" placeholder="4:30 AM"><datalist id="stStarts">${starts.map(s=>`<option>${esc(s)}</option>`).join('')}</datalist></label>
    <label class="full">Days off<span style="display:flex;gap:10px;flex-wrap:wrap;color:var(--ink);font-weight:400">${ST_DAYS.map(d=>`<label class="cb"><input type="checkbox" data-sday="${d}" ${offs.includes(d.toLowerCase())?'checked':''}> ${d}</label>`).join('')}</span></label>
    <label>Status${stSel('status',ST_STAT,p.status||'Active',false)}</label><label>Start date<input class="in" type="date" data-sf="since" value="${p.since?isoOf(p.since):''}"></label>
    <label>Employee ID<input class="in" data-sf="empNo" value="${esc(p.empNo||'')}" inputmode="numeric" placeholder="For forms (PCF, T-191, write-ups)"></label><label>Phone<input class="in" data-sf="phone" value="${esc(p.phone||'')}" inputmode="tel"></label>
    <label class="full">Notes<input class="in" data-sf="notes" value="${esc(p.notes||'')}"></label>`,'psave',p.name))}
function stIssueForm(i){i=i||{};const names=ST.staff.filter(p=>p.status!=='Gone'||p.name===i.name).map(p=>p.name).sort();
  openDim(stDrawer(i.row?'Edit issue':'Log an issue',`<label>Date<input class="in" type="date" data-sf="date" value="${isoOf(i.date||todayStr())}"></label>
    <label>Name${stSel('name',names,i.name||'')}</label><label>Type${stSel('type',ST_ITYPE,i.type||'Performance',false)}</label><label>Action taken${stSel('action',(S.lists&&S.lists.action)||[],i.action||'')}</label>
    <label class="full">What happened<input class="in" data-sf="what" value="${esc(i.what||'')}"></label><label>Status${stSel('open',['Open','Closed'],i.open||'Open',false)}</label>`,'isave',i.row||''))}
const sfv=f=>{const el=document.querySelector(`.drawer [data-sf="${f}"]`);return el?el.value.trim():''};
async function stSavePerson(oldName){const err=document.getElementById('stErr');
  const p={name:sfv('name').replace(/\s+/g,' '),role:sfv('role'),title:sfv('title'),loc:sfv('loc'),start:sfv('start'),off:[...document.querySelectorAll('.drawer [data-sday]:checked')].map(x=>x.dataset.sday).join(', '),status:sfv('status'),since:sfv('since')?fromIso(sfv('since')):'',notes:sfv('notes'),empNo:sfv('empNo').replace(/\D/g,''),phone:sfv('phone')};
  if(!p.name)return err.textContent='Enter a name.';
  const ex=oldName?ST.staff.find(x=>x.name===oldName):null;
  if(ST.staff.some(x=>x!==ex&&x.name.toLowerCase()===p.name.toLowerCase()))return err.textContent='That name is already on the list.';
  const vals=[[p.name,p.role,p.title,p.loc,p.start,p.off,p.status,p.since,p.notes,p.empNo,p.phone]];
  try{if(ex){const renamed=ex.name!==p.name;
      await sWrite(stOnDb()?[{range:`Staff!A${ex.row}:K${ex.row}`,values:vals}]:[{range:`Staff!A${ex.row}:I${ex.row}`,values:[vals[0].slice(0,9)]},{range:`Staff!W${ex.row}:X${ex.row}`,values:[vals[0].slice(9,11)]}],[{range:`Staff!A${ex.row}`,want:[ex.name]}]);
      if(renamed){const ar=ST.att.filter(a=>a.name===ex.name),ir=ST.iss.filter(i=>i.name===ex.name);
        if(ar.length||ir.length)await sWrite([...ar.map(a=>({range:`Attendance!B${a.row}`,values:[[p.name]]})),...ir.map(i=>({range:`Issues!B${i.row}`,values:[[p.name]]}))]);
        ar.forEach(a=>a.name=p.name);ir.forEach(i=>i.name=p.name);if(ST.who===ex.name)ST.who=p.name}
      const wasP={...ex};const ch=['role','title','loc','start','off','status','since','notes','empNo','phone'].filter(k=>String(ex[k]||'')!==String(p[k]||'')).map(k=>`${k}: ${ex[k]||'blank'} → ${p[k]||'blank'}`);if(renamed)ch.unshift(`name: ${ex.name} → ${p.name}`);
      Object.assign(ex,p);if(ch.length)sLog('Staff',p.name,ch.join('; '));closeDim();toast('Saved');render();if(typeof stfFormsAfter==='function')stfFormsAfter(wasP,p);return}
    else{const row=PREVIEW?Math.max(1,...ST.staff.map(x=>x.row))+1:(stOnDb()?await sAppend('Staff!A:K',vals):await (async()=>{const r=await sAppend('Staff!A:I',[vals[0].slice(0,9)]);await sWrite([{range:`Staff!W${r}:X${r}`,values:[vals[0].slice(9,11)]}]);return r})());ST.staff.push({row,...p});sLog('Staff',p.name,'added')}
    closeDim();toast('Saved');render()}catch(e){err.textContent='Not saved: '+e.message}}
async function stSaveIssue(row){const err=document.getElementById('stErr');
  const i={date:sfv('date')?fromIso(sfv('date')):'',name:sfv('name'),type:sfv('type'),action:sfv('action'),what:sfv('what'),open:sfv('open')};
  if(!i.date||!i.name||!i.what)return err.textContent='Date, name and what happened are needed.';
  const ex0=row?ST.iss.find(x=>x.row===row):null;if(i.type==='Attendance'&&STEPS.includes(i.action)&&!(ex0&&ex0.action===i.action&&ex0.date===i.date))return err.textContent='Attendance steps are logged from the person\'s record (Log it, Add one already done, or Escalate), so they stay in order.';
  const ex=row?ST.iss.find(x=>x.row===row):null;i.closed=i.open==='Closed'?(ex&&ex.closed||todayStr()):'';i.by=ex?ex.by:me;
  const vals=[[i.date,i.name,i.type,i.what,i.action,i.by,i.open,i.closed]];
  try{if(ex){await sWrite([{range:`Issues!A${ex.row}:H${ex.row}`,values:vals}],[{range:`Issues!A${ex.row}:B${ex.row}`,want:[ex.date,ex.name]}]);Object.assign(ex,i);sLog('Issues',`${i.name} (${i.date})`,'edited: '+i.type+', '+i.open)}
    else{const r=PREVIEW?Math.max(1,...ST.iss.map(x=>x.row))+1:await sAppend('Issues!A:H',vals);ST.iss.push({row:r,...i});sLog('Issues',`${i.name} (${i.date})`,'logged: '+i.type+': '+i.what)}
    closeDim();toast('Saved');render()}catch(e){err.textContent='Not saved: '+e.message}}

/* ---- email copy (Outlook-safe: one font, simple table) ---- */
function stMailHtml(d){const ppl=stActive().sort((a,b)=>a.role.localeCompare(b.role)||a.name.localeCompare(b.name)),F='font-family:Calibri,Arial,sans-serif;font-size:11pt;';
  const bg={ok:'#DCEFE0',warn:'#FFB81C',bad:'#C8102E',off:'#E6E4E0'},fg={ok:'#1E6B33',warn:'#2B2B2B',bad:'#FFFFFF',off:'#444444'};
  const td=`style="${F}border:1px solid #D5D1CA;padding:4px 8px"`;
  const rows=ppl.map(p=>{const a=stRow(p.name,d)||{},c=a.code||(stOffDay(p,d)?'Day off':'Not coded'),k=a.code?stCls(a.code):'off';
    return `<tr><td ${td}>${esc(p.name)}</td><td ${td}>${esc(p.role)}</td><td style="${F}border:1px solid #D5D1CA;padding:4px 8px;background:${bg[k]};color:${fg[k]}">${esc(c)}${a.code==='Late'&&a.min?' ('+esc(a.min)+' min)':''}${a.exc?', excused':''}</td><td ${td}>${esc(a.note||'')}</td></tr>`}).join('');
  const html=`<p style="${F}margin:0 0 8px"><b>640 staff attendance, ${esc(ST_DAYS[pd(d).getDay()])} ${esc(d)}</b></p><table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${['Name','Role','Code','Note'].map(h=>`<th style="${F}border:1px solid #2B2B2B;background:#2B2B2B;color:#FFFFFF;padding:4px 8px;text-align:left">${h}</th>`).join('')}</tr>${rows}</table>`;
  const text=`640 staff attendance, ${d}\n`+ppl.map(p=>{const a=stRow(p.name,d)||{};return `${p.name} (${p.role}): ${a.code||(stOffDay(p,d)?'Day off':'Not coded')}${a.note?' - '+a.note:''}`}).join('\n');
  return {html,text}}

/* ---- events ---- */
document.addEventListener('click',async e=>{const t=e.target.closest('[data-st]');if(!t)return;const a=t.dataset.st,k=t.dataset.k;
  if(a==='dimbg'){if(e.target===t)closeDim();return}
  if(view.tab!=='staff'&&!t.closest('.drawer'))return;
  try{
  if(a==='v'){ST.v=k;ST.who='';render()}else if(a==='role'){ST.role=k;render()}else if(a==='reload'){ST.loaded=false;ST.err='';render()}
  else if(a==='day'){const x=pd(ST.date);if(+k===0)ST.date=todayStr();else{x.setDate(x.getDate()+(+k));ST.date=fd(x)}render()}
  else if(a==='goday'){ST.date=k;ST.v='day';ST.who='';render()}
  else if(a==='who'){ST.who=k;ST.all=false;render();scrollTo(0,0)}else if(a==='back'){ST.who='';render()}
  else if(a==='all'){ST.all=!ST.all;render()}else if(a==='istat'){ST.istat=k;render()}
  else if(a==='pnew')stPersonForm();else if(a==='pedit')stPersonForm(ST.staff.find(p=>p.name===k));else if(a==='psave')await stSavePerson(k);
  else if(a==='inew')stIssueForm(k?{name:k}:null);else if(a==='iedit')stIssueForm(ST.iss.find(i=>i.row===+k));else if(a==='isave')await stSaveIssue(+k||0);
  else if(a==='iclose'){const i=ST.iss.find(x=>x.row===+k);if(!i)return;await sWrite([{range:`Issues!G${i.row}:H${i.row}`,values:[['Closed',todayStr()]]}],[{range:`Issues!A${i.row}:B${i.row}`,want:[i.date,i.name]}]);i.open='Closed';i.closed=todayStr();sLog('Issues',`${i.name} (${i.date})`,'closed');toast('Closed');render()}
  else if(a==='rest'){const d=ST.date,todo=stActive().filter(p=>!(stRow(p.name,d)||{}).code&&!stOffDay(p,d)&&!stNotStarted(p,d));if(!todo.length)return;
    if(!confirm(`Mark ${todo.length} as Worked on ${d}?\n\n${todo.map(p=>p.name).join('\n')}`))return;
    t.disabled=true;let n=0;for(const p of todo){try{await stSaveAtt(p.name,d,{code:'Worked'},true);n++}catch(er){toast('Stopped: '+er.message);break}}toast(n+' marked Worked');render()}
  else if(a==='mail'){const m=stMailHtml(ST.date);await copyHtml(m.html,m.text);toast('Copied. Paste into your email.')}
  }catch(er){toast('Not saved: '+er.message);render()}});
document.addEventListener('change',async e=>{const t=e.target;if(view.tab!=='staff')return;
  if(t.id==='stDate'){const v=fromIso(t.value);if(v){ST.date=v;render()}return}
  const f=t.dataset&&t.dataset.stf;if(!f)return;const name=t.dataset.k,d=ST.date,cur=stRow(name,d)||{};
  /* same note rule as drivers: Late, Call Out, No Call / No Show... need a note (asked again when the code changes) */
  if(f==='code'&&codeIs(t.value,'problem')&&t.value!==cur.code&&(!String(cur.note||'').trim()||cur.code)){const c=t.value;t.value=cur.code||'';stNotePrompt(name,d,c,cur);return}
  const patch=f==='code'?{code:t.value,...(t.value?{}:{exc:false,note:cur.note||''})}:f==='exc'?{exc:t.checked}:f==='min'?{min:t.value}:{note:t.value.trim()};
  if(f==='code'&&t.value==='Late')patch.min=cur.min||'';
  try{await stSaveAtt(name,d,patch);if(f==='code')render()}catch(er){toast('Not saved: '+er.message);render()}});

function stNotePrompt(name,d,code,cur){closeDim();openDim(`<div class="dim pop" id="stnBg"><div class="drawer"><h2>${esc(code)} needs a note</h2><p class="sub">${esc(name)} · ${esc(d)}${cur.code&&cur.note?` · this note was written for ${esc(cur.code)}, change it to fit ${esc(code)}`:''}</p>
  <div class="form">${code==='Late'?`<label>Minutes late<input class="in" id="stnMin" inputmode="numeric" value="${esc(cur.min||'')}"></label><label></label>`:''}
  <label class="full">Note<textarea class="in" rows="3" id="stnNote" placeholder="${esc(NC_HINT[code]||'')}">${esc(cur.note||'')}</textarea></label></div>
  <div class="err" id="stnErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" id="stnGo">Save ${esc(code)}</button></div></div></div>`);
  const n=document.getElementById('stnNote');n.focus();document.getElementById('stnBg').onclick=e=>{if(e.target.id==='stnBg')closeDim()};
  document.getElementById('stnGo').onclick=async()=>{const note=n.value.trim(),mi=(document.getElementById('stnMin')||{}).value||'',er=document.getElementById('stnErr');
    if(!note)return er.textContent='Type the note.';if(code==='Late'&&mi&&!/^\d+$/.test(mi.trim()))return er.textContent='Minutes late is a number.';
    const patch={code,note};if(code==='Late')patch.min=mi.trim();closeDim();try{await stSaveAtt(name,d,patch);render()}catch(e){toast('Not saved: '+e.message);render()}}}
