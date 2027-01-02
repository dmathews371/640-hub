/* ===== Attendance notes check + discipline follows attendance (Dave, 12/21/2026) =====
   1. Settings › Approvals & records: "Attendance notes" card, Check notes pop-up (Dave & Erik): Blank / Incomplete tabs,
      Other - Pay / Other - No Pay (with the management note), Fix note, Note is fine, Mark all blanks.
   2. Grace: an entry isn't "missing a note" until the day locks (10 AM the next day, Settings).
   3. Codes that need a note (codesOf('note'): everything but Routed, Available, Scheduled Off, Terminated) can't be saved without one.
   4. To-do "Notes missing": managers see their own drivers (Fix note only).
   5. Attendance: "entered twice" filters to the duplicates, with Keep this one.
   6. Any attendance change re-checks that driver's write-ups: not given (no signature, no "went over" note) and now
      under the step's points = removed and logged. Already given = to Dave / Erik to decide. Text shows the new points.
      A No Call / No Show write-up stands whatever the points (HR 5.00). Escalated steps are left alone. */
const NC_MGMT='Management failed to account for attendance issue and will not be penalized.';
const NC_CODES=codesOf('note');
const NC_HINT={'Training':'Who trained them, and on what (e.g. day 2, riding with Marcus).','Sick':'What they said and when they called.','Vacation':'Approved by whom, and the dates.','Appointment':'What kind, and when they called it in.','FMLA':'Approved leave, and the expected return date.','Other - Pay':'What happened and why it\'s paid.','Other - No Pay':'What happened.','Late':'What time they got in and why.','Call Out':'Why they called out (sick, car trouble, family…), when they called, and who covered.','No Call / No Show':'Who tried to reach them, how and when (e.g. Mitchell called 5:45 and 6:15, no answer).'};
const NC={tab:'blank',mode:'adm',fix:'',busy:false};
const ncNeed=c=>NC_CODES.includes(c);
/* the codes added 12/23 (Training, Sick, Vacation, Appointment, FMLA, Other - Pay / No Pay) count from 12/23/2026 on, so older days don't flood the list */
const NC_OLD=['Late','Call Out','No Call / No Show'],NC_NEW_FROM=pd('12/23/2026');
const ncDue=a=>ncNeed(a.code)&&(NC_OLD.includes(a.code)||(pd(a.date)&&pd(a.date)>=NC_NEW_FROM));
/* ask for the note when it's blank, or when the code is changing (the old note was written for the old code) */
const ncAsk=(a,c)=>ncNeed(c)&&a.code!==c&&(!String(a.note||'').trim()||!!a.code||(c==='Late'&&!String(a.min||'').trim()));
const ncKey=a=>a.date+'|'+a.name;
function ncOkSet(){try{return new Set(JSON.parse((S.cfg&&S.cfg['notes ok'])||'[]'))}catch(e){return new Set()}}

/* '' = fine, 'blank' = no note, otherwise what's missing (same rules as the 12/21 review) */
const NC_COVER=/\b(re-?routed|routed|sub(bed)?\s*in|covered\s*by|replaced\s*by)\b[^,.;|]*/gi;
const NC_FILL=new Set('the and was for him her his she they them that this with from had has have out day today work shift driver drivers call called calls callout late came come comes coming show showed shows did not didn no yes got get per off back went into will its arrival arrived arrive running run still stated states says said assigned route routes started start never just logged log yard lat relay night other available ahold cant time ran'.split(' '));
function ncWhy(a){const raw=String(a.note||'').trim();if(!raw)return 'blank';
  if(raw.includes(NC_MGMT))return '';
  let t=raw.replace(/Attendance:\s*[^—|]*—/gi,' ').replace(/Call-out log:/gi,' ').replace(/Old code:\s*[^.|]*\.?/gi,' ');
  const cover=/\b(re-?routed|routed|sub(bed)?\s*in|covered\s*by|replaced\s*by)\b/i.test(t);t=t.replace(NC_COVER,' ').replace(/\|/g,' ');
  if(a.code==='No Call / No Show'){const c=t.replace(/no\s*call\s*[\/&-]?\s*no\s*show|ncns/gi,' ');
    return /\b(call(ed|ing|s)?|text(ed|s)?|tried|try|reach(ed)?|voice\s*-?mail|vm|no answer|left (a )?(message|msg)|phone(d)?|spoke|messag(e|ed)|ahold|a hold|unable to reach|answer(ed)?|respon(d|se|ded))\b/i.test(c)?'':'No contact attempt written down'}
  if(a.code==='Late'&&/\b\d{1,2}:\d{2}(?!\d)|\b\d{3,4}\b|\b\d{1,2}\s*(am|pm)\b|\b\d+\s*(min|mins|minutes)\b/i.test(t.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g,' ')))return '';
  const words=t.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g,' ').replace(/@\s*\d{1,2}:\d{2}\s*(am|pm)?/gi,' ').replace(/'/g,'').replace(/[^a-z ]/gi,' ').split(/\s+/).map(w=>w.toLowerCase()).filter(w=>w.length>=3&&!NC_FILL.has(w)&&!/^n\/?a$/.test(w));
  if(words.length)return '';
  return a.code==='Late'?'No arrival time or reason':a.code==='Call Out'?(cover?'No reason for the call out (only says who covered)':'No reason for the call out'):'Note doesn\'t say what happened'}

