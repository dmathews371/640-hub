/* ===== Driver Issues: reasons, tally, coaching card, signed / refused =====
   Reason (col L) = what the issue was about, tied to the Code of Conduct (HR 1.00) or Attendance (HR 5.00).
   Rows with no reason saved get a best guess from their text (shown as "auto" to Dave and Erik).
   Signed (col M) = Signed / Refused, asked only on Written and Final (paper write-ups).
   Refused to sign = termination (640 rule, HR 1.00 lists it): it opens a termination review for Dave and Erik.
   Coaching card methods: SBI feedback (Center for Creative Leadership), GROW (Whitmore), OARS listening
   (motivational interviewing), Just Culture console / coach / discipline, plus Dave's decks
   (hold the fix, behavior-impact-request, 5:1, follow up). */
const RSN=[
 {k:'premium',l:'Premium / 10-2 early',m:'coach',pol:'Code of Conduct (HR 1.00): failure to follow company rules, policies or procedures.',
  say:'On [date], order [#] was delivered at [time], before the window opened. The customer planned for that window, THD counts it as a miss, and it costs you compliance pay.',
  ask:'What made you go early: stop order, two stops close together, trying to finish?',fix:'Check the window before every stop. If you\'re early, wait or call dispatch. Don\'t drop early.'},
 {k:'phone',l:'Phone while driving',m:'direct',pol:'Code of Conduct (HR 1.00): violation of safety policies. Cell phone policy: drivers do not have permission to use a phone while the vehicle is moving.',
  say:'On [date] you were on your phone with the truck moving. That\'s company policy and the law, and it\'s how people get killed.',
  ask:'What do you need so the phone stays down: a mount, Do Not Disturb while driving, pulling over to call back?',fix:'Phone down when the wheels move. Pull over to call or text.'},
 {k:'pretrip',l:'Pre-trip / DVIR',m:'direct',pol:'Code of Conduct (HR 1.00): violation of safety policies and procedures, neglect of duties.',
  say:'On [date] the pre-trip / DVIR wasn\'t done. That inspection is how we catch brakes, tires and lights before they hurt someone. It\'s also a DOT rule.',
  ask:'What\'s getting in the way of doing it every time: time at the gate, the app, not sure how?',fix:'Pre-trip and DVIR every truck, every day, before it moves.'},
 {k:'safety',l:'Other safety rule',m:'direct',pol:'Code of Conduct (HR 1.00): violation of safety policies and procedures.',
  say:'On [date] you [seat belt / speed / Samsara event]. That rule is there so you get home in one piece.',
  ask:'What was going on in that moment?',fix:'Follow the rule every time, no exceptions.'},
 {k:'parking',l:'Unauthorized parking',m:'coach',pol:'Code of Conduct (HR 1.00): insubordination, failure to follow a supervisor\'s instructions.',
  say:'On [date] the truck was parked [where]. You\'d been told where to park and where not to. It blocks the yard and puts us at odds with the site.',
  ask:'What was going on that day? Was the right spot full?',fix:'Park only where you\'ve been told. If it\'s full, call before you park somewhere else.'},
 {k:'refused',l:'Refused route or help',m:'direct',pol:'Code of Conduct (HR 1.00): insubordination, failure to perform jobs assigned.',
  say:'On [date] you were asked to [run / help with] a route and said no. That left a teammate and customers short.',
  ask:'What got in the way, and how do we handle it next time before it turns into a no?',fix:'When a manager assigns work, it gets done. Problems get raised, not refused.'},
 {k:'route',l:'Did not finish route',m:'coach',pol:'Code of Conduct (HR 1.00): neglecting duties, failure to perform jobs assigned.',
  say:'On [date] [#] stops weren\'t finished. Those customers got rescheduled and someone else had to pick them up.',
  ask:'What happened out there? When did you know you weren\'t going to finish?',fix:'Routes get finished unless a manager releases you. Call early if you\'re falling behind.'},
 {k:'late',l:'Late or left early',m:'coach',pol:'Attendance (HR 5.00): tardy over 5 minutes or leaving early = ½ occurrence. Code of Conduct: leaving work without permission.',
  say:'On [date] you [came in late / clocked out early]. When you\'re late or leave early, your route and your teammates come up short.',
  ask:'What\'s getting in the way of being on time? Is something going on we should know about?',fix:'In on time, and nobody leaves before a manager releases them. Running late? Call, don\'t text.'},
 {k:'product',l:'Product left or damaged',m:'coach',pol:'Code of Conduct (HR 1.00): damage to company or customer property, neglecting duties.',
  say:'On [date] product was [left on the yard / put in the wrong place / damaged]. That turns into claims and unhappy customers.',
  ask:'Walk me through that stop. What would have stopped it?',fix:'Product goes where the order says. Nothing gets left on the yard without a manager OK.'},
 {k:'dispatch',l:'No answer to dispatch',m:'coach',pol:'Code of Conduct (HR 1.00): failure to follow a supervisor\'s instructions.',
  say:'On [date] dispatch couldn\'t reach you [or you didn\'t take the reroute]. That caused missed windows.',
  ask:'What made it hard to answer? What would make it work: call back at the next stop, a hands-free setup?',fix:'Call dispatch back as soon as you\'re safely stopped. Follow reroutes.'},
 {k:'paper',l:'Paperwork / check-in missed',m:'coach',pol:'Code of Conduct (HR 1.00): neglecting duties.',
  say:'On [date] your paperwork / check-in didn\'t come back. Without it we can\'t close the route or prove delivery.',
  ask:'What\'s making it easy to miss?',fix:'Paperwork and check-in come back with you every day.'},
 {k:'conduct',l:'Conduct or language',m:'direct',pol:'Code of Conduct (HR 1.00): disorderly or improper conduct; threatening, abusive or profane language; insubordination.',
  say:'On [date] you [what was said or done]. That isn\'t how we treat people here, customers or co-workers.',
  ask:'What was going on for you in that moment?',fix:'Respect every time, even when you\'re frustrated. Walk away and call a manager.'},
 {k:'attendance',l:'Attendance',m:'coach',pol:'Attendance (HR 5.00): 3rd occurrence Coaching, 4th Verbal, 5th Written, 6th Final written (2-day suspension), next one = termination. 1st no call / no show = Final written; 2nd, or 2 days in a row = termination. Calling in means talking to a manager within 2 hours of start; a text counts as a no call / no show.',
  say:'You\'re at [#] occurrences in the last 12 months. Under the attendance policy that puts you at [step]. The next one is [next step].',
  ask:'What\'s causing the call outs and lates? Is there something we can help with: schedule, start time, notice?',fix:'Be here on your scheduled days. If you can\'t, call and talk to a manager within 2 hours of start. Bring a doctor\'s note when you\'re sick.'},
 {k:'scorecard',l:'Scorecard grade',m:'coach',pol:'Code of Conduct (HR 1.00): poor performance, failure to perform to acceptable standards.',
  say:'Your scorecard for [week] came in at [grade]. The biggest drags were [two metrics from the scorecard].',
  ask:'Which one can you fix first this week? What gets in the way of it?',fix:'Pick one metric, agree what good looks like, and check it again next week.'},
 {k:'refusesign',l:'Refused to sign write-up',m:'direct',pol:'Code of Conduct (HR 1.00): refusal to sign acknowledgement of a corrective action form. At 640 this is termination.',
  say:'',ask:'',fix:''},
 {k:'other',l:'Other',m:'coach',pol:'Code of Conduct (HR 1.00).',say:'On [date] you [what happened]. Because of that, [impact].',ask:'Walk me through what happened.',fix:'One clear thing you\'ll do differently.'}
];
const RSN_BY=Object.fromEntries(RSN.map(r=>[r.k,r]));
/* the hourly-manual policies behind each reason (for Dave / Erik's "Read full policy" links) */
const RSN_POL={attendance:['HR 5.00'],late:['HR 5.00','HR 1.00'],phone:['HR 1.00','HR 25.00']};
const rsnPols=k=>RSN_POL[k]||['HR 1.00'];
function polLinks(k,small){if(typeof isAdmin!=='function'||!isAdmin()||typeof rPolicy!=='function'||!k)return '';
  return rsnPols(k).map(n=>`<a href="#" class="pollnk" data-polopen="${esc(n)}">${small?esc(n):'Read full policy '+esc(n)}</a>`).join(small?' ':' · ')}
