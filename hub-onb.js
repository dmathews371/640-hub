/* ===== Onboarding checklist on the person file (Dave 12/24).
   Three checklists: Estes driver, People Source contractor, office staff. Picked from Hired through / Position, can be changed.
   Each step is done, not done or Not needed, with the date, who and a note. Saved on the person (People column AM, JSON).
   Some steps tick themselves from what the hub already has (the hiring email on Incoming, driver login, RP and Samsara boxes,
   fuel card last 4, employee ID). A tick by hand always wins over the automatic one.
   Hire paperwork should be done within 2 days, and before the driver trains in a truck: coding Training warns while it's open
   (a warning only), and from day 3 it goes on the manager's to-do. Fuel card and Samsara come after training. ===== */
const ONB_PASS=['Safety approved','Start date set','Paperwork sent','Started'];
const onbInc=p=>(S.inc||[]).find(x=>x.name&&p.name&&x.name.toLowerCase()===p.name.toLowerCase()&&x.status!=='Removed')||null;
const onbA={
  app:p=>!!onbInc(p)&&'hiring email',
  mvr:p=>{const x=onbInc(p);return !!x&&x.status!=='Applied'&&'hiring email'},
  bg:p=>{const x=onbInc(p);return !!x&&ONB_PASS.includes(x.status)&&'hiring email: '+x.status},
  start:p=>{const x=onbInc(p);return !!x&&(!!String(x.start||'').trim()||ONB_PASS.slice(1).includes(x.status))&&'hiring email: start date set'},
  ds:p=>{const x=onbInc(p);return !!x&&!!String(x.ds||'').trim()&&'DocuSign sent '+x.ds},
  login:p=>!!String(p.login||'').trim()&&'driver login '+p.login,
  rp:p=>!!p.rp&&'RP login box ticked',
  sam:p=>!!p.samsara&&'Samsara box ticked',
  emp:p=>!!String(p.empId||'').trim()&&'employee ID '+p.empId,
  fuel:p=>{if(/^\d{4}$/.test(String(p.fuel||'').trim()))return 'card '+p.fuel+' on file';const R=typeof FUEL!=='undefined'&&FUEL.rows;return !!(R&&typeof fuNameHit==='function'&&R.some(r=>fuNameHit(r.card_name,p.name)))&&'on the Comdata report'}};