/* entries needing a note. mode 'adm' = all (rolling lookback); 'mgr' = mine, last 14 days */
function ncList(mode){const L=S.lists||{},ok=ncOkSet(),now=Date.now(),from=new Date();from.setHours(0,0,0,0);
  from.setDate(from.getDate()-(L.lookback||365));   /* 12/30 (Dave): a missing note stays on the manager's to-do until it's fixed, not just 14 days */const lc=pd(LAUNCH);
  return S.att.filter(a=>ncDue(a)&&(!a.exc||!String(a.note||'').trim())&&pd(a.date)&&pd(a.date)>=from&&(mode==='adm'||(pd(a.date)>=lc&&(isAdmin()||mgIsMine(a.name))))&&now>attDue(a.date)&&!ok.has(ncKey(a)))
    .map(a=>({a,why:a.exc&&!String(a.note||'').trim()?'blank':ncWhy(a)})).filter(x=>x.why).sort((x,y)=>x.a.name.localeCompare(y.a.name)||pd(y.a.date)-pd(x.a.date))}

/* ---- the Settings card ---- */
function ncCard(){if(!isAdmin())return '';const l=S.archLoaded?ncList('adm'):null,b=l?l.filter(x=>x.why==='blank').length:0,i=l?l.length-b:0;
  return `<div class="card spad" id="sNotes"><h2 class="sh">Attendance notes</h2><p class="sub" style="margin:0 0 10px">Every code except Routed, Available and Scheduled Off needs a note (company SOP): entries with no note, or a note that doesn't say what happened. Rolling ${(S.lists&&S.lists.lookback)||365} days. Today's entries wait until the day locks at ${(S.lists&&S.lists.due)||10} AM tomorrow.</p>
  ${l?`<p style="margin:0 0 10px">${b||i?`<b style="color:var(--red)">${b} blank</b> · <b>${i} incomplete</b>`:'<span class="ok">Every note is filled in.</span>'}</p>`:'<p class="sub">Loading older attendance…</p>'}
  <button class="btn red" data-nc="open" ${l?'':'disabled'}>Check notes</button></div>`}

/* ---- the pop-up ---- */
function ncOpen(mode){NC.mode=mode==='mgr'||!isAdmin()?'mgr':'adm';NC.fix='';
  if(NC.mode==='adm'&&!S.archLoaded){loadArchive().then(()=>ncOpen(mode));return toast('Loading older attendance…')}
  const l=ncList(NC.mode);NC.tab=l.some(x=>x.why==='blank')?'blank':'inc';closeDim();openDim(`<div class="dim" data-ncbg="1"><div class="drawer ncd" id="ncBox"></div></div>`);ncDraw()}
