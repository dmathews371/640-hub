/* ===== hub-cover.js — "Who did they run for?" (Dave 1/1/2027)
   Two taps instead of typed notes: the group (from the group list), then whose route (that group's people who aren't
   running their own route: coded out or not coded yet), or an open route / a store.
   Saved on the attendance row's extra field "cover" ({g,n,s,u,by,at}); the out driver's row gets "runby" (the name).
   Rules Dave set:
   - A confirmed answer counts right away, everywhere (Home, Routing, the email), ahead of the resource sheet.
   - If the resource sheet disagrees, it goes on the to-do of whoever answered ("update the resource sheet"). It never holds the numbers.
   - "Not sure yet" (no Skip): the code still saves; the question goes on the to-do of whoever keyed it, shows on Home,
     can be answered from the Attendance row, and goes red once the day is closed (on Dave and Erik's to-do too).
   - The pop-up opens by itself after a worked code when the resource sheet has them only on another group's tab.
     Anyone can also open it from the row ("Ran for another group?").
   Nothing here sends anything, and notes are left alone. ===== */
const COV={asked:new Set()};
function covOf(a){if(!a||!a.cover)return null;try{const o=JSON.parse(a.cover);return o&&typeof o==='object'?o:null}catch(e){return null}}
const covMeId=()=>String((typeof me!=='undefined'&&me)||'').split('@')[0];
function covDone(a){const c=covOf(a);return !!(c&&c.g&&!c.u)}
/* the group the resource sheet puts them on that day, when it's only another group's tab ('' when it agrees or there's no sheet) */
function covSheetOther(name,t){try{const p=person(name);if(!p)return '';const day=R&&R.res&&R.res.map&&R.res.map[t];if(!day)return '';
  const hit=day.filter(x=>nameMatch(x.name,p.name)&&normTime(x.val));if(!hit.length)return '';if(hit.some(x=>tabGroup(x.tab)===p.group))return '';return tabGroup(hit[0].tab)||''}catch(e){return ''}}
function covSheetGroup(name,t){try{const p=person(name);const day=R&&R.res&&R.res.map&&R.res.map[t];if(!p||!day)return '';const hit=day.filter(x=>nameMatch(x.name,p.name)&&normTime(x.val));
  if(!hit.length)return '';return hit.some(x=>tabGroup(x.tab)===p.group)?p.group:(tabGroup(hit[0].tab)||'')}catch(e){return ''}}
function covRow(name,date){return S.att.find(b=>b.name===name&&b.date===date&&!b.arch)||S.att.find(b=>b.name===name&&b.date===date)}
async function covWrite(a,col,val){if(PREVIEW)return;await write([{range:`${attSheet(a)}!${col}${a.row}:${col}${a.row}`,values:[[val]]}])}
async function covSave(a,o){const old=covOf(a);a.cover=o?JSON.stringify(o):'';S._attRev=(S._attRev||0)+1;
  try{await covWrite(a,'N',a.cover);
    /* the out driver's row says who ran their route; a changed answer takes it off the old one */
    if(old&&old.n&&(!o||old.n!==o.n)){const b=covRow(old.n,a.date);if(b&&b.runby===a.name){b.runby='';await covWrite(b,'O','')}}
    if(o&&o.n){const b=covRow(o.n,a.date);if(b&&b.runby!==a.name){b.runby=a.name;await covWrite(b,'O',a.name)}}
    S._attRev=(S._attRev||0)+1;toast(o&&o.u?'Saved as not sure yet. It\'s on your to-do.':'Saved: '+covLine(a))}catch(e){toast('Not saved: '+e.message)}
  if(typeof render==='function')render()}
function covLine(a){const c=covOf(a);if(!c)return '';if(c.u)return 'Who they covered: not answered yet';const me=person(a.name)||{};
  if(c.g===me.group&&!c.n)return 'Ran their own '+c.g+' route';if(c.s)return 'Covering a store ('+c.g+')';if(!c.n)return 'Ran an open '+c.g+' route';return 'Covering '+c.n+' ('+c.g+')'}