document.addEventListener('click',e=>{const a=e.target.closest('[data-polopen]');if(!a)return;e.preventDefault();e.stopPropagation();
  closeDim();POL.man='Hourly';POL.q='';POL.hl=[];POL.jump=0;POL.pol='Hourly|'+a.dataset.polopen;view.tab='policy';render();scrollTo(0,0)},true);
const rsnLabel=k=>(RSN_BY[k]||{}).l||'';
/* best guess from the text, for rows saved before reasons existed. '' = a record, not an issue (T-191, termination paperwork, pay add) */
function rsnGuess(i){const t=String(i.what||''),ty=i.type||'';
  if(/^T-191|Termination paperwork done|^Terminated \d|^Add \d/i.test(t))return '';
  if(/^Refused to sign/i.test(t))return 'refusesign';
  if(ty==='Attendance')return 'attendance';
  if(typeof SCI_TYPE!=='undefined'&&ty===SCI_TYPE||/^Scorecard/i.test(t))return 'scorecard';
  if(typeof PE_TYPE!=='undefined'&&ty===PE_TYPE)return 'premium';
  if(/premium|10-2|time window|before 10/i.test(t))return 'premium';
  if(/(using|use of|on (his|her|the)) (cell )?phone|mobile usage|phone while|texting/i.test(t))return 'phone';
  if(/pre.?trip|dvir|post.?trip|inspection/i.test(t))return 'pretrip';
  if(/seat ?belt|speed|samsara|harsh/i.test(t))return 'safety';
  if(/\bpark/i.test(t))return 'parking';
  if(/refus|not available|made other plans|can'?t help/i.test(t))return 'refused';
  if(/product|damage|returns|wrong location/i.test(t))return 'product';
  if(/dispatch|re-?rout|notify|commun/i.test(t))return 'dispatch';
  if(/complet|stops? remaining|could not/i.test(t))return 'route';
  if(/late|clocked out|ended route|left early|early release|days off/i.test(t))return 'late';
  if(/paperwork|check.?in/i.test(t))return 'paper';
  if(/insubordinat|language|disrespect|behavior|abandon/i.test(t))return 'conduct';
  return 'other'}
const rsnOf=i=>i.reason&&RSN_BY[i.reason]?i.reason:rsnGuess(i);
const rsnAuto=i=>!(i.reason&&RSN_BY[i.reason]);
const STEP_ACTS=['Coaching','Verbal','Written','Final','Termination'];

/* ---- tally: last 12 months ---- */
function tallyOf(name){const lb=((S.lists&&S.lists.lookback)||365),from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-lb);
  const iss=(S.issues||[]).filter(i=>i.name===name&&pd(i.date)&&pd(i.date)>=from&&i.action!=='Excused'&&i.action!==(typeof PE_PEND!=='undefined'?PE_PEND:'#'));
  const cnt={};iss.forEach(i=>{const k=rsnOf(i);if(!k||k==='attendance')return;cnt[k]=(cnt[k]||0)+1});
  const steps=(S.issues||[]).filter(i=>i.name===name&&STEP_ACTS.includes(i.action)&&pd(i.date)).sort((a,b)=>pdn(b.date)-pdn(a.date));
  const occ=typeof pointsFor==='function'?pointsFor(name):0;
  return {cnt,last:steps[0],occ,list:Object.entries(cnt).sort((a,b)=>b[1]-a[1])}}
