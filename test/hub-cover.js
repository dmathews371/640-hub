/* ===== hub-cover.js — "Who did they run for?" (Dave 1/1/2027; reworked after the ChatGPT review of test 153)
   Two taps instead of typed notes: the group (from the group list), then whose route (that group's people who aren't
   running their own route: coded out or not coded and due), an open route, or a store (DFS).
   ONE record: the covering driver's attendance row, extra field "cover" = {g, n, o, s, u, by, at}
     g group · n whose route (name) · o open route · s store · u not sure yet · by who answered · at when.
   Who ran an out driver's route is worked out from these records (nothing is written on the out driver's row).
   Rules Dave set:
   - A confirmed answer counts right away, everywhere (Home, Routing, the email), ahead of the resource sheet.
   - If the resource sheet disagrees, it goes on the to-do of whoever answered. It never holds the numbers.
   - "Not sure yet" (no Skip): the code still saves; the question goes on the to-do of whoever keyed the code, can be
     answered from the Attendance row or the to-do, and goes red once the day is closed (Dave and Erik always see it).
   - A closed day: a manager's answer goes to Dave or Erik for approval (like a code change); they save directly.
   - The pop-up opens by itself once a worked code has SAVED on Attendance, when the resource sheet has them only on
     another group's tab. Closing that one counts as "Not sure yet". Anyone can also open it from the row.
   Nothing here sends anything, and notes are left alone. ===== */
const COV={asked:new Set(),st:null};
const covId=a=>a.date+'|'+a.name;
function covFind(id){const [d,...n]=String(id).split('|'),nm=n.join('|');return S.att.find(b=>b.date===d&&b.name===nm&&!b.arch)||S.att.find(b=>b.date===d&&b.name===nm)||null}
function covRaw(a){if(!a||!a.cover)return null;try{const o=JSON.parse(a.cover);return o&&typeof o==='object'?o:null}catch(e){return null}}
/* who holds each route that day: the newest confirmed answer naming it (test 156: a move is one save, nothing half-done) */
const COVW={k:'',m:null};
function covWin(){const k=(S._attRev||0)+'|'+S.att.length+'|'+(S._loadedAt||0);if(COVW.k!==k){const m=new Map(),put=(kk,v)=>{const w=m.get(kk);if(!w||String(v.at||'')>String(w.at||''))m.set(kk,v)};
  S.att.forEach(b=>{const c=covRaw(b);if(!c)return;(c.h||[]).forEach(x=>x&&x.n&&put(b.date+'|'+x.n,{name:b.name,at:x.at,live:false}));   /* routes this row held before (test 157) */
    if(c.n&&!c.u)put(b.date+'|'+c.n,{name:b.name,at:c.at,live:raWorked(b.code)})});COVW.k=k;COVW.m=m}return COVW.m}
function covOf(a){const c=covRaw(a);if(!c||c.u||!c.n)return c;const w=covWin().get(a.date+'|'+c.n);
  if(w&&w.name!==a.name)return w.live?{u:1,moved:w.name,by:c.by,at:c.at,was:c.n}:{u:1,freed:w.name,by:c.by,at:c.at,was:c.n};   /* taken later, then let go: never comes back by itself */
  if(w&&!w.live)return {u:1,by:c.by,at:c.at,was:c.n};return c}
/* test 157: the record keeps the routes it held before, and Routing follows every change */
function covPrep(a,o){const prev=covRaw(a);if(!o)return {o,sync:()=>{}};const h=((prev&&prev.h)||[]).slice();
  if(prev&&prev.n&&!prev.u&&!h.some(x=>x.n===prev.n&&x.at===prev.at))h.push({n:prev.n,at:prev.at});
  const o2=h.length?{...o,h:h.slice(-10)}:o,W=covWin(),wNew=o.n?W.get(a.date+'|'+o.n):null,wOld=prev&&prev.n?W.get(a.date+'|'+prev.n):null;
  const rs={take:o.n&&!o.u?{n:o.n,from:wNew&&wNew.name||''}:null,give:prev&&prev.n&&prev.n!==(o.u?'':o.n)&&wOld&&wOld.name===a.name&&wOld.live?{n:prev.n}:null};
  let o3=o2;if((rs.take||rs.give)&&!covCanSync(a.date))o3={...o2,rp:rs};else{const {rp,...x}=o2;o3=x}   /* no route file for that day: Routing waits on the to-do (test 159) */
  return {o:o3,sync:async()=>{if(o3.rp||!(rs.take||rs.give))return;if(await covReconcile(a,rs))return;   /* test 161: a failed immediate change waits too */
    const c=covRaw(a);if(!c||c.rp)return;const val=JSON.stringify({...c,rp:rs});try{if(!PREVIEW)await write([{range:`${attSheet(a)}!N${a.row}:N${a.row}`,values:[[val]]}]);a.cover=val;S._attRev=(S._attRev||0)+1;render()}catch(e){toast('Not saved: '+e.message)}}}}
