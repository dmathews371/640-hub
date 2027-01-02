/* ===== Missed check-ins: decide whose fault it was (Dave, 12/21/2026) =====
   The count starts Mon 12/21/2026. Misses before that are history only (Check-in page), never on anyone's record.
   On the to-do each missed driver/day gets three choices, a reason is always required:
   - Driver's fault: pick a step (Note only, Coaching, Verbal, Written, Final). Saves on Driver Issues as type "Check-in", closed.
     Written and Final from a manager go to Dave / Erik to approve first, like other steps.
   - Our fault: pick the manager or admin responsible. Always goes to Dave / Erik to approve. On approval it is written to
     Staff Attendance › Issues (the private staff sheet, only Dave and Erik can open it). Managers never see it again.
   - It did happen: paper check-in, wrong day or name. Recorded with the reason.
   Each decision is a row on the "Check-in misses" tab: A id, B date, C driver, D fault (Driver / Ours / Did happen), E step, F reason,
   G responsible, H marked by, I marked at, J status (Done / Pending / Rejected), K approval id. A Rejected one comes back on the to-do. */
const CM={rows:null,busy:false,err:''};
const CM_FROM='12/21/2026',CM_STEPS=['Note only','Coaching','Verbal','Written','Final'];
async function cmLoad(){if(CM.busy)return;if(PREVIEW){CM.rows=CM.rows||[];return}CM.busy=true;
  try{const [v]=await batchGet(["'Check-in misses'!A2:K"]);CM.rows=(v||[]).map((r,i)=>({row:i+2,id:String(r[0]||''),date:String(r[1]||''),name:String(r[2]||''),fault:r[3]||'',step:r[4]||'',why:r[5]||'',who:r[6]||'',by:r[7]||'',at:r[8]||'',status:r[9]||'',ap:r[10]||''})).filter(x=>x.id);CM.err=''}
  catch(e){CM.err=String(e.message||e);CM.rows=CM.rows||[]}CM.busy=false}
const cmKey=(d,n)=>d+'|'+n;
function cmDone(date,name){return (CM.rows||[]).find(x=>x.date===date&&x.name===name&&x.status!=='Rejected')}
/* open misses that count: from 12/21/2026 on, not yet decided */
function cmOpen(days){if(!CI.rows||!R.hist||!CM.rows)return [];const from=pd(CM_FROM),out=[];
  for(let i=0;i<=(days||14);i++){const d=new Date();d.setDate(d.getDate()-i);if(d<from)break;const ds=fd(d);
    ciMissing(ds).forEach(x=>{if(!cmDone(ds,x.name))out.push({date:ds,name:x.name,p:x.p,routes:x.routes})})}
  return out}
function cmHist(name){const ci=S.issues.filter(x=>x.name===name&&x.type==='Check-in'),now=Date.now(),ago=d=>(now-(pd(d)||0))/864e5;
  return {d30:ci.filter(x=>ago(x.date)<=30).length,d90:ci.filter(x=>ago(x.date)<=90).length,last:ci.sort((a,b)=>pdn(b.date)-pdn(a.date))[0]}}
