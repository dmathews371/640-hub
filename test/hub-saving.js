/* ===== Saving ===== */
const pending={};
/* Attendance and Attendance Archive both number rows from 3, so a row number alone can point at the wrong sheet: use attKey (archive rows get an "a" in front) */
function attKey(a){return (a.arch?'a':'')+a.row}
function attBy(k){k=String(k);return S.att.find(x=>attKey(x)===k)}
function saveAtt(key){S._attRev=(S._attRev||0)+1;  /* rebuilds the shared cover list (hub-runas.js) */
  if(typeof key==='object')key=attKey(key);key=String(key);
  const a=attBy(key); if(!a)return;let rowNum=a.row;if(a._pt&&a.code!=='Terminated')termUndo(a);
  clearTimeout(pending[key]);
  const el=document.querySelector(`.arow[data-row="${key}"] [data-st]`); if(el){el.textContent='…';el.className='c7 st'}
  if(attLocked(a.date)){pending[key]=setTimeout(async()=>{try{const first=!pendFor('att',a.date+'|'+a.name);await askAppr('att',a.date+'|'+a.name,a._o||snap(a),snap(a));
      if(el){el.textContent='⏳';el.className='c7 st';el.title='Waiting for Dave or Erik to approve'}if(first)toast('This day is closed. Your change went to Dave or Erik for approval.')}catch(e){if(el){el.textContent='!';el.className='c7 st bad'};toast('Not sent: '+e.message)}},1500);return}
  pending[key]=setTimeout(async()=>{
    if(a._busy)await a._busy.catch(()=>{});let done;a._busy=new Promise(r=>done=r);
    try{if(!PREVIEW&&a._o){const sh=attSheet(a);let [cv]=await batchGet([`${sh}!A${rowNum}:I${rowNum}`]),c=(cv||[])[0]||[];
        /* safety check (Dave 12/22): if the row moved, find this driver's row for this day again before checking or saving */
        if(!(normK(c[0])===normK(a.date)&&normK(c[1])===normK(a.name))){const [col]=await batchGet([`${sh}!A3:B`]),hits=[];(col||[]).forEach((r,i)=>{if(normK(r[0])===normK(a.date)&&normK(r[1])===normK(a.name))hits.push(i+3)});
          if(hits.length!==1){if(el){el.textContent='!';el.className='c7 st bad'};toast(`${a.name} (${a.date}): the sheet moved and that row couldn't be found exactly once, so nothing was saved. The page is refreshing.`);setTimeout(()=>loadAll(),300);return}
          rowNum=a.row=hits[0];[cv]=await batchGet([`${sh}!A${rowNum}:I${rowNum}`]);c=(cv||[])[0]||[]}
        if(normK(c[0])===normK(a.date)&&normK(c[1])===normK(a.name)){const now=snap({code:c[4]||'',min:c[5]??'',exc:b(c[6]),doc:b(c[7]),note:c[8]||''});
          if(JSON.stringify(now)!==JSON.stringify(a._o)){Object.assign(a,now,{_o:now});if(el){el.textContent='!';el.className='c7 st bad'};toast(`${a.name} (${a.date}) was changed since this page loaded. It now shows what's saved. Make your change again if needed.`);render();return}}}
      /* remember exactly what was written, not what's in the box by the time the write comes back (typing keeps going) */
      a.by=me.split('@')[0];const sent=snap(a);await write([{range:`${attSheet(a)}!E${rowNum}:J${rowNum}`,values:[[sent.code,sent.code==='Late'?sent.min:'',sent.exc,sent.doc,sent.note,a.by]]}]);a._o=sent;
      if(JSON.stringify(snap(a))!==JSON.stringify(sent)){done();a._busy=null;return saveAtt(key)}  /* more was typed while saving: save that too */
      if(el){el.textContent='✓';el.className='c7 st ok'}if(typeof discSync==='function')discSync(a.name)}catch(e){if(el){el.textContent='!';el.className='c7 st bad'};toast('Not saved: '+e.message)}
    finally{done();a._busy=null}
  },500);
}
/* Marking someone Terminated in attendance also closes them out on People, so they drop off future days */
async function termFromAtt(a,quiet){const p=person(a.name);if(!p||attLocked(a.date))return;if(typeof pFresh==='function')await pFresh(p);
  const first=p.status!=='Terminated';if(first&&!quiet)a._pt={status:p.status,term:p.term||'',reason:p.reason||'',notes:p.notes||''};p.status='Terminated';if(!p.term||first)p.term=a.date;   /* the reason comes from the term reason list (pop-up below), not the attendance note (12/23 audit) */
  const by=(me||'').split('@')[0],stamp=`Terminated in Attendance ${a.date}${by?' by '+by:''}${a.note?': '+a.note:''}`;
  if(first)p.notes=p.notes?p.notes+' | '+stamp:stamp;
  try{if(!PREVIEW)await write([{range:`People!C${p.row}`,values:[['Terminated']]},{range:`People!K${p.row}:L${p.row}`,values:[[p.term,p.reason||'']]},{range:`People!Z${p.row}`,values:[[p.notes||'']]}]);
    if(!quiet&&first)setTimeout(()=>termCheck(p),300);if(!quiet){toast(`${p.name} is now Terminated on People (last day ${p.term}). Offboarding steps are on People → Offboarding.`);if(!p.reason)setTimeout(()=>termReasonPop(p),first?900:0)}}catch(e){toast('People not updated: '+e.message)}}
