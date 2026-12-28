/* ===== Staff on Forms (Dave 12/27/2026) =====
   Managers and clerks are Estes employees: PCF, T-191, T-170 / T-175, accident, injury and MIF. Never Add/Delete (Big E contractors only)
   and never the People Source emails. Dave and Erik only: staff are never sent to anyone else's Forms page, so nobody else can
   open a form for a staff member (write-ups included).
   - Forms button on the Staff card (Settings › People & access) and on the person's Staff Attendance page.
   - T-191 due on Dave and Erik's to-do when a staff member is out 3+ scheduled days in a row (same rule as drivers), and the return to work.
   - Make the T-170 / T-175 straight from a staff issue logged as a verbal or written warning.
   - Marked Gone: offers the termination PCF. Title changed: offers a PCF. */

/* staff for the Forms roster: everyone on Staff (not open seats), with the details from their Staff Attendance record */
function fmStaff(){if(typeof isAdmin!=='function'||!isAdmin())return [];const drv=new Set((S.people||[]).map(p=>String(p.name||'').toLowerCase())),by={};
  ((typeof STF!=='undefined'&&STF.rows)||[]).filter(r=>r.status!=='Open').forEach(r=>{const e=typeof stfXtra==='function'?stfXtra(r):{};by[r.name.toLowerCase()]={name:r.name,title:r.title||r.role||'',status:r.status||'Active',loc:r.location||(r.groups||[])[0]||'',since:r.start_date||'',empNo:r.employee_no||'',phone:e.pphone||r.phone||''}});
  ((typeof ST!=='undefined'&&ST.staff)||[]).forEach(p=>{const k=p.name.toLowerCase(),o=by[k]||(by[k]={name:p.name,status:p.status||'Active'});o.title=o.title||p.title||p.role||'';o.loc=o.loc||p.loc||'';o.since=o.since||p.since||'';o.empNo=o.empNo||p.empNo||'';o.phone=o.phone||p.phone||'';if(!o.status&&p.status)o.status=p.status});
  return Object.values(by).filter(o=>!drv.has(o.name.toLowerCase())).map(o=>{const parts=o.name.trim().split(/\s+/);
    return {name:o.name,first:parts[0]||'',last:parts.slice(1).join(' '),suffix:'',id:String(o.empNo||''),loc:o.loc==='Office'?'640':(o.loc||''),position:o.title||'',type:'Estes staff',
      status:o.status==='Gone'?'Terminated':o.status,key:o.name,archived:o.status==='Gone',hire:isoOf(o.since||''),dob:'',cdl:'',domicile:'',phone:String(o.phone||''),staff:true}})}
const stfIsStaff=n=>!!n&&typeof ST!=='undefined'&&(ST.staff||[]).some(p=>p.name===n)&&!(typeof person==='function'&&person(n));

/* ---------- T-191 for staff: same rule as drivers ---------- */
const ST9_OUT=['Call Out','No Call / No Show','Sick'],ST9_SKIP=['Scheduled Off',''],ST9_WORK=['Worked','Late','Training'];
const st9Out=a=>a.code==='FMLA'||(ST9_OUT.includes(a.code)&&!a.exc);
function st9Off(name,date){const p=(ST.staff||[]).find(x=>x.name===name),d=pd(date);if(!p||!d)return false;const offs=String(p.off||'').split(/[,;\s]+/).map(x=>x.slice(0,3).toLowerCase()).filter(Boolean);
  return offs.includes(['sun','mon','tue','wed','thu','fri','sat'][d.getDay()])}
function st9Runs(name){const rows=(ST.att||[]).filter(a=>a.name===name&&pd(a.date)).sort((a,b)=>pdn(a.date)-pdn(b.date)),out=[];let run=[],prev=null;
  const end=back=>{if(run.length>=3)out.push({days:run,back:back||null});run=[]};
  rows.forEach(a=>{if(prev&&run.length){const d=new Date(pd(prev));d.setDate(d.getDate()+1);const to=pd(a.date);let n=0;
      while(d<to&&n<14){if(!st9Off(name,fd(d))){end();break}d.setDate(d.getDate()+1);n++}if(n>=14)end()}
    prev=a.date;if(ST9_SKIP.includes(a.code||''))return;if(st9Out(a))run.push(a);else end(ST9_WORK.includes(a.code)?a:null)});end();return out}
const st9Iss=(name,from,re)=>(ST.iss||[]).some(i=>i.name===name&&/t-?\s?191/i.test(i.what+' '+i.action+' '+(i.note||''))&&(!re||re.test(i.what+' '+(i.note||'')))&&pd(i.date)&&pd(i.date)>=from);
function st9Lists(){if(typeof ST==='undefined'||!ST.loaded||!isAdmin())return {due:[],rtw:[]};const cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-30);const due=[],rtw=[];
  (ST.staff||[]).filter(p=>p.status!=='Gone').forEach(p=>st9Runs(p.name).forEach(r=>{
    if(pd(r.days[2].date)>=cut&&!st9Iss(p.name,pd(r.days[0].date)))due.push({p,r});
    if(r.back&&pd(r.back.date)>=cut&&!st9Iss(p.name,pd(r.back.date),/return to work/i))rtw.push({p,r})}));
  return {due,rtw}}
