/* ===== Data gaps closed (Dave 12/27/2026, after the data map) =====
   G1  Home (Dave and Erik): managers and clerks out today, and who covers their lines.
   G2  Driver Lookup (Dave and Erik): the driver's Comdata fuel flags and recent purchases.
   G3  To-do: yesterday's missed DVIRs (Samsara report) for the driver's manager. Clears when a Driver Issue for that
       DVIR is logged (coaching, note only or excused).
   +   To-do: ProHub positions short of the daily slots (Settings › Rules), so hiring sees it. */

/* ---------- G1: staff out today on Home ---------- */
function gpStaffToday(){if(!isAdmin()||typeof ST==='undefined')return '';
  if(!ST.loaded){if(!ST.busy&&!ST.err&&typeof stLoad==='function')setTimeout(()=>stLoad().then(()=>{if(view.tab==='home')render()}),0);return '<section class="hm-card"><p class="sub" style="margin:0">Loading Staff Attendance…</p></section>'}
  const t=todayStr();if(typeof hmOffDay==='function'&&hmOffDay('FDC'))return '';
  const ppl=(ST.staff||[]).filter(p=>p.status!=='Gone'),out=[],off=[],nc=[];
  ppl.forEach(p=>{const a=stRow(p.name,t)||{},lv=typeof stfOnLeave==='function'&&stfOnLeave(p.name,t);
    const cover=()=>typeof cocPath==='function'?(cocPath(p.name).slice(1).find(n=>!tvOff(n))||''):'';
    if(a.code&&TV_OFF.includes(a.code))out.push({p,why:a.code,cv:cover()});
    else if(lv)out.push({p,why:'On leave',cv:cover()});
    else if(!a.code&&stOffDay(p,t))off.push(p);
    else if(!a.code&&!(typeof stNotStarted==='function'&&stNotStarted(p,t)))nc.push(p)});
  const f=n=>esc(String(n).split(' ')[0]);
  const body=out.length?`<ul style="margin:0;padding-left:18px">${out.map(o=>`<li><b>${esc(o.p.name)}</b> · ${esc(o.why)}${o.cv?` · ${f(o.cv)} covering their lines`:''}</li>`).join('')}</ul>`:nc.length?'<p class="sub" style="margin:0">Nobody coded out so far.</p>':'<p class="hm-ok" style="margin:0"><b>All managers and clerks are in today.</b></p>';
  return `<section class="hm-card"><div class="hm-h"><h2>Managers and clerks today</h2><span class="sub">from Staff Attendance</span></div>${body}
    ${off.length?`<p class="sub" style="margin:6px 0 0">Day off: ${off.map(p=>esc(p.name)).join(', ')}</p>`:''}
    ${nc.length?`<p class="sub" style="margin:6px 0 0">Not coded yet: ${nc.map(p=>esc(p.name)).join(', ')} · <button type="button" class="lnk" data-gp="staff">Open Staff Attendance</button></p>`:''}</section>`}
{const _a=typeof hmAdmin==='function'?hmAdmin:null;if(_a)hmAdmin=function(){const h=_a.apply(this,arguments);let s='';try{s=gpStaffToday()}catch(e){console.warn('staff today',e)}
  if(!s)return h;const i=h.lastIndexOf('</div>');return i>0?h.slice(0,i)+s+h.slice(i):h+s}}