const ONB={
  drv:{name:'Estes driver',groups:[
    {name:'Before the start (recruiting and processing)',steps:[
      ['a1','In Salesforce, application sent to processing','Recruiter adds them and attaches the app','Recruiting','app'],
      ['a2','MVR, PSP and DACH requested','Driving record and past-employer checks','Processing','mvr'],
      ['a3','Background eligible','First Advantage request, done by the driver','Processing','bg'],
      ['a4','Drug test done, COC uploaded','Or they start on the contingency form','Recruiting',''],
      ['a5','Clearinghouse complete','CDL drivers only','Processing','']]},
    {name:'Hire paperwork',paper:true,steps:[
      ['b1','Start date sent to processing','They put it in Salesforce','Manager','start'],
      ['b2','Supervisor named for the PCF','Corporate does the hire PCF; we tell them the manager','Manager',''],
      ['b3','DocuSign signed','Offer and hire forms','Driver','ds'],
      ['b4','BBU (Bank Back Up) sent','Processing asks for it on every hire','Manager',''],
      ['b5','Direct deposit form','Sent to processing','Driver',''],
      ['b6','State tax form','Only if they live in a state with a state income tax','Driver',''],
      ['b7','Driver links done','Post Hire Packet (shirt size and WOTC are in it), Post Hire Home Depot, Driver Placement. On a computer, not a phone','Driver',''],
      ['b8','Manager links done','On Duty Hours sheet, Road Test, Annual Review of Driving Record','Manager',''],
      ['b9','Called with where and when to report','Processing asks a manager to call','Manager','']]},
    {name:'Before the first route',steps:[
      ['c1','Driver key / LDAP from dispatch','Relay drivers get two logins','Manager','login'],
      ['c2','RP login set up','Route Planner, with the LDAP','Manager','rp'],
      ['c3','THD badge','Digital badge from First Advantage; physical badge mailed to the terminal','THD',''],
      ['c4','Employee ID','Comes from corporate','Processing','emp']]},
    {name:'After training',steps:[
      ['d1','Fuel card activated','Comdata request with a photo of the card and a PIN','Manager','fuel'],
      ['d2','Added to Samsara','Samsara add sheet to the Samsara admin','Manager','sam'],
      ['d3','Unit assigned in Fleetio','The manager sets the driver on the unit in Fleetio','Manager',''],
      ['d4','Salesforce contact card up to date','Phone and email match People','Manager','']]},
    {name:'First weeks',steps:[
      ['e1','Benefits enrollment in ESS','From the weekly enrollment reminder','Driver',''],
      ['e2','On the THD New Hires list','Confirm 640 on the weekly list','Erik','']]}]},
  ps:{name:'People Source contractor',groups:[
    {name:'Before the start',paper:true,steps:[
      ['p1','DQ file from People Source','Sent to corporate to keep on file','Manager',''],
      ['p2','Background sent to the contractor','Corporate sends it','Processing','bg'],
      ['p3','Drug screen results from People Source','People Source emails the results','People Source',''],
      ['p4','Start date in Salesforce','Processing enters it','Processing','start'],
      ['p5','Called with where and when to report','','Manager','']]},
    {name:'Before the first route',steps:[
      ['c1','Driver key / LDAP from dispatch','Relay drivers get two logins','Manager','login'],
      ['c2','RP login set up','','Manager','rp'],
      ['c3','THD badge','','THD','']]},
    {name:'After training',steps:[
      ['d1','Fuel card activated','','Manager','fuel'],
      ['d2','Added to Samsara','','Manager','sam']]}]},
  stf:{name:'Office staff',groups:[
    {name:'Hire',paper:true,steps:[
      ['s1','In Salesforce, application sent to processing','','Recruiting','app'],
      ['s2','Background and drug test','','Processing','bg'],
      ['s3','DocuSign, BBU, direct deposit, Post Hire Packet','','Staff member',''],
      ['s4','Employee ID received','Usually about a week. Equipment is ordered after this','Processing','emp']]},
    {name:'After the employee ID',steps:[
      ['s5','Laptop: Service Desk ticket','Needs a shipping address and their personal email','Manager',''],
      ['s6','Estes email account','','IT',''],
      ['s7','Salesforce user','A contact is not enough; Service Desk ticket in Salesforce','Manager',''],
      ['s8','THD Ops Hub access','Signs in with Salesforce','Manager',''],
      ['s9','Route Planner access','','Manager',''],
      ['sa','640 hub sign-in','Settings › People & access','Dave or Erik','']]}]}};
