/* ===== To-do, full page (Dave 12/22/2026, from the To-do mockup) =====
   Same rules as before: every line still comes from tdSections() and clears the same way (tdGo).
   What changes is the layout: one line per driver or unit, sorted by when it's due, area cards on top,
   group chips, search, and "See it as" for Dave and Erik (shows exactly what that person's to-do shows). */
const TV={area:'',chip:'',q:'',as:''};

/* which card each kind of line counts under */
const TV_AREA={att:'att',start:'att',ci:'att',termrev:'att',t191:'att',rtw:'att',notes:'att',nodrv:'att',afmdrive:'att',afmmiss:'att',afm:'att',
  steps:'steps',sci:'steps',scip:'steps',dsrev:'steps',iss:'steps',
  ppl:'papers',hire:'papers',term:'papers',ng:'papers',res:'papers',resn:'papers',
  equip:'equip',eqinuse:'equip',
  pe:'pay',peov:'pay',pepay:'pay',psmail:'pay',appr:'pay',staff:'pay',
  tamine:'tasks',taover:'tasks',taback:'tasks'};
const TV_AREAS=[['att','Attendance and check-in'],['steps','Write-ups and reviews'],['papers','CDL, DOT, hires, paperwork'],['equip','Equipment'],['pay','Pay and approvals'],['sys','Hub and reports']];
const TV_DUE=[['now','Due now','r'],['today','By end of shift','w'],['payroll','Before payroll',''],['week','This week',''],['later','Coming up','']];
const TV_DUEK={termrev:'now',ci:'today',pe:'payroll',peov:'payroll',pepay:'payroll',psmail:'payroll',hire:'later',resn:'later'};
/* the button on each line says what it does */
const TV_BTN={ci:'Decide',termrev:'Decide',ppl:'Update',steps:'Log the step',sci:'Log it',scip:'Approve',pe:'Approve or deny',peov:'Decide',pepay:'Decide',
  att:'Code it',start:'Answer',hire:'Did they start?',t191:'Make it',rtw:'Open it',nodrv:'Handled',appr:'Review',term:'Do paperwork',iss:'Open',
  res:'Fix it',resn:'Fix it',dsrev:'Review',notes:'Add notes',psmail:'Open the email',ng:'Done',staff:'Code it',equip:'Open',eqinuse:'Open',thd:'Open',inbox:'Check',feeds:'Check'};
const TV_BATCH={ci:'Missed check-ins',steps:'Write-up steps due',ppl:'Drivers with CDL, DOT or contingency to update',sci:'Scorecard reviews',att:'Days not coded',start:'Did they start?'};
const tvArea=k=>TV_AREA[k]||'sys';
function tvDue(x,i){if(TV_DUEK[x.k])return TV_DUEK[x.k];if(x.k==='ppl')return /expired/.test(i.m)?'today':'week';
  if(x.k==='equip')return i.bad?'now':/not sent|change in Fleetio/.test(i.b)?'today':'week';
  const t=tdTier(x);return t==='c'?'now':t==='h'?'today':t==='m'?'week':'later'}
const tvRank=d=>TV_DUE.findIndex(z=>z[0]===d);
const tvTidy=m=>String(m||'').replace(/\s*·\s*tap to [^·]*$/i,'').replace(/\s*·\s*tap (one|here)[^·]*$/i,'');

/* lines: a driver's items together; units and hub items stay on their own; 4+ drivers with only the same one thing become one line */
function tvLines(L){const by=new Map(),lines=[];
  L.forEach(x=>{if(x.k==='tamine')return;(x.items||[]).forEach(i=>{const p=x.k!=='equip'&&person(i.b);const e={x,i,due:tvDue(x,i),area:tvArea(x.k)};
    if(p){if(!by.has(p.name))by.set(p.name,{kind:'p',p,key:'p:'+p.name,es:[]});by.get(p.name).es.push(e)}
    else{const k='s:'+x.k;let s=lines.find(l=>l.key===k);if(!s){s={kind:'s',x,key:k,es:[]};lines.push(s)}s.es.push(e)}})});
  const single={};by.forEach(l=>{if(l.es.length===1){const k=l.es[0].x.k;(single[k]=single[k]||[]).push(l)}});
  Object.entries(single).forEach(([k,G])=>{if(G.length<4)return;G.forEach(l=>by.delete(l.p.name));lines.push({kind:'b',x:G[0].es[0].x,key:'b:'+k,es:G.map(l=>l.es[0]),ps:G.map(l=>l.p)})});
  by.forEach(l=>lines.push(l));
  lines.forEach(l=>{l.due=l.es.reduce((a,e)=>tvRank(e.due)<tvRank(a)?e.due:a,'later');l.area=l.es[0].area;l.bad=l.es.some(e=>e.i.bad||e.x.bad&&e.due==='now');
    l.grp=l.kind==='p'?(l.p.group||'Other'):l.kind==='b'?(l.ps[0].group||'Other'):l.x.k==='equip'?'Equipment':'Office'});
  return lines.sort((a,b)=>tvRank(a.due)-tvRank(b.due)||b.es.length-a.es.length)}