/* the small line on the Attendance row */
function covTag(a){if(!a||!a.code||typeof raWorked!=='function'||!raWorked(a.code))return '';const c=covOf(a),k=esc(attKey(a));
  if(c&&c.u)return ` · <button class="covask" data-cov="${k}">Who did they cover? Answer</button>`;
  if(c)return ` · <span class="covok">${esc(covLine(a))}</span> <button class="covlnk" data-cov="${k}">change</button>`;
  const o=covSheetOther(a.name,a.date);if(o)return ` · <button class="covask" data-cov="${k}">Resource sheet has them on ${esc(o)}. Who did they run for?</button>`;
  return ` · <button class="covlnk" data-cov="${k}">Ran for another group?</button>`}
/* who can be picked in step 2: that group's people that day who aren't running their own route */
function covCands(a,g){const t=a.date,on=typeof codesOf==='function'?codesOf('onroute'):[],mn=!!(person(a.name)&&isNight(person(a.name)));const L=[];
  S.att.forEach(b=>{if(b.date!==t||b.name===a.name||b.arch)return;const q=person(b.name);if(!q||q.group!==g)return;if(/helper/i.test(q.position||''))return;if(!!isNight(q)!==mn)return;  /* day drivers cover day routes, shuttles cover shuttles */
    if(!b.code&&typeof notStarted==='function'&&notStarted(b))return;  /* not due yet: not someone whose route is open */
    if(b.code&&(raWorked(b.code)||on.includes(b.code)||b.code==='Available'||b.code==='Training'))return;L.push({n:b.name,code:b.code||'Not coded',start:q.start||'',out:!!b.code})});
  return L.sort((x,y)=>(x.out===y.out?0:x.out?-1:1)||x.n.localeCompare(y.n))}
