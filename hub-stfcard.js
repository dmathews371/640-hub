/* ===== Staff card in the same layout as the driver card (Dave 12/27) =====
   One card for a manager, clerk or admin. Opens from Settings > People & access and from the Staff page.
   It holds what used to be split in two: sign-in and pages (Settings) and schedule, phone and employee ID (Staff page). */
STF.sec='job';
const STF_SECS=[['job','Job'],['sched','Schedule'],['contact','Contact and ID'],['coc','Chain of command'],['access','Sign-in and pages'],['outside','Outside systems'],['leave','Leave'],['notes','Notes']];
/* schedule fields live on the same Staff row; read them with the directory (Dave and Erik only) */
{const _l=stfLoad;stfLoad=async function(force){const r=await _l.apply(this,arguments);try{if(!PREVIEW&&STF.rows&&!STF.fallback&&typeof isAdmin==='function'&&isAdmin()&&STF.rows.some(x=>!('extra' in x))){
  const {data,error}=await DBC.from('staff').select('id,location,start_time,days_off,start_date,notes,employee_no,phone,extra').is('removed_at',null);
  if(!error&&data){const M={};data.forEach(d=>M[d.id]=d);STF.rows.forEach(x=>{const d=M[x.id];if(d)Object.assign(x,{location:d.location,start_time:d.start_time,days_off:d.days_off,start_date:d.start_date,notes:d.notes,employee_no:d.employee_no,phone:d.phone,extra:d.extra||{}})})}}}catch(e){console.warn('staff details',e)}
  /* 12/27: someone not tracked on Staff Attendance (Chana, Dave, Erik) comes off it even if the Staff page loaded first */
  try{if(typeof ST!=='undefined'&&ST.loaded&&STF.rows&&!STF.fallback)ST.staff=ST.staff.filter(p=>(stfOfName(p.name)||{}).staffAtt!==false)}catch(e){}
  return r}}
function stfX(r){const n=r&&r.name?mgK(r.name):'',s=typeof ST!=='undefined'&&ST.staff?ST.staff.find(p=>mgK(p.name)===n):null;
  const pick=(a,b)=>a!=null&&a!==''?a:(b||'');
  return {loc:pick(r&&r.location,s&&s.loc),start:pick(r&&r.start_time,s&&s.start),off:pick(r&&r.days_off,s&&s.off),since:pick(r&&r.start_date,s&&s.since?isoOf(s.since):''),
    notes:pick(r&&r.notes,s&&s.notes),empNo:pick(r&&r.employee_no,s&&s.empNo),phone:pick(r&&r.phone,s&&s.phone),
    ...stfXtra(r)}}
/* 12/27: the same details drivers have, kept on the staff row (extra): leaving, personal contact, emergency contact, leave */
const STF_XK=['term','reason','rehire','pphone','pemail','ec','ecPhone','lvType','lvFrom','lvTo','lvBack'];
/* saved under the same names as the columns on the 640 – Staff backup sheet, so the 5-minute backup copies them as they are */
const STF_XN={term:'Term date',reason:'Term reason',rehire:'OK to rehire',pphone:'Personal phone',pemail:'Personal email',ec:'Emergency contact',ecPhone:'Emergency phone',lvType:'Leave type',lvFrom:'Leave from',lvTo:'Leave expected back',lvBack:'Leave back on'};
const STF_XD=new Set(['term','lvFrom','lvTo','lvBack']);
function stfXtra(r){const e=(r&&r.extra)||{},o={};STF_XK.forEach(k=>{let v=e[STF_XN[k]]!=null?e[STF_XN[k]]:e[k];v=v==null?'':v;o[k]=STF_XD.has(k)&&v?(isoOf(v)||v):v});o.rehire=o.rehire===true||o.rehire==='TRUE'||o.rehire==='yes';o.xOk=!!(r&&'extra' in r)||!r;return o}
/* what goes on the row next to the directory fields */
function stfExtraRec(E){const x=E.x||{};return {location:x.loc||null,start_time:x.start||null,days_off:x.off||null,start_date:x.since||null,notes:x.notes||null,employee_no:String(x.empNo||'').replace(/\D/g,'')||null,phone:x.phone||null,...(x.xOk?{extra:(()=>{const r=(STF.rows||[]).find(y=>y.id===E.id),o={...((r&&r.extra)||{})};STF_XK.forEach(k=>{delete o[k];let v=k==='rehire'?!!x[k]:String(x[k]||'').trim();if(v&&STF_XD.has(k))v=stfMd(isoOf(v))||v;if(v===''||v===false)delete o[STF_XN[k]];else o[STF_XN[k]]=v});return o})()}:{})}}
{const _g=stfGrab;stfGrab=function(){_g.apply(this,arguments);const E=STF.ed;if(!E)return;const g=id=>document.getElementById(id);E.x=E.x||{};
  if(g('stfLoc'))E.x.loc=g('stfLoc').value;if(g('stfStart'))E.x.start=g('stfStart').value.trim();if(g('stfSince'))E.x.since=g('stfSince').value;if(g('stfEmp'))E.x.empNo=g('stfEmp').value.trim();if(g('stfPhone'))E.x.phone=g('stfPhone').value.trim();if(g('stfNotes'))E.x.notes=g('stfNotes').value;
  document.querySelectorAll('[data-stfx]').forEach(el=>{E.x[el.dataset.stfx]=el.type==='checkbox'?el.checked:el.value});
  const days=document.querySelectorAll('[data-stfday]');if(days.length)E.x.off=[...days].filter(c=>c.checked).map(c=>c.dataset.stfday).join(', ');
  const st=document.querySelector('input[name=stfSt]:checked');if(st)E.status=st.value}}