function tallyHtml(name,compact){const t=tallyOf(name);
  const chips=t.list.map(([k,n])=>`<span class="tly ${n>=3?'hi':''}"><b>${n}</b> ${esc(rsnLabel(k))}</span>`).join('');
  const last=t.last?`<span class="tly lst">Last write-up: <b>${esc(t.last.action)}</b> ${esc(mdS(t.last.date))}${t.last.type?' · '+esc(t.last.type):''}</span>`:'<span class="tly lst">No write-ups on file</span>';
  const occ=`<span class="tly lst">Attendance: <b>${t.occ.toFixed(1)}</b> occurrence${t.occ===1?'':'s'}</span>`;
  return `<div class="tlyrow">${chips||(compact?'':'<span class="tly lst">No issues in the last 12 months</span>')}${last}${occ}</div>`}
function tallyCard(name){return `<section class="card blk"><h3>Issue tally, last 12 months</h3>${tallyHtml(name)}<p class="sub" style="margin:8px 0 0">Excused items don't count. Attendance is counted as occurrences (HR 5.00), not as issues.</p></section>`}

/* ---- coaching card ---- */
const CO_STEP={
 Coaching:'A conversation, documented to the file. Keep it a talk, not a lecture.',
 Verbal:'Tell them plainly: "This is a verbal warning, and it goes in your file."',
 Written:'Paper write-up. Before they sign: "Signing means you got this, not that you agree. You can write your side on the form." Refusing to sign is termination.',
 Final:'Paper write-up with a second manager in the room. "Signing means you got this, not that you agree." Say plainly that the next one is termination. For attendance it comes with a 2-day suspension.',
 Termination:'Not a coaching talk. Dave or Erik decide terminations. Keep it short, factual and respectful.'};
