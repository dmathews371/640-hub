/* ===== Render ===== */
const NAVG=[['Today',['home','att','routes','checkin','plan']],['Drivers',['people','dscall','lookup','forms','issues','points','claims']],['Equipment',['equip','repairs']],['THD',['thd','score']],['Pay',['pay']],['Admin',['follow','staff','policy','settings']]];
const FPAGES=['att','routes','people','lookup','issues','points','pay']; // pages the shared filters apply to
const navClosed=()=>{try{const v=localStorage.getItem('navClosed');return v===null?[]:JSON.parse(v)}catch(e){return []}};
function loadF(){const arr=x=>Array.isArray(x)?x:(x?[x]:[]);try{const o=JSON.parse(localStorage.getItem('hubFilt')||'{}');view.fg=o.g||'';view.fv=arr(o.v);view.fp=arr(o.p)}catch(e){view.fg='';view.fv=[];view.fp=[]}}
const fvOk=p=>!view.fv.length||view.fv.includes((p&&p.via)||'Not set'), fpOk=p=>!view.fp.length||view.fp.includes(posKey(p)||'No position');
function fLabel(){const j=a=>a.length>2?a.length+' selected':a.join(' / ');return [view.fg,j(view.fv),j(view.fp.map(k=>POSLABEL[k]||k))].filter(Boolean).join(' · ')}
function saveF(){try{localStorage.setItem('hubFilt',JSON.stringify({g:view.fg,v:view.fv,p:view.fp}))}catch(e){}}
function syncF(){if(view.fg===undefined)loadF();view.show=view.fg||'All';if(view.fg)view.rg=view.fg;view.pg=view.fg;view.pvia='';view.pos='';view.ppos=''}
function attTodo(){if(!S.att||!S.att.length)return 0;const d=todayStr(),pv=nightDay(d);return S.att.filter(a=>{const p=person(a.name);return p&&!preStart(a,p)&&(isNight(p)?a.date===pv:a.date===d)&&!a.code}).length}
function fltHtml(){if(!S.people||!S.people.length)return '';const g=view.fg,act=S.people.filter(p=>p.status!=='Terminated'&&(!g||p.group===g));
  const vias=[...new Set(act.map(p=>p.via).filter(Boolean))].sort(),ord=g?(POSORDER[g]||[]):[...new Set(Object.values(POSORDER).flat())];
  const pc=[...new Set(act.filter(fvOk).map(p=>posKey(p)).filter(Boolean))],pos=[...ord.filter(k=>pc.includes(k)),...pc.filter(k=>!ord.includes(k)).sort()];
  view.fp.forEach(k=>{if(!pos.includes(k))pos.push(k)});view.fv.forEach(k=>{if(!vias.includes(k))vias.push(k)});
  const sum=(a,lab)=>!a.length?'All':a.length>2?a.length+' selected':a.map(lab).join(', ');
  const box=(key,attr,list,sel,lab)=>`<details class="fdd" data-fdk="${key}" ${view.fdo===key?'open':''}><summary>${esc(sum(sel,lab))}</summary><div class="fdl">${list.map(v=>`<label><input type="checkbox" ${attr}="${esc(v)}" ${sel.includes(v)?'checked':''}> ${esc(lab(v))}</label>`).join('')}${sel.length?`<button class="fall" data-fclr="${key}">Select all</button>`:''}</div></details>`;
  return `<div class="fcol"><span class="fl">Group</span><div class="seg" role="group" aria-label="Group">${['','FDC','DFS','ProHub'].map(k=>{const n=S.people.filter(p=>p.status==='Active'&&(!k||p.group===k)&&fvOk(p)&&fpOk(p)).length;return `<button data-fg="${k}" class="${g===k?'on':''}" aria-pressed="${g===k}">${k||'All'} <span class="fct">${n}</span></button>`}).join('')}</div></div>
  <div class="fcol"><span class="fl">Hired through</span>${box('v','data-fvv',vias,view.fv,v=>v)}</div>
  <div class="fcol"><span class="fl">Position</span>${box('p','data-fpv',pos,view.fp,v=>POSLABEL[v]||v)}</div>
  <div class="fn">Applies on every page until you clear it.</div>
  <div class="fend">${g||view.fv.length||view.fp.length?'<button class="btn ghost" data-flt="clear">Clear filters</button>':''}</div>`}
function navCount(k){try{
  if(k==='att'){const n=attTodo();return n?{n,t:n+' still need a code today'}:null}
  if(k==='routes'&&R.routes&&R.routes.length&&typeof rcCheck==='function'){const ck=routeCheck(),M=rcLoadMap(),n=ck.drivers.filter(x=>rcCheck(x).includes('tag bad')).length+ck.notRouted.filter(x=>rcDouble(x.p.name,M)).length;return n?{n,t:n+' to fix: call-outs with no cover or double routed'}:null}
  if(k==='checkin'&&CI.rows&&R.hist&&R.hist[todayStr()]){const done=new Set(ciToday().map(x=>x.name)),n=ciRouted(todayStr()).filter(x=>!done.has(x.name)).length;return n?{n,g:new Date().getHours()<17?1:0,t:n+' routed drivers not checked in yet'}:null}
  if(k==='repairs'&&CI.defs){const n=rpToSend(false).length;return n?{n,t:n+' repair'+(n>1?'s':'')+' waiting to be emailed'}:null}
  if(k==='equip'&&(T.trk||CI.defs)){let W;try{W=eqWork(!isAdmin())}catch(e){return null}const hu=new Set(W.hot.map(r=>String(r.u).toUpperCase())).size,n=W.out.length+hu+W.send.length;return n?{n,t:`${W.out.length?W.out.length+' went out while down, ':''}${hu} down ${overN()}+ days, ${W.send.length} repairs to send`}:null}
  if(k==='issues'){const pe=typeof peMine==='function'?peMine().length:0,pa=(typeof isApprover==='function'?isApprover():isAdmin())&&typeof peOpen==='function'?peOpen().filter(i=>i.action===PE_PEND).length:0,sc=typeof sciMine==='function'?sciMine().length:0,sp=(typeof isApprover==='function'?isApprover():isAdmin())&&typeof sciOpen==='function'?sciOpen().filter(i=>i.action===SCI_PEND).length:0;if(pe||pa||sc||sp)return {n:pe+pa+sc+sp,t:[pe?pe+' premium earl'+(pe>1?'ies':'y')+' for you to decide':'',pa?pa+' excuse'+(pa>1?'s':'')+' to approve':'',sc?sc+' scorecard review'+(sc>1?'s':''):'',sp?sp+' step change'+(sp>1?'s':'')+' to approve':''].filter(Boolean).join(' · ')};const n=(S.issues||[]).filter(i=>i.open==='Open'&&pOk(i.name)).length;return n?{n,g:1,t:n+' open issues'}:null}
  if(k==='settings'&&isAdmin()){const n=(S.appr||[]).filter(x=>x.status==='Pending').length;return n?{n,t:'Waiting for your approval'}:null}}catch(e){}return null}
/* pages that share one sidebar item and switch with tabs at the top of the page (old page rights still decide who sees each tab) */
const PMERGE=[['Drivers',[['people','Roster'],['dscall','Scorecards'],['lookup','Driver file'],['forms','Forms']]],['Discipline',[['points','Points'],['issues','Issues log']]],['Equipment',[['equip','Equipment'],['repairs','Repairs']]]];
const PSTRIP=PMERGE.map(x=>x[1]);
const PLAST={};
function navItems(ks){const out=[],seen=new Set();ks.forEach(k=>{const m=PMERGE.find(x=>x[1].some(y=>y[0]===k));
  if(!m){out.push({k,keys:[k]});return}if(seen.has(m[0]))return;seen.add(m[0]);const keys=m[1].map(y=>y[0]).filter(canTab);if(!keys.length)return;
  out.push({k:keys.includes(view.tab)?view.tab:(PLAST[m[0]]&&keys.includes(PLAST[m[0]])?PLAST[m[0]]:keys[0]),keys,label:keys.length>1?m[0]:''})});return out}
function navSum(keys){const cs=keys.map(navCount).filter(Boolean);if(!cs.length)return null;const red=cs.filter(c=>!c.g);const use=red.length?red:cs;return {n:use.reduce((a,c)=>a+c.n,0),g:!red.length,t:use.map(c=>c.t).join(' · ')}}
function pageStrip(){const st=PSTRIP.find(x=>x.some(y=>y[0]===view.tab));if(!st)return '';const ks=st.filter(y=>canTab(y[0]));if(ks.length<2)return '';
  const m=PMERGE.find(x=>x[1]===st);if(m)PLAST[m[0]]=view.tab;
  return `<div class="pstrip" role="tablist">${ks.map(([k,l])=>{const c=navCount(k);return `<button role="tab" aria-selected="${view.tab===k}" data-tab="${k}" class="${view.tab===k?'on':''}">${esc(l)}${c?` <span class="ct ${c.g?'g':''}">${c.n}</span>`:''}</button>`}).join('')}</div>`}
/* nothing is shown until the person signs in (no menu, no pages, no cached data) */
const signedOut=()=>!PREVIEW&&!token;
function renderTabs(){if(signedOut()){document.getElementById('tabs').innerHTML='';return}const lab=Object.fromEntries(TABS),closed=navClosed();
  document.getElementById('tabs').innerHTML=NAVG.map(([g,ks0])=>{const its=navItems(ks0.filter(canTab));if(!its.length)return '';const ks=its.flatMap(x=>x.keys);const cs=its.map(x=>navSum(x.keys)),shut=closed.includes(g)&&!ks.includes(view.tab);
    const red=cs.filter(c=>c&&!c.g).reduce((a,c)=>a+c.n,0),gray=cs.filter(c=>c&&c.g).reduce((a,c)=>a+c.n,0);
    return `<div class="ngrp ${shut?'closed':''}"><button class="ng" data-ng="${g}" aria-expanded="${!shut}"><span>${g.toUpperCase()}${shut&&(red||gray)?`<span class="gs ${red?'':'g'}">${red||gray}</span>`:''}</span><span class="car" aria-hidden="true">▾</span></button>`
      +its.map((it,i)=>{const c=cs[i];return `<button data-tab="${it.k}" class="ni ${it.keys.includes(view.tab)?'on':''}">${it.label||lab[it.k]}${c?`<span class="ct ${c.g?'g':''}" title="${esc(c.t)}">${c.n}</span>`:''}</button>`}).join('')+'</div>'}).join('');if(typeof fwTagDraw==='function')fwTagDraw();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ng],[data-fopen]');if(!b)return;e.stopPropagation();
  if(b.dataset.ng){const g=b.dataset.ng,c=navClosed(),n=c.includes(g)?c.filter(x=>x!==g):[...c,g];try{localStorage.setItem('navClosed',JSON.stringify(n))}catch(er){}renderTabs();return}
  view.fopen=!view.fopen;render()},true);
/* filters live on the page now: a Filters button by the page title, the active ones as a tag, the panel under the title */
function fMount(){if(!FPAGES.includes(view.tab)||!S.people||!S.people.length)return;const app=document.getElementById('app');
  const n=(view.fg?1:0)+(view.fv.length?1:0)+(view.fp.length?1:0),lab=fLabel();
  const ctl=`<span class="fspace"></span>${lab?`<button class="ftag" data-flt="clear" title="Clear filters">${esc(lab)} <span aria-hidden="true">✕</span></button>`:''}<button class="ffb ${view.fopen?'on':''}" data-fopen="1" aria-expanded="${!!view.fopen}"><span aria-hidden="true">☰</span> Filters${n?` <b>${n}</b>`:''}</button>`;
  const pan=view.fopen?`<div class="fpanel">${fltHtml()}</div>`:'';
  let ph=app.querySelector('.phead');
  if(!ph){ph=document.createElement('div');ph.className='phead';app.prepend(ph)}
  ph.insertAdjacentHTML('beforeend',ctl);if(pan)ph.insertAdjacentHTML('afterend',pan)}
function renderWho(){
  const w=document.getElementById('who');
  if(PREVIEW){w.innerHTML='<span>Preview mode</span>';return}
  const ini=String(me||'?').split('@')[0].replace(/[^a-z]/gi,'').slice(0,2).toUpperCase()||'?';
  w.innerHTML=token?`${tdCan()&&S.lists?`<button class="btn tdbtn" data-td="open">${(n=>`<span id="tdCrit" class="tdcrit" ${n?'':'hidden'}>${n?n+'<span class="crw"> critical</span>':''}</span>`)(tdCrit())}To-do <span id="tdCt">${tdCount()||''}</span></button>`:''}${canMail()?`<button class="rbtn" data-ml="open" title="Write an email" aria-label="Email">✉<span class="rl"> Email</span></button>`:''}<button class="rbtn" data-act="reload" title="Reload everything from the sheet" aria-label="Refresh">⟳<span class="rl"> Refresh</span></button><span class="acct" title="${esc(me)}"><i>${esc(ini)}</i><span>${esc(String(me).split('@')[0])}</span></span>`:`<button data-act="signin">Sign in with Google</button>`;
  if(!token)document.getElementById('app').innerHTML='<div class="empty"><h1>640 Operations</h1><p class="sub">Sign in with your Google account to open attendance and the roster.</p><button class="btn red" data-act="signin">Sign in with Google</button></div>';
}
function render(){
  if(signedOut()){renderTabs();renderWho();return}
  RT_GEN++;syncF();renderTabs();
  if(!canTab(view.tab)){const f=PAGES.map(x=>x[0]).find(canTab);if(!f){document.getElementById('app').innerHTML='<div class="empty"><h1>640 Operations</h1><p class="sub">You don\'t have any pages yet. Ask Dave or Erik to turn some on for you.</p></div>';return}view.tab=f}
  const f={home:rHome,forms:rForms,repairs:rRepairsPage,checkin:rCheckin,equip:()=>typeof rEquip2==='function'?rEquip2():rEquip(),staff:rStaff,follow:()=>typeof rFollow==='function'?rFollow():'',thd:rThd,score:rScore,dscall:()=>rDscAll(),claims:()=>typeof rClaims==='function'?rClaims():'',plan:rPlan,settings:rSettings,policy:rPolicy,routes:rRoutes,att:rAtt,people:rPeople,lookup:rLookup,issues:rIssues,points:rPoints,pay:rPay}[view.tab];
  document.body.classList.toggle('thdpres',view.tab==='thd'&&!!T.pres);
  document.getElementById('app').innerHTML=f().replace(/^\s*<h1>([\s\S]*?)<\/h1><p class="sub">([\s\S]*?)<\/p>/,'<div class="phead"><h1>$1</h1><p class="sub">$2</p></div>');
  fMount();
  {const ps=pageStrip();if(ps){const app=document.getElementById('app'),ph=app.querySelector('.phead'),m=PMERGE.find(x=>x[1].some(y=>y[0]===view.tab));
    if(ph&&m){const h=ph.querySelector('h1');if(h&&h.firstChild&&h.firstChild.nodeType===3)h.firstChild.nodeValue=m[0]}
    ph?ph.insertAdjacentHTML('afterend',ps):app.insertAdjacentHTML('afterbegin',ps)}}
fmMount();
if(view.tab==='settings')document.getElementById('app').insertAdjacentHTML('beforeend',`<p class="sub" style="margin:24px 0 8px;text-align:center">Version ${esc(VERSION.replace('v2026-',''))}</p>`);
}

const QUICK=['Routed','Late','Call Out','No Call / No Show'];
const CODECLS={'Other':'off','Other - Pay':'ok','Other - No Pay':'off',Routed:'ok',Available:'ok',Training:'ok',Late:'warn','Call Out':'bad','No Call / No Show':'bad',Sick:'bad','Scheduled Off':'off',Vacation:'off',Appointment:'off',FMLA:'off',Terminated:'bad'};
/* position sub-filters per group, in the order managers think about them */
const POSORDER={FDC:['Driver','Relay Driver','Shuttle Driver','Floater','Trainee','Travel Driver','ADL - Driver','ADL - Helper','FDC Clerk'],ProHub:['ProHub Flat','ProHub Box','ProHub Helper','PRR','BOPIS'],DFS:['Driver','Floater','Trainee']};
const POSLABEL={'ProHub Flat':'ProHub - Flat','ProHub Box':'ProHub - Box','ADL - Driver':'ADL Driver','ADL - Helper':'ADL Helper','PRR Flat':'PRR'};
function posKey(p){const x=String(p&&p.position||'');return x==='PRR Flat'?'PRR':x}
/* Shuttles / night shift: the Attendance page for a day shows LAST NIGHT's shift (the row dated the day before),
   because managers code the night after it ends. */