function ncDraw(){const box=document.getElementById('ncBox');if(!box)return;const adm=NC.mode==='adm',l=ncList(NC.mode),bl=l.filter(x=>x.why==='blank'),inc=l.filter(x=>x.why!=='blank'),show=NC.tab==='blank'?bl:inc,codes=(S.lists&&S.lists.codes)||{};
  const by={};show.forEach(x=>(by[x.a.name]=by[x.a.name]||[]).push(x));
  const line=x=>{const a=x.a,k=attKey(a),p=(codes[a.code]||{}).pts||0,fx=NC.fix===k;
    return `<div class="ncl" data-nck="${esc(k)}"><div class="ncm"><b>${esc(a.date)}</b> <span class="tag ${CODECLS[a.code]||''}">${esc(a.code)}</span> <span class="sub" style="margin:0">${p} pt${p===1?'':'s'}${a.by?' · by '+esc(whoName(a.by)):''}</span>
      <div class="ncn">${a.note?esc(a.note):'<i class="sub" style="margin:0">No note</i>'}</div>${x.why!=='blank'?`<div class="ncw">${esc(x.why)}</div>`:''}</div>
      ${fx?`<div class="ncfix"><textarea class="in" rows="2" data-ncnote placeholder="${esc(NC_HINT[a.code]||'')}">${esc(a.note||'')}</textarea><div class="sub" style="margin:2px 0 6px">${esc(NC_HINT[a.code]||'')}</div><button class="btn ghost sm" data-nc="fixno">Cancel</button> <button class="btn red sm" data-nc="fixsave" data-k="${esc(k)}">Save note</button></div>`
      :`<div class="nca">${adm?`<button class="btn ${a.code==='Late'?'red':'ghost'} sm" data-nc="pay" data-k="${esc(k)}" title="Worked: paid, no points">Other - Pay</button><button class="btn ${a.code==='Late'?'ghost':'red'} sm" data-nc="nopay" data-k="${esc(k)}" title="Didn't work: not paid, no points">Other - No Pay</button>`:''}<button class="btn ghost sm" data-nc="fix" data-k="${esc(k)}">Fix note</button>${adm&&x.why!=='blank'?`<button class="btn ghost sm" data-nc="ok" data-k="${esc(k)}" title="Leave it as it is and stop showing it here">Note is fine</button>`:''}</div>`}</div>`};
  box.innerHTML=`<h2>${adm?'Attendance notes':'Notes missing'}</h2><p class="sub">${adm?`Other - Pay = they worked (paid, no points). Other - No Pay = they didn't work. Both add: "${esc(NC_MGMT)}" Write-ups that drop under their points are removed (or sent to you if already given).`:'Your drivers, last 14 days. Add what happened so the entry stands.'}</p>
  <div class="bar"><button class="chip ${NC.tab==='blank'?'on':''}" data-nc="tab" data-v="blank">Blank<span class="n">${bl.length}</span></button><button class="chip ${NC.tab==='inc'?'on':''}" data-nc="tab" data-v="inc">Incomplete<span class="n">${inc.length}</span></button>
  <span class="spacer"></span>${adm&&NC.tab==='blank'&&bl.length?`<button class="btn ghost sm" data-nc="all">Mark all ${bl.length} blanks as Other</button>`:''}</div>
  <div class="ncList">${show.length?Object.keys(by).map(n=>`<div class="ncg"><div class="ncgh">${esc(n)} <span class="sub" style="margin:0">${by[n].length}</span></div>${by[n].map(line).join('')}</div>`).join(''):`<div class="empty">${NC.tab==='blank'?'No blank notes.':'No incomplete notes.'}</div>`}</div>
  <div class="err" id="ncErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Close</button></div>`}
/* write one attendance row (checks the row is still the same person and day first) */
async function ncWrite(a,p,field){const sh=attSheet(a);
  if(!PREVIEW){const [cv]=await batchGet([`${sh}!A${a.row}:B${a.row}`]),c=(cv||[])[0]||[];if(normK(c[0])!==normK(a.date)||normK(c[1])!==normK(a.name))throw new Error('The sheet changed since this page loaded. Click Refresh and try again.')}
  const was=`${a.code}${a.note?': '+a.note:''}`;Object.assign(a,p,{by:String(me||'').split('@')[0]});if(a.code!=='Late')a.min='';
  await write([{range:`${sh}!E${a.row}:J${a.row}`,values:[[a.code,a.code==='Late'?a.min:'',a.exc,a.doc,a.note,a.by]]}],{log:false});a._o=snap(a);
  logAdd([[sh.replace(/'/g,''),`${a.name} (${a.date})`,field,was,`${a.code}: ${a.note}`]]);discSync(a.name)}
const ncOther=(a,code)=>ncWrite(a,{code,note:a.note?(a.note.includes(NC_MGMT)?a.note:a.note+' | '+NC_MGMT):NC_MGMT},'Code + note (notes check)');
document.addEventListener('click',async e=>{const b=e.target.closest('[data-nc],[data-ncbg]');if(!b)return;
  if(b.dataset.ncbg){if(e.target===b)closeDim();return}e.stopPropagation();
  const act=b.dataset.nc,a=b.dataset.k?attBy(b.dataset.k):null,err=document.getElementById('ncErr');if(err)err.textContent='';
  if(act==='open'){ncOpen('adm');return}if(act==='tab'){NC.tab=b.dataset.v;NC.fix='';ncDraw();return}
  if(act==='fix'){NC.fix=b.dataset.k;ncDraw();const t=document.querySelector('[data-ncnote]');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length)}return}
  if(act==='fixno'){NC.fix='';ncDraw();return}
  if(NC.busy)return;NC.busy=true;b.disabled=true;
  try{if(act==='fixsave'&&a){const v=String((document.querySelector('[data-ncnote]')||{}).value||'').trim();if(!v){if(err)err.textContent='Type the note first.';return}
      const why=ncWhy({...a,note:v});if(why&&b.dataset.sure!=='1'){if(err)err.textContent=why+'. Add it, or click Save note again to keep it as typed.';b.dataset.sure='1';return}
      await ncWrite(a,{note:v},'Note (notes check)');NC.fix='';toast('Note saved')}
    else if((act==='pay'||act==='nopay')&&a&&isAdmin()){await ncOther(a,act==='pay'?'Other - Pay':'Other - No Pay');toast(`${a.name} ${a.date}: ${a.code}`)}
    else if(act==='ok'&&a&&isAdmin()){const s=ncOkSet();s.add(ncKey(a));const v=JSON.stringify([...s]);await setCfg('Notes ok',v);S.cfg['notes ok']=v;logAdd([['Attendance',`${a.name} (${a.date})`,'Notes check','Incomplete note','Left as it is']]);toast('Left as it is')}
    else if(act==='all'&&isAdmin()){const bl=ncList('adm').filter(x=>x.why==='blank');if(!bl.length)return;
      const p=bl.filter(x=>x.a.code==='Late').length;if(!confirm(`Mark all ${bl.length} blanks as Other?\n\n${p} Late → Other - Pay\n${bl.length-p} Call Out / NC/NS → Other - No Pay\n\nEach gets the note "${NC_MGMT}"`))return;
      let n=0;for(const x of bl){try{await ncOther(x.a,x.a.code==='Late'?'Other - Pay':'Other - No Pay');n++}catch(er){if(err)err.textContent=`Stopped at ${x.a.name} ${x.a.date}: ${er.message}`;break}}toast(n+' marked as Other')}}
  catch(er){if(err)err.textContent='Not saved: '+er.message}
  finally{NC.busy=false;b.disabled=false;ncDraw();if(view.tab!=='settings')render();else{const c=document.getElementById('sNotes');if(c)c.outerHTML=ncCard()}}},true);

/* ---- 3. a Late / Call Out / NC/NS needs a note ---- */
function ncPrompt(a,code){closeDim();openDim(`<div class="dim pop" data-ncpbg="1"><div class="drawer"><h2>${esc(code)} needs a note</h2><p class="sub">${esc(a.name)} · ${esc(a.date)}${a.code&&a.code!==code&&a.note?` · this note was written for ${esc(a.code)}, change it to fit ${esc(code)}`:''}</p>
  <div class="form">${code==='Late'?`<label>Minutes late<input class="in" data-ncp="min" inputmode="numeric" value="${esc(a.min||'')}"></label><label></label>`:''}
  <label class="full">Note<textarea class="in" rows="3" data-ncp="note" placeholder="${esc(NC_HINT[code])}">${esc(a.note||'')}</textarea></label></div>
  <p class="sub">${esc(NC_HINT[code])}</p><div class="err" id="ncpErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-ncp="save" data-k="${esc(attKey(a))}" data-code="${esc(code)}">Save ${esc(code)}</button></div></div></div>`);
  setTimeout(()=>{const t=document.querySelector('[data-ncp="note"]');if(t)t.focus()},30)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ncp="save"],[data-ncpbg]');if(!b)return;
  if(b.dataset.ncpbg){if(e.target===b)closeDim();return}e.stopPropagation();
  const a=attBy(b.dataset.k),code=b.dataset.code,err=document.getElementById('ncpErr'),v=f=>String((document.querySelector(`[data-ncp="${f}"]`)||{}).value||'').trim();if(!a)return closeDim();
  const note=v('note'),min=v('min');if(!note)return err.textContent='Type the note.';if(code==='Late'&&!/^\d+$/.test(min))return err.textContent=min?'Minutes late is a number.':'Add how many minutes late.';   /* 12/26 audit: minutes now required on Late */
  const why=ncWhy({...a,code,note});if(why&&b.dataset.sure!=='1'){b.dataset.sure='1';return err.textContent=why+'. Add it, or click Save again to keep it as typed.'}
  if(a.code!==code&&!offOk(a,code))return;
  a.code=code;a.note=note;a.min=code==='Late'?min:'';closeDim();saveAtt(attKey(a));render();if(typeof t191Check==='function')t191Check(a)},true);
/* catch the code buttons, the More… list and a note wiped out, before the normal save runs */
document.addEventListener('click',e=>{const t=e.target.closest('.arow [data-q]');if(!t)return;const a=attBy(t.closest('.arow').dataset.row);if(!a)return;
  const c=t.dataset.q;if(a.code===c){e.stopImmediatePropagation();e.preventDefault();toast(`Already ${c}. Use Clear to remove it.`);return}
  if(ncAsk(a,c)){e.stopImmediatePropagation();e.preventDefault();ncPrompt(a,c)}},true);
document.addEventListener('focusin',e=>{const t=e.target;if(t.dataset&&t.dataset.f==='note'&&t.closest('.arow')){const a=attBy(t.closest('.arow').dataset.row);if(a)a._nb=a.note}},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.closest||!t.closest('.arow')||!t.dataset)return;const a=attBy(t.closest('.arow').dataset.row);if(!a)return;
  if(t.dataset.f==='code'&&t.value==='Terminated'&&a.code!=='Terminated'){e.stopImmediatePropagation();t.value=a.code||'';rnTermPrompt(a);return}
  if(t.dataset.f==='exc'&&t.checked&&!a.exc){e.stopImmediatePropagation();t.checked=false;rnExcPrompt(a);return}
  if(t.dataset.f==='code'&&ncAsk(a,t.value)){e.stopImmediatePropagation();const c=t.value;t.value=a.code||'';ncPrompt(a,c);return}
  if(t.dataset.f==='note'&&ncNeed(a.code)&&!String(t.value).trim()){e.stopImmediatePropagation();a.note=a._nb||a.note||'';t.value=a.note;toast(`A ${a.code} needs a note. ${NC_HINT[a.code]}`,7000)}},true);