function coachHtml(name,rk,step){const r=RSN_BY[rk]||RSN_BY.other,dir=r.m==='direct',st=STEP_ACTS.includes(step)?step:'';
  if(rk==='refusesign')return `<div class="coach"><div class="cohd"><b>Refused to sign</b><span class="tag bad">Termination review</span></div><p>${esc(r.pol)} ${polLinks(rk)} Dave or Erik take it from here. Don't argue with the driver. Write "Driver refused to sign", the date and your name on the form, and have a second manager sign as witness.</p></div>`;
  return `<div class="coach">
  <div class="cohd"><b>How to run this talk</b>${dir?'<span class="tag dk">Direct: safety or conduct rule</span>':'<span class="tag gd">Coach</span>'}${st?`<span class="tag">${esc(st)}</span>`:''}</div>
  ${name?tallyHtml(name,true):''}
  <div class="cosay"><div><span class="k">Say what happened</span>"${esc(r.say)}"</div>
   ${dir?`<div><span class="k">Then say the rule</span>"${esc(r.fix)} The next one moves to the next step."</div><div><span class="k">Ask one thing</span>"${esc(r.ask)}"</div>`
       :`<div><span class="k">Ask, then listen</span>"${esc(r.ask)}"</div><div><span class="k">Agree the fix</span>${esc(r.fix)} Get it in their words.</div>`}</div>
  ${st?`<p class="costep"><b>${esc(st)}:</b> ${esc(CO_STEP[st]||'')}</p>`:''}
  <details><summary>The talk, step by step</summary><ol class="colist">
   <li><b>Set it up.</b> Private, sitting down, 10 minutes. Have the facts with you (date, order #, what the report shows). Don't do it angry, but do it within 2 days.</li>
   <li><b>Say what happened.</b> Where and when, what they did, what it caused. Facts only: no "always", no "attitude".</li>
   <li><b>Ask, then listen.</b> "Walk me through it." "What were you trying to do?" Let them talk for real (hold the fix). Play it back: "So what I'm hearing is…"</li>
   <li><b>Find the fix together.</b> "What got in the way?" "What would you do differently?" "What do you need from me?" Pick one thing, in their words.</li>
   <li><b>Close it.</b> Say the step and what comes next under the policy. Have them say back what you agreed. Set a check-back date within a week.</li></ol></details>
  <details><summary>Mistake, shortcut, or knew better? (Just Culture)</summary><ul class="colist">
   <li><b>Honest mistake</b> (didn't mean to: a slip or lapse). Talk it through and fix the cause: training, route, equipment. Still log it.</li>
   <li><b>Risky shortcut</b> (knew the rule but thought it was OK this time). Coach. Most issues land here.</li>
   <li><b>Knew it was unsafe and did it anyway</b>, or it keeps happening after coaching. That's a choice: go to the step, and call Dave or Erik if it's serious.</li>
   <li>Ask yourself: would 3 other good drivers have done the same thing in the same spot? If yes, look at the setup, not just the driver.</li></ul></details>
  <details><summary>Policy</summary><p style="margin:6px 0 0">${esc(r.pol)}</p>${polLinks(rk)?`<p style="margin:4px 0 0">${polLinks(rk)} <span class="sub" style="margin:0">(only you and Erik see this)</span></p>`:''}</details>
  <details><summary>Don'ts, and after</summary><ul class="colist">
   <li>Don't argue or defend. Don't bring up old stuff that isn't on record. No praise sandwich: say the real thing plainly.</li>
   <li>Don't promise what happens next beyond the policy. Never in front of other drivers.</li>
   <li><b>After:</b> write it up today (the note below). Check back within a week. When they fix it, tell them specifically: "Your windows were clean all week." Aim for 5 good words for every correction.</li></ul></details>
 </div>`}
/* refresh the card + signed box in the open dialog */
function coachSync(root){root=root||document;const box=root.querySelector('.coachbox');if(!box)return;
  const q=s=>{const e=s&&root.querySelector(s);return e?e.value:''};
  const rk=q(box.dataset.rsel)||box.dataset.rk||'other',step=(q(box.dataset.ssel)||box.dataset.step||'').split(' + ').pop();
  box.innerHTML=coachHtml(box.dataset.name||q(box.dataset.nsel),rk,step);
  const sg=root.querySelector('.sgnrow');if(sg)sg.style.display=sgnNeeded(step)?'':'none'}