function prevDay(d){const x=pd(d);if(!x)return d;x.setDate(x.getDate()-1);return fd(x)}
/* Shuttle night for a page date: from 9 PM on today it is tonight's shift; otherwise the night that just ran */
function nightDay(d){return d===todayStr()&&new Date().getHours()>=21?d:prevDay(d)}
const attDateFor=(name,d)=>{const p=person(name);return p&&isNight(p)?nightDay(d):d};
const ATT_OUT=codesOf('out');
/* FDC shift buttons on Attendance (Dave 12/22): Shuttle, 4:30, 5:30, Relay, Other. FDC only; all on each time the page opens. */
const ATT_SETS=[['shuttle','Shuttle'],['430','4:30'],['530','5:30'],['relay','Relay'],['other','Other']];
function attSet(p){if(/relay/i.test(p.position||''))return 'relay';if(isNight(p))return 'shuttle';const m=mins(p.start);return m===270?'430':m===330?'530':'other'}
/* 1/1 (Dave): the shift buttons filter everyone by start time, not FDC only */
function attSetOff(a){return !!(view.fdcOff&&view.fdcOff.has(attSet(a.p)))}
function attSetBar(inGroup){if(!view.fdcOff)view.fdcOff=new Set();
  const f=inGroup;
  return '<span class="attsets" role="group" aria-label="Shifts">'+ATT_SETS.map(([k,t])=>{const L=f.filter(a=>attSet(a.p)===k),left=L.filter(a=>!a.code).length,on=!view.fdcOff.has(k);
    return `<button class="chip ${on?'on':''}" data-attset="${k}" aria-pressed="${on}" title="${on?'Hide':'Show'} ${esc(t)} people${left?' ('+left+' still need a code)':''}">${esc(t)} <span class="attn2">${L.length}</span>${left?` <span class="attleft">${left} left</span>`:''}</button>`}).join('')+'</span>'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-attset]');if(!b)return;e.preventDefault();if(!view.fdcOff)view.fdcOff=new Set();const k=b.dataset.attset;view.fdcOff.has(k)?view.fdcOff.delete(k):view.fdcOff.add(k);render()},true);
function attRows(){
  const d=view.date, pv=nightDay(d), day=S.att.filter(a=>{const p=person(a.name);return p&&!preStart(a,p)&&(isNight(p)?a.date===pv:a.date===d)}).map(a=>({...a,p:person(a.name)||{}}));
  const inGroup=day.filter(a=>(view.show==='All'||a.p.group===view.show)&&fvOk(a.p));
  let rows=inGroup.filter(a=>!view.off.has(String(a.p.start||''))&&fpOk(a.p)&&!attSetOff(a));
  /* shifts that haven't started yet aren't "left": they can't be coded until they start (Dave 12/22) */
  const leftCount=rows.filter(a=>!a.code&&!notStarted(a)).length;
  if(view.left)rows=rows.filter(a=>!a.code);
  if(view.attF==='out')rows=rows.filter(a=>ATT_OUT.includes(a.code));else if(view.attF==='late')rows=rows.filter(a=>a.code==='Late');
  {const cnt={};day.forEach(a=>cnt[a.name]=(cnt[a.name]||0)+1);if(view.dupOnly){if(!Object.values(cnt).some(n=>n>1))view.dupOnly=false;else rows=rows.filter(a=>cnt[a.name]>1)}}
  if(view.q)rows=rows.filter(a=>a.name.toLowerCase().includes(view.q.toLowerCase()));
  rows.sort((x,y)=>view.sort==='start'?(mins(x.p.start)-mins(y.p.start))||x.name.localeCompare(y.name):x.name.localeCompare(y.name));
  return {day,inGroup,rows,leftCount};
}
function posRow(inGroup){const g=view.show;if(!POSORDER[g])return '';
  const c={};inGroup.forEach(a=>{const k=posKey(a.p)||'No position';c[k]=(c[k]||0)+1});
  const list=[...POSORDER[g].filter(k=>c[k]||g==='ProHub'||k.startsWith('ADL')),...Object.keys(c).filter(k=>!POSORDER[g].includes(k)).sort()];
  if(list.length<2&&!view.pos)return '';
  return `<div class="pips" role="group" aria-label="Positions"><span class="pl">Positions</span>
    ${list.map(k=>`<button class="pip ${!view.pos||view.pos===k?'on':''}" data-pos="${esc(k)}" aria-pressed="${view.pos===k}"><i></i>${esc(POSLABEL[k]||k)}<span class="n">${c[k]||0}</span></button>`).join('')}
    ${view.pos?`<button class="pipall" data-pos="*">All positions</button>`:''}</div>`}
/* Attendance, cleaned up (Dave 1/1): what needs a code now on top, later starts folded by time, coded people folded into counts
   with only the exceptions shown, last night's shift in its own section. Same rows, codes, note prompts and saving as before. */
function attRf(d){const m=new Map();try{if(typeof R!=='undefined'&&R.date===d&&R.routes&&R.routes.length&&typeof routeCheck==='function')routeCheck().drivers.forEach(x=>{if(x.p)m.set(x.p.name,x.routes.map(r=>shortRoute(r.truck)).join(', '))})}catch(e){}return m}
function rAtt(){
  view.left=false;view.attF=null;view.dupOnly=false;view.sort='start';if(!view.attOpen)view.attOpen=new Set();if(!view.attLater)view.attLater=new Set();
  const L=S.lists, d=view.date, {day,inGroup,rows}=attRows(), dt=pd(d);
  const names={};day.forEach(a=>names[a.name]=(names[a.name]||0)+1);
  const isToday=d===todayStr(), pastDue=dt<pd(todayStr())||(isToday&&new Date().getHours()>=L.due);
  const opts=['',...CODES].map(c=>`<option value="${c}">${c?(typeof lvLbl==='function'?lvLbl(c):c):'Pick a code'}</option>`).join('');
  const OUTC=codesOf('excusable');
  const row=(a,hint)=>{const cls=names[a.name]>1?'dup':!a.code?(pastDue?'late':'blank'):'';
    return `<div class="arow ${cls} g-${esc(a.p.group||'x')}" data-row="${attKey(a)}">
      ${isNight(a.p)?`<div class="c0s sh">Shuttle<small>${esc(pd(a.date).toLocaleDateString('en-US',{weekday:'short'}))} night ${esc(String(a.date).replace(/\/\d{4}$/,''))}</small></div>`:`<div class="c0s">${esc(a.p.start||'—')}</div>`}<div class="c0p">${esc(POSLABEL[posKey(a.p)]||posKey(a.p)||'—')}</div>
      <div class="c1"><div class="nm"><span class="lnk" data-look="${esc(a.name)}">${esc(a.name)}</span></div><div class="meta"><span class="pill ${esc(a.p.group)}">${esc(a.p.group||'?')}</span><span class="mx">${isNight(a.p)?'Shuttle · ':''}${esc(a.p.start||'')} · ${esc(a.p.position||'')}</span>${names[a.name]>1?` · <b style="color:var(--red)">entered twice</b> <button class="btn ghost sm" data-keep="${attKey(a)}" title="Keep this row and remove the other one">Keep this one</button>`:''}${hint?` · <b class="ahint">${esc(hint)}</b>`:''}${typeof covTag==='function'?covTag(a):''}${contTag(a.p)}${isDrug(a.p)&&isCont(a.p)&&codesOf('drives').includes(a.code)?' <b style="color:var(--red)">Can\'t drive until the drug test clears. Use Training.</b>':''}</div></div>
      <div class="c3 codes">${QUICK.map(c=>`<button class="q ${a.code===c?'on '+CODECLS[c]:''}" data-q="${c}">${c==='No Call / No Show'?'NCNS':c}</button>`).join('')}
        <select class="in more ${a.code&&!QUICK.includes(a.code)?'on '+(CODECLS[a.code]||''):''}" data-f="code" aria-label="Code for ${esc(a.name)}">${(QUICK.includes(a.code)?opts:opts.replace(`value="${a.code}"`,`value="${a.code}" selected`)).replace('>Pick a code<','>More…<')}</select></div>
      <div class="c4">${a.code==='Late'?`<input class="in" data-f="min" inputmode="numeric" placeholder="min late" value="${esc(a.min)}" style="width:84px" aria-label="Minutes late">`:''}${typeof trnRowBtn==='function'?trnRowBtn(a):''}</div>
      <div class="c5 ck">${OUTC.includes(a.code)||a.exc||a.doc?`<label><input type="checkbox" data-f="exc" ${a.exc?'checked':''}>Excused</label><label><input type="checkbox" data-f="doc" ${a.doc?'checked':''}>Dr note</label>`:''}</div>
      <div class="c6"><input class="in" data-f="note" placeholder="Note" value="${esc(a.note)}" style="width:100%" aria-label="Note"><div class="by">${a.by?'By '+esc(whoName(a.by)):''}${a.code||a.note||a.min||a.exc||a.doc?` <button class="btn ghost sm" data-act="clrAtt" title="Wipe the code, minutes, excused, Dr note and note">Clear</button>`:''}</div></div>
      <div class="c7 st" data-st ${pendFor('att',a.date+'|'+a.name)?'title="Waiting for Dave or Erik to approve"':''}>${pendFor('att',a.date+'|'+a.name)?'⏳':''}</div>
    </div>`};
  const lbl=c=>typeof lvLbl==='function'?lvLbl(c):c, byStart=(x,y)=>(mins(x.p.start)-mins(y.p.start))||x.name.localeCompare(y.name);
  const rf=attRf(d), dup=a=>names[a.name]>1, night=a=>isNight(a.p);
  const hintOf=a=>{if(!rf.size||a.code||night(a))return '';const r=rf.get(a.name);return r?'route file: '+r:(a.p.group==='FDC'?'not on the route file':'')};
  const mini=a=>{const k=attKey(a);if(view.attOpen.has(k))return `<div class="aopen">${row(a)}<button class="btn ghost sm" data-attopen="${k}">Done</button></div>`;
    const pend=pendFor('att',a.date+'|'+a.name);
    return `<div class="amini g-${esc(a.p.group||'x')}"><div class="am1"><span class="lnk nm" data-look="${esc(a.name)}">${esc(a.name)}</span> <span class="sub">${esc(a.p.start||'')}${posKey(a.p)?' · '+esc(POSLABEL[posKey(a.p)]||posKey(a.p)):''}</span>
      <div class="am2"><span class="acode ${CODECLS[a.code]||''}">${esc(lbl(a.code))}</span>${a.min?` ${esc(a.min)} min`:''}${a.exc?' · Excused':''}${a.doc?' · Dr note':''}${a.note?` · “${esc(a.note)}”`:''}${typeof covTag==='function'?covTag(a):''}</div></div>
      <div class="sub">${a.by?'by '+esc(whoName(a.by)):''}${pend?' ⏳ waiting on approval':''}</div><button class="btn ghost sm" data-attopen="${k}">Change</button></div>`};
  const dups=rows.filter(dup).sort((x,y)=>x.name.localeCompare(y.name)||byStart(x,y)), one=rows.filter(a=>!dup(a));
  const dayR=one.filter(a=>!night(a)), nightR=one.filter(night), srch=!!String(view.q||'').trim();
  const need=dayR.filter(a=>!a.code&&!notStarted(a)).sort(byStart);
  const later=dayR.filter(a=>!a.code&&notStarted(a)).sort(byStart);
  const coded=dayR.filter(a=>a.code).sort(byStart);
  const tonight=nightDay(d)===d;
  /* tonight's shuttles aren't late yet (they're coded the morning after), so they're not red and not in the "need a code" count (ChatGPT review 1/1) */
  const nOpen=nightR.filter(a=>!a.code).sort(byStart), nNeed=nightDueNow(nightDay(d))?nOpen:[], nUp=nightDueNow(nightDay(d))?[]:nOpen, nDone=nightR.filter(a=>a.code).sort(byStart);
  const nm=new Set(rows.map(a=>a.name)), total=nm.size, codedN=new Set(rows.filter(a=>a.code&&!dup(a)).map(a=>a.name)).size, needN=need.length+nNeed.length, dupN=new Set(dups.map(a=>a.name)).size;
  const pct=n=>total?Math.round(n/total*100):0;
  const nLbl=`${pd(nightDay(d)).toLocaleDateString('en-US',{weekday:'long'})} ${esc(nightDay(d).replace(/\/\d{4}$/,''))}`;
  /* 0. entered twice: their own section, not mixed into the uncoded (ChatGPT review 1/1) */
  const sDup=dups.length?`<section class="asect bad"><div class="ashd"><h2>Entered twice <span class="red">${dupN}</span></h2><span class="sub">The same person has two rows for this day. Keep the right one.</span></div>${dups.map(a=>row(a)).join('')}</section>`:'';
  /* 1. needs a code now */
  const sNeed=`<section class="asect attneed ${need.length?'bad':''}"><div class="ashd"><h2>${isToday?'Needs a code now':'Needs a code'} <span class="${need.length?'red':'ok'}">${need.length}</span></h2><span class="sub">${need.length?(isToday?'Their shift has started. Tap what happened.':'No code yet for this day.'):'Nobody is waiting on a code.'}</span></div>${need.map(a=>row(a,hintOf(a))).join('')}</section>`;
  /* 2. not started yet, folded by start time */
  const lg={};later.forEach(a=>{const k=String(a.p.start||'');(lg[k]=lg[k]||[]).push(a)});
  const lk=Object.keys(lg).sort((x,y)=>mins(x)-mins(y));
  const sLater=lk.length?`<section class="asect"><div class="ashd"><h2>Not started yet <span class="sub2">${later.length}</span></h2><span class="sub">They move up to Needs a code an hour before their start. Tap a time to code someone early.</span></div>
    <div class="achips">${lk.map(k=>`<button class="chip ${view.attLater.has(k)?'on':''}" data-attlater="${esc(k)}" aria-pressed="${view.attLater.has(k)}">${esc(k||'No start time')} · ${lg[k].length}</button>`).join('')}</div>
    ${lk.filter(k=>srch||view.attLater.has(k)).map(k=>lg[k].map(a=>row(a)).join('')).join('')}</section>`:'';
  /* 3. coded: Routed folded into its count, everything else shown */
  const cnt={};coded.forEach(a=>cnt[a.code]=(cnt[a.code]||0)+1);
  const shown=view.attAll||srch?coded:coded.filter(a=>a.code!=='Routed'||view.attOpen.has(attKey(a)));
  const sCoded=coded.length?`<section class="asect"><div class="ashd"><h2>Coded ${isToday?'today':''} <span class="sub2">${coded.length}</span></h2><button class="btn ghost sm" data-act="attAll">${view.attAll?'Hide Routed':'Show everyone'}</button></div>
    <div class="achips">${Object.entries(cnt).sort((x,y)=>y[1]-x[1]).map(([c,n])=>`<span class="acode ${CODECLS[c]||''}">${esc(lbl(c))} ${n}</span>`).join('')}</div>
    ${shown.map(mini).join('')}${!view.attAll&&cnt.Routed?`<p class="sub" style="margin:8px 0 0">${cnt.Routed} Routed folded into the count. Show everyone to see or change them.</p>`:''}</section>`:'';
  /* 4. shuttles (last night's or tonight's) */
  const sNight=nightR.length?`<section class="asect ${nNeed.length?'bad':''}"><div class="ashd"><h2>${tonight?'Tonight':'Last night'}'s shuttles · ${nLbl} night <span class="${nNeed.length?'red':'sub2'}">${nNeed.length?nNeed.length+' need a code':nightR.length}</span></h2><span class="sub">${!nightDueNow(nightDay(d))?'Switched over to tonight at 9 PM. They get coded in the morning, so none of these are late yet.':'Coded the morning after.'}</span></div>
    ${nNeed.map(a=>row(a)).join('')}${nUp.map(a=>row(a)).join('')}${nDone.map(mini).join('')}</section>`:'';
  if(dt<archCut()&&!S.archLoaded)loadArchive();
  const lockedDay=attLocked(d)||attLocked(nightDay(d));
  const ac=typeof apprCard==='function'?apprCard():'', acN=(S.appr||[]).filter(x=>x.status==='Pending').length;
  return `<h1>Attendance</h1><p class="sub">${dt.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}${fLabel()?' · '+esc(fLabel()):''}${dt.getDay()===0?' · Sunday: day shift is off':''}</p>${scBanner()}${hsBanner()}
  ${ac?`<details class="attappr" ${view.attApprOpen?'open':''}><summary>${acN} approval${acN===1?'':'s'} waiting on you</summary>${ac}</details>`:''}${lockedDay?`<div class="mwarn">This day is closed (it locks at ${(S.lists.due||10)%12||12} ${(S.lists.due||10)>=12?'PM':'AM'} the next day). Changes you make here go to Dave or Erik for approval. Rows marked ⏳ are waiting.</div>`:''}${dt<archCut()&&!S.archLoaded?'<div class="mwarn">Loading older attendance…</div>':''}
  <div class="bar">
    <input class="in" type="date" id="attDate" value="${isoOf(d)}" aria-label="Date">
    <input class="in" type="search" id="attQ" placeholder="Find a name" value="${esc(view.q)}" style="width:170px">
    ${attSetBar(inGroup)}
    <span class="spacer"></span>
    <button class="btn red" data-act="copyEmail" title="Copies this view by start time: who is in, who is out or late, and who is available. Ready to paste into Outlook">Copy for email</button>
    <details class="attmore"><summary class="btn ghost">More ▾</summary><div class="attmenu"><button class="btn ghost" data-act="addAtt">Add a person</button></div></details>
  </div>
  <div class="aprog ${needN&&pastDue?'bad':''}"><div class="ap1"><b>${codedN} of ${total} coded</b><span class="sub">${needN?needN+' need a code now':'nobody waiting'}${later.length?' · '+later.length+' not started yet':''}${nightR.length?' · '+nightR.length+' shuttle'+(nightR.length===1?'':'s'):''}${dupN?' · '+dupN+' entered twice':''}</span></div>
    <div class="apbar"><i style="width:${pct(codedN)}%"></i><i class="r" style="width:${pct(needN)}%"></i></div></div>
  ${!rows.length?'<div class="empty">Nobody here for this view.</div>':sDup+(nNeed.length?sNeed+sNight+sLater+sCoded:sNeed+sLater+sCoded+sNight)}`;
}
document.addEventListener('click',e=>{const o=e.target.closest('[data-attopen],[data-attlater]');if(!o)return;e.preventDefault();
  if(o.dataset.attopen!=null){const k=o.dataset.attopen;view.attOpen.has(k)?view.attOpen.delete(k):view.attOpen.add(k)}else{const k=o.dataset.attlater;view.attLater.has(k)?view.attLater.delete(k):view.attLater.add(k)}render()},true);
