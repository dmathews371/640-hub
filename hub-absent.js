/* ===== T-191: out of work 3+ days, and the return to work =====
   Employees only (People Source and other contractors don't get T-191s).
   Out days: Call Out, No Call / No Show and Sick that are not ticked Excused, plus FMLA.
   Scheduled Off and blank days are skipped: they don't count and don't end the run. A workday with no attendance row at all ends it.
   Anything else ends the run: a day worked (Routed, Available, Late, Training...), an excused day, Vacation, Appointment...
   3+ out days in a row = a T-191 is due. The first day worked after that run = the return to work (Section C) is due.
   Each one counts as done once an Issues log entry for the driver mentions T-191 (and "return to work" for Section C),
   dated on or after the first day out / the day back. Making the T-191 in Forms logs that entry by itself. */
const T191_OUT=codesOf('out'),T191_SKIP=['Scheduled Off',''],T191_SEEN=new Set();
const t191Emp=n=>{const p=person(n);return !!p&&!/people source|contractor/i.test(p.via||'')};
const t191Out=a=>a.code==='FMLA'||(T191_OUT.includes(a.code)&&!a.exc);
const t191Worked=a=>!!(((S.lists&&S.lists.codes)||{})[a.code]||{}).worked;
/* runs of 3+ out days, each with the day he came back (if he has) */
function t191Runs(name){
  const rows=S.att.filter(a=>a.name===name&&pd(a.date)).sort((a,b)=>pdn(a.date)-pdn(b.date)),out=[];let run=[];
  const end=back=>{if(run.length>=3)out.push({days:run,back:back||null});run=[]};
  let prev=null;
  rows.forEach(a=>{
    /* a scheduled workday with no attendance row at all breaks the run: we don't know he was out */
    if(prev&&run.length){const d=new Date(pd(prev));d.setDate(d.getDate()+1);const to=pd(a.date);let n=0;
      while(d<to&&n<14){if(!isOffDay(name,fd(d))){end();break}d.setDate(d.getDate()+1);n++}if(n>=14)end()}
    prev=a.date;
    if(a.code==='Terminated'){end();return}if(T191_SKIP.includes(a.code||''))return;if(t191Out(a))run.push(a);else end(t191Worked(a)?a:null)});end();
  return out}
const t191Iss=(name,from,re)=>S.issues.some(i=>i.name===name&&/t-?\s?191/i.test(i.what+' '+i.action+' '+(i.note||''))&&(!re||re.test(i.what+' '+(i.note||'')))&&pd(i.date)&&pd(i.date)>=from);
const t191Done=(name,r)=>t191Iss(name,pd(r.days[0].date))||(typeof lvSentFor==='function'&&lvSentFor(name,r));
const rtwDone=(name,r)=>t191Iss(name,pd(r.back.date),/return to work/i);
function t191Lists(){const cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-30);const due=[],rtw=[];
  S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&t191Emp(p.name)).forEach(p=>t191Runs(p.name).forEach(r=>{
    if(pd(r.days[2].date)>=cut&&!t191Done(p.name,r))due.push({p,r});
    if(r.back&&pd(r.back.date)>=cut&&!rtwDone(p.name,r))rtw.push({p,r})}));
  return {due:due.sort((a,b)=>pd(b.r.days[2].date)-pd(a.r.days[2].date)),rtw:rtw.sort((a,b)=>pd(b.r.back.date)-pd(a.r.back.date))}}