function coachSlot(o){return `<div class="coachbox full" data-name="${esc(o.name||'')}" data-nsel="${esc(o.nsel||'')}" data-rk="${esc(o.rk||'')}" data-rsel="${esc(o.rsel||'')}" data-ssel="${esc(o.ssel||'')}" data-step="${esc(o.step||'')}">${coachHtml(o.name||'',o.rk||'other',o.step||'')}</div>`}
document.addEventListener('change',e=>{const d=e.target.closest('.drawer,.modal');if(d&&d.querySelector('.coachbox')&&e.target.matches('select'))coachSync(d)});

/* ---- signed / refused (Written and Final only) ---- */
const sgnNeeded=step=>/Written|Final/.test(step||'');
function sgnSlot(step){return `<label class="sgnrow" style="${sgnNeeded(step)?'':'display:none'}">Driver signed the write-up?<select class="in" data-sgn><option value="">Pick…</option><option>Signed</option><option>Refused</option></select></label>`}
function talkSlot(attr){return `<label class="full">What you went over<textarea class="in" ${attr} rows="2" placeholder="Went over: … · Driver said: … · Agreed fix: … · Check back: ${esc(mdS(fd(new Date(Date.now()+7*864e5))))}"></textarea></label>`}
function sgnVal(root){const e=(root||document).querySelector('[data-sgn]');return e?e.value:''}
/* after a Written / Final is saved: record Signed / Refused on that row; Refused opens a termination review for Dave and Erik */
async function sgnAfter(row,name,step,signed){if(!signed)return;
  if(row&&!PREVIEW)await write([{range:`'Driver Issues'!M${row}`,values:[[signed]]}]);const it=(S.issues||[]).find(x=>x.row===row);if(it)it.signed=signed;
  if(signed!=='Refused')return;const d=todayStr(),by=whoName(me);
  const what=`Refused to sign the ${step} write-up given ${d} (logged by ${by}). Code of Conduct (HR 1.00): refusal to sign is termination. Dave / Erik: review and terminate.`;
  const r=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[d,name]]);
  if(!PREVIEW)await write([{range:`'Driver Issues'!D${r}:H${r}`,values:[['Driver issue',what,'',by,'Open']]},{range:`'Driver Issues'!L${r}`,values:[['refusesign']]}]);
  S.issues.push({row:r,date:d,name,type:'Driver issue',what,action:'',mgr:by,open:'Open',closed:'',note:'',reason:'refusesign',signed:''});
  toast('Refused to sign: sent to Dave and Erik as a termination review')}
/* for the to-do: drivers who need a termination decision */
function termReviews(){const out=[];
  (S.issues||[]).filter(i=>i.open==='Open'&&rsnOf(i)==='refusesign').forEach(i=>out.push({name:i.name,m:'Refused to sign · '+i.date,row:i.row}));
  (S.people||[]).filter(p=>p.status==='Active'||p.status==='On leave').forEach(p=>{const s=stepState(p.name);if(s.term&&!out.some(x=>x.name===p.name))out.push({name:p.name,m:s.term})});
  return out}

/* ---- styles ---- */
(()=>{const st=document.createElement('style');st.textContent=`
.tlyrow{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.tly{font-size:12.5px;border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:#fff;white-space:nowrap}
.tly b{font-variant-numeric:tabular-nums}.tly.hi{border-color:#C8102E;color:#C8102E}.tly.lst{background:#f6f5f2;border-color:transparent}
.coach{border:1px solid var(--line);border-left:4px solid #FFB81C;border-radius:10px;padding:10px 12px;margin:4px 0;background:#fffdf7;font-size:13.5px;line-height:1.45}
.coach .cohd{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.coach .cohd b{font-size:14px;margin-right:auto}
.coach .tag.dk{background:#2B2B2B;color:#fff}.coach .tag.gd{background:#FFB81C;color:#2B2B2B}
.coach .cosay{display:grid;gap:6px;margin:8px 0}.coach .cosay .k{display:block;font-size:11.5px;color:#6b6b6b;font-weight:600}
.coach .costep{margin:6px 0;padding:6px 8px;background:#f6f5f2;border-radius:8px}
.coach details{margin-top:6px}.coach summary{cursor:pointer;font-weight:600;font-size:13px}.coach .colist{margin:6px 0 0 18px;padding:0}.coach .colist li{margin:3px 0}
.coachbox.full,.sgnrow{grid-column:1/-1}.rsnt{display:block;font-size:11.5px;color:#6b6b6b;margin-top:3px}.rsnt i{font-style:normal;opacity:.7}textarea.in{font-family:inherit}.pollnk{font-size:12px;color:#2B2B2B;text-decoration:underline;text-decoration-color:#FFB81C;text-underline-offset:2px}.rsnt .pollnk{margin-left:4px}`;document.head.appendChild(st)})();