/* ---- 4. to-do: notes missing ---- */
function ncTodo(){if(!S.att||!S.lists)return null;const l=ncList('mgr');if(!l.length)return null;
  const g={};l.forEach(x=>(g[x.a.name]=g[x.a.name]||[]).push(x));
  return {k:'notes',t:'Attendance notes missing',n:l.length,bad:true,go:['nc','mgr','Open the list'],rows:l.map(x=>x.a),
    items:Object.keys(g).map(n=>({b:n,m:g[n].map(x=>`${x.a.code==='No Call / No Show'?'NC/NS':x.a.code} ${mdS(x.a.date)}${x.why==='blank'?' (blank)':''}`).join(', '),go:['nc','mgr']}))}}

/* ---- 6. discipline follows attendance ---- */
const DS={t:{},run:{}};
const dsGiven=i=>!!String(i.signed||'').trim()||!!String(i.note||'').trim();
const dsEsc=i=>/Escalated by/i.test(i.note||'');
const dsKept=i=>/Kept after points dropped/i.test(i.note||'');
function dsAsOf(name,date){const L=S.lists,as=pd(date);as.setHours(23,59,59,0);const from=new Date(as);from.setDate(from.getDate()-L.lookback);
  const occ=attOccRows(name,from,as),pts=occ.reduce((s,x)=>s+x.pts,0);
  return {pts,nc:occ.some(x=>x.a.code==='No Call / No Show'),txt:occ.map(x=>x.a).sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,8).map(a=>`${a.code==='No Call / No Show'?'NCNS':a.code} ${mdS(a.date)}`).join(', ')}}