const t191Due=()=>t191Lists().due;
const t191Short=c=>c==='No Call / No Show'?'NC/NS':c;
const t191Txt=r=>r.days.map(a=>`${pd(a.date).toLocaleDateString('en-US',{weekday:'short'})} ${a.date} ${t191Short(a.code)}`).join(', ');
const t191Span=r=>`${r.days[0].date} to ${r.days[r.days.length-1].date} (${r.days.length} days)`;
function t191Cause(r){const c=r.days.map(a=>a.code);return c.includes('FMLA')?{cause:'',nature:''}:c.includes('Sick')?{cause:'cIllness',nature:'Illness'}:{cause:'',nature:''}}
/* after a code or Excused change on Attendance */
function t191Check(a){if(!a||!t191Emp(a.name))return;
  const runs=t191Runs(a.name);
  if(t191Out(a)){const r=runs.find(x=>x.days.includes(a));if(!r||t191Done(a.name,r))return;
    const key='out|'+a.name+'|'+r.days[0].date;if(T191_SEEN.has(key))return;T191_SEEN.add(key);
    openDim(`<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>T-191 needed: ${esc(a.name)}</h2>
      <p class="sub">${r.days.length} scheduled days in a row out. A T-191 needs to be done and sent to Benefits.</p>
      <ul class="t191l">${r.days.map(x=>`<li><b>${esc(pd(x.date).toLocaleDateString('en-US',{weekday:'long'}))} ${esc(x.date)}</b> ${esc(x.code)}</li>`).join('')}</ul>
      <p class="sub" style="margin:0">If one of these days was excused, tick Excused on that day and this goes away (FMLA days always count).</p>
      <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn ghost" data-t191="${esc(a.name)}" data-t191from="${esc(r.days[0].date)}">Already done, log it</button><button class="btn red" data-t191make="out" data-t191name="${esc(a.name)}" data-t191from="${esc(r.days[0].date)}">Make the T-191</button></div></div></div>`);return}
  if(t191Worked(a)){const r=runs.find(x=>x.back===a);if(!r||rtwDone(a.name,r))return;
    const key='rtw|'+a.name+'|'+r.days[0].date;if(T191_SEEN.has(key))return;T191_SEEN.add(key);
    openDim(`<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>Return to work: ${esc(a.name)}</h2>
      <p class="sub">Back ${esc(a.date)} after being out ${esc(t191Span(r))}. Finish Section C of his T-191.</p>
      <ul class="t191l">
        <li>Get the <b>physician's release</b>. He can't come back without it.</li>
        <li>Section C: <b>first day back</b>, and <b>released for full duty</b> yes or no. If no, the hours he is working per week.</li>
        <li>Send the <b>original T-191 and the physician's release to Benefits</b>.</li>
        <li>If it was an on the job injury (workers' comp): send a <b>copy to Safety</b>, and make sure the First Report of Injury was done.</li>
        <li>Terminal Manager <b>signs and dates</b> it.</li>
        <li>Any <b>light duty or restrictions</b> on the release: note them and tell dispatch before routing him.</li>
      </ul>
      <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn ghost" data-t191rtw="${esc(a.name)}" data-t191from="${esc(r.days[0].date)}">Already done, log it</button><button class="btn red" data-t191make="rtw" data-t191name="${esc(a.name)}" data-t191from="${esc(r.days[0].date)}">Open the T-191</button></div></div></div>`)}}
function t191Run(name,from){return t191Runs(name).find(r=>r.days[0].date===from)}
/* "Already done, log it": the Issues log form, filled in */
function t191Log(name,from,rtw){const r=t191Run(name,from);closeDim();
  openDim(issueForm({name,type:'Driver issue',open:'Closed',what:rtw?`T-191 return to work done: back ${r&&r.back?r.back.date:''}, out ${r?t191Span(r):'from '+from}`:`T-191 done: out ${r?t191Span(r):'from '+from}`}))}
/* "Make the T-191": Drivers › Forms with the T-191 picked and the dates in */
function t191Make(mode,name,from){const r=t191Run(name,from);closeDim();if(!r)return;const c=t191Cause(r);
  const yr=new Date();yr.setFullYear(yr.getFullYear()-1);const prev=t191Runs(name).filter(x=>pd(x.days[0].date)<pd(r.days[0].date)&&pd(x.days[0].date)>=yr);
  fmOpen({name,form:'t191',t191:{mode,firstOut:r.days[0].date,returned:r.back?r.back.date:'',cause:c.cause,nature:c.nature,out12:prev.length?'Yes: '+prev.map(t191Span).join('; '):'No'}})}
/* a T-191 made in Forms logs itself in the Issues log, so it drops off the to-do */
async function t191Made(name,t9){if(!name||!t9)return;
  const what=t9.mode==='rtw'?`T-191 return to work done: back ${t9.returned||''}, first day out ${t9.firstOut||''}`:`T-191 done: first day out ${t9.firstOut||''}`,date=todayStr();
  try{const row=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[date,name]]);
    if(!PREVIEW)await write([{range:`'Driver Issues'!D${row}:I${row}`,values:[['Driver issue',what,'','','Closed',date]]}]);
    S.issues.push({row,date,name,type:'Driver issue',what,action:'',mgr:'',open:'Closed',closed:date});render()}catch(e){toast('T-191 made, but not logged in the Issues log: '+e.message)}}

