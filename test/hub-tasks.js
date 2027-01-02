/* ===== Assigned tasks (Dave, 12/21/2026) =====
   Inside the To-do: "+ Assign a task" and "Assigned by me" tabs, and "Assigned to you" at the top of My to-do.
   - Who can assign: Dave and Erik, plus anyone with "Assign tasks" ticked on Settings › Who sees which pages.
   - A task goes to people or a manager group (Settings › Managers by group). A group task is done when ONE person finishes it.
   - Urgent tasks pop the To-do open when they sign in. Past due tasks show on Home under Needs you.
   - "Also send an email" opens a ready Outlook email (body on the clipboard), Dave and Erik copied. Nothing is sent by itself.
   - Tasks are typed in the hub only. Nothing is read from anyone's inbox.
   Saved on the "Tasks" tab: A id, B created, C by, D to (sign-ins, ;), E to label, F task, G details, H driver, I due,
   J urgent, K status (Open / Done / Can't do / Cancelled / Closed), L seen, M done by, N done at, O replies, P can't do reason. */
const TA={rows:null,err:'',busy:false,f:null,open:null,draft:{},filt:'open',first:true};
const TA_RANGE="'Tasks'!A2:Q";   /* Q: repeats (day / week / month), added 12/23 audit */
if(typeof RG!=='undefined')RG.Tasks={key:'A',to:'A',list:()=>TA.rows||[],id:x=>[x.id],col:"'Tasks'!A2:A",start:2};
const taLo=v=>String(v||'').trim().toLowerCase();
function taStamp(d){d=d||new Date();let h=d.getHours();const ap=h>=12?'PM':'AM';h=h%12||12;return `${d.getMonth()+1}/${d.getDate()}/${d.getFullYear()} ${h}:${String(d.getMinutes()).padStart(2,'0')} ${ap}`}
const taTxt=v=>"'"+String(v==null?'':v); /* stored as text so Sheets never turns it into a number or date */
function taParse(s){const d=new Date(String(s||'').replace(',',''));return isNaN(d)?null:d}
async function taLoad(){if(PREVIEW||!token||TA.busy)return;TA.busy=true;
  try{const [v]=await batchGet([TA_RANGE]);TA.err='';
    TA.rows=(v||[]).map((r,i)=>({rpt:String(r[16]||''),row:i+2,id:String(r[0]||''),at:String(r[1]||''),by:taLo(r[2]),to:String(r[3]||'').split(/[;,\s]+/).map(taLo).filter(Boolean),lbl:String(r[4]||''),title:String(r[5]||''),det:String(r[6]||''),drv:String(r[7]||''),due:String(r[8]||''),urg:/^y/i.test(String(r[9]||'')),status:String(r[10]||'Open')||'Open',seen:String(r[11]||''),dby:taLo(r[12]),dat:String(r[13]||''),rep:String(r[14]||''),why:String(r[15]||'')})).filter(t=>t.id)}
  catch(e){TA.err=String(e.message||e)}
  TA.busy=false;const c=document.getElementById('tdCt');if(c)c.textContent=tdCount()||'';
  if(TA.first){TA.first=false;try{renderWho()}catch(e){}}
  if(document.getElementById('tdBox')&&!taTyping())tdRedraw();
  taAuto()}
setInterval(()=>{if(token&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle())&&S.lists)taLoad()},2*60*1000);
function taTyping(){const a=document.activeElement;return (TD.tab==='asg')||!!(a&&a.closest&&a.closest('#tdBox')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))}

/* who is who */
function taCanAssign(){return isAdmin()||pagesFor(me).includes('asg')}
function taName(em){const n=whoName(em);return n&&!n.includes('@')&&n!==String(em).split('@')[0]?n:String(em).split('@')[0]}
function taPeople(){const pa=pageAccess(),out=new Set(admins());Object.keys(pa).forEach(em=>{if((pa[em]||[]).length)out.add(taLo(em))});
  return [...out].filter(Boolean).map(em=>({em,n:taName(em)})).sort((a,b)=>a.n.localeCompare(b.n))}