function covCanSync(d){try{return typeof rcCheckOn==='function'&&!!rcCheckOn(d)}catch(e){return false}}
function covRunSync(a,rs){if(typeof rcAddCover!=='function')return Promise.resolve();const bad=e=>toast('Routing\'s route change not saved: '+e.message),P=[];
  if(rs.take)P.push(rcAddCover(a.date,rs.take.n,a.name,'From Attendance',rs.take.from).catch(bad));
  if(rs.give)P.push(rcAddCover(a.date,rs.give.n,rs.give.n,'Cover removed in Attendance',a.name).catch(bad));return Promise.all(P)}
/* test 160: a waiting change is worked out again from who holds the route now, and stays waiting unless Routing really saved */
async function covReconcile(a,rp){let ok=true;const ns=[...new Set([rp.take&&rp.take.n,rp.give&&rp.give.n].filter(Boolean))];
  for(const n of ns){const w=covWin().get(a.date+'|'+n),want=w&&w.live?w.name:n;
    const from=[...new Set(S.att.filter(b=>b.date===a.date).filter(b=>{const c=covRaw(b);return c&&(c.n===n||(c.h||[]).some(x=>x.n===n))}).map(b=>b.name))];
    try{const r=await rcAddCover(a.date,n,want,want===n?'Cover removed in Attendance':'From Attendance',from);if(r<0)ok=false}catch(e){ok=false;toast('Routing\'s route change not saved: '+e.message)}}
  return ok}   /* not ok: not saved, route not in the file, or someone else in Routing; stays waiting */
async function covFixRouting(id,quiet){const a=covFind(id),c=covRaw(a);if(!a||!c||!c.rp)return quiet?0:toast('Already done.');if(!covCanSync(a.date))return quiet?0:toast('Load the route file for '+a.date+' on Routing first.');
  if(!await covReconcile(a,c.rp)){render();return 0}   /* still waiting: stays on the to-do */
  const c2=covRaw(a)||c,{rp,...x}=c2,val=JSON.stringify(x);try{if(!PREVIEW)await write([{range:`${attSheet(a)}!N${a.row}:N${a.row}`,values:[[val]]}]);a.cover=val;S._attRev=(S._attRev||0)+1;if(!quiet)toast('Routing updated')}catch(e){toast('Not saved: '+e.message)}render()}
/* when that day's route file shows up, the answerer's waiting changes go to Routing by themselves (test 159) */
let COV_AS=null;function covAutoSync(){if(COV_AS)return COV_AS;const id=covMeId(),L=(S.att||[]).filter(a=>{const c=covRaw(a);return c&&c.rp&&c.by===id&&covCanSync(a.date)});if(!L.length)return null;
  COV_AS=L.reduce((p,a)=>p.then(()=>covFixRouting(covId(a),true)),Promise.resolve()).catch(()=>{}).finally(()=>{COV_AS=null});return COV_AS}
(function(){if(typeof saveRoutesLocal==='function'){const _r=saveRoutesLocal;saveRoutesLocal=function(){const x=_r.apply(this,arguments);setTimeout(covAutoSync,300);return x}}
  if(typeof loadAll==='function'){const _l=loadAll;loadAll=function(){const p=_l.apply(this,arguments);Promise.resolve(p).then(()=>setTimeout(covAutoSync,300)).catch(()=>{});return p}}})();