function covAsk(key){const a=attBy(key);if(!a)return;COV.asked.add(key);COV.st={key,step:1,g:''};covDraw()}
function covDraw(){const st=COV.st;if(!st)return;const a=attBy(st.key);if(!a)return closeDim();const me=person(a.name)||{},so=covSheetOther(a.name,a.date),first=a.name.split(' ')[0];
  let body='';
  if(st.step===1){const G=groupsAll();body=`<p class="covstep">Tap 1 of 2</p><h2>${esc(a.name)}: which group did ${esc(first)} run for?</h2>
    <p class="sub" style="margin:0 0 12px">${esc(a.code)} · normally ${esc(me.group||'')} ${esc(me.start||'')}${so?` · resource sheet: <b>${esc(so)}</b>`:''}</p>
    <div class="covgrid">${G.map(g=>{const n=covCands(a,g).filter(x=>x.out).length;return `<button class="covg" data-covg="${esc(g)}">${esc(g)}<small>${g===me.group?'their own group':n+' out today'}</small></button>`}).join('')}</div>
    <div class="actions" style="justify-content:space-between"><button class="btn ghost" data-covu="1">Not sure yet</button><button class="btn ghost" data-act="closeDim">Close</button></div>`}
  else{const g=st.g,L=covCands(a,g);body=`<p class="covstep">Tap 2 of 2</p><h2>${esc(g)}: whose route did ${esc(first)} run?</h2>
    ${g===me.group?`<button class="covp" data-covn="__own"><span><b>Their own route</b><span class="sub" style="display:block">nothing to cover</span></span></button>`:''}
    ${L.length?`<p class="sub" style="margin:0 0 4px">${esc(g)} people who aren't running their own route today:</p>`:`<p class="sub" style="margin:0 0 4px">Nobody in ${esc(g)} is out or waiting on a code today.</p>`}
    ${L.map(x=>`<button class="covp" data-covn="${esc(x.n)}"><span><b>${esc(x.n)}</b> · ${esc(x.start)}</span><span class="tag ${x.out?'bad':''}">${esc(x.code)}</span></button>`).join('')}
    <button class="covp" data-covn="__open"><span><b>Open route / nobody out</b><span class="sub" style="display:block">an extra route, or someone not on this list</span></span></button>
    ${g==='DFS'?`<button class="covp" data-covn="__store"><span><b>A store</b><span class="sub" style="display:block">a DFS store route</span></span></button>`:''}
    <div class="actions" style="justify-content:space-between"><button class="btn ghost" data-covback="1">‹ Back</button><button class="btn ghost" data-covu="1">Not sure yet</button></div>`}
  closeDim();openDim(`<div class="dim" data-act="closeDim"><div class="drawer" data-stop style="max-width:540px">${body}</div></div>`)}
document.addEventListener('click',e=>{const t=e.target.closest('[data-cov],[data-covg],[data-covn],[data-covu],[data-covback]');if(!t)return;e.preventDefault();e.stopPropagation();
  if(t.dataset.cov!=null){covAsk(t.dataset.cov);return}
  const st=COV.st;if(!st)return;const a=attBy(st.key);if(!a){closeDim();return}
  const base={by:covMeId(),at:new Date().toISOString()};
  if(t.dataset.covback){st.step=1;covDraw();return}
  if(t.dataset.covg!=null){st.g=t.dataset.covg;st.step=2;covDraw();return}
  if(t.dataset.covu){closeDim();COV.st=null;covSave(a,{u:1,...base});return}
  if(t.dataset.covn!=null){const v=t.dataset.covn,g=st.g;closeDim();COV.st=null;
    if(v==='__own')covSave(a,{g,n:'',...base});else if(v==='__open')covSave(a,{g,n:'',o:1,...base});else if(v==='__store')covSave(a,{g,n:'',s:1,...base});else covSave(a,{g,n:v,...base})}},true);
/* opens by itself after a worked code on Attendance, once per row per visit, when the resource sheet has them only on another group's tab */
(function(){const _s=saveAtt;saveAtt=function(key){const r=_s.apply(this,arguments);try{const k=typeof key==='object'?attKey(key):String(key),a=attBy(k);
  if(a&&view.tab==='att'&&raWorked(a.code)&&!covOf(a)&&!COV.asked.has(k)&&covSheetOther(a.name,a.date))setTimeout(()=>{if(!document.querySelector('.dim'))covAsk(k)},450)}catch(e){}return r}})();
/* to-do: open questions (to whoever keyed them) and covers the resource sheet disagrees with (to whoever answered) */
function covTodo(){const A=isAdmin(),id=covMeId(),cut=new Date();cut.setDate(cut.getDate()-14);const un=[],ds=[];
  S.att.forEach(a=>{const c=covOf(a);if(!c)return;const d=pd(a.date);if(!d||d<cut)return;if(!(A||c.by===id))return;
    if(c.u)un.push(a);else if(c.g){const sg=covSheetGroup(a.name,a.date);if(sg&&sg!==c.g)ds.push({a,sg,c})}});
  const L=[];
  if(un.length)L.push({k:'cov',t:'Who did they cover?',n:un.length,bad:un.some(a=>attLocked(a.date)),go:['tab','att','Open Attendance'],
    note:'Picked "Not sure yet" when coding. Counts follow the resource sheet until it\'s answered.',
    items:un.map(a=>({b:a.name,m:`${a.date} · ${a.code} · not sure yet${attLocked(a.date)?' · the day is closed':''}${A&&covOf(a).by!==id?' · keyed by '+whoName(covOf(a).by):''}`,go:['cov',attKey(a)]}))});
  if(ds.length)L.push({k:'covsheet',t:'Resource sheet doesn\'t match a cover',n:ds.length,bad:false,go:['tab','att','Open Attendance'],
    note:'The counts already follow what they ran. Update the resource sheet so the two match; this clears by itself when they do.',
    items:ds.map(x=>({b:x.a.name,m:`${x.a.date} · sheet has them on ${x.sg}, they ran ${x.c.g}${x.c.n?' ('+x.c.n+'\'s route)':''}`,go:['cov',attKey(x.a)]}))});
  return L}
(function(){const _t=tdSections;tdSections=function(){const L=_t.apply(this,arguments);try{covTodo().forEach(x=>L.push(x))}catch(e){}return L};
  const _g=tdGo;tdGo=function(g){if(g&&g[0]==='cov'){const a=attBy(g[1]);if(!a){toast('That attendance row is gone.');return}closeDim();view.tab='att';view.date=a.date;render();setTimeout(()=>covAsk(g[1]),150);return}return _g.apply(this,arguments)}})();