function dsSteps(name){const lb=new Date();lb.setDate(lb.getDate()-((S.lists&&S.lists.lookback)||365));return S.issues.filter(i=>i.name===name&&isStep(i)&&!dsEsc(i)&&pd(i.date)&&pd(i.date)>=lb)}
/* given write-ups now under their points: Dave / Erik decide */
function dsFlags(){if(!S.issues||!S.lists||!S.archLoaded)return [];return S.issues.filter(i=>isStep(i)&&!dsEsc(i)&&dsGiven(i)&&!dsKept(i)&&pd(i.date)).filter(i=>{const lb=new Date();lb.setDate(lb.getDate()-S.lists.lookback);if(pd(i.date)<lb)return false;const s=dsAsOf(i.name,i.date);return !s.nc&&s.pts<stepFrom(i.action)})}
function discSync(name){if(!name)return;clearTimeout(DS.t[name]);DS.t[name]=setTimeout(()=>{discRun(name).catch(e=>console.warn('discipline sync',e))},1500)}
async function discRun(name){if(DS.run[name])return;DS.run[name]=1;
  try{if(!S.archLoaded){await loadArchive();if(!S.archLoaded)return}
    const today=mdS(todayStr());let removed=0;
    for(const i of dsSteps(name).sort((a,b)=>b.row-a.row)){const s=dsAsOf(name,i.date),need=stepFrom(i.action);
      if(s.pts<need&&!s.nc&&!dsGiven(i)){await issueDelete(i.row,{sys:true,why:`Points dropped to ${s.pts.toFixed(1)}, under ${i.action} (${need}). Not given yet, so removed.`});removed++;continue}
      const m=/^Attendance: ([\d.]+) points/.exec(i.what||'');if(!m||Math.abs(+m[1]-s.pts)<0.01)continue;
      const was=(/was ([\d.]+)\)\s*$/.exec(i.what)||[])[1]||m[1],nw=`Attendance: ${s.pts.toFixed(1)} points.${s.txt?' '+s.txt+'.':''} (Recounted ${today}; was ${was})`;
      if(!PREVIEW){const [cv]=await batchGet([`'Driver Issues'!B${i.row}:E${i.row}`]),c=(cv||[])[0]||[];if(normK(c[0])!==normK(i.name)||String(c[3]||'').trim()!==String(i.what||'').trim())continue;
        await write([{range:`'Driver Issues'!E${i.row}`,values:[[nw]]}],{log:false})}
      logAdd([['Driver Issues',`${i.name} ${i.action} (${i.date})`,'What happened',m[1]+' points',s.pts.toFixed(1)+' points']]);i.what=nw}
    if(removed){toast(`${name}: ${removed} write-up${removed===1?'':'s'} removed (points now under the step)`,7000);render()}}
  finally{DS.run[name]=0}}