const covMeId=()=>String((typeof me!=='undefined'&&me)||'').split('@')[0];
const covClosed=d=>{try{return Date.now()>attDue(d)}catch(e){return false}};   /* the real deadline, for everyone (attLocked skips admins) */
function covDone(a){const c=covOf(a);return !!(c&&c.g&&!c.u)}
const covHas=a=>!!covRaw(a);   /* any answer on the row, even not sure yet: its old notes no longer count for covers */
/* what the answer means: own route, someone's route, an open route, a store */
function covKind(a){const c=covOf(a);if(!c)return '';if(c.u)return 'unsure';if(c.s)return 'store';if(c.n)return 'route';if(c.o)return 'open';return 'own'}
function covLine(a){const c=covOf(a);if(!c)return '';const k=covKind(a);
  return k==='unsure'?(c.moved?c.was+'\'s route was moved to '+c.moved+'. Who did they cover?':'Who they covered: not answered yet'):k==='store'?'Covering a store ('+c.g+')':k==='route'?'Covering '+c.n+' ('+c.g+')':k==='open'?'Ran an open '+c.g+' route':'Ran their own '+c.g+' route'}
/* who ran this out driver's route that day, from the covering driver's record */
function covRunBy(name,date){const a=S.att.find(b=>b.date===date&&b.name!==name&&raWorked(b.code)&&(()=>{const c=covOf(b);return c&&!c.u&&c.n===name})());return a?a.name:''}
/* the resource sheet's group for them that day: '' = no sheet; covSheetOther = only another group's tab */
function covSheetGroup(name,t){try{const p=person(name);const day=R&&R.res&&R.res.map&&R.res.map[t];if(!p||!day)return '';const hit=day.filter(x=>nameMatch(x.name,p.name)&&normTime(x.val));
  if(!hit.length)return '';return hit.some(x=>tabGroup(x.tab)===p.group)?p.group:(tabGroup(hit[0].tab)||'')}catch(e){return ''}}
function covSheetOther(name,t){const p=person(name),g=covSheetGroup(name,t);return p&&g&&g!==p.group?g:''}
function covPend(a){try{return typeof pendFor==='function'&&pendFor('cov',a.date+'|'+a.name)}catch(e){return false}}
/* save: nothing changes on the page until the database says it saved; a closed day goes to approval */
async function covSave(a,o0){const id=covId(a),P=covPrep(a,o0),o=P.o,val=o?JSON.stringify(o):'';
  if(typeof attLocked==='function'&&attLocked(a.date)){try{await askAppr('cov',a.date+'|'+a.name,covRaw(a),o);toast('This day is closed. Your answer went to Dave or Erik for approval.')}catch(e){toast('Not sent: '+e.message)}render();return}
  try{if(!PREVIEW)await write([{range:`${attSheet(a)}!N${a.row}:N${a.row}`,values:[[val]]}]);
    const b=covFind(id)||a;b.cover=val;S._attRev=(S._attRev||0)+1;toast(o&&o.u?'Saved as not sure yet. It\'s on the to-do.':'Saved: '+covLine(b));
    P.sync()}catch(e){toast('Not saved: '+e.message)}
  if(typeof render==='function')render()}
/* approvals (closed days): Settings shows it, Dave or Erik approve, it's written then */
function covApprText(x){const [d,...n]=String(x.key).split('|'),nm=n.join('|'),t=o=>{if(!o)return 'nothing';const a={cover:JSON.stringify(o),name:nm};return covLine(a)};
  return `Cover for <b>${esc(nm)}</b> (${esc(d)}, a closed day): ${esc(t(x.from))} → <b>${esc(t(x.to))}</b> · by ${esc(String(x.by).split('@')[0])}`}
async function covApplyAppr(x){const [d,...n]=String(x.key).split('|'),a=S.att.find(y=>y.name===n.join('|')&&y.date===d);if(!a)throw new Error('that attendance row is gone');
  if(JSON.stringify(covRaw(a)||null)!==JSON.stringify(x.from||null))throw new Error(a.name+'\'s cover changed since this was asked. Reject it, and have them ask again if it still needs changing.');
  const P=covPrep(a,x.to?{...x.to,ok:String(me||'').split('@')[0]}:null),val=P.o?JSON.stringify(P.o):'';await write([{range:`${attSheet(a)}!N${a.row}:N${a.row}`,values:[[val]]}]);a.cover=val;S._attRev=(S._attRev||0)+1;P.sync()}
