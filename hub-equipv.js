/* ===== Equipment, one line per unit (Dave 12/22/2026, from the mockup he approved) =====
   Every unit with a problem is one row: where it is (Reported → Sent to vendor → At vendor → Back), how long, the next step as a button.
   Same lists and buttons as before underneath (eqWork in hub-equip.js, Repairs, Loves tracker); only the layout changed.
   Fleetio is not written to (no API, Dave's call): after Email vendor / Already at vendor / Fixed, a pop-up reminds the manager to change
   the status in Fleetio and opens it. "Later" leaves a flag and a to-do line, kept as an Equipment note (issue 'fleetupd'). */
const EQ2={view:'list',filt:'',ty:'',who:'',back:false,open:{}};
const EQ2_ST=['Reported','Sent to vendor','At vendor','Back / ready'];
const FLEETIO_URL='https://secure.fleetio.com/login';
const EQ2_CATS=[['Tractors','Tractor'],['Trailers','Trailer'],['Box trucks','Box truck'],['Straight trucks','Straight truck'],['Moffetts','Moffett']];
const eq2md=s=>String(s||'').split(',')[0].replace(/\/\d{4}$/,'');
/* Fleetio status changes still waiting on the manager: the latest 'fleetupd' note per unit says "Change to X" */
/* when a "Done" was clicked: date + "Clicked 8:31 AM" (from 12/23). Older notes have no time: count them as end of that day */
function eqClickAt(n){const d=pd(n.date);if(!d)return 0;const m=String(n.note||'').match(/Clicked (\d{1,2}):(\d{2})\s*([AP]M)/i);
  if(!m)return d.getTime()+864e5-1;let h=+m[1]%12;if(/p/i.test(m[3]))h+=12;return d.getTime()+(h*60+(+m[2]))*6e4}
function eqFleetPending(){const last={};(EQ.notes||[]).filter(n=>n.issue==='fleetupd').forEach(n=>{last[n.unit]=n});
  const by=Object.fromEntries((EQ.fleet||[]).map(x=>[x.unit,x])),ok=(f,to)=>to==='Active'?!eqDown(f.status):eqDown(f.status);
  return Object.values(last).map(n=>{const m=String(n.action||'').match(/^(Change to|Changed in Fleetio:) (.+)$/);if(!m)return null;
      const p={u:n.unit,to:m[2],date:n.date,by:n.by,said:/^Changed/.test(m[1])},f=by[p.u];
      if(f&&ok(f,p.to))return null;   /* Fleetio shows it: done */
      if(!p.said)return p;            /* not done yet */
      /* manager clicked Done: doubt it only when a report pulled after the click still shows the old status */
      if(!f||!EQ.at||EQ.at<=eqClickAt(n))return null;p.doubt=true;p.now=f.status;return p}).filter(Boolean)}
/* the reminder pop-up. units = [[kind,unit],...] */
function eqFleetAsk(units,to){if(!units||!units.length)return;const L=units.map(([k,u])=>[k||'Unit',String(u).toUpperCase()]);
  const save=async(action)=>{const tm=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});for(const [,u] of L){const row=[todayStr(),u,'fleetupd',action,/^Changed/.test(action)?'Clicked '+tm:'',String(me||'').split('@')[0]];
      try{if(!PREVIEW)await appendRows("'Equipment notes'!A:F",[row],{log:false});(EQ.notes=EQ.notes||[]).push({date:row[0],unit:u,issue:'fleetupd',action,note:row[4],by:row[5]})}catch(e){toast('Not saved: '+e.message);return}}
    logAdd(L.map(([,u])=>['Equipment notes',u,action,'','Fleetio reminder']))};
  save('Change to '+to).then(()=>{if(view.tab==='equip')render()});
  openDim(`<div class="dim ctr"><div class="modal eqfl" data-stop role="dialog" aria-label="Change it in Fleetio" style="max-width:470px">
    <h2 style="margin:0 0 6px">Now change it in Fleetio</h2>
    <p style="font-size:15px;margin:6px 0">Set ${L.map(([k,u])=>`<b class="eqflu">${esc(k)} ${esc(u)}</b>`).join(', ')} to <b class="eqflu">${esc(to)}</b> in Fleetio.</p>
    <ol style="margin:8px 0 10px;padding-left:20px"><li>Click <b>Open Fleetio</b> (opens a new window).</li><li>Find ${L.length>1?'each unit':'unit <b>'+esc(L[0][1])+'</b>'}, change Status to <b>${esc(to)}</b>, save.</li><li>Come back and click <b>Done, I changed it</b>.</li></ol>
    <p class="sub" style="margin:0">Later keeps a "Fleetio not updated" flag on the unit and a line on your to-do until you do it. Tonight's Fleetio report shows whether it was really changed.</p>
    <div class="actions"><button class="btn ghost" data-eqfl="later">Later</button><a class="btn dark" href="${FLEETIO_URL}" target="_blank" rel="noopener" style="text-decoration:none">Open Fleetio ↗</a><button class="btn red" data-eqfl="done">Done, I changed it</button></div></div></div>`);
  EQ2._fl={L,to,save}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eqfl]');if(!b)return;e.stopPropagation();const k=b.dataset.eqfl;
  if(k==='again'){const P=eqFleetPending().filter(p=>!b.dataset.u||p.u===b.dataset.u);if(!P.length)return;const by=Object.fromEntries((EQ.fleet||[]).map(x=>[x.unit,x]));
    const to=P[0].to;closeDim();eqFleetAsk(P.filter(p=>p.to===to).map(p=>[by[p.u]?eqKind(by[p.u].type):'Unit',p.u]),to);return}
  const f=EQ2._fl;closeDim();if(!f)return;
  if(k==='done')f.save('Changed in Fleetio: '+f.to).then(()=>{toast('Thanks. Marked changed in Fleetio.');if(view.tab==='equip')render();if(typeof tdRedraw==='function')tdRedraw()});
  else toast('Flag stays on it, and it\'s on your to-do until it\'s done.')},true);