function taGroups(){const P=taPeople(),G=mgGroups();return Object.keys(G).map(g=>({k:'g:'+g,n:g+' managers',ems:P.filter(p=>(G[g]||[]).some(w=>mgK(w)===mgK(p.n))).map(p=>p.em)}))}
function taResolve(keys){const ems=new Set(),G=taGroups(),P=taPeople();keys.forEach(k=>{if(k==='all')P.forEach(p=>ems.add(p.em));else if(k.startsWith('g:'))((G.find(g=>g.k===k)||{}).ems||[]).forEach(e=>ems.add(e));else ems.add(k)});return [...ems]}
function taKeyName(k){if(k==='all')return 'Everyone';if(k.startsWith('g:'))return k.slice(2)+' managers';return taName(k)}

/* lists */
const taIsMe=t=>t.to.includes(taLo(me));
function taMine(){return (TA.rows||[]).filter(t=>t.status==='Open'&&taIsMe(t)).sort((a,b)=>(b.urg-a.urg)||((taParse(a.due)||9e15)-(taParse(b.due)||9e15)))}
function taOver(t){const d=taParse(t.due);return t.status==='Open'&&d&&d<new Date()}
function taByMe(){return (TA.rows||[]).filter(t=>t.by===taLo(me))}
function taWhen(s){const d=taParse(s);if(!d)return s||'';const t=new Date(),y=new Date();y.setDate(y.getDate()-1);const tm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  if(d.toDateString()===t.toDateString())return 'today '+tm;const tw=new Date();tw.setDate(tw.getDate()+1);if(d.toDateString()===tw.toDateString())return 'tomorrow '+tm;if(d.toDateString()===y.toDateString())return 'yesterday '+tm;return (d.getMonth()+1)+'/'+d.getDate()+' '+tm}
function taLeft(t){const d=taParse(t.due);if(!d)return '';const m=Math.round((d-new Date())/60000);if(m<0)return 'past due';if(m<60)return m+' min left';if(m<24*60)return Math.round(m/60)+' hr left';return ''}
function taLastRep(t){const l=t.rep.split('\n').filter(Boolean);return l[l.length-1]||''}

/* to-do sections: Assigned to you (everyone), past due and can't do (the person who assigned it) */
function taSections(){const L=[];if(!TA.rows)return L;const mine=taMine();
  if(mine.length)L.push({k:'tamine',t:'Assigned to you',n:mine.length,bad:true,go:['task','mine','Open'],items:mine.map(t=>({b:t.title,m:'from '+taName(t.by)+(t.due?' · due '+taWhen(t.due):'')+(t.urg?' · urgent':''),go:['task','mine']}))});
  const by=taByMe(),ov=by.filter(taOver),cd=by.filter(t=>t.status==="Can't do");
  if(ov.length)L.push({k:'taover',t:'Tasks you assigned: past due',n:ov.length,bad:true,go:['task','by','Assigned by me'],items:ov.map(t=>({b:t.title,m:(t.lbl||t.to.map(taName).join(', '))+' · due '+taWhen(t.due)+(t.seen?'':' · not opened yet'),go:['task','by']}))});
  if(cd.length)L.push({k:'taback',t:"Tasks they can't do",n:cd.length,bad:true,go:['task','by','Assigned by me'],items:cd.map(t=>({b:t.title,m:taName(t.dby)+': '+(t.why||'no reason given'),go:['task','by']}))});
  return L}

/* the tab bar at the top of the to-do */
function taBar(){if(!taCanAssign())return '';const tab=TD.tab||'mine',n=taByMe().filter(t=>t.status==='Open'||t.status==="Can't do").length,mine=tdCount();
  const b=(k,l,c)=>`<button type="button" class="ta-tab${tab===k?' on':''}" data-ta="tab" data-k="${k}">${l}${c!==''&&c!=null?` <span class="ta-c${k==='mine'&&c?' r':''}">${c}</span>`:''}</button>`;
  return `<div class="ta-tabs" role="tablist">${b('mine','My to-do',mine||'')}${b('asg','+ Assign a task','')}${b('by','Assigned by me',n||'')}</div>`}
function taPane(){return TD.tab==='asg'?taForm():taTrack()}