/* the small line on the Attendance row */
function covTag(a){if(!a||!a.code)return '';const k=esc(covId(a));
  if(!raWorked(a.code)){const r=covRunBy(a.name,a.date);return r?` · <span class="covok">Run by ${esc(r)}</span>`:''}
  if(covPend(a))return ` · <span class="covok">⏳ cover answer waiting on Dave or Erik</span>`;
  const c=covOf(a);
  if(c&&c.u)return ` · <button class="covask" data-cov="${k}">${c.moved?esc(c.was)+'\'s route went to '+esc(c.moved)+'. Who did they cover?':c.freed?esc(c.freed)+' took '+esc(c.was)+'\'s route, then that changed. Who did they cover?':c.was?'Check: who did they cover?':'Who did they cover? Answer'}</button>`;
  if(c)return ` · <span class="covok">${esc(covLine(a))}</span> <button class="covlnk" data-cov="${k}">change</button>`;
  const o=covSheetOther(a.name,a.date);if(o)return ` · <button class="covask" data-cov="${k}">Resource sheet has them on ${esc(o)}. Who did they run for?</button>`;
  return ` · <button class="covlnk" data-cov="${k}">Ran for another group?</button>`}
/* step 2: that group's people that day who aren't running their own route (coded out, or not coded and due), no helpers,
   day drivers for day drivers and shuttles for shuttles; not Terminated. Shows who already ran a route. */
function covCands(a,g){const t=a.date,on=typeof codesOf==='function'?codesOf('onroute'):[],mn=!!(person(a.name)&&isNight(person(a.name)));const L=[];
  S.att.forEach(b=>{if(b.date!==t||b.name===a.name)return;const q=person(b.name);if(!q||q.group!==g)return;if(/helper/i.test(q.position||''))return;if(!!isNight(q)!==mn)return;
    if(b.code==='Terminated')return;
    if(b.code&&(raWorked(b.code)||on.includes(b.code)||b.code==='Available'||b.code==='Training'))return;
    if(!b.code&&typeof notStarted==='function'&&notStarted(b))return;
    const by=covRunBy(b.name,t);L.push({n:b.name,code:b.code||'Not coded',start:q.start||'',out:!!b.code,by:by&&by!==a.name?by:''})});
  return L.sort((x,y)=>(x.out===y.out?0:x.out?-1:1)||x.n.localeCompare(y.n))}
