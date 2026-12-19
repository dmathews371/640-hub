/* ===== T-191: 3 unexcused absences in a row =====
   Counts Call Out, No Call / No Show and Sick that are not ticked Excused, on the days the driver was on the schedule.
   Scheduled Off and blank days are skipped (they don't count and don't break the run).
   Any worked day, excused absence, or other time off (Vacation, FMLA, Appointment...) ends the run.
   A T-191 counts as done once an Issues log entry for that driver mentions T-191, dated on or after the first missed day. */
const T191_CODES=['Call Out','No Call / No Show','Sick'],T191_SKIP=['Scheduled Off',''],T191_SEEN=new Set();
const t191Miss=a=>T191_CODES.includes(a.code)&&!a.exc;
function t191Runs(name){
  const rows=S.att.filter(a=>a.name===name&&pd(a.date)).sort((a,b)=>pd(a.date)-pd(b.date)),out=[];let run=[];
  const end=()=>{if(run.length>=3)out.push(run);run=[]};
  rows.forEach(a=>{if(a.code==='Terminated'){end();return}if(T191_SKIP.includes(a.code||''))return;if(t191Miss(a))run.push(a);else end()});end();
  return out}
function t191Done(name,run){const from=pd(run[0].date);return S.issues.some(i=>i.name===name&&/t-?\s?191/i.test(i.what+' '+i.action+' '+(i.note||''))&&pd(i.date)&&pd(i.date)>=from)}
/* open T-191s: runs of 3+ whose third day was in the last 30 days, with no T-191 logged */
function t191Due(){const cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-30);const L=[];
  S.people.filter(p=>p.status==='Active'||p.status==='On leave').forEach(p=>t191Runs(p.name).forEach(run=>{if(pd(run[2].date)>=cut&&!t191Done(p.name,run))L.push({p,run})}));
  return L.sort((a,b)=>pd(b.run[2].date)-pd(a.run[2].date))}
const t191Txt=run=>run.map(a=>`${pd(a.date).toLocaleDateString('en-US',{weekday:'short'})} ${a.date} ${a.code==='No Call / No Show'?'NC/NS':a.code}`).join(', ');
/* after a code or Excused change on Attendance: if this day makes a third in a row, say so */
function t191Check(a){if(!a||!t191Miss(a))return;
  const run=t191Runs(a.name).find(r=>r.includes(a));if(!run||t191Done(a.name,run))return;
  const key=a.name+'|'+run[0].date;if(T191_SEEN.has(key))return;T191_SEEN.add(key);
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>T-191 needed: ${esc(a.name)}</h2>
    <p class="sub">${run.length} scheduled days in a row out without an excuse. A T-191 needs to be done.</p>
    <ul class="t191l">${run.map(x=>`<li><b>${esc(pd(x.date).toLocaleDateString('en-US',{weekday:'long'}))} ${esc(x.date)}</b> ${esc(x.code)}</li>`).join('')}</ul>
    <p class="sub" style="margin:0">If one of these days was excused, tick Excused on that day and this goes away. Once the T-191 is done, log it in the Issues log so it comes off the to-do list.</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Later</button><button class="btn red" data-t191="${esc(a.name)}" data-t191from="${esc(run[0].date)}">Log the T-191</button></div></div></div>`)}
function t191Log(name,from){const run=t191Runs(name).find(r=>r[0].date===from)||[];
  document.querySelectorAll('.dim').forEach(d=>d.remove());
  openDim(issueForm({name,type:'Driver issue',what:`T-191 done: ${run.length||3} unexcused days in a row (${run.length?t191Txt(run):'from '+from})`,open:'Closed'}))}