/* every unit with a problem, one row each */
function eqUnits(mine){const W=eqWork(mine),D=W.D,by=D?D.by:Object.fromEntries((EQ.fleet||[]).map(x=>[x.unit,x])),M={},ok=u=>!mine||eqMine(String(u||'').toUpperCase());
  const get=(u,label)=>{u=String(u).toUpperCase();if(!M[u]){const f=by[u];M[u]={u,label:label||(f?eqKind(f.type)+' '+u:'Unit '+u),cat:f?eqCat(f.type):(/trailer/i.test(label||'')?'Trailers':/tractor/i.test(label||'')?'Tractors':'Other'),f,stage:-1,probs:[],flags:[],acts:[],story:[],vendor:'',days:-1,eta:'',late:false,mgr:f&&f.mgr||''}}return M[u]};
  const up=(x,st,vendor,days,eta,late)=>{if(st>x.stage){x.stage=st;x.vendor=vendor||x.vendor}if(days>x.days)x.days=days;if(eta&&!x.eta)x.eta=eta;if(late)x.late=true};
  const B=(attrs,t,cls)=>`<button type="button" class="btn ${cls||'ghost'} sm" ${attrs}>${t}</button>`,mgr=typeof rpMgr==='function'&&rpMgr();
  /* reported, not sent yet */
  W.send.forEach(s=>{const x=get(s.unit,s.type+' '+s.unit);up(x,0,s.vendor,eqDays(s.reps[s.reps.length-1].date),'',false);
    x.probs.push({t:[s.prob,s.what].filter(Boolean).join(': '),sub:s.reps.length>1?s.reps.map(r=>eq2md(r.date)+' '+(r.name||r.by||'')).join(' · '):(s.name||s.by||''),sev:s.sev});
    if(s.reps.length>1)x.flags.push(['',s.reps.length+' reports, one repair']);
    if(mgr)x.acts.push(B(`data-rp="mail" data-v="${esc(s.vendor)}" data-id="${esc(s.ids)}"`,'Email '+(s.vendor===LOVES?'Loves':s.vendor),'red'),B(`data-rp="atven" data-v="${esc(s.vendor)}" data-id="${esc(s.ids)}"`,'Already at '+(s.vendor===LOVES?'Loves':s.vendor)));
    s.reps.forEach(r=>x.story.push([r.date,'C',`Reported: ${r.what||r.prob}${r.name?' ('+r.name+')':''}`]))});
  /* down: Loves tracker, outside vendors, or down in Fleetio with nothing sent */
  W.down.forEach(r=>{const x=get(r.u,r.label);
    if(r.kind==='loves'){up(x,2,'Loves',r.days,r.upd&&/ETC \d/.test(r.upd)?r.upd.replace(/ passed$/,''):'',r.late);x.probs.push({t:r.what,sub:'Loves'+(r.whoSub?' · '+r.whoSub:'')});
      x.acts.push(B(`data-eq="fixed" data-u="${esc(r.u)}" data-k="${esc(r.k)}"`,EQ.arm===r.k?'Tap again: it\'s back':'It\'s back'));
      const o=(T.trk||[]).find(o=>trkKey(o)===r.k);if(o){x.story.push([o['Date Down'],'L',`On the Loves tracker: ${o['Reason / Complaint']||o['Repair Category']||'down'}`]);if(o['ETC Date'])x.story.push([o['ETC Date'],'L','Loves ETC'+(r.late?' (passed)':'')]);if(o['Repair Status'])x.story.push(['','L','Loves: '+o['Repair Status']])}}
    else if(r.kind==='def'){const d=r.x,at=/^(Diagnosed|Waiting on parts|At the shop)$/.test(d.stage||'');up(x,at?2:1,d.vendor,r.days,d.eta?'Back '+eq2md(d.eta):'',r.late);
      x.probs.push({t:r.what,sub:d.vendor+(d.stage?' · '+d.stage:'')});x.acts.push((typeof ruBtn==='function'?ruBtn(d):''),mgr?B(`data-rp="fixed" data-id="${esc(d.id)}"`,RP.arm===d.id?'Tap again: it\'s back':'It\'s back'):'');
      x.story.push([d.date,'C',`Reported: ${d.what||d.prob}${d.name?' ('+d.name+')':''}`]);if(d.sentAt)x.story.push([d.sentAt,'H',`Sent to ${d.vendor}${d.sentBy?' by '+whoName(d.sentBy):''}`]);
      String(d.hist||'').split('\n').filter(Boolean).forEach(h=>{const m=h.match(/^(\d{1,2}\/\d{1,2}(?:\/\d{4})?)\s*[·-]?\s*(.*)$/);x.story.push([m?m[1]:'','H',m?m[2]:h])})}
    else{up(x,0,'',-1,'',false);x.probs.push({t:r.what||'Down in Fleetio',sub:'Down in Fleetio, no repair sent from the hub'});x.acts.push(B(`data-rp="addu" data-u="${esc(r.u)}"`,'Send it for repair','red'))}});
  /* went out while down */
  W.out.forEach(r=>{const x=get(r.u,r.label);x.hot=true;x.flags.unshift(['r',`Went out while down: ${r.when}${r.who?' with '+r.who:''}`]);
    if(r.kind==='loves')x.acts.unshift(B(`data-eq="stilldown" data-u="${esc(r.u)}" data-k="${esc(r.k)}"`,'Pulled it','red'))});
  /* back this week */
  const wk=new Date(pd(todayStr()));wk.setDate(wk.getDate()-7);
  (CI.defs||[]).filter(d=>d.status==='Fixed'&&d.closedAt&&pd(eq2md(d.closedAt)+'/'+new Date().getFullYear())>=wk&&ok(d.unit)&&!M[String(d.unit).toUpperCase()]).forEach(d=>{const x=get(d.unit,d.type+' '+d.unit);
    x.stage=3;x.back=eq2md(d.closedAt);x.vendor=d.vendor;x.probs.push({t:[d.prob,d.what].filter(Boolean).join(': '),sub:'Back '+x.back+(d.closedBy?' · '+whoName(d.closedBy):'')});x.story.push([d.date,'C','Reported: '+(d.what||d.prob)]);x.story.push([d.closedAt,'H','Back / fixed']);});
  /* Fleetio: what it says vs where the unit is; reminders not done yet */
  const pend=Object.fromEntries(eqFleetPending().map(p=>[p.u,p]));
  Object.values(M).forEach(x=>{const f=x.f;
    if(pend[x.u])x.flags.push(['w',pend[x.u].doubt?`Marked changed in Fleetio ${eq2md(pend[x.u].date)}, but Fleetio still says ${pend[x.u].now}`:`Fleetio not updated yet: set it ${pend[x.u].to}`,`<button type="button" class="lnk" data-eqfl="again" data-u="${esc(x.u)}">change it now</button>`]);
    else if(!f&&EQ.fleet)x.flags.push(['w','Not in Fleetio']);
    else if(f&&x.stage>=1&&x.stage<3&&!eqDown(f.status))x.flags.push(['w',`Fleetio still says ${f.status}`]);
    else if(f&&x.stage===3&&eqDown(f.status))x.flags.push(['w',`Back, but Fleetio still says ${f.status}`]);
    {const pm=pmOf(x.u);if(pm&&pm.txt)x.flags.push(['w',pm.txt])}
    if(x.late&&x.stage<3)x.flags.push(['w',x.eta?`${x.eta.replace(/^Back /,'Back date ')} passed`:'No ETA']);
    x.acts=[...new Set(x.acts.filter(Boolean))];x.story.sort((a,b)=>(pd(eq2md(a[0])+'/'+new Date().getFullYear())||0)-(pd(eq2md(b[0])+'/'+new Date().getFullYear())||0))});
  const L=Object.values(M).filter(x=>ok(x.u)).sort((a,b)=>(!!b.hot-!!a.hot)||((a.stage===3)-(b.stage===3))||(b.late-a.late)||((a.stage===0?0:1)-(b.stage===0?0:1))||b.days-a.days);
  return {W,D,L,pend:Object.values(pend)}}