/* My to-do: the Assigned to you cards */
function taMineHtml(){const L=taMine();if(!L.length)return '';
  return `<section class="tds ta-mine"><h3>Assigned to you <span class="tdn">${L.length}</span></h3>${L.map(t=>{const o=TA.open&&TA.open.id===t.id?TA.open.k:'';const over=taOver(t),left=taLeft(t);
    return `<article class="ta-card${t.urg||over?' hot':''}"><div class="ta-meta">${t.urg?'<span class="ta-badge r">URGENT</span>':''}${over?'<span class="ta-badge r">PAST DUE</span>':''}${t.drv?`<span>About <button type="button" class="lnk" data-ta="drv" data-n="${esc(t.drv)}">${esc(t.drv)}</button></span>`:''}<span class="ta-from">from ${esc(taName(t.by))} · ${esc(taWhen(t.at))}</span></div>
      <b class="ta-title">${esc(t.title)}</b>${t.rpt?` <span class="sub">· repeats ${{day:"every work day",week:"weekly",month:"monthly"}[t.rpt]||t.rpt}</span>`:""}${t.det?`<p class="ta-det">${esc(t.det)}</p>`:''}
      ${t.due?`<p class="ta-due${over||t.urg?' r':''}">Due ${esc(taWhen(t.due))}${left&&!over?' · '+left:''}</p>`:''}${t.to.length>1?`<p class="sub" style="margin:2px 0 0">Sent to ${esc(t.lbl||t.to.map(taName).join(', '))}. Done when one of you finishes it.</p>`:''}
      ${t.rep?t.rep.split('\n').filter(Boolean).map(r=>`<p class="ta-rep${/: Reopened|: Sent back/.test(r)?' r':''}">${esc(r)}</p>`).join(''):''}
      ${o?`<div class="ta-in"><label class="sub" for="taIn">${o==='why'?'Why can\'t you do it? It goes back to '+esc(taName(t.by))+'.':o==='done'?'Note for '+esc(taName(t.by))+': what you did or found (optional)':'Reply to '+esc(taName(t.by))}</label><textarea id="taIn" class="in" rows="2" data-ta-draft="${esc(t.id+o)}">${esc(TA.draft[t.id+o]||'')}</textarea>
        <div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="cancelIn">Cancel</button><button type="button" class="btn ${o==='why'?'red':'dark'} sm" data-ta="${o==='why'?'cant':o==='done'?'doneNote':'reply'}" data-id="${esc(t.id)}">${o==='why'?'Send back':o==='done'?'Mark done':'Send reply'}</button></div></div>`
       :`<div class="ta-btns"><button type="button" class="btn dark ta-done" data-ta="openIn" data-k="done" data-id="${esc(t.id)}">Done</button><button type="button" class="btn ghost" data-ta="openIn" data-k="rep" data-id="${esc(t.id)}">Reply</button><button type="button" class="btn ghost" data-ta="openIn" data-k="why" data-id="${esc(t.id)}">Can't do</button></div>`}</article>`}).join('')}</section>`}