const st9Run=(name,from)=>st9Runs(name).find(r=>r.days[0].date===from);
function st9Pop(mode,name,from){const r=st9Run(name,from);if(!r)return;
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>${mode==='rtw'?'Return to work':'T-191 needed'}: ${esc(name)}</h2>
    <p class="sub">${mode==='rtw'?`Back ${esc(r.back.date)} after being out ${esc(t191Span(r))}. Finish Section C of the T-191 (physician's release, first day back, full duty yes or no).`:`${r.days.length} scheduled days in a row out on Staff Attendance. A T-191 needs to be done and sent to Benefits.`}</p>
    <ul class="t191l">${r.days.map(x=>`<li><b>${esc(pd(x.date).toLocaleDateString('en-US',{weekday:'long'}))} ${esc(x.date)}</b> ${esc(x.code)}</li>`).join('')}</ul>
    ${mode==='rtw'?'':'<p class="sub" style="margin:0">If one of these days was excused, tick Excused on that day on Staff Attendance and this goes away (FMLA days always count).</p>'}
    <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn ghost" data-stf="t9log" data-m="${mode}" data-k="${esc(name)}" data-f="${esc(from)}">Already done, log it</button><button class="btn red" data-stf="t9make" data-m="${mode}" data-k="${esc(name)}" data-f="${esc(from)}">${mode==='rtw'?'Open the T-191':'Make the T-191'}</button></div></div></div>`)}
function st9Make(mode,name,from){const r=st9Run(name,from);closeDim();if(!r)return;const c=t191Cause(r),yr=new Date();yr.setFullYear(yr.getFullYear()-1);
  const prev=st9Runs(name).filter(x=>pd(x.days[0].date)<pd(r.days[0].date)&&pd(x.days[0].date)>=yr);
  fmOpen({name,form:'t191',t191:{mode,firstOut:r.days[0].date,returned:r.back?r.back.date:'',cause:c.cause,nature:c.nature,out12:prev.length?'Yes: '+prev.map(t191Span).join('; '):'No'}})}
/* logs on the person's Staff Attendance issues (closed), which clears the to-do line */
async function st9Log(name,what){const date=todayStr(),vals=[[date,name,'Other',what,'',me,'Closed',date]];
  const row=PREVIEW?Math.max(1,...ST.iss.map(x=>x.row))+1:await sAppend('Issues!A:H',vals);ST.iss.push({row,date,name,type:'Other',what,action:'',by:me,open:'Closed',closed:date,note:''});sLog('Issues',`${name} (${date})`,'logged: '+what)}
{const _m=t191Made;t191Made=async function(name,t9){if(!stfIsStaff(name))return _m.apply(this,arguments);if(!t9)return;
  try{await st9Log(name,t9.mode==='rtw'?`T-191 return to work done: back ${t9.returned||''}, first day out ${t9.firstOut||''}`:`T-191 done: first day out ${t9.firstOut||''}`);render()}catch(e){toast('T-191 made, but not logged on Staff Attendance: '+e.message)}}}
/* the to-do opens the pop-up */
{const _g=tdGo;tdGo=function(g){if(g&&g[0]==='st191'){const [m,n,f]=String(g[1]).split('|');closeDim();st9Pop(m,n,f);return}return _g.apply(this,arguments)}}

/* ---------- PCF when someone is marked Gone or changes title ---------- */
function stfFormsAfter(was,now){if(!isAdmin()||!now||!now.name)return;const gone=was.status!=='Gone'&&now.status==='Gone',moved=!gone&&String(was.title||'')!==String(now.title||'')&&now.status!=='Gone';if(!gone&&!moved)return;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>${gone?'Termination PCF':'PCF for the title change'}: ${esc(now.name)}</h2>
    <p class="sub">${gone?esc(now.name)+' is an Estes employee, so a termination PCF goes in. Forms opens with the PCF picked, Termination set and today\'s date in.':`Title changed from ${esc(was.title||'blank')} to ${esc(now.title||'blank')}. If the pay or position changes with it, a PCF goes in.`}</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Not now</button><button class="btn red" data-stf="${gone?'term':'pcf'}" data-k="${esc(now.name)}">${gone?'Make the termination PCF':'Make the PCF'}</button></div></div></div>`)}

document.addEventListener('click',e=>{const b=e.target.closest('[data-stf]');if(!b)return;e.preventDefault();e.stopPropagation();const a=b.dataset.stf,k=b.dataset.k||'';
  if(!isAdmin())return;
  if(a==='forms'){closeDim();fmOpen({name:k});return}
  if(a==='term'){closeDim();const r=typeof stfOfName==='function'&&stfOfName(k),x=r&&typeof stfXtra==='function'?stfXtra(r):{};fmOpen({name:k,form:'pcf',term:{date:x.term?stfMd(isoOf(x.term)):todayStr(),reason:x.reason||'',kind:'pcf'}});return}
  if(a==='pcf'){closeDim();fmOpen({name:k,form:'pcf'});return}
  if(a==='wu'){const i=(ST.iss||[]).find(x=>String(x.row)===k);if(i)fmOpen({name:i.name,form:fmFormOf(i),issue:{date:i.date,what:i.what,type:i.type}});return}
  if(a==='t9make'){st9Make(b.dataset.m,k,b.dataset.f);return}
  if(a==='t9log'){const r=st9Run(k,b.dataset.f);b.disabled=true;st9Log(k,b.dataset.m==='rtw'?`T-191 return to work done: back ${r&&r.back?r.back.date:''}, out ${r?t191Span(r):''}`:`T-191 done: out ${r?t191Span(r):'from '+b.dataset.f}`).then(()=>{closeDim();toast('Logged on Staff Attendance');render();if(typeof tdRedraw==='function'&&document.getElementById('tdBox'))tdRedraw()}).catch(er=>{b.disabled=false;toast('Not saved: '+er.message)})}},true);