document.addEventListener('toggle',e=>{if(e.target.classList&&e.target.classList.contains('attappr'))view.attApprOpen=e.target.open},true);

const INC_READY=['Start date set','Started'],INC_PROC=['Applied','Background','Safety approved','Paperwork sent'];
/* already with us: on People, or on Staff (Dave 12/23) */
const STN={set:null,busy:false};
function stnLoad(){if(STN.set||STN.busy||PREVIEW||typeof DB_LIVE==='undefined'||!DB_LIVE||typeof DBC==='undefined')return;STN.busy=true;
  DBC.rpc('hub_staff_names').then(({data,error})=>{if(!error){STN.set=new Set((data||[]).map(n=>mgK(typeof n==='string'?n:n&&n.hub_staff_names)));try{render();if(typeof tdRedraw==='function')tdRedraw()}catch(e){}}}).finally(()=>{STN.busy=false})}
function onStaff(name){const k=mgK(name);if(!k)return false;if(typeof ST!=='undefined'&&(ST.staff||[]).some(s=>mgK(s.name)===k))return true;stnLoad();return !!(STN.set&&STN.set.has(k))}
/* spelled a little differently on People : same first letters, 1-2 letters off (Dave 12/23) */
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=[...Array(n+1).keys()];for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function nearPerson(name){const k=mgK(name);if(k.length<6)return null;const ws=String(name||'').toLowerCase().split(/\s+/).filter(Boolean);
  const hits=(S.people||[]).filter(p=>{const pk=mgK(p.name);if(pk===k)return false;const pw=String(p.name).toLowerCase().split(/\s+/).filter(Boolean);
    return pw[0]&&ws[0]&&pw[0][0]===ws[0][0]&&pw[pw.length-1][0]===ws[ws.length-1][0]&&lev(pk,k)<=2});return hits.length===1?hits[0]:null}
function incOnPeople(x){const p=byName(x.name);if(p)return p;if(onStaff(x.name))return {name:x.name,status:'Active',staff:true};const n=nearPerson(x.name);return n?Object.assign(Object.create(n),{near:true,real:n}):null}
/* a "Removed" email after the person already started is the recruiter closing their file, not a removal */
const incStartedRemoved=x=>{if(x.status!=='Removed')return false;const p=byName(x.name)||nearPerson(x.name);return !!(p&&p.status==='Active')}
const incBack=x=>String(x.dec||'').startsWith('Back in process');
/* a hand-set stage ("Set to Safety approved") is still in process, not handled (Dave 12/23) */
const incSetBy=x=>String(x.dec||'').startsWith('Set to ');
const incClosed=x=>(!!x.dec&&!incBack(x)&&!incSetBy(x))||incStartedRemoved(x);
function incOpen(){return (S.inc||[]).filter(x=>!incClosed(x))}
function mdyIso(s){const m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?`${m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`:String(s||'').slice(0,10)}
/* hires coming: one list for the Incoming chip, the to-do, Home and the hiring check (hsList: paperwork out, or a start date set or confirmed). 12/23 audit: chip said 2, to-do said 3 */
function incReady(){if(typeof hsList==='function')return hsList().map(o=>o.x);return incOpen().filter(x=>(INC_READY.includes(x.status)||x.conf)&&!incOnPeople(x))}
function incChip(){const n=incReady().length;return `<button class="chip ${view.pstat==='incoming'?'on':''}" data-pstat="incoming" style="${n?'border-color:var(--red)':''}">Incoming hires<span class="n">${n}</span></button>`}
function rIncoming(){
  const f=view.inc||'ready',open=incOpen();
  const sets={ready:open.filter(x=>INC_READY.includes(x.status)),proc:open.filter(x=>INC_PROC.includes(x.status)),removed:open.filter(x=>x.status==='Removed'),done:(S.inc||[]).filter(x=>incClosed(x))};
  const list=sets[f].slice().sort((a,b)=>b.last.localeCompare(a.last)||a.name.localeCompare(b.name));
  const tag=s=>`<span class="tag ${s==='Started'?'ok':s==='Removed'?'bad':s==='Start date set'?'warn':''}">${esc(s)}</span>`;
  const act=x=>(isAdmin()?`<button class="btn ghost sm" data-hst="${x.row}" title="Set this person's hiring status">Status</button> `:'')+actB(x);
  const actB=x=>{const p=incOnPeople(x);
    if(f==='done')return `<span class="sub" style="margin:0">${esc(x.dec)}${x.by?' by '+esc(x.by):''}${x.when?' · '+esc(x.when):''}</span>`;
    if(p&&p.staff)return `<span class="tag off">On Staff</span> <button class="btn ghost sm" data-incdone="${x.row}" data-incdec="Already on Staff">Clear</button>`;
    if(x.status==='Removed')return p&&p.status!=='Terminated'?`<span class="tag bad">Still ${esc(p.status)} on People</span> <button class="btn ghost sm" data-person="${p.row}">Open</button> <button class="btn ghost sm" data-incdone="${x.row}" data-incdec="Removed - checked">Done</button>`:`<button class="btn ghost sm" data-incdone="${x.row}" data-incdec="Removed - checked">Clear</button>`;
    if(p)return `<span class="tag off">On People · ${esc(p.status)}</span> <button class="btn ghost sm" data-incdone="${x.row}" data-incdec="Already on People">Clear</button>`;
    return `<button class="btn red sm" data-incadd="${x.row}">Add to People</button> <button class="btn ghost sm" data-hs="open" data-k="${x.row}">Start date</button> <button class="btn ghost sm" data-incdone="${x.row}" data-incdec="Not coming">Not coming</button>`};
  return `<h1>People</h1><p class="sub">New hires found in the recruiting emails (Debra, Allison, People Source). Once the DocuSign is out they can start the next business day. Nothing is added to People until a manager clicks.</p>
  ${pBar()}
  ${typeof afCard==='function'?afCard():''}
  <div class="pips" role="group" aria-label="Hiring stage"><span class="pl">Stage</span>${[['ready','Ready to add'],['proc','Still in process'],['removed','Removed'],['done','Handled']].map(([k,l])=>`<button class="pip ${f===k?'on':''}" data-incf="${k}"><i></i>${l}<span class="n">${sets[k].length}</span></button>`).join('')}</div>
  <div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Position</th><th>Group</th><th>Hired through</th><th>Location</th><th>Stage</th><th>Can start</th><th>Last email</th><th></th></tr></thead><tbody>
  ${list.map(x=>`<tr><td><b>${esc(x.name)}</b><div style="font-size:12px;color:var(--mute)">${esc(x.epos)}</div></td>${(q=>`<td>${esc(POSLABEL[q.pos]||q.pos)}</td><td><span class="pill ${esc(q.group)}">${esc(q.group)}</span></td>`)((p=>p?{pos:p.position||x.pos,group:p.group||x.group}:x)(byName(x.name)))}<td>${esc(x.via)}</td><td>${esc(x.loc)}</td><td>${tag(x.status)}${incBack(x)?' <span class="tag warn" title="'+esc(x.dec)+'">Back in process</span>':''}</td><td>${(()=>{const c=hsCan(x);return c?`<b>${esc(hsDay(c))}</b><div style="font-size:12px;color:var(--mute)">${esc(hsWhy(x))}</div>`:''})()}</td><td>${esc(hsDay(mdyFromIso(x.last))||x.last)}</td><td style="white-space:nowrap">${act(x)}</td></tr>`).join('')||'<tr><td colspan="9" class="empty">Nobody here.</td></tr>'}
  </tbody></table></div>
  <p class="sub">The hub reads the hiring emails every few minutes. Once the DocuSign goes out they can start the next business day, so they show on every manager's to-do and on Attendance. Dave or Erik can also run Settings → Check hiring emails.</p>`}
async function incDecide(row,dec){const x=(S.inc||[]).find(y=>y.row===row);if(!x)return;const by=(me||'').split('@')[0];logAdd([['Incoming',x.name,'Hiring',x.dec||'',dec]]);x.dec=dec;x.by=by;x.when=todayStr();
  try{if(!PREVIEW)await write([{range:`Incoming!K${row}:M${row}`,values:[[dec,by,x.when]]}])}catch(e){toast('Not saved: '+e.message)}render()}
let incAdding=0;
const isDrug=p=>/drug/i.test((p&&p.cont)||''), isCont=p=>!!(p&&p.cont)&&p.status!=='Terminated';
function contTag(p){if(!isCont(p))return typeof afTag==='function'?afTag(p):'';return isDrug(p)?`<span class="tag bad" title="Hired on contingency. Can train but cannot drive until the drug test clears.">Drug test pending: train only</span>`:`<span class="tag warn" title="Hired on contingency. Can do everything while the background check finishes.">Background pending</span>`}
function startFlag(p){const h=pd(p.hire),t=pd(todayStr());if(!h||h>t)return '';const days=(t-h)/864e5;if(days>14)return '';
  if(p.status==='Offered')return 'Hire date passed, still Offered';
  if(p.status==='Active'&&h<t&&!S.att.some(a=>a.name===p.name&&a.date===fd(h)))return 'No attendance on start day ('+fd(h)+')';return ''}
/* ===== Roster checks, setup and offboarding ===== */
const WORKED=codesOf('present'),AWAY=codesOf('away');
const needsFuel=p=>!/helper|clerk|bopis/i.test(String(p.position||''));
/* a step ticked done (or not needed) on the person's onboarding checklist counts here too (Dave 12/24: ticking it there didn't clear the to-do) */
function onbHas(p,id){try{const m=typeof onbData==='function'?onbData(p)[id]:null;return !!(m&&(m[0]===1||m[0]===2))}catch(e){return false}}
function setupItems(p){const it=[['empId','Employee ID',!!p.empId||onbHas(p,'c4')],['login','Driver login',!!p.login||onbHas(p,'c1')],['samsara','Samsara',!!p.samsara||onbHas(p,'d2')],['rp','RP login',!!p.rp||onbHas(p,'c2')],['uniform','Uniform size',!!p.uniform||onbHas(p,'b7')]];
  if(needsFuel(p))it.push(['fuel','Fuel card',!!p.fuel||onbHas(p,'d1')]);
  return p.via==='People Source'?it.filter(x=>x[0]!=='empId'):it}
/* ===== "This is right" for People checks (audit 12/23 #4): one list in Settings "People checks ok", review-after like other People changes.
   Each entry {k,why,by,at}. Keys: "<name>|<what doesn't match>" for a mismatch, "<name>|setup:<item>" for a setup item that isn't needed. ===== */
function pcList(){try{const L=JSON.parse((S.cfg&&S.cfg['people checks ok'])||'[]');return Array.isArray(L)?L:[]}catch(e){return []}}
function pcOk(k){return pcList().some(o=>o.k===k)}
async function pcSave(L){const v=JSON.stringify(L.slice(-800));await setCfg('People checks ok',v);S.cfg['people checks ok']=v}
async function pcKeep(name,what,why,label){const k=name+'|'+what;if(pcOk(k))return;await pcSave([...pcList(),{k,why,by:whoName(me)||me,at:new Date().toLocaleString('en-US')}]);
  if(typeof logAdd==='function')logAdd([['People',name,label||'This is right','',why]])}
async function pcUndo(k){const o=pcList().find(x=>x.k===k);await pcSave(pcList().filter(x=>x.k!==k));if(o&&typeof logAdd==='function'){const [n,...w]=k.split('|');logAdd([['People',n,'Back on the list: '+w.join('|'),o.why||'','']])}}
const setupMissing=p=>setupItems(p).filter(x=>!x[2]&&!pcOk(p.name+'|setup:'+x[0]));
const SETUP_DAYS=60;
const setupOpen=p=>{if(!['Active','Offered'].includes(p.status)||!setupMissing(p).length)return false;const h=pd(p.hire);return p.status==='Offered'||!h||(pd(todayStr())-h)/864e5<=SETUP_DAYS};
const OFFB=[['fuel','Fuel card turned off'],['samsara','Removed from Samsara'],['rp','RP login removed'],['gear','Uniform and equipment back'],['pcf','Term paperwork (PCF) sent']];
const OFFB_FROM='12/1/2026';
function offbItems(p){return OFFB.filter(([k])=>k!=='fuel'||p.fuel||needsFuel(p))}
/* a step is "done" when ticked, or marked Not needed (stored as key:na), e.g. no fuel card, no Samsara account (Dave 12/23) */
const offbRaw=p=>String(p.offb||'').split(',').map(x=>x.trim()).filter(Boolean);
const offbDone=p=>offbRaw(p).map(x=>x.replace(/:na$/,''));
const offbNa=p=>offbRaw(p).filter(x=>/:na$/.test(x)).map(x=>x.replace(/:na$/,''));
const offbSt=(p,k)=>offbNa(p).includes(k)?'na':offbDone(p).includes(k)?'done':'';
function offbApplies(p){const t=pd(p.term);return p.status==='Terminated'&&t&&t>=pd(OFFB_FROM)}
const offbOpen=p=>offbApplies(p)&&offbItems(p).some(([k])=>!offbDone(p).includes(k));
function mismatches(){return mismatches0().map(x=>({...x,why:x.why.filter(w=>!pcOk(x.p.name+'|'+w))})).filter(x=>x.why.length)}
function mismatchesKept(){return mismatches0().flatMap(x=>x.why.filter(w=>pcOk(x.p.name+'|'+w)).map(w=>({p:x.p,w,o:pcList().find(o=>o.k===x.p.name+'|'+w)})))}
function mismatches0(){
  const out=[],t=pd(todayStr()),wk=new Date(t);wk.setDate(wk.getDate()-6);
  const by={};S.att.forEach(a=>{(by[a.name]=by[a.name]||[]).push(a)});
  const seen={};S.people.forEach(p=>{const k=p.name.trim().toLowerCase();seen[k]=(seen[k]||0)+1});
  S.people.forEach(p=>{const why=[],mine=by[p.name]||[],term=pd(p.term),hire=pd(p.hire);
    if(seen[p.name.trim().toLowerCase()]>1)why.push('On People more than once');
    if(p.status==='Terminated'){
      if(!p.term||!p.reason)why.push('Terminated but missing '+(!p.term&&!p.reason?'term date and reason':!p.term?'term date':'term reason'));
      if(term)mine.filter(a=>WORKED.includes(a.code)&&pd(a.date)>term).forEach(a=>why.push(`Coded ${a.code} on ${a.date}, after their term date (${p.term})`));}
    if(p.status==='Never started'&&mine.some(a=>WORKED.includes(a.code)))why.push('Never started, but has days worked in attendance');
    if(['Active','Offered','On leave'].includes(p.status)){
      const tc=mine.filter(a=>a.code==='Terminated').sort((a,b)=>pdn(b.date)-pdn(a.date))[0];
      if(tc)why.push(`Coded Terminated in attendance on ${tc.date}, but People says ${p.status}`);
      if(p.term)why.push(`Has a term date (${p.term}) but People says ${p.status}`);}
    if(p.status==='Offered'&&hire&&hire<t)why.push(`Hire date ${p.hire} passed, still Offered`);
    if(p.status==='Active'&&(!hire||hire<=wk)){
      const wkRows=mine.filter(a=>{const d=pd(a.date);return d&&d>=wk&&d<=t&&a.code&&!AWAY.includes(a.code)});
      if(wkRows.length>=3&&!wkRows.some(a=>WORKED.includes(a.code))){const last=mine.filter(a=>WORKED.includes(a.code)).map(a=>pd(a.date)).sort((a,b)=>b-a)[0];
        why.push(`No days worked in the last 7 days (${[...new Set(wkRows.map(a=>a.code==='No Call / No Show'?'NCNS':a.code))].join(', ')})${last?'. Last worked '+fd(last):''}`)}}
    if(why.length)out.push({p,why})});
  return out.sort((a,b)=>a.p.name.localeCompare(b.p.name))}