function cmStaff(){const s=new Set(((S.lists&&S.lists.managers)||[]).filter(Boolean));if(typeof taPeople==='function')taPeople().forEach(p=>{if(!/@/.test(p.n))s.add(p.n)});return [...s].sort()}
function cmForm(date,name){const h=cmHist(name),p=person(name),o=cmOpen().find(x=>x.date===date&&x.name===name),adm=isAdmin();
  CM.f={date,name,fault:'',step:'Note only',who:'',why:''};
  openDim(`<div class="dim pop" data-cmbg="1"><div class="drawer"><h2>Missed check-in</h2>
  <p class="sub" style="margin-bottom:4px"><b>${esc(name)}</b>${p?' · '+esc(p.group):''} · ${esc(date)}${o&&o.routes&&o.routes.length?' · ran '+esc(o.routes.map(r=>r.label).join(' + ')):''}</p>
  <p class="sub">Check-in misses on file: <b>${h.d30}</b> in 30 days, <b>${h.d90}</b> in 90 days${h.last?' · last '+esc(h.last.date)+(h.last.action?' ('+esc(h.last.action)+')':''):''}</p>
  <fieldset class="cm-f"><legend>Whose fault was it?</legend>
    <label class="cm-o"><input type="radio" name="cmF" value="Driver" data-cm="fault"> <span><b>Driver's fault</b><br><span class="sub">Skipped it, left without seeing anyone. Goes on his record.</span></span></label>
    <label class="cm-o"><input type="radio" name="cmF" value="Ours" data-cm="fault"> <span><b>Our fault (manager or admin)</b><br><span class="sub">Nobody at the window, not entered. Nothing on the driver. ${adm?'Saves to Staff Attendance.':'Goes to Dave or Erik to approve.'}</span></span></label>
    <label class="cm-o"><input type="radio" name="cmF" value="Did happen" data-cm="fault"> <span><b>It did happen</b><br><span class="sub">Checked in on paper, or entered under the wrong day or name.</span></span></label></fieldset>
  <div id="cmMore"></div>
  <label class="full" style="display:block;margin-top:12px">Reason (required)<textarea class="in" rows="2" data-cm="why" style="width:100%;box-sizing:border-box" placeholder="What happened"></textarea></label>
  <div class="err" id="cmErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-cm="save">Save</button></div></div></div>`)}
function cmMore(){const f=CM.f,el=document.getElementById('cmMore');if(!el)return;const adm=isAdmin();
  el.innerHTML=f.fault==='Driver'?`<label style="display:block;margin-top:10px">Step<select class="in" data-cm="step">${CM_STEPS.map(s=>`<option ${s===f.step?'selected':''}>${s}</option>`).join('')}</select></label>${adm?'':'<p class="sub" style="margin:4px 0 0">Written and Final go to Dave or Erik to approve first.</p>'}`
   :f.fault==='Ours'?`<label style="display:block;margin-top:10px">Who was responsible<input class="in" list="cmWho" data-cm="who" value="${esc(f.who)}" placeholder="Manager or admin"><datalist id="cmWho">${cmStaff().map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>`:''}
async function cmRec(f,fault,step,status,ap){const id='M-'+Date.now().toString(36),at=new Date().toLocaleString('en-US');
  const x={id,date:f.date,name:f.name,fault,step:step||'',why:f.why,who:fault==='Ours'?f.who:'',by:me,at,status,ap:ap||''};
  x.row=PREVIEW?((CM.rows||[]).length+2):await appendRows("'Check-in misses'!A:K",[[id,"'"+f.date,typeof ciFlip==='function'&&!person(f.name)?ciFlip(f.name):f.name,fault,x.step,f.why,x.who,me,at,status,x.ap]]);
  (CM.rows=CM.rows||[]).push(x);return x}
async function cmIssue(t,by){const r=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[["'"+t.date,t.name]]);
  const what='Missed check-in: '+t.why,act=t.step==='Note only'?'':t.step;
  if(!PREVIEW)await write([{range:`'Driver Issues'!D${r}:I${r}`,values:[['Check-in',what,act,by,'Closed',t.date]]},{range:`'Driver Issues'!K${r}:L${r}`,values:[[t.step==='Note only'?'Record only':'',"check-in"]]}]);
  S.issues.push({row:r,date:t.date,name:t.name,type:'Check-in',what,action:act,mgr:by,open:'Closed',closed:t.date,note:'',reason:'check-in',signed:''});return r}