/* the term reason, picked from the list (Lists tab "Term reason"). Skipping it leaves "missing term reason" on the To-do. */
function termReasonPop(p){const R=(S.lists&&S.lists.reason)||[];if(!R.length||document.getElementById('trPop'))return;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" id="trPop" data-stop role="dialog" style="max-width:440px"><h2>Why is ${esc(p.name)} leaving?</h2><p class="sub" style="margin:2px 0 10px">Goes on People as the term reason.</p>
  <select class="in" id="trSel" style="width:100%"><option value="">Pick a reason…</option>${R.map(r=>`<option>${esc(r)}</option>`).join('')}</select>
  <div class="actions"><button class="btn red" data-trsave="${p.row}">Save</button><button class="btn ghost" data-act="closeDim">Later</button></div></div></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-trsave]');if(!b)return;e.preventDefault();e.stopPropagation();const v=(document.getElementById('trSel')||{}).value||'';if(!v){toast('Pick a reason');return}
  const p=S.people.find(x=>String(x.row)===b.dataset.trsave);if(!p)return;b.disabled=true;
  (PREVIEW?Promise.resolve():write([{range:`People!L${p.row}`,values:[[v]]}])).then(()=>{p.reason=v;closeDim();toast('Term reason saved: '+v);render()}).catch(er=>{b.disabled=false;toast('Not saved: '+er.message)})},true);
/* Terminated picked by mistake on this row: offer to put People back the way it was (only what this row changed) */
async function termUndo(a){const was=a._pt;a._pt=null;const p=person(a.name);
  if(!p||p.status!=='Terminated'||p.term!==a.date)return;
  if(!confirm(`${a.name} was set to Terminated on People from this row.\n\nPut People back to ${was.status||'blank'}?`)){toast(`${a.name} is still Terminated on People.`);return}
  Object.assign(p,{status:was.status,term:was.term,reason:was.reason,notes:was.notes});
  try{if(!PREVIEW)await write([{range:`People!C${p.row}`,values:[[p.status]]},{range:`People!K${p.row}:L${p.row}`,values:[[p.term,p.reason]]},{range:`People!Z${p.row}`,values:[[p.notes]]}]);
    toast(`${p.name} is back to ${p.status} on People.`)}catch(e){toast('People not updated: '+e.message)}}