/* ---------- G2: fuel on Driver Lookup ---------- */
function gpFuel(name){if(!isAdmin()||typeof FUEL==='undefined'||typeof fuOn!=='function'||!fuOn())return '';
  if(!FUEL.rows){if(!FUEL.busy)fuLoad().then(()=>{if(view.tab==='lookup')render()});return `<section class="card blk"><h3>Fuel (Comdata)</h3><p class="sub" style="margin:0">Loading…</p></section>`}
  const p=person(name)||{},mine=FUEL.rows.filter(r=>{const w=fuWho(r.card4,r.card_name);if(w.staff)return false;if(w.byN.some(q=>q.name===name))return true;
    /* by last 4 only when the name on the card isn't someone else: two cards can share a last 4 (Dave 12/28) */
    return w.by4.some(q=>q.name===name)&&!w.byN.some(q=>q.name!==name)});
  const tx={};mine.forEach(r=>{const k=[r.card4,r.d,r.t,r.tx_no].join('|');const x=tx[k]=tx[k]||{d:r.d,t:r.t,card4:r.card4,where:[r.merchant,r.city,r.st].filter(Boolean).join(', '),gal:0,net:0,prod:new Set()};x.net+=+r.net||0;if(fuIsFuel(r.product)){x.gal+=+r.qty||0;x.prod.add(r.product)}});
  const T=Object.values(tx).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:String(b.t).localeCompare(String(a.t)));
  const fl=fuFlags().filter(f=>f.who===name),cd=fuCards().filter(c=>c.who===name||(c.fix&&(c.fix.to===name||c.fix.from===name)));
  const cards=[...new Set(mine.map(r=>r.card4))];
  return `<section class="card blk"><h3>Fuel (Comdata)</h3>
    <p class="sub" style="margin:0 0 6px">Card on People: <b>${esc(p.fuel||'none')}</b>${cards.length?` · used in Comdata: ${cards.map(esc).join(', ')}`:' · no purchases on file'}</p>
    ${cd.length||fl.length?`<ul style="margin:0 0 8px;padding-left:18px">${[...cd.map(c=>`<li style="color:var(--red)"><b>${esc(c.b)}</b> · ${esc(c.m)}</li>`),...fl.map(f=>`<li${/unl|term|off/.test(f.type)?' style="color:var(--red)"':''}><b>${esc(f.b)}</b> · ${esc(f.m)}</li>`)].join('')}</ul><p class="sub" style="margin:0 0 8px">Review or clear these on <button type="button" class="lnk" data-gp="fuel">Settings › Checks › Fuel</button>.</p>`:'<p class="hm-ok" style="margin:0 0 8px">Nothing flagged.</p>'}
    ${T.length?`<div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Time</th><th>Where</th><th>Gallons</th><th>Fuel</th><th>Amount</th></tr></thead><tbody>${T.slice(0,10).map(x=>`<tr><td>${esc(fuMdy(x.d))}</td><td>${esc(String(x.t).replace(/^(\d{1,2}:\d\d):\d\d/,'$1'))}</td><td>${esc(x.where)}</td><td>${x.gal?x.gal.toFixed(1):''}</td><td>${esc([...x.prod].join(', '))}</td><td>$${x.net.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>${T.length>10?`<p class="sub" style="margin:4px 0 0">Last 10 of ${T.length}.</p>`:''}`:''}</section>`}
{const _l=rLookup;rLookup=function(){const h=_l.apply(this,arguments);let s='';try{if(view.who&&person(view.who))s=gpFuel(view.who)}catch(e){console.warn('lookup fuel',e)}return h+s}}

/* ---------- G3: missed DVIRs on the to-do ---------- */
const GP_DV_FROM='12/26/2026';   /* counts from the first report after this went in, so old misses don't flood the list */
/* 12/30 audit (Dave: close the loopholes): a missed DVIR clears only when a Driver Issue for THAT DVIR (same day, truck, and pre- or post-trip)
   says what was said or done. One "post-trip" issue was clearing the pre-trip miss too, and issues logged with no note at all were clearing the line.
   It also stays until it's handled: it used to drop off after 14 days whether anyone talked to the driver or not. */
const GP_DV_NOTE=i=>{const t=String(i.note||'').replace(/\s+/g,' ').trim();return t.length>=15&&/[a-z]{3,}\s+[a-z]{2,}/i.test(t)};
function gpDvirMatch(n,d,veh,type){const ty=/post/i.test(type||'')?/post-?trip/i:/pre/i.test(type||'')?/pre-?trip/i:null;
  return (S.issues||[]).filter(i=>i.name===n&&/dvir|pre-?trip|post-?trip/i.test(i.what+' '+(i.reason||''))&&String(i.what).includes(d)&&(!veh||String(i.what).includes(veh)||!/truck/i.test(i.what))&&(!ty||ty.test(i.what)||!/(pre|post)-?trip/i.test(i.what)))}
function gpDvirOpen(){if(typeof DM==='undefined'||!DM.dvir)return [];const from=pd(GP_DV_FROM);
  const seen={},out=[];DM.dvir.forEach(r=>{const d=pd(r.date);if(!d||d<from||!r.driver||/none missed/i.test(r.driver))return;
    const n=typeof dmWho==='function'?dmWho(r.driver,''):'';const p=n&&person(n);if(!p||p.status==='Terminated')return;
    const k=n+'|'+r.date+'|'+r.veh+'|'+r.type;if(seen[k])return;seen[k]=1;const m=gpDvirMatch(n,r.date,r.veh,r.type);if(m.some(GP_DV_NOTE))return;
    out.push({n,date:r.date,veh:r.veh,type:r.type||'DVIR',nonote:m.length?m[0]:null})});
  return out}
{const _td=tdSections;tdSections=function(){const L=_td.apply(this,arguments);try{
  if(typeof DM!=='undefined'&&!DM.dvir&&!DM.gpBusy&&typeof dmLoad==='function'){DM.gpBusy=1;dmLoad().finally(()=>{DM.gpBusy=0;if(typeof tdRedraw==='function')tdRedraw()})}
  const A=isAdmin(),mine=n=>A||(typeof mgIsMine==='function'&&mgIsMine(n));
  const items=gpDvirOpen().filter(o=>mine(o.n)).map(o=>({b:o.n,m:o.nonote?`Missed ${String(o.type).toLowerCase()} DVIR on ${o.date}${o.veh?', truck '+o.veh:''}: logged${o.nonote.mgr?' by '+o.nonote.mgr:''} with no note. Add what was said to the driver on the issue.`:`Missed ${String(o.type).toLowerCase()} DVIR on ${o.date}${o.veh?', truck '+o.veh:''} (Samsara). Talk to them, then log it with a note.`,go:o.nonote?['who',o.n]:['dvirlog',[o.n,o.date,o.veh,o.type].join('\u0001')],...(o.nonote?{id:[o.n,o.date,o.veh,o.type].join('|')}:{})}));   /* 12/30: a logged-with-no-note miss gets its own id, so two of them for one driver are two to-do items (they shared one, so Dismiss kept bringing the next one back) */
  if(items.length)L.push({k:'dvirmiss',t:'Missed DVIRs',n:items.length,go:['tab','issues','Open Driver Issues'],note:'From the Samsara DVIR report. Each clears when a Driver Issue for that DVIR (same day, truck, pre- or post-trip) is logged with a note saying what was said or why it\'s excused.',items});
  /* ProHub (and any group with slots) short of the daily positions: a hiring line */
  const SL=typeof hmSlots==='function'?hmSlots():{},me_=typeof stfMe==='function'&&stfMe();
  Object.entries(SL).forEach(([g,slots])=>{if(!(A||(me_&&(me_.groups||[]).includes(g))))return;
    const ppl=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&p.group===g),inc=typeof incOpen==='function'?incOpen().filter(x=>x.group===g&&x.status!=='Removed'&&!(typeof incOnPeople==='function'&&incOnPeople(x))):[];
    const it=[];Object.entries(slots).forEach(([pos,want])=>{want=+want||0;const have=ppl.filter(p=>p.position===pos).length,coming=inc.filter(x=>x.pos===pos||(typeof POSLABEL!=='undefined'&&POSLABEL[x.pos]===pos)).length;
      if(have<want)it.push({id:g+': '+pos+' short',b:`${g}: ${want-have} ${pos} short`,m:`${want} a day in Settings, ${have} on People${coming?`, ${coming} coming (Incoming)`:', none coming'}. Hire for it or change the slots in Settings › Rules.`,go:['pstat','incoming','Open Incoming hires'],bad:!coming})});
    if(it.length)L.push({k:'pslots',t:g+' positions to hire',n:it.length,go:['pstat','incoming','Open Incoming hires'],grp:g,note:'Clears when People has enough for the daily slots.',items:it})})
  }catch(e){console.warn('gaps todo',e)}return L}}
if(typeof TV_BTN!=='undefined'){TV_BTN.dvirmiss='Log it';TV_BTN.pslots='Open'}if(typeof TV_AREA!=='undefined'){TV_AREA.dvirmiss='att';TV_AREA.pslots='hire'}
{const _g=tdGo;tdGo=function(g){if(g&&g[0]==='dvirlog'){const [n,d,veh,type]=String(g[1]).split('\u0001');closeDim();
  openDim(issueForm({name:n,date:d,type:'Driver issue',what:`Missed ${String(type||'').toLowerCase()} DVIR ${d}${veh?', truck '+veh:''} (Samsara)`}));
  setTimeout(()=>{const r=document.querySelector('[data-if="reason"]');if(r&&[...r.options].some(o=>o.value==='pretrip')){r.value='pretrip';r.dispatchEvent(new Event('change',{bubbles:true}))}},50);return}return _g.apply(this,arguments)}}

/* links */
document.addEventListener('click',e=>{const b=e.target.closest('[data-gp]');if(!b)return;e.preventDefault();const a=b.dataset.gp;
  if(a==='staff'){view.tab='staff';render();scrollTo(0,0)}else if(a==='fuel'){view.tab='settings';view.sg='chk';render();setTimeout(()=>{const x=document.getElementById('sFuel');if(x)x.scrollIntoView()},300)}});