/* + Assign a task */
function taDefDue(){const d=new Date();if(d.getHours()>=16)d.setDate(d.getDate()+1);return {d:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,t:'17:00'}}
function taForm(){const f=TA.f||(TA.f={to:[],title:'',det:'',drv:'',...(o=>({dd:o.d,dt:o.t}))(taDefDue()),urg:false,mail:false,rpt:''});
  const P=taPeople().filter(p=>p.em!==taLo(me)),G=taGroups(),who=f.to.length===1?taKeyName(f.to[0]).split(' ')[0]:f.to.length?f.to.length+' picks':'';
  const n=taResolve(f.to).filter(e=>e!==taLo(me)).length;
  return `<form class="ta-form" data-ta-form onsubmit="return false">
  <div class="ta-f"><label for="taWho">Who is it for?</label><div class="ta-chips">${f.to.map(k=>`<span class="ta-chip">${esc(taKeyName(k))}<button type="button" data-ta="unpick" data-k="${esc(k)}" aria-label="Remove ${esc(taKeyName(k))}">✕</button></span>`).join('')}
    <select id="taWho" class="in" data-ta="pick"><option value="">${f.to.length?'Add another…':'Pick a person or a group…'}</option><optgroup label="Groups">${G.map(g=>`<option value="${esc(g.k)}" ${g.ems.length?'':'disabled'}>${esc(g.n)}${g.ems.length?' ('+g.ems.length+')':' (nobody signed in)'}</option>`).join('')}<option value="all">Everyone</option></optgroup><optgroup label="People">${P.map(p=>`<option value="${esc(p.em)}">${esc(p.n)}</option>`).join('')}</optgroup></select></div>
    ${f.to.some(k=>k.startsWith('g:')||k==='all')?`<p class="sub" style="margin:4px 0 0">${n} people get it. It's done when one of them finishes it.</p>`:''}</div>
  <div class="ta-f"><label for="taTitle">What needs to happen?</label><input id="taTitle" class="in" maxlength="140" value="${esc(f.title)}" data-ta-f="title" placeholder="Fix a driver's truck key on the Routing page"></div>
  <div class="ta-f"><label for="taDet">Details <span class="sub">(optional)</span></label><textarea id="taDet" class="in" rows="3" data-ta-f="det">${esc(f.det)}</textarea><p class="sub" style="margin:3px 0 0">No claim details, SSNs or birth dates here. Point them to Idelic or your email instead.</p></div>
  <div class="ta-2"><div class="ta-f"><label for="taDrv">About a driver <span class="sub">(optional)</span></label><input id="taDrv" class="in" list="taDrvL" value="${esc(f.drv)}" data-ta-f="drv"><datalist id="taDrvL">${S.people.filter(p=>p.status!=='Terminated').map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist></div>
    <div class="ta-f"><label for="taDd">Due</label><div class="ta-due2"><input id="taDd" type="date" class="in" value="${esc(f.dd)}" data-ta-f="dd"><input type="time" class="in" aria-label="Due time" value="${esc(f.dt)}" data-ta-f="dt"></div></div></div>
  <fieldset class="ta-f ta-urg"><legend>How urgent?</legend><label class="${f.urg?'':'on'}"><input type="radio" name="taU" value="0" data-ta-f="urg" ${f.urg?'':'checked'}> Normal</label><label class="${f.urg?'on':''}"><input type="radio" name="taU" value="1" data-ta-f="urg" ${f.urg?'checked':''}> Urgent <span class="sub">(pops up when they open the hub)</span></label></fieldset>
  <div class="ta-f"><label for="taRpt">Repeats</label><select id="taRpt" class="in" data-ta-f="rpt">${[['','Doesn\'t repeat'],['day','Every work day (Mon to Sat)'],['week','Every week'],['month','Every month']].map(([k,l])=>`<option value="${k}" ${(f.rpt||'')===k?'selected':''}>${l}</option>`).join('')}</select><p class="sub" style="margin:3px 0 0">When it's marked done, the next one is made with the next due date.</p></div>
  <label class="cb ta-mail"><input type="checkbox" data-ta-f="mail" ${f.mail?'checked':''}> Also send an email (opens Outlook ready to send, you and Erik copied)</label>
  <div class="ta-btns end"><button type="button" class="btn ghost" data-ta="clear">Clear</button><button type="button" class="btn red" data-ta="assign" ${n&&f.title.trim()?'':'disabled'}>${n?'Assign to '+esc(who):'Assign'}</button></div></form>`}

/* Assigned by me */
function taStatus(t){if(t.status==='Open'){if(taOver(t))return ['PAST DUE','r'];return t.seen?['SEEN','y']:['NOT OPENED','g']}
  return {Done:['DONE','ok'],"Can't do":["CAN'T DO",'y'],Cancelled:['CANCELLED','g'],Closed:['CLOSED','g']}[t.status]||[t.status.toUpperCase(),'g']}
function taTrack(){const all=taByMe(),f=TA.filt,cut=new Date();cut.setHours(0,0,0,0);
  const open=all.filter(t=>t.status==='Open'||t.status==="Can't do"),doneT=all.filter(t=>t.status==='Done'&&(taParse(t.dat)||0)>=cut),rptT=open.filter(t=>t.rpt);
  const L=(f==='open'?open:f==='done'?doneT:f==='rpt'?rptT:all).slice().sort((a,b)=>{const r=t=>t.status==="Can't do"?0:taOver(t)?1:t.status==='Open'?2:3;return r(a)-r(b)||(taParse(b.at)||0)-(taParse(a.at)||0)}).slice(0,60);
  const fb=(k,l,n)=>`<button type="button" class="ta-pill${f===k?' on':''}" data-ta="filt" data-k="${k}">${l}${n!=null?' '+n:''}</button>`;
  return `<div class="ta-track"><div class="ta-pills">${fb('open','Open',open.length)}${fb('done','Done today',doneT.length)}${rptT.length?fb('rpt','Repeating',rptT.length):''}${fb('all','All',null)}</div>
  ${TA.err?`<p class="sub">Couldn't read the Tasks tab: ${esc(TA.err)}</p>`:''}${!L.length?`<p class="sub" style="padding:8px 0">${f==='open'?'Nothing open. Use + Assign a task to send one.':'Nothing here yet.'}</p>`:''}
  ${L.map(t=>{const [s,c]=taStatus(t),o=TA.open&&TA.open.id===t.id?TA.open.k:'',to=t.lbl||t.to.map(taName).join(', ');
    return `<article class="ta-card${c==='r'?' hot':''}${t.status==='Done'||t.status==='Cancelled'||t.status==='Closed'?' dim2':''}"><div class="ta-row"><b class="ta-title">${esc(t.title)}</b>${t.rpt?` <span class="sub">· repeats ${{day:"every work day",week:"weekly",month:"monthly"}[t.rpt]||t.rpt}</span>`:""}<span class="ta-badge ${c}">${s}</span></div>
      <p class="ta-det">To <b>${esc(to)}</b>${t.due?' · due '+esc(taWhen(t.due)):''}${t.status==='Open'&&t.seen?' · opened '+esc(taWhen(t.seen)):''}${t.status==='Done'?' · done by '+esc(taName(t.dby))+' '+esc(taWhen(t.dat)):''}${t.urg?' · urgent':''}${t.drv?' · '+esc(t.drv):''}</p>
      ${t.status==="Can't do"?`<p class="ta-rep"><b>${esc(taName(t.dby))}:</b> ${esc(t.why||'no reason given')}</p>`:''}
      ${t.rep?t.rep.split('\n').filter(Boolean).map(r=>`<p class="ta-rep">${esc(r)}</p>`).join(''):''}
      ${o==='due'?`<div class="ta-in"><div class="ta-due2"><input type="date" class="in" id="taNd" value="${esc((d=>d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:taDefDue().d)(taParse(t.due)))}"><input type="time" class="in" id="taNt" aria-label="New due time" value="${esc((d=>d?`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`:'17:00')(taParse(t.due)))}"></div><div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="cancelIn">Cancel</button><button type="button" class="btn dark sm" data-ta="setdue" data-id="${esc(t.id)}">Save due</button></div></div>`
       :o==='ro'?`<div class="ta-in"><label class="sub" for="taIn">What still needs to be done? ${esc(taName(t.dby)||to)} sees this when it comes back.</label><textarea id="taIn" class="in" rows="2" data-ta-draft="${esc(t.id+'ro')}">${esc(TA.draft[t.id+'ro']||'')}</textarea><div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="cancelIn">Cancel</button><button type="button" class="btn red sm" data-ta="reopen" data-id="${esc(t.id)}">${t.status==="Can't do"?'Send back':'Reopen'}</button></div></div>`
       :o==='re'?`<div class="ta-in"><select class="in" id="taRe"><option value="">Give it to…</option>${taGroups().filter(g=>g.ems.length).map(g=>`<option value="${esc(g.k)}">${esc(g.n)}</option>`).join('')}${taPeople().filter(p=>p.em!==taLo(me)).map(p=>`<option value="${esc(p.em)}">${esc(p.n)}</option>`).join('')}</select><div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="cancelIn">Cancel</button><button type="button" class="btn dark sm" data-ta="reassign" data-id="${esc(t.id)}">Reassign</button></div></div>`
       :t.status==='Open'?`<div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="nudge" data-id="${esc(t.id)}" title="Marks it urgent and pops it up on their screen again">Nudge</button>${t.rpt?`<button type="button" class="btn ghost sm" data-ta="stopRpt" data-id="${esc(t.id)}" title="This one stays open; no new one after it">Stop repeating</button>`:''}<button type="button" class="btn ghost sm" data-ta="openIn" data-k="due" data-id="${esc(t.id)}">Change due</button><button type="button" class="btn ghost sm" data-ta="openIn" data-k="re" data-id="${esc(t.id)}">Reassign</button><button type="button" class="btn ghost sm" data-ta="cancelTask" data-id="${esc(t.id)}">Cancel task</button></div>`
       :t.status==="Can't do"?`<div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="openIn" data-k="re" data-id="${esc(t.id)}">Reassign</button><button type="button" class="btn ghost sm" data-ta="openIn" data-k="ro" data-id="${esc(t.id)}">Send back to ${esc(taName(t.dby))}</button><button type="button" class="btn ghost sm" data-ta="close" data-id="${esc(t.id)}">Close it</button></div>`
       :`<div class="ta-btns"><button type="button" class="btn ghost sm" data-ta="openIn" data-k="ro" data-id="${esc(t.id)}">Reopen</button></div>`}</article>`}).join('')}</div>`}

/* saving */
const TA_COLS={rpt:'Q',status:'K',seen:'L',dby:'M',dat:'N',rep:'O',why:'P',due:'I',urg:'J',to:'D',lbl:'E'};
async function taSave(t,ch,expect){if(PREVIEW){Object.assign(t,ch);return true}
  const [cur]=await batchGet([`'Tasks'!A${t.row}:P${t.row}`]),r=(cur||[])[0]||[];
  if(String(r[0]||'')!==t.id){await taLoad();throw new Error('The Tasks tab changed. It has been reloaded, try again.')}
  if(expect&&!expect.includes(String(r[10]||'Open'))){await taLoad();throw new Error(`Already ${String(r[10]).toLowerCase()}${r[12]?' by '+taName(r[12]):''}.`)}
  if(ch.rep!=null&&String(r[14]||'')!==t.rep)ch.rep=[String(r[14]||''),ch.rep.split('\n').pop()].filter(Boolean).join('\n'); /* someone else replied in between: keep both */
  const v=x=>Array.isArray(x)?x.join(';'):typeof x==='boolean'?(x?'Yes':''):x;
  const data=Object.keys(ch).map(k=>({range:`'Tasks'!${TA_COLS[k]}${t.row}`,values:[[['seen','dat','due','rep','why'].includes(k)?taTxt(v(ch[k])):v(ch[k])]]}));
  await write(data);Object.assign(t,ch);return true}
async function taAssign(){const f=TA.f;if(!f)return;const ems=taResolve(f.to).filter(e=>e!==taLo(me));if(!ems.length)return toast('Pick who it is for.');if(!f.title.trim())return toast('Say what needs to happen.');
  const dd=f.dd?new Date(f.dd+'T'+(f.dt||'17:00')):null,due=dd&&!isNaN(dd)?taStamp(dd):'',lbl=f.to.map(taKeyName).join(', ');
  const t={id:'T-'+Date.now().toString(36),at:taStamp(),by:taLo(me),to:ems,lbl,title:f.title.trim(),det:f.det.trim(),drv:f.drv.trim(),due,urg:!!f.urg,status:'Open',seen:'',dby:'',dat:'',rep:'',why:'',rpt:f.rpt||''};
  t.row=await taAppend(t);
  (TA.rows=TA.rows||[]).push(t);
  if(f.mail)await taMail(t);
  TA.f=null;TD.tab='by';TA.filt='open';tdRedraw(true);toast(`Assigned to ${lbl}`)}
async function taAppend(t){if(PREVIEW)return Math.max(1,...(TA.rows||[]).map(x=>x.row))+1;
  return appendRows("'Tasks'!A:Q",[[t.id,taTxt(t.at),t.by,t.to.join(';'),t.lbl,t.title,t.det,t.drv,taTxt(t.due),t.urg?'Yes':'','Open','','','','','',t.rpt||'']])}
/* a repeating task that's done makes the next one (12/23 audit) */
function taNextDue(t){const base=taParse(t.due)||new Date(),d=new Date(Math.max(+base,Date.now()-864e5));
  if(t.rpt==='day'){do{d.setDate(d.getDate()+1)}while(d.getDay()===0||(typeof holOn==='function'&&holOn(d)))}else if(t.rpt==='week')d.setDate(d.getDate()+7);else if(t.rpt==='month')d.setMonth(d.getMonth()+1);return taStamp(d)}
async function taRepeat(t){if(!t.rpt)return;const n={...t,id:'T-'+Date.now().toString(36),at:taStamp(),due:taNextDue(t),status:'Open',seen:'',dby:'',dat:'',rep:'',why:''};
  try{n.row=await taAppend(n);(TA.rows=TA.rows||[]).push(n);toast('Next one is due '+taWhen(n.due))}catch(e){toast('Next repeat not made: '+e.message)}}
async function taMail(t){const to=t.to.map(e=>typeof workOf==='function'?workOf(e):'').filter(Boolean);
  const td='padding:6px 10px;border:1px solid #D9D5CE;font:14px Calibri,Arial,sans-serif;vertical-align:top;',row=(k,v)=>v?`<tr><td style="${td}color:#6B6B6B;width:120px;">${esc(k)}</td><td style="${td}">${esc(v)}</td></tr>`:'';
  const html=`<p style="font:14px Calibri,Arial,sans-serif">${esc(t.title)}</p><table style="border-collapse:collapse">${row('Details',t.det)}${row('Driver',t.drv)}${row('Due',t.due)}${row('Urgent',t.urg?'Yes':'')}</table><p style="font:13px Calibri,Arial,sans-serif;color:#6B6B6B">It's on your To-do in the 640 hub. Mark it Done there when it's finished.</p>`;
  const text=[t.title,t.det&&'Details: '+t.det,t.drv&&'Driver: '+t.drv,t.due&&'Due: '+t.due,t.urg&&'Urgent','',"It's on your To-do in the 640 hub. Mark it Done there when it's finished."].filter(x=>x!==false&&x!=null&&x!=='').join('\n');
  await copyHtml(html,text);
  mailGo(mailtoBoss('mailto:'+to.join(';')+'?subject='+encodeURIComponent((t.urg?'URGENT: ':'')+'Task: '+t.title)));
  toast(to.length<t.to.length?`Email copied. ${t.to.length-to.length} of them has no work email in Settings, add them by hand. Paste into the body.`:'Email ready in Outlook. Click in the body and press Ctrl+V.',8000)}
/* mark what they've seen when their to-do shows it */
async function taMarkSeen(){if(!TA.rows||(TD.tab&&TD.tab!=='mine'))return;const L=taMine().filter(t=>!t.seen);if(!L.length)return;const now=taStamp();
  if(PREVIEW){L.forEach(t=>t.seen=now);return}
  try{await write(L.map(t=>({range:`'Tasks'!L${t.row}`,values:[[taTxt(now)]]})),{log:false});L.forEach(t=>t.seen=now)}catch(e){}}
/* urgent ones pop the to-do open */
function taAuto(){if(!TA.rows||document.querySelector('.dim'))return;const u=taMine().filter(t=>t.urg&&!t.seen);if(!u.length)return;TD.tab='mine';tdOpen()}

/* clicks and typing */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ta]');if(!b||b.tagName==='SELECT')return;e.stopPropagation();const a=b.dataset.ta,id=b.dataset.id,t=id&&(TA.rows||[]).find(x=>x.id===id);
  const nm=taName(me),line=txt=>`${nm} ${taStamp()}: ${String(txt).replace(/\s+/g,' ').trim()}`;
  try{
  if(a==='tab'){TD.tab=b.dataset.k;TA.open=null;tdRedraw(true);if(TD.tab==='mine')taMarkSeen();if(TD.tab==='asg')setTimeout(()=>{const x=document.getElementById('taWho');x&&x.focus()},30);return}
  if(a==='filt'){TA.filt=b.dataset.k;tdRedraw(true);return}
  if(a==='unpick'){TA.f.to=TA.f.to.filter(k=>k!==b.dataset.k);tdRedraw(true);return}
  if(a==='clear'){TA.f=null;tdRedraw(true);return}
  if(a==='drv'){tdGo(['who',b.dataset.n]);return}
  if(a==='openIn'){TA.open={id,k:b.dataset.k};tdRedraw(true);setTimeout(()=>{const x=document.querySelector('#taIn,#taNd,#taRe');x&&x.focus()},30);return}
  if(a==='cancelIn'){TA.open=null;tdRedraw(true);return}
  if(a==='assign'){b.disabled=true;await taAssign();return}
  if(!t)return;b.disabled=true;
  if(a==='done'||a==='doneNote'){const txt=String(TA.draft[t.id+'done']||'').trim();await taSave(t,{status:'Done',dby:taLo(me),dat:taStamp(),...(txt?{rep:[t.rep,line('Done: '+txt)].filter(Boolean).join('\n')}:{})},['Open']);await taRepeat(t);delete TA.draft[t.id+'done'];TA.open=null;toast('Done. '+taName(t.by)+' will see it.')}
  else if(a==='reply'||a==='cant'){const k=t.id+(a==='cant'?'why':'rep'),txt=String(TA.draft[k]||'').trim();if(!txt){b.disabled=false;return toast(a==='cant'?'Say why so they can sort it out.':'Type a reply first.')}
    if(a==='cant')await taSave(t,{status:"Can't do",why:txt,dby:taLo(me),dat:taStamp()},['Open']);else await taSave(t,{rep:[t.rep,line(txt)].filter(Boolean).join('\n')});
    delete TA.draft[k];TA.open=null;toast(a==='cant'?'Sent back to '+taName(t.by):'Reply sent')}
  else if(a==='nudge'){await taSave(t,{urg:true,seen:''},['Open']);toast('It will pop up on their screen again')}
  else if(a==='setdue'){const d=document.getElementById('taNd').value,tm=document.getElementById('taNt').value||'17:00',dd=new Date(d+'T'+tm);if(!d||isNaN(dd)){b.disabled=false;return toast('Pick a date')}
    await taSave(t,{due:taStamp(dd)},['Open']);TA.open=null;toast('Due date changed')}
  else if(a==='reassign'){const k=document.getElementById('taRe').value;if(!k){b.disabled=false;return toast('Pick who gets it')}const ems=taResolve([k]).filter(x=>x!==taLo(me));
    await taSave(t,{to:ems,lbl:taKeyName(k),status:'Open',seen:'',dby:'',dat:'',why:'',rep:[t.rep,t.why?line(`Reassigned to ${taKeyName(k)} (${taName(t.dby)} couldn't: ${t.why})`):line('Reassigned to '+taKeyName(k))].filter(Boolean).join('\n')});TA.open=null;toast('Reassigned to '+taKeyName(k))}
  else if(a==='reopen'){const txt=String(TA.draft[t.id+'ro']||'').trim();if(!txt){b.disabled=false;return toast('Say what still needs to be done.')}
    await taSave(t,{status:'Open',seen:'',dat:'',dby:'',why:'',rep:[t.rep,line((t.status==="Can't do"?'Sent back: ':'Reopened: ')+txt)].filter(Boolean).join('\n')});delete TA.draft[t.id+'ro'];TA.open=null;toast('Back on their to-do with your note')}
  else if(a==='stopRpt'){await taSave(t,{rpt:'',rep:[t.rep,line('Stopped repeating')].filter(Boolean).join('\n')},['Open']);toast('This is the last one. It won\'t come back.')}
  else if(a==='cancelTask'){await taSave(t,{status:'Cancelled',dby:taLo(me),dat:taStamp()},['Open']);toast('Task cancelled')}
  else if(a==='close'){await taSave(t,{status:'Closed',dat:taStamp()});toast('Closed')}
  }catch(er){toast('Not saved: '+er.message,8000)}
  b.disabled=false;tdRedraw(true)},true);
document.addEventListener('change',e=>{const s=e.target;if(s.dataset&&s.dataset.ta==='pick'){const k=s.value;if(k&&TA.f&&!TA.f.to.includes(k))TA.f.to.push(k);tdRedraw(true);setTimeout(()=>{const x=document.getElementById(TA.f.to.length===1?'taTitle':'taWho');x&&x.focus()},30)}},true);
document.addEventListener('input',e=>{const x=e.target;if(!x.dataset)return;
  if(x.dataset.taDraft!=null){TA.draft[x.dataset.taDraft]=x.value;return}
  const k=x.dataset.taF;if(!k||!TA.f)return;if(k==='urg'){TA.f.urg=x.value==='1';document.querySelectorAll('.ta-urg label').forEach(l=>l.classList.toggle('on',l.contains(x)));return}if(k==='mail'){TA.f.mail=x.checked;return}
  TA.f[k]=x.value;if(k==='title'){const btn=document.querySelector('[data-ta="assign"]');if(btn)btn.disabled=!(x.value.trim()&&taResolve(TA.f.to).filter(e=>e!==taLo(me)).length)}},true);