/* "See it as": run the same rules as if that person were signed in, then put everything back */
function tvAs(em,fn){if(!em)return fn();const m0=me;me=em;try{return fn()}finally{me=m0}}
/* one entry per person (some have two sign-ins); names without a People/Staff match show as their email name */
function tvAsList(){if(!isAdmin()||typeof taPeople!=='function')return [];const seen=new Set(),me0=taLo(me),known=[...(typeof staffNames==='function'?staffNames():[]),...(typeof mgPeople==='function'?mgPeople():[])];
  const key=n=>mgK(String(n).split(/[\s._]+/).filter(w=>w.replace(/\d/g,'').length>1).join(' ').replace(/\d/g,''));
  const nice=p=>{if(/\s/.test(p.n)&&!p.n.includes('@'))return p.n;const loc=p.em.split('@')[0],k=key(loc),hit=known.find(n=>mgK(n)===k);return hit||loc.replace(/[._]+/g,' ').replace(/\d+/g,'').trim().replace(/\b\w/g,c=>c.toUpperCase())};
  return taPeople().filter(p=>p.em!==me0).map(p=>({...p,n:nice(p)})).filter(p=>{const k=key(p.n);if(k===key(whoName(me))||seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>a.n.localeCompare(b.n))}

function tvSearch(l){return [l.kind==='p'?l.p.name:l.kind==='b'?l.ps.map(p=>p.name).join(' '):l.x.t,...l.es.map(e=>e.i.b+' '+e.i.m)].join(' ').toLowerCase()}
function tvLine(l){const go=g=>esc(JSON.stringify(g)),cls=l.due==='now'?'now':l.due==='today'?'soon':'';
  const btn=(e,red)=>`<button type="button" class="btn ${red?'red':'ghost'} sm" data-td="go" data-g="${go(e.i.go)}">${esc(TV_BTN[e.x.k]||'Open')}</button>`;
  let who,body,side='';
  if(l.kind==='p'){const p=l.p;who=`<b>${esc(p.name)}</b><div class="tvt">${esc([p.group,p.position].filter(Boolean).join(' · '))}</div>${l.es.length>1?`<div class="tvtags"><span class="tvtag">${l.es.length} things</span></div>`:''}`;
    body=l.es.map(e=>`<div class="tvit"><div class="tvw"><b>${esc(e.x.t)}</b><span>${esc(tvTidy(e.i.m))}</span></div>${btn(e,e.due==='now')}</div>`).join('')}
  else if(l.kind==='b'){const x=l.x;who=`<b>${l.ps.length} ${esc((TV_BATCH[x.k]||x.t).toLowerCase())}</b><div class="tvt">Drivers with only this on the list</div>`;
    body=`<div class="tvit"><div class="tvw"><span>Tap a name to clear it.</span><div class="tvnames">${l.es.map(e=>`<button type="button" class="tvname" data-td="go" data-g="${go(e.i.go)}">${esc(e.i.b)}</button>`).join('')}</div>${x.note?`<span>${esc(x.note)}</span>`:''}</div></div>`;
    side=x.go?`<button type="button" class="btn ghost sm" data-td="go" data-g="${go(x.go)}">${esc(x.go[2]||'Open')}</button>`:''}
  else{const x=l.x;who=`<b>${esc(x.t)}</b>${x.src?`<div class="tvt">${esc(x.src)}</div>`:''}`;
    const row=e=>`<div class="tvit"><div class="tvw"><b>${esc(e.i.b)}</b><span>${esc(tvTidy(e.i.m))}</span></div>${btn(e,e.i.bad||e.due==='now')}</div>`;
    body=l.es.slice(0,4).map(row).join('')+(l.es.length>4?`<details class="tvmore"><summary>${l.es.length-4} more</summary><div class="tvits">${l.es.slice(4).map(row).join('')}</div></details>`:'')+(x.note?`<div class="tvnote">${esc(x.note)}</div>`:'');
    side=(x.toggle||'')+(x.go?`<button type="button" class="btn ghost sm" data-td="go" data-g="${go(x.go)}">${esc(x.go[2]||'Open')}</button>`:'')}
  const d=TV_DUE.find(z=>z[0]===l.due);
  return `<div class="tvline ${cls}" data-tvq="${esc(tvSearch(l))}"><div class="tvwho">${who}</div><div class="tvits">${body}</div><div class="tvside"><div class="tvby ${d[2]}">${esc(d[1])}</div>${side}</div></div>`}

function tvBody(){const asEm=TV.as,asP=asEm&&tvAsList().find(p=>p.em===asEm);
  const L=tvAs(asEm,()=>tdSections()),mine=tvAs(asEm,()=>typeof taMineHtml==='function'?taMineHtml():'');
  const lines=tvLines(L),waits=L.filter(x=>x.wait),A=isAdmin()&&!asEm;
  const name=asP?asP.n.split(' ')[0]:(()=>{const loc=String(me||'').split('@')[0],w=typeof whoName==='function'?String(whoName(me)||''):'';const n=(w&&w!==loc&&!w.includes('@')?w:loc.replace(/[._\d]+/g,' ').trim()).split(' ')[0]||'';return n?n[0].toUpperCase()+n.slice(1):''})();
  const h=new Date().getHours(),hi=h<12?'Good morning':h<17?'Good afternoon':'Good evening',n77=L.reduce((s,x)=>s+(+x.n||0),0);
  const inA=l=>!TV.area||l.area===TV.area,inC=l=>!TV.chip||l.grp===TV.chip,show=lines.filter(l=>inA(l)&&inC(l));
  const areas=TV_AREAS.map(([k,t])=>{const G=lines.filter(l=>l.area===k&&inC(l));if(!G.length&&k==='sys')return '';const c=G.reduce((s,l)=>s+l.es.length,0),nw=G.filter(l=>l.due==='now'||l.due==='today').length;
    return `<button type="button" class="tvarea${TV.area===k?' on':''}" data-tv="area" data-k="${k}"><span class="n">${esc(t)}</span><span class="tot">${c}</span><span class="m">${nw?`<b>${nw} due today</b>`:'Nothing due today'}</span></button>`}).join('');
  const grps=[...new Set(lines.map(l=>l.grp))].sort((a,b)=>['FDC','DFS','ProHub','Equipment','Office'].indexOf(a)-['FDC','DFS','ProHub','Equipment','Office'].indexOf(b));
  const G0=typeof mgGroups==='function'?mgGroups():{},gl=g=>g==='Office'?'Hub and office':g==='Equipment'?'Equipment':G0[g]?`${g} (${G0[g].map(w=>w.split(' ')[0]).join(', ')})`:g;
  const chips=grps.length>1?`<div class="tvchips"><button type="button" class="chip${!TV.chip?' on':''}" data-tv="chip" data-k="">Everyone</button>${grps.map(g=>`<button type="button" class="chip${TV.chip===g?' on':''}" data-tv="chip" data-k="${esc(g)}">${esc(gl(g))}</button>`).join('')}</div>`:'';
  const asSel=isAdmin()&&tvAsList().length?`<label class="tvas">See it as <select class="in" data-tv="as"><option value="">${esc((whoName(me)||'Me').split(' ')[0])} (everything)</option>${tvAsList().map(p=>`<option value="${esc(p.em)}"${p.em===asEm?' selected':''}>${esc(p.n)}</option>`).join('')}</select></label>`:'';
  const due=TV_DUE.map(([k,t,c])=>`<div class="${c}"><b>${show.filter(l=>l.due===k).length}</b><span>${esc(t)}</span></div>`).join('');
  const list=TV_DUE.map(([k,t])=>{const G=show.filter(l=>l.due===k);return G.length?`<div class="tvgrp"><h3>${esc(t)}</h3><span>${G.length} line${G.length===1?'':'s'}</span></div>`+G.map(tvLine).join(''):''}).join('');
  return `<div class="tvtop"><div><h2>${hi}${name?', '+esc(name):''}</h2><p class="sub">${asP?`What ${esc(asP.n)} sees right now. Buttons still act as you.`:A?'Everything, for you and Erik. One line per driver or unit, sorted by what\'s due first. Every line clears with its button.':'Your drivers and units, sorted by what\'s due first. Every line clears with its button.'}</p></div>
    <div class="tvhead">${asSel}<div class="tvshrink"><b>${n77}</b><span>items</span><i>→</i><b>${lines.length}</b><span>lines</span><b class="r">${lines.filter(l=>l.due==='now').length}</b><span>due now</span></div><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div></div>
    ${typeof taBar==='function'&&!asEm?taBar():''}
    <div class="tvpad">${mine?`<div class="tvmine">${mine}</div>`:''}
    <div class="tvareas">${areas}</div><div class="tvdue">${due}</div>
    <div class="tvbar"><input class="in" id="tvQ" placeholder="Find a driver or unit" value="${esc(TV.q)}" autocomplete="off">${chips}</div>
    ${waits.length?`<p class="sub tvwait">${waits.map(x=>esc(x.t+': '+x.wait)).join(' · ')}</p>`:''}
    <div id="tvList">${list||`<div class="tvempty">${TV.area||TV.chip?'Nothing here. Every line in this view is cleared.':'Nothing waiting. Everything is cleared.'}</div>`}</div></div>
    <div class="tdfoot"><label class="cb"><input type="checkbox" data-td="auto" ${tdOn()?'checked':''}> Show this when I open the hub</label><span class="spacer"></span><button class="btn red" data-act="closeDim">Got it</button></div>`}
function tvFilter(){const q=TV.q.trim().toLowerCase(),box=document.getElementById('tvList');if(!box)return;box.querySelectorAll('.tvline').forEach(e=>{e.hidden=!!q&&!e.dataset.tvq.includes(q)})}

/* the full page replaces the side panel; Assign a task and Assigned by me keep their own panes */
/* Assign a task and Assigned by me stay on the same full page, same header (Dave 12/22: the window shouldn't shrink) */
function tvPaneBody(){const loc=String(me||'').split('@')[0],w=typeof whoName==='function'?String(whoName(me)||''):'',n=(w&&w!==loc&&!w.includes('@')?w:loc).split(' ')[0];
  return `<div class="tvtop"><div><h2>${TD.tab==='asg'?'Assign a task':'Assigned by me'}</h2><p class="sub">${TD.tab==='asg'?'Send a task to a manager, a group or an admin. It shows at the top of their to-do.':'Everything you\'ve handed out, and where each one stands.'}</p></div><div class="tvhead"><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div></div>${taBar()}<div class="tvpad tvpane">${taPane()}</div>`}
{const tdBody0=tdBody;tdBody=function(){const bar=typeof taBar==='function'?taBar():'';if(bar&&TD.tab&&TD.tab!=='mine'){try{return tvPaneBody()}catch(e){console.error(e);return tdBody0()}}try{return tvBody()}catch(e){console.error(e);return tdBody0()}}}
{const tdRedraw0=tdRedraw;tdRedraw=function(f){tdRedraw0(f);const b=document.getElementById('tdBox');if(b){b.classList.add('tvwide');tvFilter()}}}
{const tdOpen0=tdOpen;tdOpen=function(){tdOpen0();const b=document.getElementById('tdBox');if(b){b.classList.add('tvwide');tvFilter()}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tv]');if(!b||b.tagName==='SELECT')return;e.stopPropagation();const k=b.dataset.k;
  if(b.dataset.tv==='area')TV.area=TV.area===k?'':k;else if(b.dataset.tv==='chip')TV.chip=TV.chip===k?'':k;tdRedraw(true)},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-tv="as"]');if(!s)return;TV.as=s.value;TV.area='';TV.chip='';tdRedraw(true)},true);
document.addEventListener('input',e=>{if(e.target.id!=='tvQ')return;TV.q=e.target.value;tvFilter()},true);