/* ===== Termination paperwork =====
   Coded Terminated on Attendance, or set to Terminated on People, opens a popup:
   Estes employee = termination PCF; Big E contractor ("Other contractor") = Big E Add/Delete (Delete);
   People Source = two emails (corporate and People Source), no form.
   Done = a Driver Issues entry "Termination paperwork done" dated on or after the term date.
   Making it in Forms (or opening both People Source emails) logs that entry by itself.
   Only terminations from TERM_FROM on are tracked, so older ones don't flood the to-do. */
const TERM_FROM='12/18/2026',TERM_SEEN=new Set();
const termKind=p=>/people source/i.test(p.via||'')?'ps':/contractor/i.test(p.via||'')?'ad':'pcf';
const TERM_LBL={pcf:'Termination PCF',ad:'Big E Add/Delete (delete)',ps:'People Source emails (corporate + People Source)'};
const termDone=p=>{const t=pd(p.term);return S.issues.some(i=>i.name===p.name&&/termination paperwork done/i.test(i.what+' '+(i.note||''))&&pd(i.date)&&(!t||pd(i.date)>=t))};
function termDue(){const from=pd(TERM_FROM);return S.people.filter(p=>p.status==='Terminated'&&pd(p.term)&&pd(p.term)>=from&&!termDone(p)).sort((a,b)=>pdn(b.term)-pdn(a.term))}
function termCheck(p){if(!p||p.status!=='Terminated'||termDone(p))return;const key=p.name+'|'+(p.term||'');if(TERM_SEEN.has(key))return;TERM_SEEN.add(key);
  const k=termKind(p),n=esc(p.name);
  const head={pcf:`Termination PCF needed: ${n}`,ad:`Big E Add/Delete needed: ${n}`,ps:`People Source: send the two emails for ${n}`}[k];
  const sub={pcf:'He\'s an Estes employee, so a termination PCF has to be done. It opens filled in. Add the reason and rehire answer, download it, sign it in Acrobat, and send it.',
    ad:'He\'s a Big E contractor, so no PCF. The Big E Add/Delete form opens set to Delete. Add his SSN and date of birth, download it, and send it.',
    ps:'People Source drivers don\'t get a PCF or an Add/Delete. Send one email to corporate and one to People Source. Both open in Outlook already written.'}[k];
  const btn={pcf:'Make the PCF',ad:'Make the Add/Delete',ps:'Write the emails'}[k];
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>${head}</h2>
    <p class="sub">${sub}</p>
    <ul class="t191l"><li><b>Terminated</b> ${esc(p.term||'')}${p.reason?' · '+esc(p.reason):''}</li><li><b>Group</b> ${esc(p.group||'')} · <b>Via</b> ${esc(p.via||'Estes')}</li></ul>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn ghost" data-termlog="${n}">Already done, log it</button><button class="btn red" data-termmake="${n}">${btn}</button></div></div></div>`)}
function termLog(name){const p=person(name);closeDim();openDim(issueForm({name,type:'Driver issue',open:'Closed',what:`Termination paperwork done (${p?TERM_LBL[termKind(p)]:'PCF'}), terminated ${p&&p.term||''}`}))}
function termMake(name){const p=person(name);closeDim();if(!p)return;fmOpen({name,form:'pcf',term:{date:p.term||'',reason:p.reason||'',kind:termKind(p)}})}
/* made in Forms: log it so it drops off the to-do */
async function termMade(name,kind){const p=person(name);if(!p||termDone(p))return;
  const what=`Termination paperwork done (${TERM_LBL[kind]||kind}), terminated ${p.term||''}`,date=todayStr();
  try{const row=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[date,name]]);
    if(!PREVIEW)await write([{range:`'Driver Issues'!D${row}:I${row}`,values:[['Driver issue',what,'','','Closed',date]]}]);
    S.issues.push({row,date,name,type:'Driver issue',what,action:'',mgr:'',open:'Closed',closed:date});render()}catch(e){toast('Made, but not logged in the Issues log: '+e.message)}}
/* open the same T-191 pop-up from the to-do (kind|name|first day out) */
function t191Open(v){const [kind,name,from]=String(v).split('|'),r=t191Run(name,from);if(!r){toast('Nothing open for '+name+'.');return}
  const a=kind==='rtw'?r.back:r.days[r.days.length-1];if(!a){toast('Nothing open for '+name+'.');return}
  T191_SEEN.delete(kind+'|'+name+'|'+r.days[0].date);t191Check(a)}