async function cmStaffIssue(t,okBy){const what=`Missed check-in for ${t.name} on ${t.date}: ${t.why}`,note=`Marked by ${whoName(t.by)||t.by}, approved by ${whoName(okBy)||okBy}`;
  if(!PREVIEW)await sAppend('Issues!A:I',[["'"+todayStr(),t.who,'Compliance',what,'',okBy,'Closed',"'"+todayStr(),note]]);
  if(typeof ST!=='undefined'&&ST.loaded)ST.iss.push({row:0,date:todayStr(),name:t.who,type:'Compliance',what,action:'',by:okBy,mgr:'',open:'Closed',closed:todayStr(),note});
  if(typeof sLog==='function')sLog('Issues',t.who,'Missed check-in ('+t.name+' '+t.date+')')}
async function cmSetStatus(apId,status){const x=(CM.rows||[]).find(y=>y.ap===apId);if(!x)return;x.status=status;if(!PREVIEW)await write([{range:`'Check-in misses'!J${x.row}`,values:[[status]]}],{log:false})}
async function cmSave(){const f=CM.f,err=document.getElementById('cmErr');f.why=String(f.why||'').trim();
  if(!f.fault)return err.textContent='Pick whose fault it was.';if(!f.why)return err.textContent='Give the reason.';
  if(f.fault==='Ours'&&!String(f.who||'').trim())return err.textContent='Pick who was responsible.';
  if(cmDone(f.date,f.name))return err.textContent='Someone already decided this one. Reload the to-do.';
  const adm=isAdmin(),nm=whoName(me)||String(me).split('@')[0];
  try{if(f.fault==='Driver'){if(!adm&&/^(Written|Final)$/.test(f.step)){const a=await askAppr('cistep',f.date+'|'+f.name,{},{name:f.name,date:f.date,step:f.step,why:f.why,mgr:nm});await cmRec(f,'Driver',f.step,'Pending',a.id);toast('Sent to Dave and Erik to approve')}
      else{await cmIssue({...f,by:me},nm);await cmRec(f,'Driver',f.step,'Done');logAdd([['Check-ins',f.name+' ('+f.date+')','Missed check-in: driver\'s fault','',f.step+' · '+f.why]]);toast('Saved on '+f.name+"'s record")}}
    else if(f.fault==='Ours'){if(adm){const x=await cmRec(f,'Ours','','Done');await cmStaffIssue({...f,by:me},me);toast('Saved to Staff Attendance')}
      else{const a=await askAppr('ciours',f.date+'|'+f.name,{},{name:f.name,date:f.date,who:f.who,why:f.why,by:me});await cmRec(f,'Ours','','Pending',a.id);toast('Recorded. Thanks.')}}
    else{await cmRec(f,'Did happen','','Done');logAdd([['Check-ins',f.name+' ('+f.date+')','Missed check-in: it did happen','',f.why]]);toast('Recorded')}
    closeDim();render()}catch(e){err.textContent='Not saved: '+e.message}}
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.cm||!CM.f)return;const k=t.dataset.cm;if(k==='fault'){CM.f.fault=t.value;cmMore()}else if(k==='step')CM.f.step=t.value},true);
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.cm||!CM.f)return;const k=t.dataset.cm;if(k==='why'||k==='who')CM.f[k]=t.value},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-cm="save"]');if(!b)return;e.stopPropagation();if(b.disabled)return;b.disabled=true;cmSave().finally(()=>{b.disabled=false})},true);
/* approvals: what Dave / Erik see, and what approving does */
function cmApprText(x){const t=x.to||{};if(x.type==='cistep')return `Missed check-in, driver's fault: <b>${esc(t.name)}</b> · ${esc(t.date)} · step <b>${esc(t.step)}</b> by ${esc(t.mgr)}<br><span class="sub" style="margin:0">${esc(t.why)}</span>`;
  return `Missed check-in, our fault: <b>${esc(t.who)}</b> responsible · driver ${esc(t.name)} · ${esc(t.date)} · marked by ${esc(whoName(t.by)||t.by)}<br><span class="sub" style="margin:0">${esc(t.why)}</span>`}
async function cmApprove(x){const t=x.to||{};if(x.type==='cistep')await cmIssue({...t},t.mgr);else await cmStaffIssue(t,me)}