let NP_BUSY=false;
async function addNewPerson(){if(NP_BUSY)return;NP_BUSY=true;try{return await addNewPerson0()}finally{NP_BUSY=false}}
async function addNewPerson0(){
  const v=id=>document.getElementById(id).value.trim(), err=document.getElementById('nwErr');
  const name=v('nwName').replace(/\s+/g,' '), group=v('nwGroup'), position=v('nwPos'), start=v('nwStart'), via=v('nwVia');
  if(name.split(' ').length<2)return err.textContent='Enter a first and last name.';
  if(S.people.some(x=>x.name.toLowerCase()===name.toLowerCase()))return err.textContent='That name is already on People. Pick them from the list above.';
  const id='P-'+String(Math.max(0,...S.people.map(x=>+String(x.id).replace(/\D/g,'')||0))+1).padStart(4,'0'), hire=todayStr();
  let row=PREVIEW?Math.max(1,...S.people.map(x=>x.row))+1:0;
  try{ if(!PREVIEW){row=await appendRows('People!A:AB',[[id,name,'Active',group,position,start,via,'','',hire,...Array(16).fill(''),'New hire added from Attendance - finish their info',crypto.randomUUID()]])} }
  catch(e){return err.textContent='Not saved: '+e.message}
  S.people.push({row,id,name,status:'Active',group,position,start,via,hire,review:'New hire added from Attendance - finish their info'});
  closeDim(); await addAttRow(name);
}
async function addAttRow(name){
  const d=attDateFor(name,view.date);if(attLocked(d)){await askAppr('att',d+'|'+name,{code:''},{code:'',note:'Add to this day'});toast('That day is closed. Adding them went to Dave or Erik for approval.');render();return}
  let r;
  if(PREVIEW)r=Math.max(2,...S.att.map(a=>a.row))+1;
  else{r=await appendRows('Attendance!A3:J',[[d,name,'','','','','','','',me.split('@')[0]]]);}
  S.att.push({row:r,date:d,name,code:'',min:'',exc:false,doc:false,note:'',by:me});
  toast(name+' added'); render();
}
/* one save at a time: a double click used to add the same person twice (12/21) */
let SP_BUSY=false;
async function savePerson(rowNum){if(SP_BUSY)return;SP_BUSY=true;try{return await savePerson0(rowNum)}finally{SP_BUSY=false}}
async function savePerson0(rowNum){
  /* 12/26 audit: a box left as it was when the form opened keeps what People has now. Onboarding ticks (Samsara, RP) save
     the moment they're clicked, and the form's old unchecked boxes used to save FALSE over them a few seconds later. */
  let ex=rowNum?S.people.find(x=>x.row===rowNum):null;
  /* 12/26 audit: compare with what's saved right now (someone may have changed this person since the form opened) */
  if(ex&&!PREVIEW&&typeof dbFreshRow==='function'){try{const fr=await dbFreshRow('People',rowNum);if(fr)ex={...ex,...rowToPerson(fr,rowNum)}}catch(e){}}
  const untouched=e=>e.type==='checkbox'?e.checked===e.defaultChecked:e.tagName==='SELECT'?[...e.options].every(o=>o.selected===o.defaultSelected):e.value===e.defaultValue;
  const g=f=>{const e=document.querySelector(`[data-pf="${f}"]`);if(ex&&f in ex&&untouched(e))return e.type==='checkbox'?!!ex[f]:ex[f]??'';return e.type==='checkbox'?e.checked:e.type==='date'?fromIso(e.value):e.value.trim()};
  const p={name:g('name'),status:g('status'),group:g('group'),position:g('position'),start:g('start'),via:g('via'),hire:g('hire'),empId:g('empId'),login:g('login'),cdl:g('cdl'),dot:g('dot'),daysOff:g('daysOff'),phone:g('phone'),work:g('work'),email:g('email'),ec:g('ec'),ecPhone:g('ecPhone'),uniform:g('uniform'),fuel:g('fuel'),samsara:g('samsara'),rp:g('rp'),term:g('term'),reason:g('reason'),rehire:g('rehire'),notes:g('notes'),review:g('review'),cont:g('cont'),home:g('home'),cover:g('cover'),tfrom:g('tfrom'),tto:g('tto')};
  if(!isTravel(p)){p.home='';p.cover='';p.tfrom='';p.tto=''}
  const err=document.getElementById('pErr');
  if(!p.name||!p.status||!p.group)return err.textContent='Name, status and group are required.';
  if(p.status==='Terminated'&&(!p.term||!p.reason))return err.textContent='A termination needs a term date and a term reason.';
  {const te=travelCheck(p);if(te)return err.textContent=te}
  if(p.fuel&&!/^\d{4}$/.test(p.fuel))return err.textContent='Fuel card: last 4 digits only.';
  /* phone, email and employee ID belong to one person (Dave 12/22): if someone else already has it, the manager has to confirm */
  {const was=rowNum?S.people.find(x=>x.row===rowNum):null,dg=v=>String(v||'').replace(/\D/g,'').slice(-10),lc=v=>String(v||'').trim().toLowerCase(),
    others=S.people.filter(x=>x.row!==rowNum&&x.status!=='Removed'),hits=[];
    if(dg(p.phone).length>=10&&dg(p.phone)!==dg(was&&was.phone)){const o=others.filter(x=>dg(x.phone)===dg(p.phone));if(o.length)hits.push(`Phone ${p.phone} is already on ${o.map(x=>x.name).join(', ')}.`)}
    if(lc(p.email).includes('@')&&lc(p.email)!==lc(was&&was.email)){const o=others.filter(x=>lc(x.email)===lc(p.email));if(o.length)hits.push(`Email ${p.email} is already on ${o.map(x=>x.name).join(', ')}.`)}
    if(String(p.empId).trim()&&String(p.empId).trim()!==String(was&&was.empId||'').trim()){const o=others.filter(x=>String(x.empId).trim()===String(p.empId).trim());if(o.length)hits.push(`Employee ID ${p.empId} is already on ${o.map(x=>x.name).join(', ')}.`)}
    if(hits.length&&!confirm(hits.join('\n')+'\n\nA personal phone, email or employee ID should belong to one person. If this is the same person, don\'t add them twice: open their existing row instead.\n\nSave anyway?'))return err.textContent='Not saved. '+hits.join(' ');}
  if(!rowNum&&S.people.some(x=>x.name.toLowerCase()===p.name.toLowerCase()))return err.textContent='That name is already on People. Open their row instead (a rehire keeps the same row).';
  const ex0=rowNum?S.people.find(x=>x.row===rowNum):null;let renamed='';
  if(typeof travelKeep==='function')travelKeep(ex0,p);
  if(typeof pchGate==='function'&&!pchGate(ex0,p))return;   /* big changes say what they affect and need a reason (12/23) */
  if(ex0&&p.name!==ex0.name){if(S.people.some(x=>x!==ex0&&x.name.toLowerCase()===p.name.toLowerCase()))return err.textContent='Someone else on People already has that name.';
    if(isAdmin()){try{const n=await renameEverywhere(ex0.name,p.name);renamed=` Name changed everywhere (${n} places).`}catch(e){return err.textContent='Name not changed: '+e.message}}
    else{try{await askAppr('rename',ex0.name,{name:ex0.name},{name:p.name});renamed=' Name change sent to Dave or Erik for approval.'}catch(e){return err.textContent='Name change not sent: '+e.message}p.name=ex0.name}}
  if(ex0&&!renamed&&Object.keys(p).every(k=>String(p[k]??'')===String(k==='hire'||k==='cdl'||k==='dot'||k==='term'?(ex0[k]||''):(ex0[k]??''))))return err.textContent=document.querySelector('.pfile [data-pfsec=onb]')?'Nothing else to save. Onboarding ticks save the moment you click them.':'Nothing changed.';
  let row=rowNum, existing=S.people.find(x=>x.row===rowNum);
  let id=existing?existing.id:'P-'+String(Math.max(0,...S.people.map(x=>+String(x.id).replace(/\D/g,'')||0))+1).padStart(4,'0');
  const left=[id,p.name,p.status,p.group,p.position,p.start,p.via,p.empId?"'"+p.empId:'',p.login,p.hire,p.term,p.reason,p.rehire,p.cdl,p.dot,p.daysOff,p.phone];
  const mk=row=>[{range:`People!A${row}:X${row}`,values:[[...left,p.email,p.ec,p.ecPhone,p.uniform,p.fuel?"'"+p.fuel:'',p.samsara,p.rp]]},{range:`People!Z${row}:AA${row}`,values:[[p.notes,p.review]]},{range:`People!AC${row}`,values:[[p.work]]},{range:`People!AE${row}`,values:[[p.cont]]},{range:`People!AI${row}:AL${row}`,values:[[p.home,p.cover,p.tfrom,p.tto]]}];
  const why=typeof pchReasonText==='function'?pchReasonText():'';
  const whyTxt=why?`${why} · ${new Date().toLocaleDateString('en-US')}`:'';
  try{if(!row){const first=mk(0)[0].values[0];
      /* 12/26 audit: a new person goes in as one save, A through AL (it used to be a second save for the rest) */
      if(PREVIEW)row=Math.max(1,...S.people.map(x=>x.row))+1;else row=await appendRows('People!A:AL',[[...first,'',p.notes,p.review,crypto.randomUUID(),p.work,'',p.cont,'','',whyTxt,p.home,p.cover,p.tfrom,p.tto]])}
    else{const data=mk(row);if(whyTxt)data.push({range:`People!AH${row}`,values:[[whyTxt]]});await write(data)}}catch(e){return err.textContent='Not saved: '+e.message}
  if(typeof PCH!=='undefined')PCH.at=0;
  const wasT=!!existing&&existing.status==='Terminated';
  const np={...(existing||{}),...p,row,id}; if(existing)Object.assign(existing,np);else S.people.push(np);
  if(!existing&&incAdding){const ir=incAdding;incAdding=0;await incDecide(ir,'Added to People as '+p.status)}
  closeDim(); toast('Saved.'+renamed); render();
  if(p.status==='Terminated'&&!wasT)termCheck(S.people.find(x=>x.row===row));
}
async function saveIssue(editRow){
  /* 12/26 audit: a field left as it was when the form opened keeps what's saved now. The form used to save every field,
     so a close or note someone else made while it was open was undone with no warning. */
  let cur=null;if(editRow&&!PREVIEW&&typeof dbFreshRow==='function'){try{const r=await dbFreshRow('Driver Issues',editRow);if(r)cur={date:String(r[0]||''),name:r[1]||'',type:r[3]||'',what:r[4]||'',action:r[5]||'',mgr:r[6]||'',open:r[7]||'',closed:String(r[8]||''),note:String(r[10]||''),reason:String(r[11]||'')}}catch(e){}}
  const untouched=e=>e.tagName==='SELECT'?[...e.options].every(o=>o.selected===o.defaultSelected):e.value===e.defaultValue;
  const g=f=>{const e=document.querySelector(`[data-if="${f}"]`);if(cur&&f in cur&&untouched(e)&&String(cur[f]).trim()!=='')return cur[f];return e.type==='date'?fromIso(e.value):e.value.trim()};
  const i={date:g('date'),name:g('name'),type:g('type'),what:g('what'),action:g('action'),mgr:g('mgr'),open:g('open'),reason:g('reason')};
  const talk=g('talk'),sgn=sgnVal(document.querySelector('.drawer'));
  if(!i.date||!i.name||!i.type||!i.what)return document.getElementById('iErr').textContent='Date, name, type and what happened are required.';
  let old=editRow?S.issues.find(x=>x.row===editRow):null;if(old&&cur)old=Object.assign(old,{note:cur.note,closed:cur.closed});
  if(!old){const same=S.issues.find(x=>normK(x.name)===normK(i.name)&&x.date===i.date&&x.type===i.type&&(x.action||'')===(i.action||'')&&normK(x.what)===normK(i.what));
    if(same)return document.getElementById('iErr').textContent=`This is already logged for ${i.name} on ${i.date}. Open that one to change it.`}
  if(!isAdmin()&&i.type==='Attendance'&&STEPS.includes(i.action)&&!(old&&old.type==='Attendance'&&old.action===i.action&&old.date===i.date))return document.getElementById('iErr').textContent='Attendance steps are logged from Points or Driver Lookup (Log it), so they stay in order.';
  if(!i.reason)return document.getElementById('iErr').textContent='Pick the reason.';
  const needSgn=sgnNeeded(i.action)&&!(old&&old.action===i.action);
  if(needSgn&&!sgn)return document.getElementById('iErr').textContent='Pick whether the driver signed the write-up.';
  const nowhy=g('nowhy'),nwl=typeof rnIssueWhy==='function'?rnIssueWhy(i.action):'',nwNew=nwl&&!(old&&old.action===i.action);
  if(nwNew&&nowhy.length<5)return document.getElementById('iErr').textContent=`${nwl}? Action ${i.action} needs a reason.`;
  let note=talk?((old&&old.note?old.note+' · ':'')+'Went over: '+talk):(old?old.note||'':'');
  if(nowhy&&nwl)note=(note?note+' · ':'')+(i.action==='None'?'No action: ':'Excused: ')+nowhy+' ('+String(me||'').split('@')[0]+')';
  let row=editRow;
  const closed=i.open==='Closed'?((old&&old.closed)||i.date):'';
  try{const data=[{range:`'Driver Issues'!D${row}:I${row}`,values:[[i.type,i.what,i.action,i.mgr,i.open,closed]]},{range:`'Driver Issues'!K${row}:L${row}`,values:[[note,i.reason]]}];
    /* 12/26 audit: a new issue goes in as one save (it used to be two: a failed second save left a name and date only) */
    if(!row){row=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:L",[[i.date,i.name,'',i.type,i.what,i.action,i.mgr,i.open,closed,'',note,i.reason]])}
    else{data.unshift({range:`'Driver Issues'!A${row}:B${row}`,values:[[i.date,i.name]]});await write(data)}}catch(e){return document.getElementById('iErr').textContent='Not saved: '+e.message}
  if(old)Object.assign(old,i,{closed,note}); else S.issues.push({...i,row,closed,note,signed:''});
  try{if(needSgn)await sgnAfter(row,i.name,i.action,sgn)}catch(e){toast('Saved, but signed / refused not saved: '+e.message)}
  closeDim(); toast(old?'Saved':'Logged'); render();
}
async function closeIssue(row){
  const i=S.issues.find(x=>x.row===row); const d=todayStr();
  try{await write([{range:`'Driver Issues'!H${row}:I${row}`,values:[['Closed',d]]}]);i.open='Closed';i.closed=d;toast('Closed');render()}catch(e){toast('Not saved: '+e.message)}
}
function closeDim(){document.querySelectorAll('.dim').forEach(x=>x.remove())}
function openDim(html){document.body.insertAdjacentHTML('beforeend',html)}

/* ===== Events ===== */

/* ===== Copy one driver's info for an email ===== */
async function doCopyMail(){const m=window.__mail;if(!m)return;await copyHtml(m.html,m.text);closeDim();toast('Copied. Paste into your email.')}
async function copyHtml(html,text){
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})])}
  catch(e){const box=document.createElement('div');box.contentEditable='true';box.style.cssText='position:fixed;left:-9999px';box.innerHTML=html;document.body.appendChild(box);const r=document.createRange();r.selectNodeContents(box);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);document.execCommand('copy');sel.removeAllRanges();box.remove()}
}
async function copyDriver(){
  const p=person(view.who);if(!p)return;if(!S.archLoaded){await loadArchive();if(!S.archLoaded)return toast('Older attendance did not load, so points would be wrong. Refresh and try again.')}
  const pts=pointsFor(p.name),lv=levelFor(pts),from=new Date();from.setDate(from.getDate()-S.lists.lookback);
  const ex=S.att.filter(a=>a.name===p.name&&a.code&&!codeIs(a.code,'normal')&&pd(a.date)>=from).sort((a,b)=>pdn(b.date)-pdn(a.date));
  const iss=S.issues.filter(i=>i.name===p.name&&String(i.open).toLowerCase()!=='closed').sort((a,b)=>pdn(b.date)-pdn(a.date));
  const days=pd(p.hire)?Math.round(((pd(p.term)||new Date())-pd(p.hire))/864e5)+' days':'';
  const td='padding:5px 10px;border:1px solid #D9D5CE;font:14px Calibri,Arial,sans-serif;vertical-align:top;';
  const sec=t=>`<tr><td colspan="2" style="${td}background:#FFB81C;color:#2B2B2B;font-weight:bold;border-bottom:2px solid #2B2B2B;">${esc(t)}</td></tr>`;
  const row=(k,v)=>v===''||v==null?'':`<tr><td style="${td}color:#6B6B6B;width:170px;">${esc(k)}</td><td style="${td}">${esc(v)}</td></tr>`;
  const lines=[];const R=(k,v)=>{if(v!==''&&v!=null)lines.push(k+': '+v);return row(k,v)};
  const T=t=>{lines.push('','== '+t+' ==');return sec(t)};
  let h=T('Driver')+R('Name',p.name)+R('Status',p.status+(p.status==='Terminated'&&p.term?' ('+p.term+')':''))+R('Group',p.group)+R('Position',p.position)+R('Start time',isNight(p)?'Shuttle '+p.start:p.start)+R('Hired through',p.via)+R('Employee ID #',p.empId)+R('Driver login',p.login)+R('Hire date',p.hire)+R('Time with us',days);
  h+=T('Contact');{const c=R('Personal phone',p.phone)+R('Work phone',p.work)+R('Email',p.email)+R('Emergency contact',[p.ec,p.ecPhone].filter(Boolean).join(' - '));h+=c||R('Contact info','Not on file')}
  h+=T('License')+R('CDL expires',p.cdl||'Not on file')+R('DOT card expires',p.dot||'Not on file');
  h+=T(`Attendance, last ${S.lists.lookback} days`)+R('Points',pts.toFixed(1)+' ('+lv.level+')')+R('Next step',pts>=1.5?lv.todo:'');
  ex.slice(0,10).forEach(a=>{h+=R(a.date,[a.code,a.code==='Late'&&a.min?a.min+' min':'',a.exc?'excused':'',a.note].filter(Boolean).join(', '))});
  if(!ex.length)h+=R('Out or late','None');
  if(iss.length){h+=T('Open driver issues');iss.slice(0,10).forEach(i=>{h+=R(i.date,[i.type,i.what,i.action].filter(Boolean).join(' - '))})}
  const html=`<div style="font:14px Calibri,Arial,sans-serif;color:#2B2B2B"><table style="border-collapse:collapse;min-width:460px">${h}</table></div>`;
  await copyHtml(html,lines.join('\n').trim());
  toast(`Copied ${p.name}'s info. Paste into your email.`);
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-act="copyDriver"]');if(a)copyDriver()});