function chkChips(){const m=mismatches().length,s=S.people.filter(setupOpen).length,o=S.people.filter(offbOpen).length;
  const c=(k,l,n,hot)=>`<button class="chip ${view.pstat===k?'on':''}" data-pstat="${k}" style="${hot&&n?'border-color:var(--red)':''}">${l}<span class="n">${n}</span></button>`;
  return c('mis','Mismatches',m,1)+c('setup','Setup not done',s)+c('offb','Offboarding',o,1)}
function pBar(extra){return `<div class="bar">${[['current','Active and offered'],['Terminated','Terminated'],['review','Needs review'],['cont','Contingent'],['all','Everyone']].map(([k,l])=>`<button class="chip" data-pstat="${k}">${l}</button>`).join('')}${travelChip()}${incChip()}${chkChips()}${extra||''}</div>`}
function rMis(){const list=mismatches();
  return `<h1>People</h1><p class="sub">Places where People and attendance disagree. Open the person and fix whichever side is wrong. The list clears itself once they match.</p>${pBar()}
  <div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Status</th><th>Group</th><th>What doesn't match</th><th></th></tr></thead><tbody>
  ${list.map(x=>`<tr><td><b>${esc(x.p.name)}</b></td><td>${esc(x.p.status)}</td><td><span class="pill ${esc(x.p.group)}">${esc(x.p.group)}</span></td><td>${x.why.map(w=>`<div style="color:var(--red2);font-weight:600">${esc(w)} <button class="btn ghost sm" data-pck="${esc(x.p.name)}" data-w="${esc(w)}" style="margin-left:6px">This is right</button></div>`).join('')}</td><td style="white-space:nowrap"><button class="btn ghost sm" data-person="${x.p.row}">Open</button> <button class="btn ghost sm" data-look="${esc(x.p.name)}">Attendance</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Everything matches.</td></tr>'}
  </tbody></table></div>${pcKeptCard(mismatchesKept().map(x=>({k:x.p.name+'|'+x.w,n:x.p.name,w:x.w,o:x.o})),'Marked right')}`}
function pcKeptCard(L,t){if(!L.length)return '';return `<details class="card spad" style="margin-top:12px"><summary><b>${esc(t)} (${L.length})</b> <span class="sub">someone said these are right; they're off the list</span></summary>
  <div class="scroll"><table class="t"><thead><tr><th>Name</th><th>What</th><th>Why it's right</th><th>By</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td><b>${esc(x.n)}</b></td><td>${esc(x.w)}</td><td>${esc(x.o&&x.o.why||'')}</td><td class="sub">${esc(x.o?x.o.by+' · '+x.o.at:'')}</td><td><button class="btn ghost sm" data-pcu="${esc(x.k)}">Undo</button></td></tr>`).join('')}</tbody></table></div></details>`}
function rSetup(){const t=pd(todayStr()),list=S.people.filter(setupOpen).map(p=>({p,days:pd(p.hire)?Math.round((t-pd(p.hire))/864e5):null})).sort((a,b)=>(b.days??-1)-(a.days??-1)||a.p.name.localeCompare(b.p.name));
  const cols=[['empId','Employee ID'],['login','Driver login'],['samsara','Samsara'],['rp','RP login'],['uniform','Uniform'],['fuel','Fuel card']];
  return `<h1>People</h1><p class="sub">People hired in the last ${SETUP_DAYS} days (and anyone still Offered) who are missing setup. Open the person to fill it in. Fuel card isn't needed for helpers, clerks or BOPIS, and Employee ID isn't needed for People Source.</p>${pBar()}
  <div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Group</th><th>Position</th><th>Hire date</th><th>Days since</th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>
  ${list.map(({p,days})=>{const it=Object.fromEntries(setupItems(p).map(x=>[x[0],x[2]]));
    return `<tr><td><b>${esc(p.name)}</b>${p.status!=='Active'?` <span class="tag warn">${esc(p.status)}</span>`:''}</td><td><span class="pill ${esc(p.group)}">${esc(p.group)}</span></td><td>${esc(p.position)}</td><td>${esc(p.hire)}</td><td style="${days>7?'color:var(--red2);font-weight:600':''}">${days??''}</td>
    ${cols.map(([k])=>`<td>${!(k in it)?'<span style="color:var(--mute)">n/a</span>':it[k]?'<span class="tag ok">Done</span>':pcOk(p.name+'|setup:'+k)?'<span class="tag">Not needed</span>':`<span class="tag bad">Missing</span><br><button class="lnk sm" data-pck="${esc(p.name)}" data-w="setup:${k}">not needed</button>`}</td>`).join('')}<td><button class="btn ghost sm" data-person="${p.row}">Open</button></td></tr>`}).join('')||`<tr><td colspan="${cols.length+6}" class="empty">Everyone's setup is done.</td></tr>`}
  </tbody></table></div>${pcKeptCard(pcList().filter(o=>/\|setup:/.test(o.k)).map(o=>{const [n,w]=o.k.split('|');return {k:o.k,n,w:((cols.find(c=>'setup:'+c[0]===w)||[])[1]||w.replace('setup:',''))+' not needed',o}}),'Marked not needed')}`}
function rOffb(){const show=view.offb==='all'?S.people.filter(offbApplies):S.people.filter(offbOpen);
  const list=show.slice().sort((a,b)=>pdn(b.term)-pdn(a.term)),t=pd(todayStr());
  return `<h1>People</h1><p class="sub">Everyone terminated since ${OFFB_FROM}. Mark each step Done, or Not needed when it doesn't apply (no fuel card, no Samsara account). It saves right away. Fuel card only shows for people who had one or drive.</p>${pBar()}
  <div class="pips"><span class="pl">Show</span><button class="pip ${view.offb!=='all'?'on':''}" data-offbv="open"><i></i>Still open<span class="n">${S.people.filter(offbOpen).length}</span></button><button class="pip ${view.offb==='all'?'on':''}" data-offbv="all"><i></i>All<span class="n">${S.people.filter(offbApplies).length}</span></button></div>
  <div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Group</th><th>Term date</th><th>Days since</th>${OFFB.map(o=>`<th>${o[1]}</th>`).join('')}<th></th></tr></thead><tbody>
  ${list.map(p=>{const done=offbDone(p),items=offbItems(p).map(x=>x[0]),days=Math.round((t-pd(p.term))/864e5);
    return `<tr><td><b>${esc(p.name)}</b>${p.fuel?`<div style="font-size:12px;color:var(--mute)">Fuel card •••• ${esc(p.fuel)}</div>`:''}</td><td><span class="pill ${esc(p.group)}">${esc(p.group)}</span></td><td>${esc(p.term)}</td><td style="${days>3&&offbOpen(p)?'color:var(--red2);font-weight:600':''}">${days}</td>
    ${OFFB.map(([k])=>`<td>${items.includes(k)?offbSel(p,k):'<span style="color:var(--mute)">n/a</span>'}</td>`).join('')}
    <td><button class="btn ghost sm" data-person="${p.row}">Open</button></td></tr>`}).join('')||`<tr><td colspan="${OFFB.length+5}" class="empty">Nothing open.</td></tr>`}
  </tbody></table></div>`}
function offbSel(p,k){const v=offbSt(p,k);return `<select class="in sm" data-offbs="${p.row}" data-k="${k}" style="min-width:110px;${v?'':'border-color:var(--red)'}"><option value="" ${v?'':'selected'}>Not done</option><option value="done" ${v==='done'?'selected':''}>Done</option><option value="na" ${v==='na'?'selected':''}>Not needed</option></select>`}
async function offbSet(row,k,st){const p=S.people.find(x=>x.row===row);if(!p)return;if(typeof pFresh==='function')await pFresh(p);
  const m=new Map(offbRaw(p).map(x=>[x.replace(/:na$/,''),x]));if(st==='done')m.set(k,k);else if(st==='na')m.set(k,k+':na');else m.delete(k);
  p.offb=OFFB.map(x=>x[0]).filter(x=>m.has(x)).map(x=>m.get(x)).join(',');
  const data=[{range:`People!AF${row}`,values:[[p.offb]]}];
  if(st==='done'&&k==='samsara'&&p.samsara){p.samsara=false;data.push({range:`People!W${row}`,values:[[false]]})}
  if(st==='done'&&k==='rp'&&p.rp){p.rp=false;data.push({range:`People!X${row}`,values:[[false]]})}
  try{await write(data);toast(offbOpen(p)?'Saved':p.name+': offboarding done')}catch(e){toast('Not saved: '+e.message)}
  if(document.getElementById('offbBox'))offbForm(p.name);else render()}
const offbToggle=(row,k,on)=>offbSet(row,k,on?'done':'');
/* the to-do line and Driver Lookup open this: every step for one person, Done / Not needed / Not done */
function offbForm(name){const p=S.people.find(x=>x.name===name&&offbApplies(x));if(!p){toast(name+': no offboarding to do.');return}
  closeDim();openDim(`<div class="dim" data-act="closeDim"><div class="drawer" data-stop id="offbBox" style="max-width:520px"><h2>Offboarding: ${esc(p.name)}</h2>
  <p class="sub">${esc(p.group)} · ${esc(p.position||'')} · terminated ${esc(p.term)}${p.fuel?' · fuel card •••• '+esc(p.fuel):''}. Each change saves right away.</p>
  <table class="t"><tbody>${offbItems(p).map(([k,l])=>`<tr><td><b>${esc(l)}</b></td><td>${offbSel(p,k)}</td></tr>`).join('')}</tbody></table>
  <p class="sub" style="margin:8px 0 0">${offbOpen(p)?'The to-do line clears when every step is Done or Not needed.':'<b style="color:var(--green,#1d7a46)">All done.</b>'}</p>
  <div class="actions"><button class="btn red" data-act="closeDim">Close</button></div></div></div>`)}
function rPeople(){
  const stats={current:p=>['Active','Offered','On leave'].includes(p.status),Terminated:p=>p.status==='Terminated',review:p=>!!p.review||!!startFlag(p),cont:p=>isCont(p),all:()=>true};
  if(view.pstat==='incoming')return rIncoming();
  if(view.pstat==='travel')return rTravel();if(view.pstat==='mis')return rMis();if(view.pstat==='setup')return rSetup();if(view.pstat==='offb')return rOffb();
  let ps=S.people.filter(stats[view.pstat]);
  if(view.q)ps=ps.filter(p=>p.name.toLowerCase().includes(view.q.toLowerCase()));
  const gf=grpFilter(ps);ps=gf.list;const gChips=gf.html,posChips='';
  ps.sort((a,b)=>a.name.localeCompare(b.name));
  const n=k=>S.people.filter(stats[k]).length;
  const setup=p=>setupItems(p).filter(x=>x[2]).length;
  return `<h1>People</h1><p class="sub">One row per person, forever. Leaving only changes the status. A rehire goes back to Active on the same row.</p>
  <div class="bar">
    ${[['current','Active and offered'],['Terminated','Terminated'],['review','Needs review'],['cont','Contingent'],['all','Everyone']].map(([k,l])=>`<button class="chip ${view.pstat===k?'on':''}" data-pstat="${k}">${l}<span class="n">${n(k)}</span></button>`).join('')}${travelChip()}${incChip()}${chkChips()}
    <span class="spacer"></span>
    <input class="in" type="search" id="pQ" placeholder="Find a name" value="${esc(view.q)}" style="width:180px">
    ${isAdmin()?'<button class="btn ghost" data-act="syncOpen" title="Compare People with this week\'s resource sheet">Sync with resource sheet</button>':''}
    <button class="btn red" data-act="newPerson">Add a person</button>
  </div>
  ${gChips}${posChips}
  <div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Status</th><th>Group</th><th>Position</th><th>Start</th><th>Hired through</th><th>Hire date</th><th>CDL</th><th>DOT</th><th>Setup</th><th>Needs review</th></tr></thead><tbody>
  ${ps.map(p=>{const s=setup(p),soon=x=>{const d=pd(x);return d&&(d-new Date())/864e5<30};
    return `<tr class="click" data-person="${p.row}"><td><b>${esc(p.name)}</b> <button class="btn ghost sm" data-look="${esc(p.name)}" title="Open ${esc(p.name)}'s driver file">File</button><div style="font-size:12px;color:var(--mute)">${esc(p.id)}</div>${contTag(p)?'<div>'+contTag(p)+'</div>':''}</td><td>${esc(p.status)}</td><td><span class="pill ${esc(p.group)}">${esc(p.group)}</span></td><td>${esc(p.position)}</td><td>${esc(p.start)}</td><td>${esc(p.via)}</td><td>${esc(p.hire)}</td>
    <td style="${soon(p.cdl)?'color:var(--red);font-weight:600':''}">${esc(p.cdl)}</td><td style="${soon(p.dot)?'color:var(--red);font-weight:600':''}">${esc(p.dot)}</td>
    <td><span class="pill" style="${s<setupItems(p).length?'background:var(--yel)':''}">${s} of ${setupItems(p).length}</span></td><td style="font-size:12px;color:#7A5600">${startFlag(p)?`<div style="color:var(--red2);font-weight:600">${esc(startFlag(p))}</div>`:''}${p.review?`${esc(p.review)} <button class="btn ghost sm" data-clearrev="${p.row}" title="Mark reviewed">Clear</button>`:''}</td></tr>`}).join('')}
  </tbody></table></div>`;
}

/* ===== The person file (Dave 12/24): a full page instead of the side window. Sections on the left, what needs attention on the right.
   Every field is the same data-pf input as before (all sections stay on the page, only one shows), so saving works the same. ===== */
const PFV={s:''};
function pfAttention(p){if(!p||!p.row)return [];const out=[],cut=pd(todayStr()),soon=new Date(cut);soon.setDate(soon.getDate()+60);
  [['CDL',p.cdl],['DOT card',p.dot]].forEach(([k,v])=>{const d=pd(v);if(d&&d<cut)out.push({b:true,t:k+' expired '+v});else if(d&&d<=soon)out.push({t:k+' runs out '+v})});
  if(typeof isCont==='function'&&isCont(p))out.push({b:true,t:'On contingency: '+p.cont+' not cleared'});
  if(typeof onbPaperOpen==='function'&&onbPaperOpen(p)){const c=onbCount(p),due=onbDue(p);out.push({b:due&&cut>due,t:'Hire paperwork: '+c.paperLeft+' step'+(c.paperLeft===1?'':'s')+' left'+(due?' (due '+fd(due)+')':'')})}
  if(typeof setupMissing==='function'&&['Active','Offered'].includes(p.status)){const m=setupMissing(p);if(m.length)out.push({t:'Not set up: '+m.map(x=>x[1]).join(', ')})}
  if(String(p.review||'').trim())out.push({t:'Needs review: '+p.review});
  return out}
function pfWeek(p){if(!p||!p.name)return null;const from=pd(todayStr());from.setDate(from.getDate()-6);
  const A=S.att.filter(a=>a.name===p.name&&pd(a.date)>=from),cd=c=>(S.lists.codes||{})[c]||{};
  return {worked:A.filter(a=>cd(a.code).worked).length,late:A.filter(a=>a.code==='Late').length,out:A.filter(a=>codeIs(a.code,'out')).length,pts:typeof pointsFor==='function'?pointsFor(p.name):0}}
function personForm(p){
  /* a value that isn't on the list (e.g. a 12:00 AM start from the resource sheet) stays selected, so saving never blanks it */
  const L=S.lists, sel=(f,list,v)=>`<select class="in" data-pf="${f}">${['',...list,...(v!==''&&v!=null&&!list.map(String).includes(String(v))?[v]:[])].map(o=>`<option ${String(o)===String(v)?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  const txt=(f,v,t='text')=>`<input class="in" data-pf="${f}" type="${t}" value="${esc(t==='date'?isoOf(v):v)}">`;
  const cb=(f,v,l)=>`<label class="cb"><input type="checkbox" data-pf="${f}" ${v?'checked':''}>${l}</label>`;
  const newHire=typeof onbApplies==='function'&&onbApplies(p)&&p.row;
  const sec=PFV.s&&PFV.s!=='onb'?PFV.s:(PFV.s==='onb'||newHire?'onb':'job');PFV.s='';
  const oc=p.row&&typeof onbCount==='function'?onbCount(p):null,att=pfAttention(p),wk=pfWeek(p);
  const days=pd(p.hire)?Math.max(0,Math.round((pd(todayStr())-pd(p.hire))/864e5))+1:0;
  const nav=[['job','Job'],['contact','Contact'],['cards','Licenses, cards, logins'],['onb','Onboarding',oc?(oc.all-oc.done||''):''],...(p.row&&typeof lvHas==='function'&&lvHas(p)?[['leave','Leave',p.status==='On leave'?'•':'']]:[]),['notes','Notes']];
  const pill=(t,c)=>t?`<span class="pfpill ${c||''}">${esc(t)}</span>`:'';
  return `<div class="dim pfdim"><div class="pfile pfs-${sec}" data-stop role="dialog" aria-label="${esc(p.name||'Add a person')}">
    <div class="pfhead"><div style="min-width:0"><div class="sub" style="margin:0">${esc(p.id||'New ID is given when you save')}${p.empId?' · Employee # '+esc(p.empId):''}</div>
      <h2>${p.row?esc(p.name):'Add a person'}</h2>
      <div class="pfpills">${pill(p.status,p.status==='Active'?'ok':p.status==='Terminated'?'bad':'')}${pill(p.group)}${pill(p.position)}${pill(p.start)}${pill(p.via)}${days&&p.status!=='Terminated'?pill('Started '+p.hire+' · day '+days,'gold'):''}</div></div>
      <div class="pfact">${p.row?`<button type="button" class="btn ghost" data-pflook="${esc(p.name)}">Driver Lookup</button>`:''}<button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="savePerson" data-prow="${p.row||''}">Save changes</button></div></div>
    <div class="err" id="pErr"></div>
    <div class="pfbody">
      <nav class="pfnav" aria-label="Sections">${nav.map(([k,t,n])=>`<button type="button" data-pfs="${k}" class="${k===sec?'on':''}"><span>${t}</span><span class="pfn">${n||''}</span></button>`).join('')}</nav>
      <div class="pfmain">
        <section data-pfsec="job"><h3>Job</h3><div class="form">
          <label class="full">Name${txt('name',p.name||'')}</label>
          <label>Status${sel('status',L.status,p.status||'Offered')}</label>
          <label>Group${sel('group',L.group,p.group)}</label>
          <label>Position${sel('position',L.position,p.position)}</label>
          ${travelFields(p)}
          <label>Start time${sel('start',L.start,p.start)}</label>
          <label>Days off (e.g. Sun)${txt('daysOff',p.daysOff||'')}</label>
          <label>Hired through${sel('via',L.via,p.via)}</label>
          <label>Hire date${txt('hire',p.hire||'','date')}</label>
          <label>Hired on contingency${sel('cont',['Drug test','Background','Drug test and background'],p.cont)}<span style="font-weight:400;font-size:12px;color:var(--mute)">Drug test pending = train only. Clear it when results come back.</span></label>
          <label>Employee ID #${txt('empId',p.empId||'')}</label></div>
          <h3>Leaving</h3><div class="form">
          <label>Term date${txt('term',p.term||'','date')}</label>
          <label>Term reason${sel('reason',L.reason,p.reason)}</label>
          ${cb('rehire',p.rehire,'OK to rehire')}</div></section>
        <section data-pfsec="contact"><h3>Contact</h3><div class="form">
          <label>Personal phone${txt('phone',p.phone||'')}</label>
          <label>Work phone${txt('work',p.work||'')}</label>
          <label class="full">Email${txt('email',p.email||'','email')}</label>
          <label>Emergency contact${txt('ec',p.ec||'')}</label>
          <label>Emergency phone${txt('ecPhone',p.ecPhone||'')}</label>
          <label>Shirt size <span style="font-weight:400;color:var(--mute)">(from the hire packet)</span>${txt('uniform',p.uniform||'')}</label></div></section>
        <section data-pfsec="cards"><h3>Licenses, cards and logins</h3><div class="form">
          <label>CDL expires${txt('cdl',p.cdl||'','date')}</label>
          <label>DOT card expires${txt('dot',p.dot||'','date')}</label>
          <label>Driver login (LDAP)${txt('login',p.login||'')}</label>
          <label>Fuel card (last 4)${txt('fuel',p.fuel||'')}<span style="font-weight:400;font-size:12px;color:var(--mute)">Filled from the Comdata report when the name matches.</span></label>
          ${cb('samsara',p.samsara,'Samsara set up')}${cb('rp',p.rp,'RP login set up')}</div></section>
        <section data-pfsec="onb"><h3>Onboarding</h3><div id="onbBox">${typeof onbSection==='function'?onbSection(p):''}</div></section>
        ${p.row&&typeof lvHas==='function'&&lvHas(p)?`<section data-pfsec="leave"><h3>Leave (${LV_LABEL})</h3><div id="lvBox">${lvSection(p)}</div></section>`:''}
        <section data-pfsec="notes"><h3>Notes</h3><div class="form">
          <label class="full">Notes<textarea class="in" data-pf="notes" rows="5">${esc(p.notes||'')}</textarea></label>
          <label class="full">Needs review <span style="font-weight:400;color:var(--mute)">(clear it when it's handled)</span><span style="display:flex;gap:8px"><input class="in" data-pf="review" value="${esc(p.review||'')}" style="flex:1"><button type="button" class="btn ghost" onclick="this.previousElementSibling.value=''">Clear</button></span></label></div></section>
      </div>
      <aside class="pfrail">
        <div class="pfbox ${att.some(x=>x.b)?'bad':''}"><h4>Needs attention</h4>${att.length?`<ul>${att.map(x=>`<li${x.b?' class="b"':''}>${esc(x.t)}</li>`).join('')}</ul>`:`<p class="sub" style="margin:0">${p.row?'Nothing right now.':'Save to see checks.'}</p>`}</div>
        ${wk?`<div class="pfbox"><h4>Last 7 days</h4><div class="pfstat"><div><b>${wk.worked}</b>days worked</div><div><b>${wk.late}</b>late</div><div><b>${wk.out}</b>out</div><div><b>${wk.pts}</b>points</div></div></div>`:''}
        <p class="sub" style="margin:0">Changes save when you click Save changes. Onboarding steps save as you tick them.</p>
      </aside>
    </div>
  </div></div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pfs]');if(b){const f=b.closest('.pfile');if(!f)return;f.className=f.className.replace(/\bpfs-\w+/,'pfs-'+b.dataset.pfs);f.querySelectorAll('[data-pfs]').forEach(x=>x.classList.toggle('on',x===b));f.querySelector('.pfmain').scrollTop=0;return}
  const l=e.target.closest('[data-pflook]');if(l){closeDim();view.who=l.dataset.pflook;view.tab='lookup';render()}});

function rLookup(){
  const names=S.people.slice().sort((a,b)=>a.name.localeCompare(b.name));
  if(!view.who)view.who=(names[0]||{}).name||'';
  const p=person(view.who)||{}, pts=pointsFor(view.who), lv=levelFor(pts);
  const from=new Date();from.setDate(from.getDate()-S.lists.lookback);
  const mine=S.att.filter(a=>a.name===view.who),adm=isAdmin();
  const ex=mine.filter(a=>a.code&&!codeIs(a.code,'normal')&&pd(a.date)>=from).sort((a,b)=>pdn(b.date)-pdn(a.date));
  const iss=S.issues.filter(i=>i.name===view.who).sort((a,b)=>pdn(b.date)-pdn(a.date));
  const days=pd(p.hire)?Math.round(((pd(p.term)||new Date())-pd(p.hire))/864e5):'';
  const c=k=>ex.filter(a=>a.code===k).length;
  const last=mine.filter(a=>a.code==='Routed'||a.code==='Available').sort((a,b)=>pdn(b.date)-pdn(a.date))[0];
  const exp=v=>{const d=pd(v);if(!d)return `<span class="no">Not on file</span>`;const n=Math.round((d-new Date())/864e5);
    return `${esc(v)} <span class="tag ${n<0?'bad':n<60?'warn':'ok'}">${n<0?'Expired':n<60?n+' days left':'Good'}</span>`};
  const val=v=>v?esc(v):'<span class="no">Not on file</span>';
  const tel=v=>v?`<a href="tel:${esc(String(v).replace(/[^\d+]/g,''))}">${esc(v)}</a>`:'<span class="no">Not on file</span>';
  const yn=v=>v?'<span class="tag ok">Yes</span>':'<span class="tag warn">No</span>';
  const row=(k,v)=>`<div class="fr"><dt>${k}</dt><dd>${v}</dd></div>`;
  const stCls={Active:'ok',Offered:'warn','On leave':'warn',Terminated:'bad','Never started':'bad'}[p.status]||'';
  const archNote=S.archLoaded?'':`<div class="mwarn" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">Showing the last ${ARCH_DAYS} days.${S.archBusy?' Loading the rest…':''} <button class="btn ghost sm" data-act="loadArch">Load last 365 days</button></div>`;
  return archNote+`<div class="lkbar"><label for="whoSel" class="lbl">Driver${fLabel()?` <span class="sub" style="margin:0;font-weight:400">(${esc(fLabel())})</span>`:''}</label>
    <select class="in" id="whoSel" style="min-width:300px">${!view.who?'<option value="">Pick a driver</option>':''}${[['Active',x=>x.status!=='Terminated'],['Terminated',x=>x.status==='Terminated']].map(([g,f])=>{const l=names.filter(x=>f(x)&&(x.name===view.who||pOk(x.name)));return l.length?`<optgroup label="${g} (${l.length})">${l.map(x=>`<option ${x.name===view.who?'selected':''}>${esc(x.name)}</option>`).join('')}</optgroup>`:''}).join('')}</select>
    <span class="spacer"></span>${p.row?`<button class="btn ghost" data-fmd="${esc(p.name)}">Forms</button><button class="btn ghost" data-act="copyDriver">Copy for email</button><button class="btn dark" data-person="${p.row}">Edit this person</button>`:''}</div>
  ${!p.name?'<div class="empty">Pick a driver.</div>':`
  <section class="hero card ${pts>=3||p.status==='Terminated'?'bad':''}">
    <div class="hl"><div class="av">${esc((p.name||'?').split(' ').map(w=>w[0]).slice(0,2).join(''))}</div>
      <div><h1>${esc(p.name)}</h1>
      <div class="hm"><span class="tag ${stCls}">${esc(p.status||'')}</span>${contTag(p)}<span class="pill ${esc(p.group)}">${esc(p.group||'')}</span><span>${esc(p.position||'')}</span><span>${isNight(p)?'Shuttle · ':''}${esc(p.start||'')}</span><span>${esc(p.via||'')}</span></div></div></div>
    <div class="hp"><div class="k">Points, last ${S.lists.lookback} days</div><div class="big">${pts.toFixed(1)}</div><span class="lv ${esc(lv.level)}">${esc(lv.level)}</span></div>
  </section>
  ${lv.todo&&pts>=1.5?`<div class="todo"><b>Next step:</b> ${esc(stepTodo(stepState(p.name),lv))}</div>`:''}
  ${lkTabs(p.name)}${view.lkt==='sc'?(()=>{try{return dscCard(p.name)}catch(e){console.error(e);return `<div class="mwarn">Scorecard error: ${esc(e.message)} <span class="sub">${esc(String(e.stack||'').split('\n')[1]||'')}</span></div>`}})():view.lkt==='hist'?histCard(p.name):view.lkt==='trl'?trCard(p.name):view.lkt==='mof'?ciLookupCard(p.name):`
  ${typeof tallyCard==='function'?tallyCard(p.name):''}${stepsCard(p.name)}
  <div class="grid3">
    <section class="card blk"><h3>Contact</h3><dl>
      ${row('Personal phone',tel(p.phone))}${row('Work phone',tel(p.work))}${row('Email',p.email?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`:'<span class="no">Not on file</span>')}
    </dl><h3 class="mt">Emergency contact</h3><dl>${row('Name',val(p.ec))}${row('Phone',tel(p.ecPhone))}</dl></section>
    <section class="card blk"><h3>Job</h3><dl>
      ${row('Employee ID #',val(p.empId))}${row('Driver login',val(p.login))}${row('Hire date',val(p.hire))}${row('Time with us',days!==''?days+' days':'<span class="no">—</span>')}
      ${typeof mgLine==='function'?mgLine(p.name):''}${row('Days off',val(p.daysOff))}${row('Last day worked',last?esc(last.date):'<span class="no">None on file</span>')}
      ${p.status==='Terminated'?row('Term date',val(p.term))+row('Term reason',val(p.reason))+row('OK to rehire',p.rehire?'Yes':'No')+(offbApplies(p)?row('Offboarding',offbOpen(p)?`<button type="button" class="btn ghost sm" data-offbf="${esc(p.name)}">${offbItems(p).filter(([k])=>offbDone(p).includes(k)).length} of ${offbItems(p).length} done · finish it</button>`:'<span class="tag ok">Done</span>'):''):''}
    </dl></section>
    <section class="card blk"><h3>License and setup</h3><dl>
      ${row('CDL expires',exp(p.cdl))}${row('DOT card expires',exp(p.dot))}${row('Samsara set up',yn(p.samsara))}${row('RP login set up',yn(p.rp))}
      ${row('Fuel card',p.fuel?'•••• '+esc(p.fuel):'<span class="no">Not on file</span>')}${row('Uniform size',val(p.uniform))}
    </dl></section>
  </div>
  ${p.notes||p.review?`<section class="card blk"><h3>Notes</h3>${p.notes?`<p class="note">${esc(p.notes)}</p>`:''}${p.review?`<p class="note warn">Needs review: ${esc(p.review)}</p>`:''}</section>`:''}
  <section class="card blk"><h3>Attendance, last ${S.lists.lookback} days</h3>
    <div class="cnts">${[['Late',c('Late')],['Call out',c('Call Out')],['No call / no show',c('No Call / No Show')],['Sick',c('Sick')],['Other days out',ex.length-c('Late')-c('Call Out')-c('No Call / No Show')-c('Sick')]].map(([k,v])=>`<div class="cnt ${v?'has':''}"><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    <div class="meter" style="margin:14px 0 4px"><i style="width:${Math.min(100,pts/6*100)}%"></i></div>
    <div class="scale"><span>0 OK</span><span>1.5 Watch</span><span>3 Coaching</span><span>4 Verbal</span><span>5 Written</span><span>6 Final</span></div>
    ${adm?`<div class="lkadm"><b>Fix records</b> <span class="sub" style="margin:0">Only Dave and Erik see this.</span><span class="spacer"></span><label class="cb"><input type="checkbox" data-act="lkAll" ${view.lkAll?'checked':''}> Show every day</label><input class="in" type="date" id="lkDate" max="${isoOf(todayStr())}" aria-label="Date to fix"><button class="btn ghost sm" data-act="lkAddDay">Open that day</button></div>`:''}
    <div class="scroll" style="max-height:420px"><table class="t sticky"><thead><tr><th>Date</th><th>Code</th><th>Excused</th><th>Points</th><th>Note</th>${adm?'<th></th>':''}</tr></thead><tbody>
      ${(adm&&view.lkAll?mine.filter(a=>pd(a.date)>=from).sort((a,b)=>pdn(b.date)-pdn(a.date)):ex).map(a=>`<tr><td>${esc(a.date)}${isOffDay(a.name,a.date)?' <span class="sub" style="margin:0">day off</span>':''}</td><td><span class="tag ${CODECLS[a.code]||''}">${esc(a.code||'Blank')}</span>${compOn(a.name,a.date).length?' <span class="tag bad">Comp taken</span>':''}</td><td>${a.exc?'Yes':''}</td><td>${a.exc?0:((S.lists.codes[a.code]||{}).pts||0)}</td><td class="nt">${esc(a.note)}</td>${adm?`<td><button class="btn ghost sm" data-wkc="${esc(a.name)}|${esc(a.date)}">Edit</button></td>`:''}</tr>`).join('')||`<tr><td colspan="${adm?6:5}" class="empty">Nothing out of the ordinary this year</td></tr>`}</tbody></table></div></section>
  <section class="card blk"><h3>Driver issues and compliance</h3>
    ${adm?`<div class="lkadm"><span class="sub" style="margin:0">Edit or remove a wrong entry, or log a new one.</span><span class="spacer"></span><button class="btn ghost sm" data-act="lkIssue">Log issue or compliance</button></div>`:''}
    <div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Type</th><th>What happened</th><th>Action</th><th>Status</th>${adm?'<th></th>':''}</tr></thead><tbody>
      ${iss.map(i=>`<tr><td>${esc(i.date)}</td><td>${esc(i.type)}</td><td class="nt">${esc(i.what)}</td><td>${esc(i.action)}</td><td>${i.open==='Open'?'<span class="tag warn">Open</span>':'<span class="tag">Closed</span>'}</td>${adm?`<td style="white-space:nowrap"><button class="btn ghost sm" data-issue="${i.row}">Edit</button> <button class="btn ghost sm" data-idel="${i.row}">Remove</button></td>`:''}</tr>`).join('')||`<tr><td colspan="${adm?6:5}" class="empty">No issues logged</td></tr>`}</tbody></table></div></section>`}`}`;
}

function rIssues(){
  const base=S.issues.filter(i=>pOk(i.name));let is=base.filter(i=>view.istat==='All'||i.open===view.istat||(view.istat==='Compliance'&&i.type==='Compliance'));
  const nOpen=base.filter(i=>i.open==='Open').length,old=base.filter(i=>i.open==='Open'&&pd(i.date)&&(new Date()-pd(i.date))/864e5>14).length,wk=new Date();wk.setDate(wk.getDate()-7);const nComp=base.filter(i=>i.type==='Compliance'&&pd(i.date)>=wk).length,cnt=k=>k==='All'?base.length:k==='Compliance'?base.filter(i=>i.type==='Compliance').length:base.filter(i=>i.open===k).length;
  if(view.q)is=is.filter(i=>i.name.toLowerCase().includes(view.q.toLowerCase()));
  is.sort((a,b)=>pdn(b.date)-pdn(a.date));
  return `<h1>Driver Issues</h1><p class="sub">Issues and compliance in one log${fLabel()?' · '+esc(fLabel()):''}. Claims stay in Idelic.</p>
  <div class="attn ${old?'bad':''}">${nOpen?`<span><b style="color:${old?'var(--red)':'var(--ink)'}">${nOpen} open</b></span>`:'<span class="ok">Nothing open</span>'}${old?`<span>· <b>${old} open more than 2 weeks</b></span>`:''}<span>· ${nComp} compliance taken in the last 7 days</span></div>
  <div class="bar">${['Open','Closed','Compliance','All'].map(k=>`<button class="chip ${view.istat===k?'on':''}" data-istat="${k}">${k}<span class="n">${cnt(k)}</span></button>`).join('')}
    <span class="spacer"></span><input class="in" type="search" id="iQ" placeholder="Find a name" value="${esc(view.q)}" style="width:180px"><button class="btn red" data-act="newIssue">Log an issue</button></div>
  <div class="card scroll tall"><table class="t sticky"><thead><tr><th>Date</th><th>Name</th><th>Type</th><th>What happened</th><th>Action</th><th>Manager</th><th>Status</th><th></th></tr></thead><tbody>
  ${is.map(i=>`<tr><td>${esc(i.date)}</td><td><b>${esc(i.name)}</b></td><td><span class="tag ${i.type==='Compliance'?'bad':''}">${esc(i.type)}</span>${typeof rsnOf==='function'&&rsnOf(i)?`<span class="rsnt">${esc(rsnLabel(rsnOf(i)))}${isAdmin()&&rsnAuto(i)?' <i>(auto)</i>':''}${polLinks(rsnOf(i),true)}</span>`:''}</td><td class="nt" style="max-width:420px">${esc(i.what)}</td><td>${esc(i.action)}</td><td>${esc(i.mgr)}</td>
  <td>${i.open==='Open'?`<span class="tag ${pd(i.date)&&(new Date()-pd(i.date))/864e5>14?'bad':'warn'}">Open</span> ${i.type===PE_TYPE&&i.action===PE_PEND?(isAdmin()?`<button class="btn red sm" data-pe="open" data-row="${i.row}">Approve excuse</button>`:'<span class="sub" style="font-size:12px">Excuse waiting on Dave / Erik</span>'):i.type===PE_TYPE?(peCan(i)?`<button class="btn red sm" data-pe="open" data-row="${i.row}">Decide</button>`:`<span class="sub" style="font-size:12px">${esc(peWho(i).map(w=>w.split(' ')[0]).join(' / ')||'Dave / Erik')} to decide</span>`):i.type===SCI_TYPE?(i.action===SCI_PEND?(isAdmin()?`<button class="btn red sm" data-sci="open" data-row="${i.row}">Approve step</button>`:'<span class="sub" style="font-size:12px">Step change waiting on Dave / Erik</span>'):sciCan(i)?`<button class="btn red sm" data-sci="open" data-row="${i.row}">Review</button>`:`<span class="sub" style="font-size:12px">${esc(mgrOf(i.name).list.map(w=>w.split(' ')[0]).join(' / ')||'Dave / Erik')} to review</span>`):`<button class="btn ghost sm" data-close="${i.row}">Close it</button>`}`:'<span class="tag">Closed</span>'}</td><td style="white-space:nowrap"><button class="btn ghost sm" data-issue="${i.row}">Edit</button>${fmFormOf(i)?` <button class="btn ghost sm" data-fmi="${i.row}">Make form</button>`:''}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">Nothing here.</td></tr>'}</tbody></table></div>`;
}
function issueForm(it){
  it=it||{};
  const L=S.lists, names=S.people.filter(p=>p.status!=='Terminated'||p.name===it.name).map(p=>p.name).sort();
  const sel=(f,list,v)=>`<select class="in" data-if="${f}">${['',...list,...(v&&!list.includes(v)?[v]:[])].map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  return `<div class="dim" data-act="closeDim"><div class="drawer" data-stop><h2>${it.row?'Edit issue':'Log an issue'}</h2>
  <div class="form"><label>Date<input class="in" type="date" data-if="date" value="${isoOf(it.date||todayStr())}"></label>
  <label>Name${sel('name',names,it.name||'')}</label><label>Type${sel('type',L.itype,it.type||'Driver issue')}</label>
  <label>Reason<select class="in" data-if="reason"><option value="">Pick the reason…</option>${RSN.map(r=>`<option value="${r.k}" ${it.row&&rsnOf(it)===r.k?'selected':''}>${esc(r.l)}</option>`).join('')}</select></label><label>Action taken${sel('action',L.action,it.action||'')}</label>
  <label class="full">What happened<input class="in" data-if="what" value="${esc(it.what||'')}"></label>
  <label class="full">Why no action / why excused (needed when Action is None or Excused)<input class="in" data-if="nowhy" placeholder="e.g. Store confirmed the driver wasn't at fault"></label><label>Manager${sel('mgr',L.managers,it.mgr||'')}</label><label>Status${sel('open',L.oc,it.open||'Open')}</label>
  ${sgnSlot('')}${talkSlot('data-if="talk"')}
  ${coachSlot({name:it.name||'',nsel:'[data-if="name"]',rk:it.row?rsnOf(it):'other',rsel:'[data-if="reason"]',ssel:'[data-if="action"]',step:it.action||''})}</div>
  <div class="err" id="iErr"></div><div class="actions" id="iAct">${it.row&&isAdmin()?`<button class="btn ghost" data-idel="${it.row}" style="color:var(--red);border-color:var(--red);margin-right:auto">Delete issue</button>`:''}<button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="saveIssue" data-irow="${it.row||''}">Save</button></div></div></div>`;
}

function rPoints(){
  if(!S.archLoaded)loadArchive();
  const act=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&pOk(p.name)).map(p=>{const pts=pointsFor(p.name),lv=levelFor(pts);
    const last=S.att.filter(a=>a.name===p.name&&!a.exc&&(S.lists.codes[a.code]||{}).pts>0).map(a=>pd(a.date)).sort((a,b)=>b-a)[0];
    return {p,pts,lv,last}}).sort((a,b)=>b.pts-a.pts||a.p.name.localeCompare(b.p.name));
  act.forEach(x=>x.st=stepState(x.p.name));const nDue=act.filter(x=>x.st.due.length).length,nBeh=act.filter(x=>x.st.behind).length;
  const show=view.pts==='all'?act:view.pts==='due'?act.filter(x=>x.st.due.length):view.pts==='behind'?act.filter(x=>x.st.behind):act.filter(x=>x.pts>=3);
  return `<h1>Points</h1><p class="sub">Last ${S.lists.lookback} days${fLabel()?' · '+esc(fLabel()):''}. Only unexcused Late (0.5), Call Out (1) and No Call / No Show (1) count.</p>${S.archLoaded?'':`<div class="mwarn">${S.archErr?'Older attendance did not load ('+esc(S.archErr)+'), so these points are too low. Refresh the page.':'Loading older attendance. Points can read low until it finishes.'}</div>`}
  ${(()=>{const n=act.filter(x=>x.pts>=3).length;return `<div class="attn ${n||nDue?'bad':''}">${n?`<b>${n} need action</b><span>Coaching or higher. Click a name to open their record.</span>`:'<span class="ok">No one at Coaching or higher</span>'}${nDue?`<span class="sp"></span><b>${nDue} have a step due</b><span>Not logged in Driver Issues yet.</span>`:''}</div>`})()}
  <div class="summary">${S.lists.levels.slice().reverse().map(l=>{const n=act.filter(x=>levelFor(x.pts).level===l.level).length;return `<div class="stat lvl-${esc(l.level)} ${n?'':'zero'}"><div class="k">${esc(l.level)}${l.from?' ('+l.from+'+)':''}</div><div class="v">${n}</div></div>`}).join('')}</div>
  <div class="bar"><button class="chip ${view.pts!=='all'?'on':''}" data-pts="need">Needs action (Coaching or higher)<span class="n">${act.filter(x=>x.pts>=3).length}</span></button><button class="chip ${view.pts==='due'?'on':''}" data-pts="due">Step due<span class="n">${nDue}</span></button><button class="chip ${view.pts==='behind'?'on':''}" data-pts="behind">Behind<span class="n">${nBeh}</span></button><button class="chip ${view.pts==='all'?'on':''}" data-pts="all">Everyone<span class="n">${act.length}</span></button></div>
  <div class="card scroll tall"><table class="t sticky"><thead><tr><th>Name</th><th>Group</th><th>Points</th><th>Level</th><th>Last step done</th><th>Step due now</th><th>What to do</th><th>Last occurrence</th></tr></thead><tbody>
  ${show.map(x=>`<tr class="click" data-look="${esc(x.p.name)}"><td><b>${esc(x.p.name)}</b></td><td><span class="pill ${esc(x.p.group)}">${esc(x.p.group)}</span></td><td><b>${x.pts.toFixed(1)}</b></td><td><span class="lv ${esc(x.lv.level)}">${esc(x.lv.level)}</span></td><td>${stepLast(x.st)}</td><td>${stepNow(x.p.name,'drv',x.st)}</td><td>${esc(stepTodo(x.st,x.lv))}</td><td>${x.last?fd(x.last):''}</td></tr>`).join('')}</tbody></table></div>`;
}

const pOk=name=>{const p=person(name);if(!p)return !view.fg&&!view.fv.length&&!view.fp.length;return (!view.fg||p.group===view.fg)&&fvOk(p)&&fpOk(p)};
function grpFilter(base){
  let list=base;if(view.fg)list=list.filter(p=>p.group===view.fg);list=list.filter(p=>fvOk(p)&&fpOk(p));
  return {list,html:''}}
function payFilter(base){
  let list=base;if(view.pg)list=list.filter(p=>p.group===view.pg);const gL=list;
  list=list.filter(fvOk);const vL=list;
  list=list.filter(fpOk);
  let html=`<div class="pips" role="group" aria-label="Group"><span class="pl">Group</span>${groupsAll().map(g=>`<button class="pip ${!view.pg||view.pg===g?'on':''}" data-pg="${g}" aria-pressed="${view.pg===g}"><i></i>${g}<span class="n">${base.filter(p=>p.group===g).length}</span></button>`).join('')}${view.pg?'<button class="pipall" data-pg="*">All groups</button>':''}</div>`;
  const vc={};gL.forEach(p=>{const k=p.via||'Not set';vc[k]=(vc[k]||0)+1});const vk=['Estes','People Source','Other contractor',...Object.keys(vc).filter(k=>!['Estes','People Source','Other contractor'].includes(k)).sort()].filter(k=>vc[k]||view.pvia===k);
  html+=`<div class="pips" role="group" aria-label="Hired through"><span class="pl">Hired through</span>${vk.map(k=>`<button class="pip ${!view.pvia||view.pvia===k?'on':''}" data-pvia="${esc(k)}" aria-pressed="${view.pvia===k}"><i></i>${esc(k)}<span class="n">${vc[k]||0}</span></button>`).join('')}${view.pvia?'<button class="pipall" data-pvia="*">All</button>':''}</div>`;
  const c={};vL.forEach(p=>{const k=posKey(p)||'No position';c[k]=(c[k]||0)+1});const ord=view.pg?(POSORDER[view.pg]||[]):[...new Set(Object.values(POSORDER).flat())];
  const keys=[...ord.filter(k=>c[k]),...Object.keys(c).filter(k=>!ord.includes(k)).sort()];if(view.ppos&&!keys.includes(view.ppos))keys.push(view.ppos);
  html+=`<div class="pips" role="group" aria-label="Positions"><span class="pl">Positions</span>${keys.map(k=>`<button class="pip ${!view.ppos||view.ppos===k?'on':''}" data-ppos="${esc(k)}" aria-pressed="${view.ppos===k}"><i></i>${esc(POSLABEL[k]||k)}<span class="n">${c[k]||0}</span></button>`).join('')}${view.ppos?'<button class="pipall" data-ppos="*">All positions</button>':''}</div>`;
  return {list,html:''}}
const COMPWHY=['Delivered early to a premium / 10-2 window','Late to work','Phone use while driving','Unauthorized parking','Refused to help / not available','Left early / ended route early','Did not complete route or stop','Did not notify management','No pre-trip','Product left at wrong place / on the yard','Other'];
function compOn(name,d){return S.issues.filter(i=>i.name===name&&i.type==='Compliance'&&fd(pd(i.date))===fd(pd(d)))}
function weekEndOf(d){const x=pd(d);if(!x)return '';x.setDate(x.getDate()+(6-x.getDay()));return fd(x)}
async function setPaid(week,on){const list=paidWeeks().filter(w=>w!==week);if(on)list.push(week);const v=list.slice(-30).join(', ');
  const [rows]=await batchGet(['Settings!A2:B']);let ix=(rows||[]).findIndex(r=>String(r[0]||'').trim().toLowerCase()==='payroll exported');if(ix<0){ix=(rows||[]).length;}
  const nw=!(rows||[])[ix];await write([nw?{range:`Settings!A${ix+2}:B${ix+2}`,values:[['Payroll exported',v]]}:{range:`Settings!B${ix+2}`,values:[[v]]}]);S.cfg['payroll exported']=v}
function paidWeeks(){return String((S.cfg&&S.cfg['payroll exported'])||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)}
const PAGES=[['att','Attendance'],['checkin','Check-in'],['routes','Routing'],['equip','Equipment'],['thd','THD FDC Call'],['plan','Weekly Plan'],['people','People'],['lookup','Driver Lookup'],['issues','Driver Issues'],['points','Points'],['pay','Weekly Pay']];
function pageAccess(){try{const o=JSON.parse((S.cfg&&S.cfg['page access'])||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}}
function oldThd(em){const v=(S.cfg&&S.cfg['thd call page'])||'';const l=v.split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);return (l.length?l:thdDef()).includes(em)}
/* managers: ticked on Who sees which pages (admins always). Until anyone is ticked, anyone with a page besides Check-in counts. */
function isMgr(em){em=String(em||me||'').toLowerCase();if(admins().includes(em))return true;const pa=pageAccess(),any=Object.values(pa).some(v=>Array.isArray(v)&&v.includes('mgr'));
  const on=pagesFor(em);return any?on.includes('mgr'):on.some(k=>k!=='checkin'&&k!=='mgr')}
function pagesFor(em){em=String(em||'').toLowerCase();const a=pageAccess()[em];if(Array.isArray(a))return a;return oldThd(em)?['thd']:[]}
function canTab(k){if(signedOut())return false;if(k==='home')return isAdmin()||PREVIEW||pagesFor(me).includes('att');if(k==='follow')return typeof ftCan==='function'?ftCan():isAdmin();if(k==='settings'||k==='staff'||k==='policy')return isAdmin();if(k==='score')return !!me;if(k==='dscall')return canTab('lookup')||canTab('people');if(k==='repairs')return canTab('checkin')||canTab('equip');if(k==='forms')return canTab('lookup')||canTab('people');if(k==='claims')return isAdmin()||canTab('lookup')||canTab('issues')||canTab('people');if(PREVIEW)return true;if(isAdmin()&&k!=='thd')return true;return pagesFor(me).includes(k)}
/* setCfg lives in hub-inbox.js (one copy; saves by name in the database) */
/* sheet tab locks that follow page access */
const ROSTER_PG=['att','people','lookup','issues','points','pay'];
const TAB_LOCKS=[['Attendance',[...ROSTER_PG,'checkin']],['Attendance Archive',ROSTER_PG],['Approvals',ROSTER_PG],['People',ROSTER_PG],['Driver Issues',[...ROSTER_PG,'checkin']],['Incoming',ROSTER_PG],['Routes',['routes']],['Trailers',['routes']],['Route changes',['routes','checkin']],['Check-ins',['checkin']],['Defects',['checkin']],['Equipment notes',['equip']],['THD Notes',['thd']]];
async function syncLocks(){if(PREVIEW)return 'preview';if(!ACC.list)return 'nolist';
  const adm=admins(),users=ACC.list.filter(x=>x.role!=='owner'&&x.emailAddress).map(x=>String(x.emailAddress).toLowerCase());
  const pg=em=>adm.includes(em)?[...PAGES.map(x=>x[0]).filter(k=>k!=='thd'),...(pagesFor(em).includes('thd')?['thd']:[])]:pagesFor(em);
  const ss=await api('?fields=sheets(properties(sheetId,title),protectedRanges(protectedRangeId,description))');const reqs=[];
  TAB_LOCKS.forEach(([title,pages])=>{const sh=(ss.sheets||[]).find(x=>x.properties.title===title);if(!sh)return;
    const eds=[...new Set([...adm,String(me||'').toLowerCase(),...users.filter(em=>pg(em).some(k=>pages.includes(k)))])].filter(Boolean);
    const ex=(sh.protectedRanges||[]).find(r=>/^Page access:/.test(r.description||'')),desc='Page access: only people with the matching hub page can edit '+title;
    if(ex)reqs.push({updateProtectedRange:{protectedRange:{protectedRangeId:ex.protectedRangeId,warningOnly:false,editors:{users:eds},description:desc},fields:'warningOnly,editors,description'}});
    else reqs.push({addProtectedRange:{protectedRange:{range:{sheetId:sh.properties.sheetId},description:desc,warningOnly:false,editors:{users:eds}}}})});
  {const sh=(ss.sheets||[]).find(x=>x.properties.title==='Defects');if(sh){const eds=[...new Set([...adm,String(me||'').toLowerCase(),...users.filter(em=>{const on=pg(em),any=users.some(u=>pg(u).includes('mgr'));return any?on.includes('mgr'):on.some(k=>k!=='checkin'&&k!=='mgr')})])].filter(Boolean);
    const ex=(sh.protectedRanges||[]).find(r=>/^Repair close-out:/.test(r.description||'')),desc='Repair close-out: only managers can mark repairs fixed',rg={sheetId:sh.properties.sheetId,startRowIndex:1,startColumnIndex:12,endColumnIndex:14};
    if(ex)reqs.push({updateProtectedRange:{protectedRange:{protectedRangeId:ex.protectedRangeId,range:rg,warningOnly:false,editors:{users:eds},description:desc},fields:'range,warningOnly,editors,description'}});
    else reqs.push({addProtectedRange:{protectedRange:{range:rg,description:desc,warningOnly:false,editors:{users:eds}}}})}}
  if(reqs.length)await api(':batchUpdate',{method:'POST',body:JSON.stringify({requests:reqs})});
  /* people with THD Call can view the THD data sheet (reports); their notes save to THD Notes */
  try{const want=new Set(users.filter(em=>pg(em).includes('thd'))),df=(path,o={})=>fetch('https://www.googleapis.com/drive/v3/files/'+thdDataId()+'/permissions'+path,{...o,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}}).then(async r=>{if(!r.ok)throw new Error('THD data sheet '+r.status);return r.status===204?null:r.json()});
    const cur=((await df('?fields=permissions(id,emailAddress,role,type)&supportsAllDrives=true')).permissions||[]).filter(x=>x.type==='user');
    for(const em of want)if(!cur.some(x=>String(x.emailAddress).toLowerCase()===em))await df('?sendNotificationEmail=false&supportsAllDrives=true',{method:'POST',body:JSON.stringify({type:'user',role:'reader',emailAddress:em})});
    for(const x of cur)if(x.role==='reader'&&!want.has(String(x.emailAddress).toLowerCase()))await df('/'+x.id+'?supportsAllDrives=true',{method:'DELETE'})}catch(e){return 'err:'+e.message}
  /* everyone with any hub page can view the hub inbox sheet (reports, Fleetio, THD check-in); the page access still decides what they see */
  try{const inb=typeof inboxId==='function'&&inboxId();if(inb){const want=new Set(users.filter(em=>pg(em).length)),di=(path,o={})=>fetch('https://www.googleapis.com/drive/v3/files/'+inb+'/permissions'+path,{...o,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}}).then(async r=>{if(!r.ok)throw new Error('hub inbox sheet '+r.status);return r.status===204?null:r.json()});
    const cur=((await di('?fields=permissions(id,emailAddress,role,type)&supportsAllDrives=true')).permissions||[]).filter(x=>x.type==='user');
    for(const em of want)if(!cur.some(x=>String(x.emailAddress).toLowerCase()===em))await di('?sendNotificationEmail=false&supportsAllDrives=true',{method:'POST',body:JSON.stringify({type:'user',role:'reader',emailAddress:em})});
    for(const x of cur)if(x.role==='reader'&&!want.has(String(x.emailAddress).toLowerCase())&&!adm.includes(String(x.emailAddress).toLowerCase()))await di('/'+x.id+'?supportsAllDrives=true',{method:'DELETE'})}}catch(e){return 'err:'+e.message}
  return 'ok'}
function pageCard(){const pa=pageAccess(),adm=admins();
  const emails=[...new Set([...(ACC.list||[]).filter(x=>x.role!=='owner').map(x=>String(x.emailAddress||'').toLowerCase()),...Object.keys(pa),...(view.paAdd||[])].filter(Boolean))].sort();
  const row=em=>{const a=adm.includes(em),on=pagesFor(em);return `<tr data-pa="${esc(em)}"><td><b>${esc(em)}</b>${a?'<div class="sub" style="margin:0;font-size:12px">Admin · sees every page except THD FDC Call unless ticked</div>':!pa[em]?'<div class="sub" style="margin:0;font-size:12px">Not set yet · sees no pages</div>':''}</td>${PAGES.map(([k,l])=>`<td style="text-align:center"><input type="checkbox" class="pa-cb" data-k="${k}" aria-label="${esc(l)} for ${esc(em)}" ${(a&&k!=='thd')||on.includes(k)?'checked':''} ${a&&k!=='thd'?'disabled':''} style="width:18px;height:18px;accent-color:#C8102E"></td>`).join('')}<td style="text-align:center;border-left:2px solid #FFB81C"><input type="checkbox" class="pa-cb" data-k="mgr" aria-label="Manager: ${esc(em)}" ${a||on.includes('mgr')?'checked':''} ${a?'disabled':''} style="width:18px;height:18px;accent-color:#2B2B2B"></td><td style="text-align:right;white-space:nowrap">${a?'':`<button class="btn ghost sm" data-act="paAll" data-em="${esc(em)}">All</button> <button class="btn ghost sm" data-act="paNone" data-em="${esc(em)}">None</button>`}</td></tr>`};
  return `<div class="card spad"><h2 class="sh">Who sees which pages</h2><p class="sub" style="margin:0 0 10px">Tick the pages each person can open. Unticked pages drop out of their menu, and saving also locks the matching sheet tabs so only people with that page can edit them. Attendance, People, Driver Issues and Incoming stay editable for anyone with Attendance, People, Driver Lookup, Driver Issues, Points or Weekly Pay, since those pages all save to them. Settings stays you and Erik only. <b>Manager</b> lets that person mark repairs Fixed and change a repair's vendor; it also locks those columns on the Defects tab to managers.</p>
  ${emails.length?`<div class="scroll"><table class="t stab"><thead><tr><th>Person</th>${PAGES.map(([k,l])=>`<th style="text-align:center">${esc(l)}</th>`).join('')}<th style="text-align:center;border-left:2px solid #FFB81C" title="Can mark repairs Fixed and change the vendor; the Defects tab's close-out columns are locked to managers">Manager</th><th></th></tr></thead><tbody>${emails.map(row).join('')}</tbody></table></div>`:'<p class="sub">Nobody to show yet. Load "Who can use the hub" above, or add an email below.</p>'}
  <div class="bar" style="margin:10px 0 0"><input class="in" type="email" id="paEmail" placeholder="Add someone: name@gmail.com" style="width:260px"><button class="btn ghost sm" data-act="paAdd">Add row</button><span style="flex:1"></span><button class="btn red" data-act="paSave">Save page access</button></div></div>`}
function canEditPaid(){if(isAdmin())return true;const l=String((S.cfg&&S.cfg['can change paid weeks'])||'').split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);return l.includes(String(me||'').toLowerCase())}
async function markPaid(week){if(PREVIEW||paidWeeks().includes(week))return;try{await setPaid(week,true);return}catch(e){}const list=[...paidWeeks(),week].slice(-30).join(', ');
  try{const [rows]=await batchGet(['Settings!A2:B']);let ix=(rows||[]).findIndex(r=>String(r[0]||'').trim().toLowerCase()==='payroll exported');if(ix<0){ix=(rows||[]).length;if(ix>18)return}
    const nw=!(rows||[])[ix];await write([nw?{range:`Settings!A${ix+2}:B${ix+2}`,values:[['Payroll exported',list]]}:{range:`Settings!B${ix+2}`,values:[[list]]}]);S.cfg['payroll exported']=list}catch(e){}}
function openWkc(key){const [name,d]=key.split('|'),p=person(name)||{},a=S.att.find(x=>x.name===name&&x.date===d)||null,paid=paidWeeks().includes(weekEndOf(d));
  if(paid&&!canEditPaid()){toast('Payroll for this week is already exported. Ask Dave, Erik or D\'Andrea to change it.');return}
  const cs=compOn(name,d),day=pd(d).toLocaleDateString('en-US',{weekday:'long',month:'numeric',day:'numeric'});
  window.__wkc={name,d,row:a?a.row:0,a};
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog" aria-label="Change attendance"><h2>${esc(name)}</h2><p class="sub" style="margin:0 0 12px">${esc([p.position,p.group,p.via].filter(Boolean).join(' · '))}<br><b>${esc(day)}</b> · now: ${a?esc(a.code||'Blank'):'not on the schedule'}</p>
  ${paid?'<div class="mwarn">Payroll for this week was already exported. If you change pay, tell payroll.</div>':''}
  ${isOffDay(name,d)?`<div class="mwarn">${esc(d)} is ${esc(name.split(' ')[0])}'s scheduled day off. A worked code here needs a second click to save.</div>`:''}
  ${a&&notStarted(a)?'<div class="mwarn">This shift hasn\'t started yet. A worked code here needs a second click to save.</div>':''}
  ${!a?'<div class="mwarn">No attendance row for this day. Saving adds one.</div>':''}
  ${isDrug(p)&&isCont(p)?'<div class="mwarn bad">Pending drug test: can\'t be Routed, Available or Late. Use Training.</div>':typeof afTag==='function'&&afTag(p)?'<div class="mwarn bad">The AFM report shows the drug test still pending: train only. Routed, Available or Late will be flagged to Dave and Erik.</div>':''}
  <div class="form"><label>Code<select class="in" id="wkCode">${['',...CODES].map(c=>`<option ${a&&a.code===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
  <label>Minutes late<input class="in" id="wkMin" inputmode="numeric" value="${esc(a&&a.min||'')}" placeholder="Only for Late"></label>
  <label class="cb full"><input type="checkbox" id="wkExc" ${a&&a.exc?'checked':''}> Excused</label>
  ${a&&a.exc?'':'<label class="full">Why excused (needed if Excused is ticked)<input class="in" id="wkExcWhy" placeholder="e.g. Doctor\'s note on file, approved by Erik"></label>'}
  <label class="full">Note<input class="in" id="wkNote" value="${esc(a&&a.note||'')}"></label></div>
  <div class="wkcomp"><h3>Compliance</h3>${cs.length?cs.map(i=>`<p style="margin:0 0 6px;font-size:14px"><span class="tag bad">Taken</span> ${esc(i.what)}</p>`).join('')+'<p class="sub" style="margin:0">Already taken for this day. Edit it on Driver Issues.</p>':
  `<div class="form" style="margin-top:4px"><label class="full">Reason (leave blank to not take compliance)<select class="in" id="wkWhy">${['',...COMPWHY].map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><label class="full">What happened (required if taking compliance)<input class="in" id="wkWhat"></label></div>`}</div>
  <div class="err" id="wkErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="saveWkc">Save</button></div></div></div>`);
  setTimeout(()=>{const e=document.getElementById('wkCode');e&&e.focus()},30)}
async function saveWkc(){const w=window.__wkc;if(!w)return;const v=id=>{const e=document.getElementById(id);return e?(e.type==='checkbox'?e.checked:e.value.trim()):''};
  const code=v('wkCode'),min=v('wkMin'),exc=!!v('wkExc'),why=v('wkWhy'),what=v('wkWhat'),err=document.getElementById('wkErr'),p=person(w.name)||{};let note=v('wkNote');
  if(isDrug(p)&&isCont(p)&&codesOf('drives').includes(code))return err.textContent='Pending drug test: use Training.';
  if(code==='Late'&&!/^\d+$/.test(min))return err.textContent='Enter how many minutes late.';
  if(why&&!what)return err.textContent='Say what happened before taking compliance.';
  if(typeof ncNeed==='function'&&ncNeed(code)&&!note)return err.textContent=`A ${code} needs a note. ${NC_HINT[code]}`;
  {const excWhy=v('wkExcWhy'),m=typeof rnWkcCheck==='function'?rnWkcCheck(w.a,code,exc,note,excWhy):'';if(m)return err.textContent=m;
   if(exc&&!(w.a&&w.a.exc)&&excWhy){note=rnAdd(note,RN_EXC+excWhy+(rnBy()?' ('+rnBy()+')':''))}}
  const wa=w.a||null;if(WORKC.includes(code)&&(!wa||wa.code!==code)&&(isOffDay(w.name,w.d)||(wa&&notStarted(wa)))&&w.okOff!==code){w.okOff=code;return err.textContent=(wa&&notStarted(wa)?'This shift hasn\'t started yet.':'This is their scheduled day off.')+' Click Save again if they really worked.'}
  const by=(me||'').split('@')[0],data=[];let a=w.a||null,r=w.row,isNew=false;
  const changed=!a||a.code!==code||String(a.min||'')!==(code==='Late'?min:'')||!!a.exc!==exc||(a.note||'')!==note;
  if(attLocked(w.d)&&(changed||why)){try{await askAppr('att',w.d+'|'+w.name,a?(a._o||snap(a)):{code:''},{code,min:code==='Late'?min:'',exc,doc:a?a.doc:false,note,why,what});closeDim();toast('This day is closed. Sent to Dave or Erik for approval.');render()}catch(e){err.textContent='Not sent: '+e.message}return}
  try{
    if(changed){if(!a){isNew=true;r=PREVIEW?Math.max(2,...S.att.map(x=>x.row))+1:await appendRows('Attendance!A3:B',[[w.d,w.name]])}
      data.push({range:`${attSheet(a)}!E${r}:J${r}`,values:[[code,code==='Late'?min:'',exc,a?a.doc:false,note,by]]});}
    let ir=0;const wtxt=`${why}: ${what} (lost: 1 day) - taken by ${by}`;
    if(why){ir=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[w.d,w.name]]);
      data.push({range:`'Driver Issues'!D${ir}:I${ir}`,values:[['Compliance',wtxt,'','','Closed',w.d]]})}
    if(!data.length){closeDim();return}
    await write(data);
    if(isNew){a={row:r,date:w.d,name:w.name,code:'',min:'',exc:false,doc:false,note:'',by};S.att.push(a)}
    if(changed){Object.assign(a,{code,min:code==='Late'?min:'',exc,note,by});a._o=snap(a)}
    if(why)S.issues.push({row:ir,date:w.d,name:w.name,type:'Compliance',what:wtxt,action:'',mgr:'',open:'Closed',closed:w.d});
    if(changed&&code==='Terminated')termFromAtt(a);
    if(changed&&typeof discSync==='function')discSync(w.name);
    closeDim();toast(why?'Saved, compliance taken':'Saved');render();
  }catch(e){err.textContent='Not saved: '+e.message}}
const WKSHORT={'No Call / No Show':'NCNS','Scheduled Off':'Off'};
function wkCls(a){if(!a)return 'k-none';const c=a.code;if(!c)return notStarted(a)?'k-none':'k-blank';if(['Routed','Available'].includes(c))return 'k-ok';if(c==='Training')return 'k-tr';if(c==='Late')return 'k-late';if(['Call Out','No Call / No Show','Terminated'].includes(c))return 'k-bad';if(c==='Sick')return 'k-sick';return 'k-off'}
function weekRows(rows){const end=pd(view.week),start=new Date(end);start.setDate(start.getDate()-6);const days=[];for(let i=0;i<7;i++){const d=new Date(start);d.setDate(d.getDate()+i);days.push(fd(d))}
  const order=groupsAll();
  const out=rows.slice().sort((x,y)=>((order.indexOf(x.group)+9)%9)-((order.indexOf(y.group)+9)%9)||x.name.localeCompare(y.name)).map(r=>{const by=days.map(d=>S.att.find(a=>a.name===r.name&&a.date===d)||null);const n=c=>by.filter(a=>a&&a.code===c).length;
    return {...r,by,late:n('Late'),co:n('Call Out'),nc:n('No Call / No Show')}});
  return {days,rows:out}}
function rWeek(rows){const {days,rows:wr}=weekRows(rows);const sum=k=>wr.reduce((s,r)=>s+(r[k]||0),0);
  const perDay=days.map((d,i)=>wr.filter(r=>r.by[i]&&codesOf('drives').includes(r.by[i].code)).length);
  return `<div class="card scroll tall wk"><table class="t wk sticky"><thead><tr><th>Name</th><th>Group</th><th>Position</th><th>Hired through</th>${days.map(d=>`<th class="d">${pd(d).toLocaleDateString('en-US',{weekday:'short'})}<small>${d.replace(/\/\d{4}$/,'')}</small></th>`).join('')}<th class="tl">Days worked</th><th>Training days</th><th>Compliance lost</th><th>Late</th><th>Call outs</th><th>NCNS</th><th>Blank</th></tr></thead><tbody>
  ${wr.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td><span class="pill ${esc(r.group)}">${esc(r.group||'')}</span></td><td>${esc(r.position)}</td><td>${esc(r.via||'')}</td>${r.by.map((a,di)=>{const hc=compOn(r.name,days[di]).length,ow=a&&WORKC.includes(a.code)&&isOffDay(r.name,days[di]);return `<td class="c ${wkCls(a)}${hc?' hc':''}${ow?' ow':''}" tabindex="0" role="button" data-wkc="${esc(r.name)}|${days[di]}" title="${esc([a?a.code||'Blank':'Not on the schedule',a&&a.note,hc?'Compliance taken':'',ow?'Coded as worked on a scheduled day off - check this':''].filter(Boolean).join(' - '))}. Click to change.">${a?esc(WKSHORT[a.code]||a.code||(notStarted(a)?'Not yet':'Blank')):'–'}</td>`}).join('')}<td class="n tl"><b>${r.worked}</b></td><td class="n">${r.train}</td><td class="n">${r.lost}</td><td class="n">${r.late||''}</td><td class="n">${r.co||''}</td><td class="n">${r.nc||''}</td><td class="n" style="color:var(--red);font-weight:700">${r.blank||''}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td>Worked each day</td><td></td><td></td><td></td>${perDay.map(n=>`<td class="n">${n}</td>`).join('')}<td class="n tl">${sum('worked')}</td><td class="n">${sum('train')}</td><td class="n">${sum('lost')}</td><td class="n">${sum('late')}</td><td class="n">${sum('co')}</td><td class="n">${sum('nc')}</td><td class="n">${sum('blank')}</td></tr></tfoot></table></div>
  <div class="wkkey wk"><span class="k-ok">Routed / Available</span><span class="k-tr">Training</span><span class="k-late">Late</span><span class="k-bad">Call Out / NCNS</span><span class="k-sick">Sick</span><span class="k-off">Off / Vacation / FMLA</span><span class="k-blank">Blank – fix</span><span class="k-none">– not on schedule</span><span class="hc">Compliance taken</span><span class="ow">Worked on a day off – check</span></div><p class="sub" style="margin:6px 0 0">Click any day to change the code or take compliance.</p>`}
function rPay(){
  {const ws=pd(view.week);if(ws){ws.setDate(ws.getDate()-6);if(ws<archCut()&&!S.archLoaded)loadArchive()}}
  const end=pd(view.week), start=new Date(end);start.setDate(start.getDate()-6);
  const names=[...new Set(S.att.filter(a=>{const d=pd(a.date);return d&&d>=start&&d<=end}).map(a=>a.name))].sort();
  const allRows=names.map(n=>payFor(n,view.week));const gf=payFilter(allRows),rows0=gf.list,rows=view.pblank?rows0.filter(r=>r.blank):rows0,wk=view.ptab==='week';
  const est=rows.filter(r=>r.via==='Estes'),tot=est.reduce((s,r)=>s+r.total,0),blank=rows0.reduce((s,r)=>s+r.blank,0),bp=rows0.filter(r=>r.blank).length;
  return `<h1>Weekly Pay</h1><p class="sub">Worked out from Attendance and Driver Issues. Nobody types pay in.</p>
  ${paidWeeks().includes(view.week)?`<div class="mwarn" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">Payroll for this week was exported. It's locked for managers${isAdmin()?'':': ask Dave, Erik or D\'Andrea to change anything'}.${isAdmin()?'<span style="flex:1"></span><button class="btn ghost sm" data-act="unlockWeek">Unlock for managers</button>':''}</div>`:''}
  <div class="subtabs" role="tablist"><button role="tab" class="${wk?'':'on'}" aria-selected="${!wk}" data-ptab="pay">Pay</button><button role="tab" class="${wk?'on':''}" aria-selected="${wk}" data-ptab="week">Week at a glance</button></div>
  <div class="bar"><label style="font-size:13px;color:var(--mute)">Week ending (Saturday) <input class="in" type="date" id="payWeek" value="${isoOf(view.week)}"></label><span class="spacer"></span>
  ${isAdmin()?`<button class="btn ghost" data-act="psMail">People Source email</button>`:''}<div class="xmenu"><button class="btn red" data-act="xmenu" aria-haspopup="true">Export ▾</button><div class="xdd"><button data-act="exportPay">Payroll (Excel) – everyone</button><button data-act="weekSummary">Weekly summary (PDF)</button><button data-act="exportWeek">Week at a glance (Excel) – as filtered</button></div></div></div>
  ${view.pblank?`<div class="mwarn" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${bp?`Showing only the ${bp} ${bp>1?'people':'person'} with blank codes. Click a Blank day to fix it.`:'All blank codes are fixed.'}<span style="flex:1"></span><button class="btn ghost sm" data-pblank="0">Show everyone</button></div>`:''}
  <div class="attn ${blank?'bad':''}">${blank?`<button type="button" class="lnk" data-pblank="1" style="all:unset;cursor:pointer;text-decoration:underline"><b>${blank} blank code${blank>1?'s':''}</b></button><span>Fix before export</span>`:'<span class="ok">No blank codes</span>'}<span>· ${paidWeeks().includes(view.week)?'Exported and locked':'Not exported yet'}</span>${fLabel()?`<span>· Showing ${esc(fLabel())}</span>`:''}</div>${wk?rWeek(rows):`
  <div class="summary"><div class="stat"><div class="k">Estes pay total</div><div class="v">${money(tot)}</div></div><div class="stat"><div class="k">People paid by Estes</div><div class="v">${est.length}</div></div>
  <div class="stat"><div class="k">People Source counted</div><div class="v">${rows.filter(r=>r.via==='People Source').length}</div></div><div class="stat ${blank?'bad':''}" ${blank?'data-pblank="1" role="button" tabindex="0" style="cursor:pointer" title="Show only people with blank codes"':''}><div class="k">Blank codes to fix first</div><div class="v">${blank}</div></div></div>
  <div class="card scroll tall"><table class="t pay sticky"><thead><tr><th>Name</th><th>Position</th><th>Group</th><th>Hired through</th><th>Days worked</th><th>Training days</th><th>Compliance lost</th><th>Flat</th><th>Compliance</th><th>Training</th><th>Total</th><th>Blank codes</th></tr></thead><tbody>
  ${rows.map(r=>`<tr class="${r.blank?'flag':''}"><td><b>${esc(r.name)}</b></td><td>${esc(r.position)}</td><td><span class="pill ${esc(r.group)}">${esc(r.group)}</span></td><td>${esc(r.via)}</td><td>${r.worked}</td><td>${r.train}</td><td>${r.lost}</td>
  ${r.via==='Estes'?`<td>${money(r.flat)}</td><td>${money(r.comp)}</td><td>${money(r.tr)}</td><td><b>${money(r.total)}</b></td>`:`<td colspan="4" style="color:var(--mute)">${r.via==='People Source'?'Counted here, paid by People Source':'Not on Estes pay'}</td>`}<td>${r.blank?`<span class="tag bad" data-pblank="1" role="button" style="cursor:pointer" title="Show only people with blank codes">${r.blank}</span>`:''}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td>Total</td><td></td><td></td><td></td><td>${rows.reduce((x,r)=>x+r.worked,0)}</td><td>${rows.reduce((x,r)=>x+r.train,0)}</td><td>${rows.reduce((x,r)=>x+r.lost,0)}</td><td>${money(est.reduce((x,r)=>x+r.flat,0))}</td><td>${money(est.reduce((x,r)=>x+r.comp,0))}</td><td>${money(est.reduce((x,r)=>x+r.tr,0))}</td><td>${money(tot)}</td><td>${blank||''}</td></tr></tfoot></table></div>`}`;
}


/* keep scroll place when the page redraws (lists inside keep theirs too) */
{const _r=render;render=function(){const y=window.scrollY,inner=[...document.querySelectorAll('.axlist,.pkside,.tdbody')].map(e=>[e.className,e.scrollTop]);_r.apply(this,arguments);if(y)window.scrollTo(0,y);inner.forEach(([c,t])=>{const e=document.getElementsByClassName(c.split(' ')[0])[0];if(e&&t)e.scrollTop=t})}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pblank]');if(!b)return;e.stopPropagation();if(b.dataset.pblank==='1'){view.pblank=true;view.ptab='week'}else view.pblank=false;render();if(view.pblank)window.scrollTo(0,0)},true);
/* the "This is right" / "not needed" pop-up: says what it is, asks why, or opens the record to fix it instead */
function pcForm(name,what){const p=byName(name),setup=/^setup:/.test(what),lbl=setup?((setupItems(p||{}).find(x=>'setup:'+x[0]===what)||[])[1]||what.replace('setup:',''))+' not needed':what;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:480px"><h2>${esc(name)}</h2>${setup&&p?`<p style="margin:4px 0 4px"><b>Still missing for setup:</b> ${esc(setupMissing(p).map(x=>x[1]).join(', '))}</p><p class="sub" style="margin:0 0 6px">These are the real gaps on their record, not a default list. Fill them in with <b>Open their record</b> (the missing ones are marked in red there). Only tick one below if it isn't needed for this driver:</p>${setupMissing(p).map(x=>`<label class="axcb"><input type="checkbox" data-pcitem="setup:${x[0]}"> ${esc(x[1])} isn't needed</label>`).join('')}`:`<p style="margin:4px 0 10px"><b>${esc(what)}</b></p>`}
  <p class="sub" style="margin:0 0 6px">Fix it on their record, or say why it's right as it is. "This is right" takes it off the list; it's saved in History and can be undone on People.</p>
  <label class="sub" for="pcWhy">${setup?'Why it isn\'t needed':'Why this is right'}</label><textarea class="in" id="pcWhy" rows="2" style="width:100%" placeholder="${setup?'e.g. rides with another driver, no login needed':'e.g. term date is right, the attendance row is a covered day'}"></textarea>
  <div class="actions">${p?`<button class="btn ghost" data-person="${p.row}" data-act="closeDim">Open their record</button>`:''}<button class="btn red" data-pcsave="${esc(name)}" data-w="${esc(what)}">${setup?'Not needed':'This is right'}</button><button class="btn ghost" data-act="closeDim">Cancel</button></div></div></div>`);
  setTimeout(()=>{const t=document.getElementById('pcWhy');if(t)t.focus()},50)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pck],[data-pcsave],[data-pcu]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.pck){pcForm(b.dataset.pck,b.dataset.w);return}
  if(b.dataset.pcu){pcUndo(b.dataset.pcu).then(()=>{toast('Back on the list');render()}).catch(er=>toast('Not saved: '+er.message));return}
  const why=(document.getElementById('pcWhy')||{}).value||'';if(why.trim().length<4){toast('Say why in a few words');return}
  const name=b.dataset.pcsave,w=b.dataset.w,setup=/^setup:/.test(w),ws=setup?[...document.querySelectorAll('[data-pcitem]:checked')].map(c=>c.dataset.pcitem):[w];
  if(!ws.length){toast('Tick at least one');return}b.disabled=true;
  (async()=>{for(const x of ws)await pcKeep(name,x,why.trim(),setup?'Setup not needed: '+x.replace('setup:',''):'This is right: '+x)})().then(()=>{closeDim();toast('Taken off the list');render();if(typeof tdRedraw==='function')tdRedraw()}).catch(er=>{b.disabled=false;toast('Not saved: '+er.message)})},true);

/* ===== New hire setup: show what's still missing on the record (Dave 12/30) =====
   When a new hire's setup isn't done, the record opens with a yellow box listing what's missing (tap one to jump to it),
   and each missing field is outlined in red until it's filled in. Items marked "not needed" aren't shown. */
{const _pf=personForm;personForm=function(p){let h=_pf.apply(this,arguments);try{if(!p||!p.name||typeof setupOpen!=='function'||!setupOpen(p))return h;
  const miss=setupMissing(p);if(!miss.length)return h;
  miss.forEach(([k])=>{h=h.replace(new RegExp('data-pf="'+k+'"'),'data-pf="'+k+'" data-pfmiss="1"')});
  const box=`<div class="pfmissbox"><b>Still missing for setup:</b> ${miss.map(([k,l])=>`<button type="button" class="pfmissgo" data-pfgo="${esc(k)}">${esc(l)}</button>`).join('')}<span class="sub">Tap one to go to it. If one isn't needed for them, mark it on the to-do (Not needed).</span></div>`;
  return h.replace('<div class="pfmain">','<div class="pfmain">'+box)}catch(e){console.warn('setup highlight',e);return h}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pfgo]');if(!b)return;e.preventDefault();e.stopPropagation();
  const f=document.querySelector('[data-pf="'+b.dataset.pfgo+'"]');if(!f)return;const t=f.closest('label')||f;t.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>{try{f.focus()}catch(x){}},300)},true);