function dsTodo(){if(!isAdmin())return null;const f=dsFlags();if(!f.length)return null;
  return {k:'dsrev',t:'Write-ups given, points now under the step',n:f.length,bad:true,go:['tab','points','Open Points'],items:f.map(i=>{const s=dsAsOf(i.name,i.date);return {b:i.name,m:`${i.action} ${i.date} · ${s.pts.toFixed(1)} pts now (needs ${stepFrom(i.action)}) · decide: remove or keep`,go:['dsrev',i.row]}})}}
function dsOpen(row){const i=S.issues.find(x=>x.row===+row);if(!i)return;const s=dsAsOf(i.name,i.date);closeDim();
  openDim(`<div class="dim pop" data-dsbg="1"><div class="drawer"><h2>${esc(i.action)} for ${esc(i.name)}</h2><p class="sub">Given ${esc(i.date)}${i.mgr?' by '+esc(i.mgr):''}${i.signed?' · '+esc(i.signed):''}</p>
  <p>Points on ${esc(i.date)} are now <b>${s.pts.toFixed(1)}</b>. ${esc(i.action)} needs ${stepFrom(i.action)}.</p>${i.note?`<p class="sub">${esc(i.note)}</p>`:''}<p class="sub">${esc(i.what)}</p><div class="err" id="dsErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-ds="keep" data-row="${i.row}">Keep it</button><button class="btn red" data-ds="del" data-row="${i.row}">Remove write-up</button></div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ds],[data-dsbg]');if(!b)return;if(b.dataset.dsbg){if(e.target===b)closeDim();return}e.stopPropagation();if(!isAdmin())return;
  const i=S.issues.find(x=>x.row===+b.dataset.row),err=document.getElementById('dsErr');if(!i)return closeDim();b.disabled=true;
  try{if(b.dataset.ds==='del'){await issueDelete(i.row,{sys:true,why:'Points dropped under the step after it was given; removed by '+String(me).split('@')[0]});toast('Write-up removed')}
    else{const n=(i.note?i.note+' · ':'')+`Kept after points dropped (${String(me).split('@')[0]} ${todayStr()})`;if(!PREVIEW)await write([{range:`'Driver Issues'!K${i.row}`,values:[[n]]}],{log:false});
      logAdd([['Driver Issues',`${i.name} ${i.action} (${i.date})`,'Step note',i.note||'',n]]);i.note=n;toast('Kept')}
    closeDim();render()}catch(er){if(err)err.textContent='Not saved: '+er.message;b.disabled=false}},true);
/* once a day, when Dave or Erik open the hub: re-check every driver with a write-up (covers edits made straight in the sheet) */
function dsDaily(){if(!isAdmin()||PREVIEW)return;let d='';try{d=localStorage.getItem('dsDaily')||''}catch(e){}if(d===todayStr())return;
  setTimeout(async()=>{if(!S.archLoaded)await loadArchive();if(!S.archLoaded)return;try{localStorage.setItem('dsDaily',todayStr())}catch(e){}
    for(const n of [...new Set(S.issues.filter(isStep).map(i=>i.name))])await discRun(n).catch(()=>{})},6000)}

/* ---- 5. entered twice: show only those, keep one ---- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act="dupOnly"],[data-keep]');if(!b)return;e.stopImmediatePropagation();
  if(b.dataset.act==='dupOnly'){view.dupOnly=!view.dupOnly;render();return}
  const a=attBy(b.dataset.keep);if(!a)return;const others=S.att.filter(x=>x!==a&&x.name===a.name&&x.date===a.date);if(!others.length)return render();
  const d=x=>`${x.code||'blank'}${x.note?' ("'+x.note+'")':''}`;
  if(!confirm(`${a.name}, ${a.date}\n\nKeep: ${d(a)}\nRemove: ${others.map(d).join(', ')}`))return;b.disabled=true;
  try{for(const o of others){const sh=attSheet(o);
      if(!PREVIEW){const [cv]=await batchGet([`${sh}!A${o.row}:B${o.row}`]),c=(cv||[])[0]||[];if(normK(c[0])!==normK(o.date)||normK(c[1])!==normK(o.name))throw new Error('The sheet changed since this page loaded. Click Refresh and try again.');
        await write([{range:`${sh}!A${o.row}:B${o.row}`,values:[['','']]},{range:`${sh}!E${o.row}:J${o.row}`,values:[['','','','','','']]}],{log:false})}
      S.att=S.att.filter(x=>x!==o);logAdd([[sh.replace(/'/g,''),`${o.name} (${o.date})`,'Row','Entered twice: '+d(o),'Removed, kept '+d(a)]])}
    toast('Extra row removed');discSync(a.name)}catch(er){toast('Not removed: '+er.message)}render()},true);
/* Attendance: click "N out" / "N late" to show only those (click again for everyone) */
document.addEventListener('click',e=>{const b=e.target.closest('[data-attf]');if(!b)return;e.stopImmediatePropagation();view.attF=view.attF===b.dataset.attf?'':b.dataset.attf;render()},true);

/* ===== Required notes (Dave 12/24) =====
   Terminated on Attendance: what happened + the term reason, both required, in one pop-up (it replaces the old confirm).
   Excused ticked on a day: why it's excused (who approved, doctor's note...) is required and goes on the note as "Excused: ...".
   Driver Issues with action None (no action) or Excused: the why is required and goes on the issue note. */
const RN_EXC='Excused: ',RN_MIN=5;
const rnBy=()=>String(me||'').split('@')[0];
const rnAdd=(note,txt)=>note?note+' | '+txt:txt;
function rnTermPrompt(a){const p=person(a.name)||{},R=(S.lists&&S.lists.reason)||[];closeDim();
  openDim(`<div class="dim pop" data-rnbg="1"><div class="drawer"><h2>Terminate ${esc(a.name)}?</h2><p class="sub">${esc(a.date)} · this also sets them to Terminated on People and starts the offboarding steps. A termination needs what happened and the reason.</p>
  <div class="form"><label class="full">Term reason<select class="in" data-rn="rsn"><option value="">Pick the reason…</option>${R.map(r=>`<option ${p.reason===r?'selected':''}>${esc(r)}</option>`).join('')}</select></label>
  <label class="full">What happened<textarea class="in" rows="3" data-rn="note" placeholder="e.g. Quit by text at 4:10 AM, said he took another job. Erik approved.">${esc(a.note||'')}</textarea></label></div>
  <div class="err" id="rnErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-rn="term" data-k="${esc(attKey(a))}">Terminate</button></div></div></div>`);
  setTimeout(()=>{const t=document.querySelector('[data-rn="rsn"]');if(t)t.focus()},30)}
function rnExcPrompt(a){closeDim();
  openDim(`<div class="dim pop" data-rnbg="1"><div class="drawer"><h2>Why is this excused?</h2><p class="sub">${esc(a.name)} · ${esc(a.date)} · ${esc(a.code||'')}. Excused days don't count for points, so the note has to say why and who OK'd it.</p>
  <div class="form"><label class="full">Reason<textarea class="in" rows="3" data-rn="why" placeholder="e.g. Doctor's note for 12/22 on file, approved by Erik."></textarea></label></div>
  <div class="err" id="rnErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-rn="exc" data-k="${esc(attKey(a))}">Mark excused</button></div></div></div>`);
  setTimeout(()=>{const t=document.querySelector('[data-rn="why"]');if(t)t.focus()},30)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rn="term"],[data-rn="exc"],[data-rnbg]');if(!b)return;
  if(b.dataset.rnbg){if(e.target===b)closeDim();return}e.stopPropagation();
  const a=attBy(b.dataset.k),err=document.getElementById('rnErr'),v=f=>String((document.querySelector(`[data-rn="${f}"]`)||{}).value||'').trim();if(!a)return closeDim();
  if(b.dataset.rn==='exc'){const why=v('why');if(why.length<RN_MIN)return err.textContent='Say why it\'s excused and who approved it.';
    a.exc=true;a.note=rnAdd(a.note,RN_EXC+why+(rnBy()?' ('+rnBy()+')':''));closeDim();saveAtt(attKey(a));render();if(typeof t191Check==='function')t191Check(a);return}
  const rsn=v('rsn'),note=v('note');if(!rsn)return err.textContent='Pick the term reason.';if(note.length<RN_MIN)return err.textContent='Say what happened.';
  if(typeof offOk==='function'&&!offOk(a,'Terminated'))return;
  const p=person(a.name);a.code='Terminated';a.min='';a.note=note;closeDim();saveAtt(attKey(a));
  await termFromAtt(a);
  if(p&&p.status==='Terminated'&&!p.reason){p.reason=rsn;try{if(!PREVIEW)await write([{range:`People!L${p.row}`,values:[[rsn]]}])}catch(er){toast('Term reason not saved: '+er.message)}}
  render();if(typeof t191Check==='function')t191Check(a)},true);
/* the reason was picked in the pop-up above, so don't ask again */
if(typeof termReasonPop==='function'){const _trp=termReasonPop;termReasonPop=function(p){if(p&&p.reason)return;return _trp(p)}}
/* the work pop-up (Points / Driver Lookup) and Driver Issues use these */
function rnWkcCheck(a,code,exc,note,excWhy){if(code==='Terminated'&&(!a||a.code!=='Terminated')&&String(note||'').trim().length<RN_MIN)return 'A termination needs a note: what happened.';
  if(exc&&!(a&&a.exc)&&String(excWhy||'').trim().length<RN_MIN)return 'Say why it\'s excused and who approved it.';return ''}
function rnIssueWhy(action){return action==='None'?'Why no action':action==='Excused'?'Why excused':''}