function onbData(p){try{const o=JSON.parse(p.onb||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}}
function onbType(p){const o=onbData(p);if(ONB[o._t])return o._t;if(p.via==='People Source')return 'ps';if(/clerk|admin|dispatch/i.test(p.position||''))return 'stf';return 'drv'}
/* each step: state 'done' | 'na' | '' plus where it came from */
function onbSteps(p){const o=onbData(p),T=ONB[onbType(p)];
  return T.groups.map(g=>({...g,steps:g.steps.map(([id,t,sub,who,a])=>{const m=o[id],auto=!m&&a&&onbA[a]?onbA[a](p):'';
    const st=m?(m[0]===2?'na':m[0]===1?'done':''):auto?'done':'';return {id,t,sub,who,st,auto:m?'':(auto||''),by:m?m[2]||'':'',at:m?m[1]||'':'',note:m?m[3]||'':'',hand:!!m,aKey:a}})}))}
function onbCount(p){const G=onbSteps(p),all=G.flatMap(g=>g.steps),done=all.filter(s=>s.st);const pap=G.filter(g=>g.paper).flatMap(g=>g.steps),pl=pap.filter(s=>!s.st);return {all:all.length,done:done.length,paperLeft:pl.length,paper:pap.length,paperNames:pl.map(s=>s.t)}}
/* who it applies to: new hires (Offered, or hired in the last 60 days) */
function onbApplies(p){if(!p||!p.name)return false;if(p.status==='Offered')return true;if(p.status!=='Active')return false;const h=pd(p.hire);return !h||(pd(todayStr())-h)/864e5<=60}
/* the to-do and the Training warning start with hires from the day this went in, so drivers hired before don't all show at once */
const ONB_FROM='12/24/2026';
const onbNew=p=>onbApplies(p)&&(p.status==='Offered'||!pd(p.hire)||pd(p.hire)>=pd(ONB_FROM));
const onbPaperOpen=p=>onbNew(p)&&onbCount(p).paperLeft>0;
function onbDue(p){const h=pd(p.hire);if(!h)return null;const d=new Date(h);let n=0;while(n<2){d.setDate(d.getDate()+1);if(d.getDay()!==0)n++}return d}
/* ---------- the section on the person file ---------- */
function onbSection(p){if(!p||!p.row)return `<p class="sub">Save the person first, then the onboarding checklist shows here.</p>`;
  const G=onbSteps(p),c=onbCount(p),t=onbType(p),due=onbDue(p),late=due&&pd(todayStr())>due&&c.paperLeft>0,ed=ONBV.ed;
  const pill=w=>`<span class="onbwho ${w==='Manager'?'m':(w==='Driver'||w==='Staff member')?'d':''}">${esc(w)}</span>`;
  return `${typeof trnFileBtn==='function'?trnFileBtn(p):''}<div class="onbhead"><div><b>${c.done} of ${c.all} steps done</b>${onbApplies(p)?'':' <span class="sub">· not a new hire, kept for the record</span>'}</div>
    <div class="onbtypes" role="group" aria-label="Checklist for">${Object.entries(ONB).map(([k,v])=>`<button type="button" class="chip ${k===t?'on':''}" data-onbt="${k}" data-prow="${p.row}">${esc(v.name)}</button>`).join('')}</div></div>
  <div class="onbbar"><i style="width:${Math.round(c.done/c.all*100)}%"></i></div>
  ${c.paperLeft&&t==='drv'?`<div class="onbwarn${late?' late':''}"><b>Hire paperwork not done.</b> ${c.paperLeft} of ${c.paper} steps left${due?' · due '+fd(due):''}. Make sure it's all done before ${esc(p.name.split(' ')[0])} trains in a truck.</div>`:''}
  <p class="sub" style="margin:8px 0 0">Steps marked Auto ticked themselves from the hiring email or this record. Click a box to tick it by hand, or Edit for the date, who, a note, or Not needed. Saved as you go.</p>
  ${G.map(g=>{const d=g.steps.filter(s=>s.st).length;return `<div class="onbg"><div class="onbgh"><h3>${esc(g.name)}</h3><span class="sub">${g.paper&&due?'Due '+fd(due)+' · ':''}${d} of ${g.steps.length} done</span></div>
    ${g.steps.map(s=>`<div class="onbs${s.st?' on':''}"><button type="button" class="onbx ${s.st==='na'?'na':s.st?'ok':''}" data-onbx="${s.id}" data-prow="${p.row}" aria-label="${s.st?'Mark not done':'Mark done'}: ${esc(s.t)}">${s.st==='na'?'–':s.st?'✓':''}</button>
      <div class="onbt"><b>${esc(s.t)}</b>${s.sub?`<div class="sub">${esc(s.sub)}</div>`:''}${s.auto?`<div class="onba">Auto · ${esc(s.auto)}</div>`:''}${s.note?`<div class="sub">Note: ${esc(s.note)}</div>`:''}</div>
      ${pill(s.who)}<span class="onbwhen">${s.st==='na'?'Not needed':s.hand&&s.st?esc([s.at,s.by].filter(Boolean).join(' · ')):s.st?'':'Not done'}</span>
      <span class="onbab">${s.st?'':onbActBtn(p,s.id)}</span><button type="button" class="lnk" data-onbe="${s.id}" data-prow="${p.row}">Edit</button></div>
      ${ed===p.row+'|'+s.id?`<div class="onbed"><label>Done on<input type="date" class="in" id="onbD" value="${esc(isoOf(s.at||todayStr()))}"></label><label>Done by<input class="in" id="onbB" value="${esc(s.by||whoName(me)||'')}"></label><label class="w">Note<input class="in" id="onbN" value="${esc(s.note)}" placeholder="Optional"></label>
        <div class="onbeb"><button type="button" class="btn ghost sm" data-onbs="na" data-k="${s.id}" data-prow="${p.row}">Not needed</button>${s.hand?`<button type="button" class="btn ghost sm" data-onbs="clr" data-k="${s.id}" data-prow="${p.row}">Back to automatic</button>`:''}<span class="sp"></span><button type="button" class="btn ghost sm" data-onbe="" data-prow="${p.row}">Cancel</button><button type="button" class="btn red sm" data-onbs="done" data-k="${s.id}" data-prow="${p.row}">Save step</button></div></div>`:''}`).join('')}</div>`}).join('')}`}
const ONBV={ed:''};
/* 12/26 audit: re-read the person's saved checklist first, so two people ticking at once don't undo each other */
async function pFresh(p){if(PREVIEW||typeof dbFreshRow!=='function'||!p||!p.row)return;try{const r=await dbFreshRow('People',p.row);if(r&&String(r[1]||'')===String(p.name||''))Object.assign(p,rowToPerson(r,p.row),{_raw:r})}catch(e){}}
async function onbSave(p,fn){await pFresh(p);const o=onbData(p);fn(o);const v=JSON.stringify(o);if(PREVIEW){p.onb=v;return true}
  try{await write([{range:`People!AM${p.row}`,values:[[v]]}],{log:false});p.onb=v;return true}catch(e){toast('Not saved: '+e.message);return false}}
function onbRedraw(p){const box=document.getElementById('onbBox');if(box)box.innerHTML=onbSection(p);const b=document.querySelector('[data-pfs="onb"] .pfn');if(b){const c=onbCount(p);b.textContent=c.all-c.done?String(c.all-c.done):''}}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-onbx],[data-onbe],[data-onbs],[data-onbt]');if(!t)return;e.stopPropagation();
  const p=S.people.find(x=>x.row===+t.dataset.prow);if(!p)return;const who=whoName(me)||me;
  if(t.dataset.onbt){const k=t.dataset.onbt;await onbSave(p,o=>{o._t=k});ONBV.ed='';onbRedraw(p);return}
  if(t.dataset.onbe!==undefined){const k=t.dataset.onbe;ONBV.ed=k?p.row+'|'+k:'';onbRedraw(p);return}
  if(t.dataset.onbx){const id=t.dataset.onbx,s=onbSteps(p).flatMap(g=>g.steps).find(x=>x.id===id);if(!s)return;
    await onbSave(p,o=>{o[id]=s.st?[0,todayStr(),who,'']:[1,todayStr(),who,'']});
    /* RP login and Samsara are yes/no on People too: keep both in step so People and the to-do agree (Dave 12/24) */
    {const col={c2:['X','rp'],d2:['W','samsara']}[id];if(col&&!PREVIEW){const v=!s.st;try{await write([{range:`People!${col[0]}${p.row}`,values:[[v?'TRUE':'FALSE']]}]);p[col[1]]=v}catch(e){toast('Onboarding saved, but People not updated: '+e.message)}}else if(col)p[col[1]]=!s.st}
    if(typeof tdRedraw==='function')try{tdRedraw()}catch(e){}if(typeof logAdd==='function')logAdd([['People',p.name,'Onboarding: '+s.t,s.st?'done':'',s.st?'not done':'done']]);onbRedraw(p);return}
  if(t.dataset.onbs){const id=t.dataset.k,a=t.dataset.onbs,s=onbSteps(p).flatMap(g=>g.steps).find(x=>x.id===id);if(!s)return;
    const d=(document.getElementById('onbD')||{}).value,b=((document.getElementById('onbB')||{}).value||'').trim(),n=((document.getElementById('onbN')||{}).value||'').trim();
    await onbSave(p,o=>{if(a==='clr')delete o[id];else o[id]=[a==='na'?2:1,d?fromIso(d):todayStr(),b||who,n]});
    if(typeof logAdd==='function')logAdd([['People',p.name,'Onboarding: '+s.t,s.st||'',a==='clr'?'automatic':a==='na'?'not needed':'done']]);
    {const col={c2:['X','rp'],d2:['W','samsara']}[id];if(col&&a==='done'&&!PREVIEW){try{await write([{range:`People!${col[0]}${p.row}`,values:[['TRUE']]}]);p[col[1]]=true}catch(e){toast('Onboarding saved, but People not updated: '+e.message)}}}
    ONBV.ed='';onbRedraw(p);if(typeof tdRedraw==='function')try{tdRedraw()}catch(e){}}},true);
/* ---------- to-do: hire paperwork past day 2 (for the driver's manager, and Dave and Erik) ---------- */
function onbTodo(mine){const cut=pd(todayStr());
  const L=S.people.filter(p=>onbNew(p)&&mine(p.name)).map(p=>({p,c:onbCount(p),due:onbDue(p)})).filter(x=>x.c.paperLeft&&x.due&&cut>x.due);
  return L.length?[{k:'onb',t:'Hire paperwork not done (past day 2)',n:L.length,bad:true,go:['tab','people','Open People'],note:'Clears when each paperwork step is ticked or marked Not needed on their onboarding checklist.',
    items:L.map(x=>({b:x.p.name,m:x.c.paperLeft+' left: '+x.c.paperNames.slice(0,3).join(', ')+(x.c.paperNames.length>3?'…':'')+' · hired '+(x.p.hire||''),go:['ponb',x.p.name]}))}]:[]}
/* ---------- the email / copy buttons on each step (Dave 12/24). Addresses come from Settings › Email groups, links from Settings › Onboarding links ---------- */
function onbAddr(re){try{for(const g of JSON.parse((S.cfg&&S.cfg['email groups'])||'[]'))for(const p of (g.people||[]))if(re.test(String(p.n||''))&&p.e)return p.e}catch(e){}return ''}
function onbLinks(){try{const o=JSON.parse((S.cfg&&S.cfg['onboarding links'])||'{}');return {driver:o.driver||[],manager:o.manager||[]}}catch(e){return {driver:[],manager:[]}}}
const onbFirst=p=>String(p.name||'').split(' ')[0];
function onbMgr(p){try{const m=mgrOf(p.name,p.group);return (m.list||[]).join(', ')}catch(e){return ''}}
const ONB_ACT={
  b1:{t:'Email processing',to:/^processing$/i,sub:p=>p.name+' - start date',body:p=>`Hello,\n\nStart date for ${p.name}: ${p.hire||'[DATE]'}.\nPosition: ${p.position||''} · ${p.group||''}\n\nThanks,`},
  b2:{t:'Email processing',to:/^processing$/i,sub:p=>p.name+' - supervisor for the PCF',body:p=>`Hello,\n\nThe supervisor for ${p.name}'s PCF is ${onbMgr(p)||'[MANAGER]'}.\n\nThanks,`},
  b4:{t:'Email processing',to:/^processing$/i,sub:p=>p.name+' - BBU',body:p=>`Hello,\n\nAttached is the BBU (Bank Back Up) for ${p.name}.\n\nThanks,`},
  p4:{t:'Email processing',to:/^processing$/i,sub:p=>p.name+' - start date',body:p=>`Hello,\n\nStart date for ${p.name} (People Source): ${p.hire||'[DATE]'}.\n\nThanks,`},
  b7:{t:'Copy links',links:'driver',intro:p=>`${onbFirst(p)}, please finish these on a computer (not a phone):`},
  b8:{t:'Copy links',links:'manager',intro:p=>`Manager links for ${p.name}:`},
  c1:{t:'Email dispatch',to:/dispatch/i,sub:p=>'640 - Driver Key/LDAP Information - '+p.name,body:p=>`Good morning,\n\nCan we get ${/relay/i.test(p.position||'')?'two logins':'a login'} for the following driver?\n\nName: ${p.name}\nNumber: ${p.phone||''}\nEmail: ${p.email||''}\nDriver Type: (${p.group||''} ${p.position||''})\nAre they a travel driver? ${/travel/i.test(p.position||'')?'Y':'N'}\n\nThanks,`},
  d1:{t:'Email Comdata',to:/fuel card|comdata/i,sub:p=>'640-Fuel Card Activation Request - '+p.name,body:p=>`Fuel Card Request\n***Picture of the fuel card attached***\n\nMarket: 640\nAction: Activate\nCard number: [from the card]\nDriver name: ${p.name}\nPIN:\nAlternative PIN:\nUnit type:\n\nThanks,`},
  d2:{t:'Copy request',copy:p=>`Please add to Samsara:\nName: ${p.name}\nPhone: ${p.phone||''}\nEmail: ${p.email||''}\nGroup: ${p.group||''} · ${p.position||''}\nMarket: 640 Dallas`},
  s5:{t:'Copy request',copy:p=>`New hire laptop for ${p.name}\nShip to: [ADDRESS]\nPersonal email: ${p.email||''}\nMarket: 640 Dallas`}};
function onbActBtn(p,id){const a=ONB_ACT[id];if(!a||!p.row)return '';return `<button type="button" class="btn ghost sm onbact" data-onbact="${id}" data-prow="${p.row}">${esc(a.t)}</button>`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-onbact]');if(!t)return;e.stopPropagation();const p=S.people.find(x=>x.row===+t.dataset.prow),a=ONB_ACT[t.dataset.onbact];if(!p||!a)return;
  if(a.to){const to=onbAddr(a.to);mailGo('mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent(a.sub(p))+'&body='+encodeURIComponent(a.body(p)));if(!to)toast('No address in Settings › Email groups for this one. Add it there and it fills in next time.');return}
  let txt='';if(a.links){const L=onbLinks()[a.links];if(!L.length){toast('No links yet. Add them in Settings › Email groups & vendors › Onboarding links.');return}txt=a.intro(p)+'\n\n'+L.map(x=>x.t+'\n'+x.u).join('\n\n')}else txt=a.copy(p);
  try{await navigator.clipboard.writeText(txt);toast('Copied. Paste it into the email or text.')}catch(er){toast('Copy didn\'t work in this browser.')}},true);
/* ---------- Settings card: the form links managers send with a hire ---------- */
function onbLinksCard(){if(!isAdmin())return '';const L=onbLinks(),fmt=a=>a.map(x=>x.t+' | '+x.u).join('\n');
  return `<div class="card spad" id="sOnbLinks"><h2 class="sh">Onboarding links</h2><p class="sub" style="margin:0 0 10px">The form links processing sends with a hire. The Copy links buttons on each person's onboarding checklist use these. One per line: name | link.</p>
  <div class="sgrid"><label class="wide">Driver links (Post Hire Packet, Post Hire Home Depot, Driver Placement)<textarea class="in" id="olDrv" rows="4" placeholder="Post Hire Document Packet | https://...">${esc(fmt(L.driver))}</textarea></label>
  <label class="wide">Manager links (On Duty Hours, Road Test, Annual Review of Driving Record)<textarea class="in" id="olMgr" rows="4" placeholder="Record of Road Test and Certification | https://...">${esc(fmt(L.manager))}</textarea></label></div>
  <div class="bar" style="justify-content:flex-end;margin-top:8px"><button type="button" class="btn red sm" data-olsave="1">Save links</button></div></div>`}
document.addEventListener('click',async e=>{if(!e.target.closest('[data-olsave]'))return;const rd=id=>(document.getElementById(id).value||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.lastIndexOf('|'),u=(i<0?l:l.slice(i+1)).trim(),t=(i<0?u:l.slice(0,i)).trim();return {t,u}}).filter(x=>/^https?:\/\//i.test(x.u));
  const v=JSON.stringify({driver:rd('olDrv'),manager:rd('olMgr')});try{await setCfg('Onboarding links',v);S.cfg['onboarding links']=v;toast('Links saved');render()}catch(x){toast('Not saved: '+x.message)}});