/* the outline goes away as soon as the field gets something */
document.addEventListener('input',e=>{const f=e.target.closest&&e.target.closest('[data-pfmiss]');if(f)f.classList.toggle('pffilled',f.type==='checkbox'?f.checked:!!String(f.value||'').trim())},true);
document.addEventListener('change',e=>{const f=e.target.closest&&e.target.closest('[data-pfmiss]');if(f)f.classList.toggle('pffilled',f.type==='checkbox'?f.checked:!!String(f.value||'').trim())},true);
(function(){const st=document.createElement('style');st.textContent=`.pfmissbox{background:#FFF4D6;border:1px solid #f0dca0;border-radius:8px;padding:8px 10px;margin:0 0 12px;font-size:13px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}.pfmissbox .sub{flex-basis:100%;margin:2px 0 0}
.pfmissgo{font:inherit;font-size:12.5px;border:1px solid var(--red);color:var(--red);background:#fff;border-radius:999px;padding:2px 10px;cursor:pointer}
input[data-pfmiss]:not(.pffilled):not([type=checkbox]){border:2px solid var(--red);background:#fff8f8}label.cb:has(input[data-pfmiss]:not(.pffilled)){color:var(--red);font-weight:600;outline:2px solid var(--red);outline-offset:2px;border-radius:6px;padding:2px 6px}`;document.head.appendChild(st)})();