function stfFlags(r,E){const f=[],t=stfIso();if(!r)return f;
  if(r.status!=='Gone'&&r.status!=='Open'){if(!(r.emails||[]).length)f.push({b:1,t:'No sign-in Gmail, so they can\'t use the hub'});if(!r.work)f.push({t:'No work email (Estes)'});if(!E.x.empNo)f.push({t:'No employee ID (needed for PCFs and T-191s)'});if(!r.full&&!r.boss)f.push({t:'Not on the chain of command yet (Reports to is blank)'})}
  if(r.status!=='Gone'&&r.accessUntil)f.push({b:r.accessUntil<t,t:r.accessUntil<t?'Access ended '+stfMd(r.accessUntil):'Access ends '+stfMd(r.accessUntil)});
  if(r.approverUntil&&r.approverUntil>=t)f.push({t:'Approving for you and Erik until '+stfMd(r.approverUntil)});
  if(r.status==='Gone'){const left=STF_OUT.filter(([k])=>r.outside&&r.outside[k]===true).map(x=>x[1]);if(left.length)f.push({b:1,t:'Still on: '+left.join(', ')})}
  return f}
function stfPanel(){const isNew=STF.sel==='__new',r=isNew?null:(STF.rows||[]).find(x=>x.id===STF.sel);if(!isNew&&!r)return '';
  if(!STF.ed||STF.ed.id!==STF.sel){STF.ed={id:STF.sel,name:r?r.name:'',role:r?r.role||'Clerk':'Clerk',title:r?r.title||'':'',status:r?r.status||'Active':'Active',groups:new Set(r?r.groups||[]:[]),
    emails:(r?r.emails||[]:[]).join('\n'),work:r?r.work||'':'',pages:new Set(r?(r.pages||[]).filter(k=>!['mgr','asg'].includes(k)):['checkin']),view:new Set(r?r.view||[]:[]),assign:r?!!r.assign:false,att:r?r.staffAtt!==false:true,
    approver:r&&r.approverUntil||'',until:r&&r.accessUntil||'',own:r&&r.ownOnly!=null?(r.ownOnly?'yes':'no'):'',outside:{...(r&&r.outside||{})},hand:'',handGroups:true,
    boss:r?r.boss||'':(STF.preBoss||''),jobs:new Set(r?r.jobs||[]:[]),seat:!!(r&&r.status==='Open'),seatName:r&&r.status==='Open'?r.name:'',leaveSeat:true,giveSeat:'',x:stfX(r)};
    if(STF.preBoss&&isNew)STF.preBoss=''}
  if(STF.secFor!==STF.sel){STF.sec=STF.secTo||'job';STF.secTo='';STF.secFor=STF.sel}
  const E=STF.ed,full=E.role==='Full access',mgr=E.role==='Manager',t=stfIso(),leaving=r&&r.status!=='Gone'&&r.status!=='Open'&&E.status==='Gone',X=E.x||(E.x={});
  const sec=STF_SECS.some(s=>s[0]===STF.sec)?STF.sec:'job';
  const cb=(k,l,on,dis)=>`<label class="axcb"><input type="checkbox" data-stfpg="${k}" ${on?'checked':''} ${dis?'disabled':''}> ${esc(l)}</label>`;
  const pg=k=>`<div style="display:flex;align-items:center;gap:10px">${cb(k,pgLabel(k),E.pages.has(k))}<label class="sm" style="margin-left:auto;white-space:nowrap;${E.pages.has(k)?'':'opacity:.4'}"><input type="checkbox" data-stfvw="${k}" ${E.view.has(k)?'checked':''} ${E.pages.has(k)?'':'disabled'}> view only</label></div>`;
  const W=leaving?stfWork(r):null,hasWork=W&&(W.tasks.length||W.issues.length||W.exc||W.groups.length);
  const sheet=r?stfSheetOf(r):null,live=typeof DB_LIVE!=='undefined'&&DB_LIVE,upName=((typeof cocUp==='function'&&r&&cocUp(r))||{}).name||'the person above';
  const boss=(STF.rows||[]).find(x=>x.id===E.boss),roleLab=(STF_ROLES.find(x=>x[0]===E.role)||[])[1]||E.role;
  const pill=(s,c)=>s?`<span class="pfpill ${c||''}">${esc(s)}</span>`:'';
  const offs=String(X.off||'').split(/[,;\s]+/).map(x=>x.slice(0,3).toLowerCase()),starts=(S.lists&&S.lists.start)||[],locs=[...new Set([...groupsAll(),'Office',...(X.loc?[X.loc]:[])])];
  const flags=stfFlags(r,E),W2=r?stfWork(r):null,kids=r?stfKids(r):[];
  const F=(lab,inner,full_)=>`<label${full_?' class="full"':''}>${lab}${inner}</label>`;
  const nav=STF_SECS.map(([k,l])=>{const n=k==='contact'?[!E.work&&r,!X.empNo&&r].filter(Boolean).length:k==='coc'?(!full&&!E.boss&&r?1:0):k==='job'&&leaving?'•':k==='leave'&&(E.status==='On leave'||(r&&stfOnLeave(r.name,todayStr())))?'•':'';return `<button type="button" data-pfs="${k}" data-stfsec="${k}" class="${k===sec?'on':''}"><span>${l}</span><span class="pfn">${n||''}</span></button>`}).join('');
  return `<div class="stfdim" data-stfbg><div class="pfile stfile pfs-${sec}" role="dialog" aria-label="${esc(E.name||'Add a person')}">
  <div class="pfhead"><div style="min-width:0"><div class="sub" style="margin:0">${isNew?'New staff record':esc(roleLab)}${X.empNo?' · Employee # '+esc(X.empNo):''}</div>
    <h2>${isNew?'Add a person':E.seat?'Open seat':esc(E.name)}</h2>
    <div class="pfpills">${r?pill(r.status==='Open'?'Open seat':r.status,r.status==='Gone'?'bad':r.status==='Open'?'gold':'ok'):''}${pill(E.title)}${(E.role==='Manager'?[...E.groups]:[]).map(g=>pill(g)).join('')}${boss?pill('Reports to '+(boss.status==='Open'?'open seat':boss.name)):''}${X.start?pill(X.start):''}${X.off?pill('Off '+X.off):''}</div></div>
    <div class="pfact">${!isNew&&r&&r.status!=='Open'?`<button type="button" class="btn ghost" data-stf="forms" data-k="${esc(r.name)}">Forms</button>`:''}<button type="button" class="btn ghost" data-stfsel="">Cancel</button><button type="button" class="btn red" data-stfdo="save" ${STF.saving?'disabled':''}>${STF.saving?'Saving…':isNew?'Add':'Save changes'}</button></div></div>
  <div class="err" style="${STF.msg&&!/^Not/.test(STF.msg)?'color:var(--ink)':''}">${esc(STF.msg||'')}</div>
  <div class="pfbody">
    <nav class="pfnav" aria-label="Sections">${nav}</nav>
    <div class="pfmain">
      <section data-pfsec="job"><h3>Job</h3>
        ${E.seat?`<div class="note" style="margin:0 0 10px;border-left:5px solid var(--gold)"><b>Open seat.</b> Its lines go to ${esc(upName)} until it's filled. Type the new person's name and sign-in to fill it, or give it to someone already here.</div>`:''}
        <div class="form">
          ${F(E.seat?'Who fills this seat (new person)':'Name',`<input class="in" id="stfName" value="${esc(E.seat&&E.name===E.seatName?'':E.name)}" placeholder="First Last">`,1)}
          ${F('Title',`<input class="in" id="stfTitle" value="${esc(E.title)}" placeholder="Driver Supervisor">`)}
          ${F('Location',`<select class="in" id="stfLoc"><option value=""></option>${locs.map(l=>`<option ${l===X.loc?'selected':''}>${esc(l)}</option>`).join('')}</select>`)}
          ${F('Start date',`<input class="in" type="date" id="stfSince" value="${esc(X.since?isoOf(X.since)||X.since:'')}">`)}</div>
        <h3>Role</h3><div>${STF_ROLES.map(([k,l])=>`<label class="axcb"><input type="radio" name="stfRole" value="${k}" ${E.role===k?'checked':''}> ${esc(l)}</label>`).join('')}
          ${E.role==='Clerk'&&!isNew?`<button type="button" class="btn ghost sm" data-stfdo="mkmgr" style="margin-top:4px">Make manager</button>`:''}
          <p class="sub" style="margin:4px 0 0">Only managers (and you and Erik) can be picked as a driver's manager on a Driver Issue or write-up step. Settings, Policies, Staff and the full To-do are Full access only.</p></div>
        ${mgr?`<h3>Manages</h3><div>${stfGroupsAll().map(g=>`<label class="axcb"><input type="checkbox" data-stfgrp="${esc(g)}" ${E.groups.has(g)?'checked':''}> ${esc(g)}</label>`).join('')}<p class="sub" style="margin:2px 0 0">Their drivers, to-do lines and scorecard list come from these groups. A driver who reports to someone else is set under Managers › Exceptions.</p></div>`:''}
        ${E.seat?`<h3>This seat</h3><label class="sub" for="stfGive">Give it to someone already here (they take its spot and everyone under it)</label><select class="in" id="stfGive" style="width:100%;max-width:420px"><option value="">Pick someone…</option>${stfActive().filter(x=>!x.full).map(x=>`<option value="${esc(x.id)}" ${E.giveSeat===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>
          <div class="axbar" style="margin:6px 0 0;gap:6px"><button type="button" class="btn ghost sm" data-stfdo="giveseat">Give the seat</button><button type="button" class="btn ghost sm" data-stfdo="rmseat">Remove the seat</button></div><p class="sub" style="margin:2px 0 0">Removing it moves anyone under it up to ${esc(upName)}.</p>`
        :`<h3>Status</h3><div>${['Active','On leave','Gone'].map(s=>`<label class="axcb"><input type="radio" name="stfSt" value="${s}" ${(E.status==='Open'?'Active':E.status)===s?'checked':''}> ${s==='Gone'?'Gone (left the company)':s}</label>`).join('')}</div>`}
        ${leaving?`<div class="note" style="margin-top:10px;border-left:5px solid var(--red)"><b>Before they go</b>${hasWork?`<div class="sm" style="margin:4px 0">Still on them: ${esc([W.tasks.length?W.tasks.length+' open task'+(W.tasks.length>1?'s':''):'',W.issues.length?W.issues.length+' open Driver Issue'+(W.issues.length>1?'s':''):'',W.exc?W.exc+' driver exception'+(W.exc>1?'s':''):'',W.groups.length?'groups '+W.groups.join(', '):''].filter(Boolean).join(' · '))}</div>
          <label class="sub" for="stfHand">Hand it all to</label><select class="in" id="stfHand" style="width:100%;max-width:420px"><option value="">Pick someone…</option>${stfManagers().filter(n=>mgK(n)!==mgK(r.name)).map(n=>`<option ${E.hand===n?'selected':''}>${esc(n)}</option>`).join('')}</select>
          ${W.groups.length?`<label class="axcb"><input type="checkbox" id="stfHandG" ${E.handGroups?'checked':''}> Also give them ${esc(W.groups.join(', '))} (if they're a manager)</label>`:''}`:'<div class="sm" style="margin:4px 0">No open tasks, Driver Issues, exceptions or groups on them.</div>'}
          ${typeof cocRows==='function'?`<label class="axcb" style="margin-top:4px"><input type="checkbox" id="stfSeat" ${E.leaveSeat?'checked':''}> Leave an open seat on the chain of command${kids.length?' ('+esc(kids.map(x=>x.name.split(' ')[0]).join(', '))+' stay under it)':''}</label><div class="sm" style="margin:0 0 4px">Unticked: ${kids.length?'the people under them move up to ':'nothing moves; their spot just goes. Lines go to '}${esc(upName)}.</div>`:''}
          <div class="sm">Their sign-ins stop${live?' and they come off the Google Sheet':' (on the real hub they also come off the Google Sheet)'}. Anything ticked under Outside systems goes on your To-do. After you save, the hub offers the termination PCF.</div></div>`:''}
        ${E.seat?'':stfLeaving(X)}
        ${r&&r.status==='Gone'&&r.handedTo?`<p class="sub" style="margin:8px 0 0">Their work went to ${esc(r.handedTo)}.</p>`:''}</section>
      <section data-pfsec="sched"><h3>Schedule</h3><div class="form">
          ${F('Start time',`<input class="in" id="stfStart" list="stfStarts" value="${esc(X.start||'')}" placeholder="4:30 AM"><datalist id="stfStarts">${starts.map(s=>`<option>${esc(s)}</option>`).join('')}</datalist>`)}
          ${F('Days off',`<span style="display:flex;gap:10px;flex-wrap:wrap;font-weight:400">${ST_DAYS.map(d=>`<label class="cb"><input type="checkbox" data-stfday="${d}" ${offs.includes(d.toLowerCase())?'checked':''}> ${d}</label>`).join('')}</span>`,1)}</div>
        <h3>Staff Attendance</h3><label class="axcb"><input type="checkbox" id="stfAtt" ${E.att?'checked':''}> Track their attendance on Staff Attendance</label>
        <p class="sub" style="margin:4px 0 0">Days off decide which days they're expected, for Staff Attendance, the T-191 count and who covers their lines on the chain of command.</p></section>
      <section data-pfsec="contact"><h3>Contact and ID</h3><div class="form">
          ${F('Work email (Estes)',`<input class="in" id="stfWork" value="${esc(E.work)}" placeholder="First.Last@estes-express.com">`)}
          ${F('Work phone',`<input class="in" id="stfPhone" value="${esc(X.phone||'')}" inputmode="tel">`)}
          ${F('Employee ID',`<input class="in" id="stfEmp" value="${esc(X.empNo||'')}" inputmode="numeric" placeholder="For PCFs, T-191s, write-ups">`)}</div>
        ${stfContactMore(X)}
        <p class="sub" style="margin:6px 0 0">The work email is where the weekly scorecard and manager emails go. The employee ID fills the Estes forms.</p></section>
      <section data-pfsec="coc"><h3>Chain of command</h3>${stfCocBox(E,r,isNew)}</section>
      <section data-pfsec="access"><h3>Sign-in</h3>
        <label class="axlab" for="stfEmails" style="margin-top:0">Sign-in Gmail${full?'s':'(s)'}</label><textarea class="in" id="stfEmails" rows="2" style="width:100%;max-width:520px" placeholder="name@gmail.com, one per line">${esc(E.emails)}</textarea>
        <p class="sub" style="margin:2px 0 0">Each one can sign in to the hub as this person. Take one off and it loses access (and comes off the Google Sheet).</p>
        ${sheet?`<p class="sub" style="margin:2px 0 0">On the Google Sheet: ${sheet.length?esc(sheet.map(x=>x.emailAddress+' ('+(x.role==='writer'?'can edit':x.role)+')').join(', ')):'no'}</p>`:''}
        <h3 style="margin-top:20px">Pages</h3>
        ${full?`<p class="sub" style="margin:0 0 4px">Full access sees every page. THD FDC Call is the one page that's optional.</p>${cb('thd','THD FDC Call',E.pages.has('thd'))}`:`<p class="sub" style="margin:0 0 4px">"View only" lets them see the page without changing anything on it.</p><div class="stfpages">${ACC_GROUPS.map(([g,ks])=>`<div><div class="axgh">${esc(g)}</div>${ks.map(pg).join('')}</div>`).join('')}</div>
        <h3 style="margin-top:20px">Extras</h3>${cb('mail','Email button in the top bar',E.pages.has('mail'))}<label class="axcb"><input type="checkbox" id="stfAsg" ${E.assign?'checked':''}> Can assign tasks to others</label>
        <label class="axlab" for="stfOwn">Drivers › Scorecards</label><select class="in" id="stfOwn" style="width:100%;max-width:420px"><option value="" ${E.own===''?'selected':''}>Same as everyone (Managers tab: ${String((S.cfg&&S.cfg['scorecards own drivers only'])||'')==='yes'?'own drivers only':'every driver'})</option><option value="no" ${E.own==='no'?'selected':''}>Every driver</option><option value="yes" ${E.own==='yes'?'selected':''}>Only their own drivers</option></select>`}
        <h3 style="margin-top:20px">Dates</h3><div class="form">
          ${full?'':F('Approve for you and Erik until',`<input class="in" type="date" id="stfAppr" value="${esc(E.approver)}" min="${t}"><span class="sm" style="font-weight:400">For when you're both out. Closed-day changes, excuses, step changes, Later requests, hires not coming. Never their own.</span>`)}
          ${F('Access ends',`<input class="in" type="date" id="stfUntil" value="${esc(E.until)}"><span class="sm" style="font-weight:400">Sign-in stops after this day. You get a to-do line 3 days before.</span>`)}</div></section>
      <section data-pfsec="outside"><h3>Also has access to (outside the hub)</h3>
        ${STF_OUT.filter(([k])=>k!=='sheet').map(([k,l])=>`<label class="axcb"><input type="checkbox" data-stfout="${k}" ${E.outside[k]?'checked':''}> ${esc(l)}</label>`).join('')}
        ${E.outside.sheet?`<label class="axcb"><input type="checkbox" data-stfout="sheet" checked> ${esc(STF_OUT[0][1])} (still shared)</label>${live&&r?`<button type="button" class="btn ghost sm" data-stfdo="unshare">Try again: take them off the Sheet</button>`:''}`:''}
        <p class="sub" style="margin:6px 0 0">Tick what they were given. When they leave, anything still ticked stays on your To-do until you take it away and untick it.</p></section>
      <section data-pfsec="leave">${stfLeaveSec(E,r)}</section>
      <section data-pfsec="notes"><h3>Notes</h3><textarea class="in" id="stfNotes" rows="6" style="width:100%">${esc(X.notes||'')}</textarea></section>
    </div>
    <aside class="pfrail">
      <div class="pfbox ${flags.some(x=>x.b)?'bad':''}"><h4>Needs attention</h4>${flags.length?`<ul>${flags.map(x=>`<li${x.b?' class="b"':''}>${esc(x.t)}</li>`).join('')}</ul>`:`<p class="sub" style="margin:0">${r?'Nothing right now.':'Save to see checks.'}</p>`}</div>
      ${r&&r.status!=='Open'?`<div class="pfbox"><h4>On them now</h4><div class="pfstat"><div><b>${W2.tasks.length}</b>open tasks</div><div><b>${W2.issues.length}</b>Driver Issues</div><div><b>${kids.length}</b>report to them</div><div><b>${W2.exc}</b>exceptions</div></div></div>`:''}
      ${stfRailMore(r)}
      <div class="pfbox"><h4>They'll see</h4><p class="sm" style="margin:0">${esc(stfGets(E).join(', ')||'nothing yet')}.</p></div>
      <p class="sub" style="margin:0">Changes save when you click Save changes. Everyone sees them the next time their hub reloads.</p>
    </aside></div></div></div>`}
/* the card floats over whatever page is open (Settings or Staff), like the driver card */
function stfPopDraw(){let box=document.getElementById('stfPop');if(!box){box=document.createElement('div');box.id='stfPop';document.body.prepend(box)}
  const on=STF.sel&&typeof isAdmin==='function'&&isAdmin()&&STF.rows;const keep=on&&box.querySelector('.pfmain')?box.querySelector('.pfmain').scrollTop:0;
  box.innerHTML=on?stfPanel():'';document.body.classList.toggle('stfopen',!!(on&&box.innerHTML));if(keep){const m=box.querySelector('.pfmain');if(m)m.scrollTop=keep}}
{const _r=render;render=function(){const out=_r.apply(this,arguments);try{stfPopDraw()}catch(e){console.warn('staff card',e)}return out}}
/* keep the open section on redraws; a click on the dark edge closes the card (like the driver card) */
document.addEventListener('click',e=>{const s=e.target.closest('[data-stfsec]');if(s){STF.sec=s.dataset.stfsec;return}
  const bg=e.target.closest('[data-stfbg]');if(bg&&e.target===bg){STF.sel='';STF.ed=null;STF.msg='';render()}},true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&STF.sel&&!document.querySelector('.dim')){STF.sel='';STF.ed=null;STF.msg='';render()}},true);
/* Staff page: "Edit details" and "Add a person" open this same card */
{const _sf=stPersonForm;stPersonForm=function(p){if(!(typeof isAdmin==='function'&&isAdmin())||!STF.rows||STF.fallback)return _sf.apply(this,arguments);
  if(!p||!p.name){STF.sel='__new';STF.ed=null;STF.msg='';render();return}
  const r=stfOfName(p.name);if(!r)return _sf.apply(this,arguments);STF.sel=r.id;STF.ed=null;STF.msg='';render()}}
/* after a save the Staff page reloads its copy of the rows */
function stfSaved(msg){STF.sel='';STF.secFor='';STF.ed=null;STF.msg='';if(typeof ST!=='undefined'){ST.loaded=false}if(typeof toast==='function')toast(msg);render()}

/* ---------- 12/27: leave, leaving, contact (same as the driver card) ---------- */
const STF_LVT=['FMLA','Medical','Personal','Military','Other'];
/* on leave that day: from the first day until they're back (or the expected date if they're Active again) */
const stfD=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?new Date(+m[1],m[2]-1,+m[3]):pd(s)};
function stfOnLeave(name,date){const r=typeof stfOfName==='function'&&stfOfName(name);if(!r)return false;const x=stfXtra(r),d=stfD(date),f=x.lvFrom&&stfD(x.lvFrom);if(!d||!f||d<f)return false;
  if(x.lvBack){const b=stfD(x.lvBack);return !!b&&d<b}if(r.status==='On leave')return true;const t=x.lvTo&&stfD(x.lvTo);return !!t&&d<t}
const stfIn=(k,v,t,ph)=>`<input class="in" data-stfx="${k}" type="${t||'text'}" value="${esc(t==='date'?(isoOf(v)||''):v||'')}"${ph?` placeholder="${esc(ph)}"`:''}>`;
function stfLeaving(X){const R=[...new Set([...((S.lists&&S.lists.reason)||[]),...(X.reason?[X.reason]:[])])];
  return `<h3>Leaving</h3><div class="form"><label>Term date${stfIn('term',X.term,'date')}</label><label>Term reason<select class="in" data-stfx="reason"><option value=""></option>${R.map(o=>`<option ${o===X.reason?'selected':''}>${esc(o)}</option>`).join('')}</select></label>
    <label class="cb" style="align-self:end"><input type="checkbox" data-stfx="rehire" ${X.rehire?'checked':''}> OK to rehire</label></div>`}
function stfContactMore(X){return `<h3>Personal</h3><div class="form"><label>Personal phone${stfIn('pphone',X.pphone,'text')}</label><label>Personal email${stfIn('pemail',X.pemail,'email')}</label></div>
  <h3>Emergency contact</h3><div class="form"><label>Name${stfIn('ec',X.ec)}</label><label>Phone${stfIn('ecPhone',X.ecPhone)}</label></div>`}
function stfLeaveSec(E,r){const X=E.x||{},n=r?r.name:'',runs=n&&typeof st9Runs==='function'&&typeof ST!=='undefined'&&ST.loaded?st9Runs(n).slice(-3).reverse():[];
  const logged=n&&typeof ST!=='undefined'?(ST.iss||[]).filter(i=>i.name===n&&/t-?\s?191/i.test(i.what+' '+(i.action||''))).slice(-4).reverse():[];
  return `<h3>Leave</h3><div class="form"><label>Type<select class="in" data-stfx="lvType"><option value=""></option>${STF_LVT.map(o=>`<option ${o===X.lvType?'selected':''}>${o}</option>`).join('')}</select></label>
    <label>First day out${stfIn('lvFrom',X.lvFrom,'date')}</label><label>Expected back${stfIn('lvTo',X.lvTo,'date')}</label><label>Back on${stfIn('lvBack',X.lvBack,'date')}</label></div>
  <p class="sub" style="margin:6px 0 0">From the first day out until they're back, Staff Attendance treats them as off (no "not coded"), and their to-do lines go to the person above them. Set Status to On leave on the Job section.</p>
  <h3>T-191s</h3>${logged.length?`<ul style="margin:0;padding-left:18px">${logged.map(i=>`<li>${esc(i.date)}: ${esc(i.what)}</li>`).join('')}</ul>`:'<p class="sub" style="margin:0">None logged.</p>'}
  ${runs.length?`<p class="sub" style="margin:8px 0 4px">Out 3+ scheduled days in a row on Staff Attendance:</p><ul style="margin:0;padding-left:18px">${runs.map(x=>`<li>${esc(x.days[0].date)} to ${esc(x.days[x.days.length-1].date)} (${x.days.length} days)${x.back?' · back '+esc(x.back.date):''}</li>`).join('')}</ul>`:''}
  ${r&&r.status!=='Open'?`<div class="axbar" style="margin:10px 0 0;gap:6px"><button type="button" class="btn ghost sm" data-stfdo="t191">Make a T-191</button></div>`:''}`}
/* last 7 days and issues, from Staff Attendance */
function stfWeek(n){if(typeof ST==='undefined'||!ST.loaded||!n)return null;const codes=(S.lists&&S.lists.codes)||{},p=(ST.staff||[]).find(x=>x.name===n);const to=new Date();to.setHours(0,0,0,0);
  let w=0,l=0,o=0,nc=0;for(let i=1;i<=7;i++){const d=new Date(to);d.setDate(d.getDate()-i);const ds=fd(d),a=stRow(n,ds);
    if(a&&a.code){if((codes[a.code]||{}).worked||['Worked','Late','Training'].includes(a.code))w++;if(a.code==='Late')l++;if(a.code==='FMLA'||['Call Out','No Call / No Show','Sick'].includes(a.code))o++}else if(p&&!stOffDay(p,ds)&&!(typeof stNotStarted==='function'&&stNotStarted(p,ds)))nc++}
  return {w,l,o,nc,tracked:!!p}}
function stfIss(n){if(typeof ST==='undefined'||!ST.loaded||!n)return null;const L=(ST.iss||[]).filter(i=>i.name===n);return {open:L.filter(i=>i.open!=='Closed'),steps:L.filter(i=>(typeof STEPS!=='undefined'?STEPS:[]).includes(i.action)).slice(-3).reverse()}}
function stfRailMore(r){if(!r||r.status==='Open')return '';const wk=stfWeek(r.name),is=stfIss(r.name);if(typeof ST!=='undefined'&&!ST.loaded&&!ST.busy&&typeof stLoad==='function')setTimeout(()=>stLoad().then(()=>{if(STF.sel)render()}),0);
  const wb=!wk?'<p class="sub" style="margin:0">Loading Staff Attendance…</p>':!wk.tracked?'<p class="sub" style="margin:0">Not tracked on Staff Attendance.</p>':`<div class="pfstat"><div><b>${wk.w}</b>days worked</div><div><b>${wk.l}</b>late</div><div><b>${wk.o}</b>out</div><div><b${wk.nc?' style="color:var(--red)"':''}>${wk.nc}</b>not coded</div></div>`;
  const ib=!is?'':`<div class="pfbox ${is.open.length?'bad':''}"><h4>Issues and write-ups</h4>${is.open.length?`<p class="sm" style="margin:0 0 6px"><b>${is.open.length} open:</b> ${esc(is.open.slice(0,3).map(i=>i.type+(i.action?' ('+i.action+')':'')).join(', '))}</p>`:'<p class="sub" style="margin:0 0 6px">No open issues.</p>'}
    ${is.steps.length?`<p class="sm" style="margin:0">Steps: ${esc(is.steps.map(i=>i.action+' '+i.date).join(' · '))}</p>`:''}<button type="button" class="btn ghost sm" data-stfdo="stpage" style="margin-top:8px">Open on Staff Attendance</button></div>`;
  return `<div class="pfbox"><h4>Last 7 days</h4>${wb}</div>${ib}`}
/* checks before saving */
{const _s=stfSave;stfSave=async function(){stfGrab();const E=STF.ed;if(!E)return _s.apply(this,arguments);const X=E.x||{},bad=(m,sec)=>{STF.msg='Not saved: '+m;if(sec)STF.sec=sec;render()};
  if(E.status==='On leave'&&!X.lvFrom)return bad('add their first day out under Leave.','leave');
  if(X.pemail&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(X.pemail))return bad('the personal email doesn\'t look right.','contact');
  if(X.lvTo&&X.lvFrom&&X.lvTo<X.lvFrom)return bad('expected back is before the first day out.','leave');
  if(X.lvBack&&X.lvFrom&&X.lvBack<X.lvFrom)return bad('back on is before the first day out.','leave');
  if(X.term&&E.status!=='Gone')return bad('a term date is set but Status isn\'t Gone. Clear the date or mark them Gone.','job');
  if(E.status==='Gone'&&!X.term)X.term=stfIso();
  if(X.lvBack&&E.status==='On leave')E.status='Active';
  return _s.apply(this,arguments)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-stfdo]');if(!b)return;const a=b.dataset.stfdo,r=(STF.rows||[]).find(x=>x.id===STF.sel);if(!r)return;
  if(a==='stpage'){e.stopImmediatePropagation();e.preventDefault();const n=r.name;STF.sel='';STF.ed=null;view.tab='staff';if(typeof ST!=='undefined'){ST.who=n;ST.all=false}render();scrollTo(0,0)}
  if(a==='t191'){e.stopImmediatePropagation();e.preventDefault();stfGrab();const X=STF.ed.x||{},f=X.lvFrom?stfMd(isoOf(X.lvFrom)):'';STF.sel='';STF.ed=null;
    fmOpen({name:r.name,form:'t191',t191:{mode:X.lvBack?'rtw':'out',firstOut:f,returned:X.lvBack?stfMd(isoOf(X.lvBack)):'',cause:X.lvType==='FMLA'?'FMLA':'',nature:'',out12:''}})}},true);

/* 12/27 Dave: two active drivers with the same phone go on their managers' to-do to fix (each clears when the phone is corrected,
   or when Dave or Erik mark them as two different people in Settings › Integrity) */
{const _td=tdSections;tdSections=function(){const L=_td.apply(this,arguments);try{if(!S.people)return L;const A=isAdmin(),mine=n=>A||(typeof mgIsMine==='function'&&mgIsMine(n));
  const act=S.people.filter(p=>p.status==='Active'||p.status==='On leave'||p.status==='Offered'),g={},no=igNot();
  act.forEach(p=>{const d=igDig(p.phone);if(d.length>=10)(g[d.slice(-10)]=g[d.slice(-10)]||[]).push(p)});
  const items=[];Object.values(g).filter(x=>x.length>1).forEach(x=>x.forEach(p=>{const others=x.filter(o=>o!==p&&!no.includes(igPairKey(p,o)));if(!others.length||!mine(p.name))return;
    items.push({b:p.name,m:'Same phone as '+others.map(o=>o.name).join(', ')+' ('+p.phone+'). Fix the wrong one on People.',go:['pedit',p.name]})}));
  if(items.length)L.push({k:'dupph',t:'Same phone on two drivers',n:items.length,go:['tab','people','Open People'],note:'Clears when the phone is fixed on People.',items})}catch(e){console.warn('dupph',e)}return L}}

/* to-do button and area for the shared-phone line (hub-integrity.js loads before the to-do) */
if(typeof TV_BTN!=='undefined')TV_BTN.dupph='Fix it';if(typeof TV_AREA!=='undefined'&&TV_AREA.ppl)TV_AREA.dupph=TV_AREA.ppl;