function rEquip2(){if(!PREVIEW&&CI.rows&&!CI.rl&&Date.now()-(CI.at||0)>60000){CI.rl=1;ciLoad(true).finally(()=>{CI.rl=0;if(view.tab==='equip')render()})}
  if(!EQ.fleet&&!EQ.busy&&EQ.err!=='none'&&!EQ.err){eqLoad().then(()=>{if(view.tab==='equip')render()})}
  if(!T.trk&&!T.trkErr&&!T.trkBusy)thdTracker().then(()=>{if(view.tab==='equip')render()}).catch(()=>{});if(!CI.rows)ciLoad().then(()=>{if(view.tab==='equip')render()});if(!TR.rows)trLoad().then(()=>{if(view.tab==='equip')render()});
  if(!EQPM.rows&&!EQPM.busy&&!EQPM.tried)pmLoad().then(()=>{if(view.tab==='equip'&&(EQPM.rows||EQPM.err&&EQPM.err!=='no mail'))render()});
  const A=isAdmin(),F=EQ.fleet||[],R=eqUnits(false),W=R.W,q=EQ.q.trim().toUpperCase(),V=EQ2.view;
  const act=R.L.filter(x=>x.stage<3);
  const fleetLine=EQ.at?`Fleetio report from ${esc(new Date(EQ.at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'}))}${EQ.up?' (you uploaded it)':''}.${eqCanUp()?' <button type="button" class="btn ghost sm" data-equp="open">Upload Fleetio report</button>':''}`:EQ.err&&EQ.err!=='none'?`<span style="color:var(--red)">Couldn't read the Fleetio report (${esc(EQ.err)}).</span> <button class="btn ghost sm" data-eq="reload">Try again</button>`:EQ.busy?'Reading the Fleetio report…':'';
  /* type cards */
  const downU=new Set(act.filter(x=>x.stage>=1).map(x=>x.u));F.filter(x=>eqDown(x.status)).forEach(x=>downU.add(x.unit));
  const types=EQ2_CATS.map(([c,one])=>{const L=F.filter(x=>eqCat(x.type)===c);if(!L.length)return '';const dn=L.filter(x=>downU.has(x.unit)).length,run=L.length-dn,rep=act.filter(x=>x.cat===c&&x.stage===0).length;
    return `<button type="button" class="eq2ty ${EQ2.ty===c?'on':''}" data-eq2ty="${esc(c)}"><div class="n">${esc(c)}</div><div class="tot">${L.length}</div><div class="br"><i style="width:${run/L.length*100}%"></i><u style="width:${dn/L.length*100}%"></u></div>
      <div class="m">${run} ready · ${dn?`<b>${dn} down</b>`:'0 down'} · ${Math.round(run/L.length*100)}% ready</div>${rep?`<div class="m">${rep} reported, still running</div>`:''}${(()=>{if(!EQPM.rows)return '';const U=new Set(L.map(x=>x.unit)),od=new Set(EQPM.rows.filter(x=>x.st==='Overdue'&&U.has(x.u)).map(x=>x.u)).size,sn=new Set(EQPM.rows.filter(x=>x.st==='Snoozed'&&U.has(x.u)).map(x=>x.u)).size;
      return `<div class="m eq2pm">${od?`<b class="pmo">${od} PM past due</b> <span class="lnk" data-eq2pm="${esc(c)}">see units</span>`:'PM: all current'}${sn?` · ${sn} snoozed <span class="lnk" data-eq2pm="sn:${esc(c)}">see them</span>`:''}</div>`})()}</button>`}).join('');
  const S=[['hot','Went out while down',act.filter(x=>x.hot).length,1],['send','Waiting to be sent',act.filter(x=>x.stage===0).length,1],['d3','Down '+overN()+'+ days',act.filter(x=>x.stage>=0&&x.stage<3&&x.days>=overN()).length,1],['down','Down at a vendor',act.filter(x=>x.stage>=1).length,0],['late','Past their ETA',act.filter(x=>x.late).length,1]];
  if(R.pend.length)S.push(['fl','Fleetio not updated',R.pend.length,1]);
  const mgrs=[...new Set(R.L.map(x=>x.mgr).filter(Boolean))].sort();
  let L=R.L.filter(x=>(EQ2.back||x.stage<3||V==='board')&&(!EQ2.ty||x.cat===EQ2.ty)&&(!EQ2.who||x.mgr===EQ2.who)&&(!q||x.u.includes(q)||x.label.toUpperCase().includes(q)||x.probs.some(p=>(p.t+' '+p.sub).toUpperCase().includes(q))));
  const fl=EQ2.filt;if(fl==='hot')L=L.filter(x=>x.hot);if(fl==='send')L=L.filter(x=>x.stage===0);if(fl==='down')L=L.filter(x=>x.stage>=1&&x.stage<3);if(fl==='late')L=L.filter(x=>x.late);if(fl==='fl')L=L.filter(x=>x.flags.some(f=>/^Fleetio not updated/.test(f[1])));if(fl==='d3')L=L.filter(x=>x.stage>=0&&x.stage<3&&x.days>=overN());
  let o=`<div class="eqhead"><div style="flex:1 1 360px;min-width:0"><h1 style="margin:0">Equipment</h1><p class="sub" style="margin:4px 0 0">One line per unit: where it is, how long, what happens next. Click a line for its whole story. ${fleetLine}</p></div>
    <div class="eq2seg" role="tablist">${[['list','List'],['board','Board'],['all','All units']].map(([k,l])=>`<button type="button" class="${V===k?'on':''}" data-eq2v="${k}">${l}</button>`).join('')}</div>
    <button class="btn red" data-rp="addu" data-u="">Report a problem</button></div>
  ${types?`<div class="eq2types">${types}</div>`:''}
  ${fl==='d3'?`<div class="eq2alert" style="background:var(--card);border-color:var(--line)">Showing units down ${overN()} days or more. <button type="button" class="lnk" data-eq2f="d3">Show everything</button></div>`:''}<div class="eq2stats">${S.map(([k,l,n,b])=>`<button type="button" class="eq2st ${b&&n?'bad':''} ${fl===k?'on':''}" data-eq2f="${k}"><div class="v">${n}</div><div class="k">${l}</div></button>`).join('')}</div>
  ${act.filter(x=>x.hot).map(x=>`<div class="eq2alert"><b>Pull it:</b> ${esc(x.label)} is down, but it ${esc((x.flags.find(f=>f[0]==='r')||['',''])[1].replace(/^Went out while down: /,''))}.</div>`).join('')}
  <div class="eq2tools"><label class="sr" for="eqQ">Find a unit or driver</label><input class="in" id="eqQ" placeholder="Find a unit, problem or driver" value="${esc(EQ.q)}" style="width:250px">
    <button type="button" class="chip ${!EQ2.who?'on':''}" data-eq2who="">Everyone</button>${mgrs.map(m=>`<button type="button" class="chip ${EQ2.who===m?'on':''}" data-eq2who="${esc(m)}">${esc(m.split(' ')[0])}'s units</button>`).join('')}${A?eq2Pip(F):''}
    ${V==='list'?`<label class="cb" style="margin-left:auto"><input type="checkbox" data-eq2back ${EQ2.back?'checked':''}> Show units back this week</label>`:''}
    ${A?`<span style="${V==='list'?'':'margin-left:auto'}">${B2('data-askupd="loves"','Ask Loves for updates')} ${B2('data-askupd="out"','Ask vendors for updates')}</span>`:''}</div>`;
  if(EQ.busy&&!F.length&&!R.L.length)o+='<div class="card" style="padding:14px">Reading the Fleetio report and the Loves tracker…</div>';
  if(V==='all')o+=eq2All(F,R,q);
  else if(V==='board')o+=eq2Board(L);
  else o+=L.length?L.map(eq2Row).join(''):`<div class="eq2empty">${R.L.length?'Nothing matches. Clear the filter or search.':'Nothing down and nothing waiting. Every unit is running.'}</div>`;
  /* Fleetio upkeep (Dave and Erik): the old Records to clean up, folded */
  if(A&&F.length&&W.recG.length){const op=!!EQ.open.rec;const B=(attrs,t)=>`<button type="button" class="btn ghost sm" ${attrs}>${t}</button>`;const U_=(u,label)=>`<button type="button" class="lnk eqU" data-equ="${esc(String(u).toUpperCase())}"><b>${esc(label)}</b></button>`;
    const tbl=(hd,rows)=>`<div class="scroll"><table class="t eqt"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;const sub=t=>t?`<div class="sub" style="margin:0">${esc(t)}</div>`:'';
    o+=`<details class="card eqbox eqsec" data-eqsec="rec" ${op?'open':''}><summary><b class="eqsum">Fleetio upkeep</b> <span class="tag ${W.rec.length?'warn':'ok'}">${W.rec.length} to fix</span> <span class="sub" style="margin:0">Dave and Erik only</span></summary>
    <p class="sub" style="margin:8px 0 4px">Records that don't match, on units with no open repair. The trucks are fine; the paperwork isn't. Mark what you did and it drops off until tonight's Fleetio report. If the report still shows it wrong, it comes back with a note.</p>
    ${W.recG.map(g=>`<div class="recg"><h3>${esc(g.title)} <span class="tag warn">${g.items.length}</span></h3><p class="sub" style="margin:2px 0 0"><b>Why it matters:</b> ${esc(g.why)}</p><p class="sub" style="margin:2px 0 8px"><b>What to check:</b> ${esc(g.check)}</p>
      ${tbl(['Unit','What the records show','Done'],g.items.map(r=>`<tr><td>${U_(r.u,r.label)}</td><td>${esc(r.t)}${r.todo?sub(r.todo):''}${r.again?`<div class="recagain">${esc(r.again)}</div>`:''}</td><td class="eqact">${r.ctl?`<select class="in" data-eqfix="${esc(r.u)}" data-iss="${esc(r.ctl[0])}" style="max-width:220px"><option value="">Mark what you did…</option>${r.ctl[1].map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:r.add?B(`data-eq="trkadd" data-u="${esc(r.u)}"`,'Add to tracker'):''}</td></tr>`))}</div>`).join('')}</details>`}
  return o+(EQ.unit&&W.D?eqPanel(EQ.unit,W.D):'')}
const B2=(attrs,t)=>`<button type="button" class="btn ghost sm" ${attrs}>${t}</button>`;
const EQ2_SRC={F:'Fleetio',L:'Loves',C:'Check-in',H:'Hub'};
function eq2Row(x){const f=x.f,cls=x.hot?'hot':x.late&&x.stage<3?'late':'';const open=!!EQ2.open[x.u];
  const bar=`<div class="eq2bar">${EQ2_ST.map((_,i)=>`<i class="${i<x.stage?'on':i===x.stage?'cur':''}"></i>`).join('')}</div>`;
  const use=(W_U()[x.u]||[])[0];
  return `<div class="eq2row ${cls} ${open?'open':''}" data-eq2u="${esc(x.u)}"><div class="eq2rh" data-eq2tog="${esc(x.u)}">
    <div class="eq2unit"><b>${esc(x.label)}</b><div class="sub" style="margin:0">${esc([x.mgr&&x.mgr.split(' ')[0]+'\'s',x.vendor==='Loves'||x.vendor===LOVES?'Loves':x.vendor].filter(Boolean).join(' · '))}</div></div>
    <div class="eq2prob">${x.probs.slice(0,2).map(p=>`<div><b>${esc(p.t||'')}</b></div><div class="sub" style="margin:0">${esc(p.sub||'')}</div>`).join('')}${x.probs.length>2?`<div class="sub" style="margin:0">+${x.probs.length-2} more</div>`:''}
      ${x.flags.length?`<div class="eq2flags">${x.flags.map(f=>`<span class="eq2flag ${f[0]}">${esc(f[1])}${f[2]?' · '+f[2]:''}</span>`).join('')}</div>`:''}</div>
    <div>${bar}<div style="font-size:12.5px;margin-top:4px"><b>${esc(x.stage<0?'Reported':EQ2_ST[x.stage])}</b>${x.stage===1||x.stage===2?' · '+esc(x.vendor===LOVES?'Loves':x.vendor):''}</div></div>
    <div class="eq2days">${x.stage===3?`✓<small> back ${esc(x.back||'')}</small>`:x.days<0?'<small class="sub">—</small>':x.days===0?'New<small> today</small>':`${x.days}<small> day${x.days===1?'':'s'}</small>`}<div class="eq2eta ${x.late&&x.stage<3?'late':''}">${x.stage===3?'':esc(x.eta||(x.stage>0?'No ETA':''))}</div></div>
    <div class="eqact eq2act">${x.acts.join(' ')}</div></div>
    ${open?`<div class="eq2rb"><div><b class="eq2h">Its story</b><ul class="eq2tl">${x.story.length?x.story.map(s=>`<li><span class="d">${esc(eq2md(s[0]))}</span><span class="eq2src ${s[1]}">${EQ2_SRC[s[1]]}</span><span>${esc(s[2])}</span></li>`).join(''):'<li class="sub">Nothing logged yet.</li>'}
      ${use?`<li><span class="d">${esc(eq2md(use.date))}</span><span class="eq2src C">Check-in</span><span>Last used${use.name?' by '+esc(use.name):''}</span></li>`:''}</ul></div>
      <div><b class="eq2h">What each system says right now</b><table class="eq2truth"><tr><td>Hub</td><td><b>${esc(x.stage<0?'Reported':EQ2_ST[x.stage])}</b></td></tr>
      <tr><td>Fleetio</td><td class="${x.flags.some(z=>/Fleetio/.test(z[1]))?'x':''}">${f?esc(f.status)+(f.since?' '+esc(eqSinceTxt(f)):'')+(f.op?' · '+esc(f.op):''):'Not in Fleetio'}</td></tr>
      ${f&&f.svc?`<tr><td>Serviced by</td><td>${esc(f.svc)}</td></tr>`:''}${f&&f.link?`<tr><td>Linked to</td><td>${f.link.split(/[,;|]\s*/).filter(Boolean).map(u=>`<button type="button" class="lnk" data-equ="${esc(u.toUpperCase())}">${esc(u)}</button>`).join(', ')}</td></tr>`:''}
      <tr><td>Loves tracker</td><td>${(T.trk||[]).some(o=>String(o['Unit #']).toUpperCase()===x.u)?'On it':'Not on it'}</td></tr>
      <tr><td>Last check-in</td><td class="${x.hot?'x':''}">${use?esc(eq2md(use.date))+(use.name?' · '+esc(use.name):''):'None in 2 weeks'}</td></tr></table>
      <p class="sub" style="margin:6px 0 0">Red = doesn't match the hub. <a href="${FLEETIO_URL}" target="_blank" rel="noopener">Open Fleetio ↗</a></p>
      <div style="margin-top:8px">${B2(`data-rp="addu" data-u="${esc(x.u)}"`,'Report another problem')} ${B2(`data-equ="${esc(x.u)}"`,'Full history')}</div></div></div>`:''}</div>`}
function W_U(){try{return eqData().U}catch(e){return {}}}
function eq2Board(L){return `<p class="sub" style="margin:0 0 8px">Where every open repair is stuck. Click a card for its line in the list.</p><div class="eq2board">${EQ2_ST.map((s,i)=>{const C=L.filter(x=>Math.max(0,x.stage)===i&&(i<3||EQ2.back||true));
  return `<div class="eq2col"><h3>${esc(s)}<span>${C.length}</span></h3>${C.map(x=>`<div class="eq2card ${x.hot?'hot':x.late&&x.stage<3?'late':''}" data-eq2card="${esc(x.u)}"><b>${esc(x.label)}</b> <span class="sub" style="margin:0">· ${x.stage===3?'back '+esc(x.back||''):x.days>=0?x.days+' days':''}</span><div>${esc((x.probs[0]||{}).t||'')}</div><div class="sub" style="margin:0">${esc(x.vendor===LOVES?'Loves':x.vendor||'')}${x.eta&&x.stage<3?' · '+esc(x.eta):''}</div>${x.flags.length?`<div class="eq2flags">${x.flags.map(f=>`<span class="eq2flag ${f[0]}">${esc(f[1])}</span>`).join('')}</div>`:''}</div>`).join('')||'<div class="sub" style="padding:6px">Nothing here</div>'}</div>`}).join('')}</div>`}
function eq2All(F,R,q){const D=R.D,U=D?D.U:{},M=Object.fromEntries(R.L.map(x=>[x.u,x]));
  let L=F.filter(x=>eqCat(x.type)!=='Cars'&&!/^(expense|rental)$/i.test(x.type)&&(!EQ2.pm||((pmOf(x.unit)||{})[EQ2.pm==='sn'?'sn':'od']||[]).length)&&(!EQ2.ty||eqCat(x.type)===EQ2.ty)&&(!EQ2.who||(EQ2.who==='__nomgr'?!x.mgr&&!eq2OkSet().has('u:'+x.unit):EQ2.who==='__noloc'?!x.loc&&!eq2OkSet().has('u:'+x.unit):EQ2.who==='__none'?!x.mgr||!x.loc:EQ2.who.startsWith('m:')?x.mgr===EQ2.who.slice(2):EQ2.who.startsWith('l:')?x.loc===EQ2.who.slice(2):x.mgr===EQ2.who))&&(!q||x.unit.includes(q)||x.op.toUpperCase().includes(q)));
  L=L.sort((a,b)=>a.unit.localeCompare(b.unit,undefined,{numeric:true}));
  if(!F.length)return '<div class="eq2empty">The Fleetio report isn\'t loaded yet.</div>';
  return `<p class="sub" style="margin:0 0 8px">Every unit Fleetio has for 640, running or not (${L.length} shown). Red ✗ = Fleetio doesn't match the hub.${EQ2.pm?` Showing only units with a PM ${EQ2.pm==='sn'?'snoozed. Review why each one is snoozed':'past due'}. <span class="lnk" data-eq2pm="">Show all</span>`:''}${/^__no/.test(EQ2.who)?` Showing units with no ${EQ2.who==='__noloc'?'domicile':'manager'} in Fleetio. "This is fine" takes a unit off the list for good. <span class="lnk" data-eq2who="">Show all</span>`:EQ2.who&&/^[ml]:/.test(EQ2.who)?` Showing units where Fleetio says ${EQ2.who[0]==='m'?'manager':'domicile'} "${esc(EQ2.who.slice(2))}". <span class="lnk" data-eq2who="">Show all</span>`:''}${EQPM.at?` PM from Fleetio's Service Reminders, ${esc(new Date(EQPM.at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'}))}.`:EQPM.err&&EQPM.err!=='none'?' PM report: '+esc(EQPM.err):''}</p><div class="scroll"><table class="t eq2ft"><thead><tr><th>Unit</th><th>Type</th><th>Hub says</th><th>Fleetio says</th><th>Driver</th><th>Manager</th><th>Domicile</th><th>Last used</th><th>PM</th></tr></thead><tbody>
  ${L.slice(0,600).map(f=>{const x=M[f.unit],hub=x&&x.stage<3?(x.stage<0?'Reported':EQ2_ST[x.stage])+(x.stage>0&&x.vendor?' · '+(x.vendor===LOVES?'Loves':x.vendor):''):'Running',bad=x?x.flags.some(z=>/Fleetio/.test(z[1])):eqDown(f.status),use=(U[f.unit]||[])[0],idle=!use||eqDays(use.date)>7;
    return `<tr><td><button type="button" class="lnk eqU" data-equ="${esc(f.unit)}"><b>${esc(f.unit)}</b></button></td><td>${esc(eqKind(f.type))}</td><td>${esc(hub)}</td><td class="${bad?'x':''}">${esc(f.status)}${bad?' ✗':''}${eqDown(f.status)&&f.since?`<div class="sub" style="margin:0">${esc(eqSinceTxt(f))}</div>`:''}${f.svc?`<div class="sub" style="margin:0">${esc(f.svc)}</div>`:''}</td><td>${esc(f.op||'FDC pool')}</td><td class="${f.mgr?'':'x'}">${esc(f.mgr||'none')}</td><td class="${f.loc?'':'x'}">${esc(f.loc||'none')}${/^__no/.test(EQ2.who)?` <span class="lnk" data-eq2ok="${esc('u:'+f.unit)}">This is fine</span>`:''}</td><td class="${idle?'w':''}">${use?esc(eq2md(use.date))+(eqDays(use.date)>7?` (idle ${eqDays(use.date)} days)`:''):'Not in 2 weeks'}</td><td class="${(pmOf(f.unit)||{}).txt?'w':''}">${EQPM.rows?(EQ2.pm==='sn'?((pmOf(f.unit)||{}).sn||[]).map(z=>`${esc(z.task)}: snoozed until ${esc(z.snooze||'?')}${z.due?' · was due '+esc(eq2md(z.due)):''}`).join('<br>'):esc(((pmOf(f.unit)||{}).txt||'Current').replace(/^PM /,''))):'—'}</td></tr>`}).join('')}</tbody></table></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq2v],[data-eq2ty],[data-eq2f],[data-eq2who],[data-eq2tog],[data-eq2card]');if(!b)return;
  if(e.target.closest('button,a,select,input')&&b.dataset.eq2tog!==undefined&&e.target.closest('button,a,select,input')!==b)return;
  e.stopPropagation();const d=b.dataset;
  if(d.eq2v)EQ2.view=d.eq2v;else if(d.eq2ty!==undefined)EQ2.ty=EQ2.ty===d.eq2ty?'':d.eq2ty;else if(d.eq2f)EQ2.filt=EQ2.filt===d.eq2f?'':d.eq2f;else if(d.eq2who!==undefined){EQ2.who=d.eq2who;if(/^(__no|[ml]:)/.test(d.eq2who))EQ2.view='all'}
  else if(d.eq2tog)EQ2.open[d.eq2tog]=!EQ2.open[d.eq2tog];else if(d.eq2card){EQ2.view='list';EQ2.open[d.eq2card]=true;if(d.eq2card)setTimeout(()=>{const r=document.querySelector(`[data-eq2u="${CSS.escape(d.eq2card)}"]`);if(r)r.scrollIntoView({block:'center'})},60)}
  render()},false);
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.eq2back!==undefined){EQ2.back=e.target.checked;render()}});
/* ===== PM from Fleetio's daily "Service Reminders" report (Dave 12/22, emailed 7:30 PM, 640 only) =====
   Turned In, Sold and For Sale units are not part of the fleet and are left out. Snoozed PMs on units still in the fleet are shown as snoozed, not as current. */