function covAsk(id,auto,g){const a=covFind(id);if(!a)return;COV.asked.add(id);COV.st={key:id,step:g?2:1,g:g||'',auto:!!auto,sure:''};covDraw()}
function covDraw(){const st=COV.st;if(!st)return;const a=covFind(st.key);if(!a)return covClose(true);const me=person(a.name)||{},so=covSheetOther(a.name,a.date),first=a.name.split(' ')[0];
  const closeBtn=st.auto?`<button class="btn ghost" data-covclose="1" title="Closing saves it as Not sure yet, on the to-do">Close (not sure yet)</button>`:`<button class="btn ghost" data-covclose="1">Close</button>`;
  let body='';
  if(st.step===1){const G=groupsAll();body=`<p class="covstep">Tap 1 of 2</p><h2>${esc(a.name)}: which group did ${esc(first)} run for?</h2>
    <p class="sub" style="margin:0 0 12px">${esc(a.code)} · ${esc(a.date)} · normally ${esc(me.group||'')} ${esc(me.start||'')}${so?` · resource sheet: <b>${esc(so)}</b>`:''}</p>
    <div class="covgrid">${G.map(g=>{const n=covCands(a,g).filter(x=>x.out).length;return `<button class="covg" data-covg="${esc(g)}">${esc(g)}<small>${g===me.group?'their own group':n+' out today'}</small></button>`}).join('')}</div>
    <div class="actions" style="justify-content:space-between"><button class="btn ghost" data-covu="1">Not sure yet</button>${closeBtn}</div>`}
  else{const g=st.g,L=covCands(a,g);body=`<p class="covstep">Tap 2 of 2</p><h2>${esc(g)}: whose route did ${esc(first)} run?</h2>
    ${g===me.group?`<button class="covp" data-covn="__own"><span><b>Their own route</b><span class="sub" style="display:block">nothing to cover</span></span></button>`:''}
    ${L.length?`<p class="sub" style="margin:0 0 4px">${esc(g)} people who aren't running their own route that day:</p>`:`<p class="sub" style="margin:0 0 4px">Nobody in ${esc(g)} is out or waiting on a code that day.</p>`}
    ${L.map(x=>`<button class="covp" data-covn="${esc(x.n)}"><span><b>${esc(x.n)}</b> · ${esc(x.start)}${x.by?`<span class="sub" style="display:block;color:var(--red2)">${st.sure===x.n?'Tap again to move it to '+esc(first):'Already run by '+esc(x.by)}</span>`:''}</span><span class="tag ${x.out?'bad':''}">${esc(x.code)}</span></button>`).join('')}
    <button class="covp" data-covn="__open"><span><b>Open route / nobody out</b><span class="sub" style="display:block">an extra route, or someone not on this list</span></span></button>
    ${g==='DFS'?`<button class="covp" data-covn="__store"><span><b>A store</b><span class="sub" style="display:block">a DFS store route</span></span></button>`:''}
    <div class="actions" style="justify-content:space-between"><button class="btn ghost" data-covback="1">‹ Back</button><span style="display:flex;gap:8px"><button class="btn ghost" data-covu="1">Not sure yet</button>${closeBtn}</span></div>`}
  closeDim();openDim(`<div class="dim pop" data-covbg="1"><div class="drawer" data-stop style="max-width:540px">${body}</div></div>`)}
/* closing: an auto-opened question that wasn't answered is kept as Not sure yet (Dave: no skipping) */
function covClose(silent){const st=COV.st;COV.st=null;closeDim();if(silent||!st||!st.auto)return;const a=covFind(st.key);if(a&&!covOf(a))covSave(a,{u:1,by:covMeId(),at:new Date().toISOString()})}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-cov],[data-covg],[data-covn],[data-covu],[data-covback],[data-covclose],[data-covbg]');if(!t)return;
  if(t.dataset.covbg!=null){if(e.target===t){e.preventDefault();e.stopPropagation();covClose()}return}
  e.preventDefault();e.stopPropagation();
  if(t.dataset.cov!=null){covAsk(t.dataset.cov);return}
  const st=COV.st;if(!st)return;const a=covFind(st.key);if(!a){covClose(true);return}
  const base={by:covMeId(),at:new Date().toISOString()};
  if(t.dataset.covclose){covClose();return}
  if(t.dataset.covback){st.step=1;st.sure='';covDraw();return}
  if(t.dataset.covg!=null){st.g=t.dataset.covg;st.step=2;st.sure='';covDraw();return}
  if(t.dataset.covu){COV.st=null;closeDim();covSave(a,{u:1,...base});return}
  if(t.dataset.covn!=null){const v=t.dataset.covn,g=st.g;
    if(v==='__own'){COV.st=null;closeDim();return covSave(a,{g,...base})}
    if(v==='__open'){COV.st=null;closeDim();return covSave(a,{g,o:1,...base})}
    if(v==='__store'){COV.st=null;closeDim();return covSave(a,{g,s:1,...base})}
    /* check again now: someone may have changed that row while this was open */
    const x=covCands(a,g).find(c=>c.n===v);if(!x){toast(v+' changed while this was open. Pick again.');return covDraw()}
    if(x.by&&st.sure!==v){st.sure=v;return covDraw()}
    COV.st=null;closeDim();covSave(a,{g,n:v,...base})}},true);   /* moving it: the newer answer wins, the older one shows as moved (one save) */
/* opens by itself once a worked code has SAVED on Attendance (not on a closed day: that goes to approval first) */
function covWatch(id){const t0=Date.now();const iv=setInterval(()=>{const a=covFind(id);
  if(!a||Date.now()-t0>10*60000||COV.asked.has(id)||covOf(a)){clearInterval(iv);return}
  if(a._busy||!a._o||a._o.code!==a.code)return;          /* not saved yet */
  if(!raWorked(a.code)){clearInterval(iv);return}
  if(document.querySelector('.dim')||view.tab!=='att')return;   /* another pop-up is open, or they left the page: wait */
  clearInterval(iv);if(covSheetOther(a.name,a.date))covAsk(id,true)},400)}
(function(){const _s=saveAtt;saveAtt=function(key){const r=_s.apply(this,arguments);try{const a=typeof key==='object'?key:attBy(String(key));const id=a&&covId(a);
  if(a&&view.tab==='att'&&raWorked(a.code)&&!covOf(a)&&!COV.asked.has(id)&&!attLocked(a.date)&&covSheetOther(a.name,a.date))covWatch(id)}catch(e){}return r}})();
/* to-do: open questions go to whoever keyed the code; resource sheet mismatches to whoever answered. No time limit. */
function covTodo(){const A=isAdmin(),id=covMeId(),un=[],ds=[],off=[];
  const rp=[];S.att.forEach(a=>{const r0=covRaw(a);if(r0&&r0.rp&&(A||r0.by===id))rp.push(a);if(!(a.code&&!raWorked(a.code)&&r0&&r0.n&&!r0.u&&(A||(a.by||r0.by)===id)))return;
    const w=covWin().get(a.date+'|'+r0.n);if(w&&w.name===a.name)off.push({a,r0})});   /* test 158: coded out but still on a route; test 159: only if they're still the one holding it */
  S.att.forEach(a=>{const c=covOf(a);if(!c||!raWorked(a.code))return;
    if(c.u){if(A||(a.by||c.by)===id)un.push(a)}
    else if(c.g&&(A||c.by===id)){const sg=covSheetGroup(a.name,a.date);if(sg&&sg!==c.g)ds.push({a,sg,c})}});
  un.sort((x,y)=>pd(x.date)-pd(y.date));const L=[];
  if(un.length)L.push({k:'cov',t:'Who did they cover?',n:un.length,bad:un.some(a=>covClosed(a.date)),go:['tab','att','Open Attendance'],
    note:'Picked "Not sure yet" (or closed the question) when coding. Counts follow the resource sheet until it\'s answered.',
    items:un.map(a=>({b:a.name,m:`${a.date} · ${a.code} · ${covOf(a).moved?covOf(a).was+'\'s route was moved to '+covOf(a).moved:'not sure yet'}${covClosed(a.date)?' · the day is closed':''}${A&&(a.by||covOf(a).by)!==id?' · keyed by '+whoName(a.by||covOf(a).by):''}`,go:['cov',covId(a)]}))});
  if(ds.length)L.push({k:'covsheet',t:'Resource sheet doesn\'t match a cover',n:ds.length,bad:false,go:['tab','att','Open Attendance'],
    note:'The counts already follow what they ran. Update the resource sheet so the two match; this clears by itself when they do.',
    items:ds.map(x=>({b:x.a.name,m:`${x.a.date} · sheet has them on ${x.sg}, they ran ${x.c.g}${x.c.n?' ('+x.c.n+'\'s route)':''}`,go:['cov',covId(x.a)]}))});
  if(off.length)L.push({k:'covoff',t:'Coded out but still covering a route',n:off.length,bad:off.some(x=>covClosed(x.a.date)),go:['tab','att','Open Attendance'],
    note:'Routing still shows them on that route. Fix the code, or change the cover and fix Routing. The hub doesn\'t move the route by itself.',
    items:off.map(x=>({b:x.a.name,m:`${x.a.date} · coded ${x.a.code} · still has ${x.r0.n}'s route${A&&(x.a.by||x.r0.by)!==id?' · keyed by '+whoName(x.a.by||x.r0.by):''}`,go:['tab','att','Open Attendance']}))});
  if(rp.length)L.push({k:'covrp',t:'Routing not updated for a cover change',n:rp.length,bad:rp.some(a=>covClosed(a.date)),go:['tab','att','Open Attendance'],
    note:'Attendance has the cover, but Routing doesn\'t match yet. It goes through by itself when it can; if it doesn\'t, fix Routing or tap to try again.',
    items:rp.map(a=>({b:a.name,m:`${a.date} · ${covLine(a)}${covCanSync(a.date)?' · Routing didn\'t take it (save failed, route not in the file, or someone else on it). Check the load board, then tap to try again':' · route file not loaded'}`,go:['covrp',covId(a)]}))});
  return L}
(function(){if(typeof TV_AREA!=='undefined'){TV_AREA.cov='att';TV_AREA.covsheet='att';TV_AREA.covoff='att';TV_AREA.covrp='att'}
  const _t=tdSections;tdSections=function(){const L=_t.apply(this,arguments);try{covTodo().forEach(x=>L.push(x))}catch(e){}return L};
  const _g=tdGo;tdGo=function(g){if(g&&g[0]==='covrp'){covFixRouting(g[1]);return}if(g&&g[0]==='cov'){const a=covFind(g[1]);if(!a){toast('That attendance row is gone.');return}closeDim();view.tab='att';view.date=a.date;render();setTimeout(()=>covAsk(g[1]),150);return}return _g.apply(this,arguments)}})();