const EQPM={rows:null,at:0,busy:false,err:''};
async function pmLoad(){if(EQPM.busy||EQPM.tried&&Date.now()-EQPM.tried<10*60000)return;EQPM.tried=Date.now();if(PREVIEW||typeof mailOn!=='function'||!mailOn()){EQPM.err='no mail';return}EQPM.busy=true;
  try{const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${encodeURIComponent('subject:"Service Reminders" newer_than:10d')}&maxResults=3`);if(!r.ok)throw new Error('mail '+r.status);
    const id=(((await r.json()).messages)||[])[0]?.id;if(!id){EQPM.err='none';return}
    const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),e=await gmAttach(m),f=e&&(e.files||[]).find(x=>/\.xlsx$/i.test(x.name));if(!f)throw new Error('no Excel file on the Service Reminders email');
    await loadXLSX();const wb=XLSX.read(f.bytes,{type:'array'}),g=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
    EQPM.rows=pmParse(g);EQPM.at=+m.internalDate||Date.now();EQPM.err=''}
  catch(x){EQPM.err=x.message}finally{EQPM.busy=false}}
function pmParse(g){const h=(g[0]||[]).map(x=>String(x).trim()),all=n=>h.reduce((a,x,i)=>(x===n&&a.push(i),a),[]),c=n=>h.indexOf(n),st=all('Status'),pmw=i=>g.slice(1,80).filter(r=>/^(overdue|upcoming|snoozed|due soon)$/i.test(String(r[i]||'').trim())).length;
  /* Fleetio has two "Status" columns and doesn't keep them in the same order: the PM one holds Overdue / Upcoming / Snoozed / Due Soon */
  if(st.length>1&&pmw(st[1])>pmw(st[0]))st.reverse();
  const I={rs:st[0],vs:st[1],task:c('Service Task'),due:c('Due Date'),last:c('Last Completed At'),wo:c('Incomplete Work Order #'),sn:c('Snoozed Until'),u:c('Vehicle'),grp:c('Group'),type:c('Type'),meter:c('Meter Variance'),mu:c('Meter Variance Unit')};
  return g.slice(1).map(r=>({u:String(r[I.u]||'').trim().toUpperCase(),st:String(r[I.rs]||''),vst:String(r[I.vs]||''),task:String(r[I.task]||''),due:String(r[I.due]||''),last:String(r[I.last]||''),wo:String(r[I.wo]||''),snooze:String(r[I.sn]||'').split(' ')[0],grp:String(r[I.grp]||''),type:String(r[I.type]||'')}))
    .filter(x=>x.u&&/HD Dedicated\|640/.test(x.grp)&&!/turned in|^sold$|for sale/i.test(x.vst))}
function pmOf(u){if(!EQPM.rows)return null;const L=EQPM.rows.filter(x=>x.u===u);if(!L.length)return null;
  const od=L.filter(x=>x.st==='Overdue').sort((a,b)=>(pd(a.due)||0)-(pd(b.due)||0)),sn=L.filter(x=>x.st==='Snoozed'),ds=L.filter(x=>x.st==='Due Soon');
  return {od,sn,ds,txt:od.length?`PM overdue since ${eq2md(od[0].due)}${od[0].wo?' · work order '+od[0].wo+' open':''}`:sn.length?`PM snoozed until ${sn[0].snooze}`:ds.length?`PM due ${eq2md(ds[0].due)}`:''}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq2pm]');if(!b)return;e.stopPropagation();const c=b.dataset.eq2pm,sn=/^sn:/.test(c);EQ2.pm=c?(sn?'sn':'od'):'';EQ2.ty=c.replace(/^sn:/,'');EQ2.view='all';render()},true);

/* Fleetio names (Dave 12/22-23): manager names are strict (chips and who owns a unit depend on them). A domicile is fine as long as it has
   the store number in it. "This is fine" (Settings › Fleetio ok) takes a unit or a name off these lists for good. The fix is in Fleetio. */
const eq2OkSet=()=>{try{return new Set(JSON.parse((S.cfg&&S.cfg['fleetio ok'])||'[]'))}catch(e){return new Set()}};
function eq2Names(F){const ok=eq2OkSet(),U=F.filter(x=>eqCat(x.type)!=='Cars'&&!/^(expense|rental)$/i.test(x.type)&&!ok.has('u:'+x.unit));
  const noMgr=U.filter(x=>!x.mgr),noLoc=U.filter(x=>!x.loc);
  const known=[...new Set([...(typeof mgPeople==='function'?mgPeople():[]),...(typeof staffNames==='function'?staffNames():[])])];
  const cnt=k=>{const m={};U.forEach(x=>{const v=x[k];if(v)m[v]=(m[v]||0)+1});return m},bad=[];
  Object.entries(cnt('mgr')).forEach(([v,n])=>{if(known.includes(v)||ok.has('m:'+v))return;const hit=known.find(k=>mgK(k)===mgK(v))||known.find(k=>mgK(v).length>3&&mgK(k).startsWith(mgK(v)));bad.push({k:'m',v,n,why:hit?'should be "'+hit+'"':'not a manager on the hub'})});
  Object.entries(cnt('loc')).forEach(([v,n])=>{if(/\d{3,4}/.test(v)||ok.has('l:'+v))return;bad.push({k:'l',v,n,why:'no store number'})});
  return {noMgr,noLoc,bad}}
function eq2Pip(F){if(!F.length)return '';const N=eq2Names(F);if(!N.noMgr.length&&!N.noLoc.length&&!N.bad.length)return '';
  return `${N.noMgr.length?`<button type="button" class="chip pipc ${EQ2.who==='__nomgr'?'on':''}" data-eq2who="__nomgr">No manager <b>${N.noMgr.length}</b></button>`:''}${N.noLoc.length?`<button type="button" class="chip pipc quiet ${EQ2.who==='__noloc'?'on':''}" data-eq2who="__noloc">No domicile <b>${N.noLoc.length}</b></button>`:''}${N.bad.length?`<button type="button" class="chip pipc ${EQ2.namesOpen?'on':''}" data-eq2names="1">Names to fix <b>${N.bad.length}</b></button>`:''}
    ${EQ2.namesOpen?`<div class="eq2names"><p class="sub" style="margin:0 0 6px">Manager names must match the hub exactly. A domicile is fine as long as it has the store number. Fix them in Fleetio (<a href="https://secure.fleetio.com/login" target="_blank" rel="noopener">open Fleetio</a>); this list clears as the nightly report comes in.</p>${N.bad.map(b=>`<div class="eq2nm"><b>${b.k==='m'?'Manager':'Domicile'} "${esc(b.v)}"</b> <span class="sub" style="margin:0">${b.n} unit${b.n===1?'':'s'} · ${esc(b.why)}</span> <span class="lnk" data-eq2who="${esc(b.k+':'+b.v)}">see units</span> · <span class="lnk" data-eq2ok="${esc(b.k+':'+b.v)}">This is fine</span></div>`).join('')||'<p class="sub">All names match.</p>'}</div>`:''}`}
async function eq2OkAdd(k){const o=eq2OkSet();o.add(k);const old=(S.cfg&&S.cfg['fleetio ok'])||'[]',v=JSON.stringify([...o]);
  try{await setCfg('Fleetio ok',v);S.cfg['fleetio ok']=v;if(typeof logAdd==='function')logAdd([['Settings','Fleetio ok',k,'','This is fine']]);toast('Taken off the list');render()}catch(e){toast('Not saved: '+e.message)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq2ok]');if(!b)return;e.stopPropagation();eq2OkAdd(b.dataset.eq2ok)},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-eq2names]');if(!b)return;e.stopPropagation();EQ2.namesOpen=!EQ2.namesOpen;render()},true);

/* ===== Upload the Fleetio Vehicle Report by hand (Dave only, 12/23). Saved to the database like the nightly email, so every hub sees it. ===== */
const eqCanUp=()=>typeof DB_LIVE!=='undefined'&&DB_LIVE&&typeof tvMe==='function'&&tvMe()===TV_TOP;   /* Dave only; the database also refuses anyone else */
function eqUpOpen(){openDim(`<div class="dim ctr"><div class="modal" data-stop role="dialog" aria-label="Upload Fleetio report" style="max-width:480px">
  <h2 style="margin:0 0 6px">Upload Fleetio report</h2>
  <p class="sub" style="margin:0 0 10px">In Fleetio, export the <b>640 and 642 Vehicle Report</b> (CSV or Excel), then drop it here. Every manager's page updates right away. Tonight's email replaces it as usual.</p>
  <label class="equpz" id="eqUpZ"><input type="file" accept=".csv,.xlsx,.xls" id="eqUpF" hidden><b>Drop the file here</b><span class="sub" style="margin:0">or click to pick it</span></label>
  <div id="eqUpMsg" class="sub" style="margin:8px 0 0"></div>
  <div class="actions"><button class="btn ghost" data-equp="close">Close</button></div></div></div>`);
  const z=document.getElementById('eqUpZ');
  ['dragover','dragenter'].forEach(e=>z.addEventListener(e,v=>{v.preventDefault();z.classList.add('on')}));
  ['dragleave','drop'].forEach(e=>z.addEventListener(e,v=>{v.preventDefault();z.classList.remove('on')}));
  z.addEventListener('drop',v=>{const f=v.dataTransfer.files[0];if(f)eqUpFile(f)});
  document.getElementById('eqUpF').addEventListener('change',v=>{const f=v.target.files[0];if(f)eqUpFile(f)})}
let eqXlsx=null;
function eqXlsxLib(){return eqXlsx=eqXlsx||new Promise((ok,no)=>{if(window.XLSX)return ok(window.XLSX);const t=document.createElement('script');
  t.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';t.onload=()=>ok(window.XLSX);t.onerror=()=>{eqXlsx=null;no(new Error('Couldn\'t load the Excel reader. Export it as CSV instead.'))};document.head.appendChild(t)})}
/* check the file is the Vehicle Report with 640 units. Returns the unit count; never touches the loaded report. */
function eqUpCheck(csv){const keep=[EQ.fleet,EQ._al,EQ._alN];try{eqParse(csv);const n=(EQ.fleet||[]).length,h=String(csv.split(/\r?\n/)[0]||'');
    if(!/\bName\b/i.test(h)||!/Status/i.test(h)||!/Group/i.test(h))throw new Error('This isn\'t the Fleetio Vehicle Report (no Name, Status and Group columns).');
    if(!n)throw new Error('No 640 units in this file. Make sure it\'s the 640 and 642 Vehicle Report.');return n}
  finally{[EQ.fleet,EQ._al,EQ._alN]=keep}}
async function eqUpFile(file){const msg=document.getElementById('eqUpMsg'),say=(t,bad)=>{if(msg){msg.innerHTML=t;msg.style.color=bad?'var(--red)':''}};
  try{say('Reading '+esc(file.name)+'…');let csv;
    if(/\.csv$/i.test(file.name))csv=(await file.text()).replace(/^\uFEFF/,'');
    else if(/\.xlsx?$/i.test(file.name)){const X=await eqXlsxLib(),nf='mm/dd/yyyy hh:mm:ss AM/PM',wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true,dateNF:nf});csv=X.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]],{dateNF:nf})}
    else throw new Error('Pick a .csv or .xlsx file.');
    const n=eqUpCheck(csv);say(`Found ${n} units for 640. Saving…`);
    const b=new TextEncoder().encode(csv);let bin='';for(let i=0;i<b.length;i+=8192)bin+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
    const name='fleetio-vehicle-report-uploaded.csv',body=btoa(bin).replace(/.{76}/g,'$&\r\n');
    const eml=['MIME-Version: 1.0','Subject: 640 THD | [Uploaded] 640 and 642 Vehicle Report','Date: '+new Date().toUTCString(),'Content-Type: multipart/mixed; boundary="b640up"','',
      '--b640up','Content-Type: text/plain; charset=utf-8','','Uploaded on the hub by Dave ('+file.name+')','--b640up',
      `Content-Type: text/csv; name="${name}"`,`Content-Disposition: attachment; filename="${name}"`,'Content-Transfer-Encoding: base64','',body,'--b640up--',''].join('\r\n');
    if(!PREVIEW){const {error}=await DBC.rpc('hub_fleet_upload',{p_data:btoa(eml),p_name:file.name});if(error)throw new Error(error.message)}
    else EQ._upEml=eml;
    IB.meta=null;if(!PREVIEW)await eqLoad(true);else{eqParse(csv);EQ.at=Date.now();EQ.up=true}
    closeDim();toast(`Fleetio report updated: ${n} units.`);if(view.tab==='equip')render();if(typeof tdRedraw==='function')tdRedraw()}
  catch(e){say(esc(e.message),true)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-equp]');if(!b)return;e.stopPropagation();if(b.dataset.equp==='open'){if(eqCanUp())eqUpOpen()}else closeDim()},true);

/* to-do lines open the list they're about (12/23): hot, d3 (down 3+ days), send, late, fl, rec (Fleetio upkeep) */
function eqGoList(f){view.tab='equip';EQ2.view='list';EQ2.ty='';EQ2.who='';EQ.q='';EQ2.filt=f==='rec'?'':f;if(f==='rec')EQ.open.rec=1;render();
  setTimeout(()=>{const el=f==='rec'?document.querySelector('[data-eqsec="rec"]'):document.querySelector('.eq2stats');if(el)el.scrollIntoView({block:'start'})},60)}
