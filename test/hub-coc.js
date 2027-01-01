/* ===== Chain of command (Dave 12/26/2026, from the chain of command mockup) =====
   Each Staff record says who the person reports to (staff.reports_to) and their other jobs (staff.jobs).
   - Everyone in a group sees its to-do lines (unchanged: the groups on their Staff card).
   - One owner per group (Settings "Group owners", picked on the Chain of command page): the line is always on their list.
     They keep it or assign it to someone; an assigned line stays on the owner's list too.
   - 24 hours, then up one: whoever has a line gets one day, then it goes to the person they report to, and so on up to Dave.
   - Off today (Staff Attendance): the person above covers.
   - "Copy Dave and Erik" switch (Settings "Copy Dave and Erik"): on = they see every line from the start (as before);
     off = their to-do shows only what reached them, with a button to see everything.
   - Mark Gone leaves an Open seat (a staff record with status "Open") so the chart keeps the spot; its items go to the person above. */
const COC={busy:false,msg:''};
const cocLo=s=>String(s||'').trim().toLowerCase();
/* everyone on the chart: active people and open seats */
function cocRows(){return (STF.rows||[]).filter(r=>r.status!=='Gone')}
const cocSeat=r=>!!r&&r.status==='Open';
function cocById(){const m={};cocRows().forEach(r=>m[r.id]=r);return m}
function cocBoss(r,M){M=M||cocById();return r&&r.boss&&M[r.boss]&&M[r.boss]!==r?M[r.boss]:null}
/* the next real person above (open seats are skipped) */
function cocUp(r,M){M=M||cocById();let b=cocBoss(r,M),g=0;while(b&&cocSeat(b)&&g++<30)b=cocBoss(b,M);return b}
function cocDepth(r,M){M=M||cocById();let d=0,b=cocBoss(r,M),g=0;while(b&&g++<30){d++;b=cocBoss(b,M)}return d}
/* is the chain set up at all? (until someone has "Reports to", the to-do works exactly as before) */
function cocReady(){return !!(STF.rows&&!STF.fallback&&cocRows().some(r=>r.boss))}
function cocOwnersCfg(){try{return JSON.parse((S.cfg&&S.cfg['group owners'])||'{}')||{}}catch(e){return {}}}
function cocGroups(){return typeof stfGroupsAll==='function'?stfGroupsAll():['FDC','DFS','ProHub']}
/* the top person in a group, worked out from the chart (used when no owner is picked) */
function cocTopOf(g){const M=cocById(),L=cocRows().filter(r=>!r.full&&!cocSeat(r)&&(r.groups||[]).includes(g));
  return L.filter(r=>{let b=cocBoss(r,M),k=0;while(b&&k++<30){if(!b.full&&!cocSeat(b)&&(b.groups||[]).includes(g))return false;b=cocBoss(b,M)}return true})}
/* who owns a group's lines: the person picked, else the one top person; an open seat hands it to the person above */
function cocOwnerRec(g){const M=cocById(),id=cocOwnersCfg()[g];let r=id&&M[id];if(!r){const t=cocTopOf(g);r=t.length===1?t[0]:null}if(r&&cocSeat(r))r=cocUp(r,M);return r||null}
function cocOwner(g){const r=cocOwnerRec(g);return r?r.name:''}
const cocRecOf=n=>{const k=mgK(n);return cocRows().find(r=>!cocSeat(r)&&mgK(r.name)===k)||null};
/* path a line climbs: the person who has it, then who they report to, up to the top (open seats skipped) */
function cocPath(name){const M=cocById(),r=cocRecOf(name),out=[];if(!r)return name?[name]:[];let x=r,g=0;while(x&&g++<30){if(!cocSeat(x))out.push(x.name);x=cocBoss(x,M)}return out}
function cocCopy(){return String((S.cfg&&S.cfg['copy dave and erik'])||'yes').toLowerCase()!=='no'}

/* ---------- To-do: who has a line right now ---------- */
/* a grouped line (4+ drivers with the same one thing) goes by the group most of them are in */
const cocGrpOf=l=>{if(l.kind==='p')return l.p.group;if(l.kind==='s'){const n={};l.es.forEach(e=>{const p=typeof person==='function'&&person(e.i.b);if(p&&p.group)n[p.group]=(n[p.group]||0)+1});const top=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];if(top)return top;const v=typeof whoName==='function'&&cocRecOf(whoName(me)||'');return (v&&!v.full&&(v.groups||[])[0])||(l.x&&l.x.grp)||'FDC'}if(l.kind!=='b')return '';const n={};l.ps.forEach(p=>n[p.group]=(n[p.group]||0)+1);return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||''};
/* days a holder had it, not counting days they were off */
function cocDays(from,who){if(!from)return 0;const d=tvDay0(from),end=tvDay0(Date.now());let n=0,g=0;while(d<end&&g++<400){d.setDate(d.getDate()+1);if(who&&typeof tvOff==='function'&&tvOff(who,fd(d)))continue;n++}return n}
/* everything the to-do needs about one line: owner, who it's assigned to, who has it now, and the path */
/* the office/equipment lines the owner would see on their own list (lines only you and Erik see stay off the chain) */
function cocSeesK(rec){if(!rec||!(rec.emails||[]).length||typeof tvAs!=='function'||typeof tdSections!=='function')return new Set();const k=rec.id,C=cocSeesK.c=cocSeesK.c||{};
  if(C[k]&&Date.now()-C[k].at<60000)return C[k].s;let s=new Set();if(!cocSeesK.busy){cocSeesK.busy=1;try{s=new Set(tvAs(rec.emails[0],()=>tdSections()).map(x=>x.k))}catch(e){}finally{cocSeesK.busy=0}}C[k]={at:Date.now(),s};return s}
function cocLine(l){if(!cocReady()||!['p','b','s'].includes(l.kind))return null;   /* 12/27 Dave: every line uses the 24-hour climb */
  if(l.kind==='s'){const o=cocOwnerRec(cocGrpOf(l));if(!(o&&mgK(o.name)===mgK(whoName(me)||''))&&!cocSeesK(o).has(l.x.k))return null}const g=cocGrpOf(l),owner=cocOwner(g);if(!owner)return null;
  const rs=l.es.map(e=>tvRow(e.key)).filter(Boolean),a=rs.filter(r=>r.assigned_to).sort((x,y)=>String(y.assigned_at).localeCompare(String(x.assigned_at)))[0];
  const start=a&&cocRecOf(a.assigned_to)?a.assigned_to:owner,from=a&&cocRecOf(a.assigned_to)?a.assigned_at:(rs.map(r=>r.first_seen).filter(Boolean).sort()[0]||'');
  const path=cocPath(start),days=cocDays(from,start);let i=Math.min(days,Math.max(0,path.length-1)),cover='';
  while(i<path.length-1&&typeof tvOff==='function'&&tvOff(path[i])){cover=cover||path[i];i++}
  return {g,owner,asg:a&&cocRecOf(a.assigned_to)?{to:a.assigned_to,by:a.assigned_by||'',at:a.assigned_at}:null,start,path,days,i,holder:path[i]||start,cover}}
const cocFirst=n=>String(n||'').split(' ')[0];
function cocTags(l){const c=l.coc;if(!c)return null;const t=[],mk=mgK(whoName(TV.as||me)||'');
  if(c.asg)t.push(`<span class="tvtag">${mgK(c.asg.to)===mk?'Assigned to you':'Assigned to '+esc(cocFirst(c.asg.to))}${c.asg.by&&mgK(c.asg.by)!==mgK(c.asg.to)?' by '+esc(cocFirst(c.asg.by)):''}</span>`);
  else t.push(`<span class="tvtag">${mgK(c.owner)===mk?'You own this':'Owner: '+esc(cocFirst(c.owner))}</span>`);
  if(c.cover)t.push(`<span class="tvtag w">${esc(cocFirst(c.cover))} off today · ${esc(cocFirst(c.holder))} covering</span>`);
  else if(c.i>0)t.push(`<span class="tvtag ${c.i>=c.path.length-1?'r':'w'}">Up to ${mgK(c.holder)===mk?'you':esc(cocFirst(c.holder))}: sat ${c.days} day${c.days===1?'':'s'} with ${esc(cocFirst(c.start))}</span>`);
  return t.join('')}
/* can I assign this line? the owner, anyone above the owner, Dave and Erik */
function cocCanAssign(l){const c=l.coc;if(!c||TV.as)return false;if(isAdmin())return true;const mk=mgK(whoName(me)||'');return cocPath(c.owner).some(n=>mgK(n)===mk)}
/* who it can go to: anyone in that group or under the owner (not open seats, not people without a sign-in) */
function cocAssignees(l){const c=l.coc,M=cocById(),own=cocRecOf(c.owner);const under=r=>{let b=cocBoss(r,M),k=0;while(b&&k++<30){if(own&&b.id===own.id)return true;b=cocBoss(b,M)}return false};
  return cocRows().filter(r=>!cocSeat(r)&&!r.full&&(r.emails||[]).length&&((r.groups||[]).includes(c.g)||(r.role==='Clerk'&&under(r)))).map(r=>r.name).sort()}
function cocAssignForm(k){const l=typeof tvL==='function'?tvL(k):(TV.lines||[]).find(x=>x.key===k);if(!l||!l.coc)return;const c=l.coc,nm=l.kind==='p'?l.p.name:l.kind==='b'?l.ps.length+' '+l.x.t:l.x.t,L=cocAssignees(l);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>Assign: ${esc(nm)}</h2>
    <p class="sub">They get 24 hours, then it goes to the person they report to. It stays on ${esc(cocFirst(c.owner))}'s list until it's done.</p>
    <label class="sub" for="cocTo">Give it to</label><select class="in" id="cocTo" style="width:100%"><option value="">${esc(cocFirst(c.owner))} keeps it</option>${L.filter(n=>mgK(n)!==mgK(c.owner)).map(n=>`<option ${c.asg&&mgK(c.asg.to)===mgK(n)?'selected':''}>${esc(n)}</option>`).join('')}</select>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn dark" data-coc="asgsave" data-k="${esc(k)}">Save</button></div></div></div>`)}
async function cocAssignSave(k){const l=typeof tvL==='function'?tvL(k):(TV.lines||[]).find(x=>x.key===k);if(!l)return;const to=(document.getElementById('cocTo')||{}).value||'',who=whoName(me)||me,now=new Date().toISOString();
  try{await tvsLoad(true);const miss=l.es.filter(e=>!tvRow(e.key));if(miss.length){toast('Not saved: that line is still being set up. Try again in a minute.');return}
    for(const e of l.es)await tvsSave(e.key,to?{assigned_to:to,assigned_by:who,assigned_at:now}:{assigned_to:null,assigned_by:null,assigned_at:null});
    closeDim();toast(to?'Assigned to '+to+'. They have 24 hours.':'Back with '+(l.coc?l.coc.owner:'the owner'));openDimTd()}catch(er){toast('Not saved: '+er.message)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-coc]');if(!b||b.tagName==='INPUT')return;e.preventDefault();e.stopPropagation();const a=b.dataset.coc;
  if(a==='asg')cocAssignForm(b.dataset.k);else if(a==='asgsave')cocAssignSave(b.dataset.k);
  else if(a==='all'){TV.cocAll=!TV.cocAll;tdRedraw(true)}else if(a==='card'){STF.sel=b.dataset.id;STF.ed=null;STF.msg='';render()}
  else if(a==='add'){STF.sel='__new';STF.ed=null;STF.preBoss=b.dataset.boss||'';STF.msg='';render()}},true);

/* Sitting too long (24 hours): a line counts against whoever had it first (the assignee if assigned, else the owner). Saved the same way for the Monday email. */
function cocSitting(all){const by={};cocRows().filter(r=>!cocSeat(r)&&!r.full&&r.role==='Manager').forEach(r=>by[r.name]={n:0,old:null});
  all.filter(l=>l.coc&&!l.later&&l.due!=='later').forEach(l=>{const c=l.coc,nm=l.kind==='p'?l.p.name:l.kind==='b'?l.ps.length+' '+l.x.t:l.x.t,b=by[c.start]=by[c.start]||{n:0,old:null};if(c.days>=1){b.n++;if(!b.old||c.days>b.old.age)b.old={nm,age:c.days}}});
  const names=Object.keys(by).sort((a,b)=>by[b].n-by[a].n||a.localeCompare(b));tvSitSave(by);if(!names.length)return '';
  return `<div class="tvgrp"><h3>Sitting too long</h3><span>Whoever has a line gets 24 hours, then it goes to the person they report to. Counts against the person who had it first: the one it was assigned to, or the owner. Days they were off don't count.</span></div><div class="tvareas">${names.map(o=>{const b=by[o],off=typeof tvOff==='function'&&tvOff(o),up=off?(cocPath(o).slice(1).find(n=>!tvOff(n))||''):'';
    return `<div class="tvarea" style="cursor:default"><span class="n">${esc(o)}${off?' · off today':''}</span><span class="tot" style="${b.n?'color:var(--red)':''}">${b.n}</span><span class="m">${b.n?`past 24 hours · oldest: ${esc(b.old.nm)}, ${b.old.age} day${b.old.age===1?'':'s'}`:'All on time'}${up?' · '+esc(cocFirst(up))+' covering':''}</span></div>`}).join('')}</div>`}
async function cocSetCopy(on){try{await setCfg('Copy Dave and Erik',on?'yes':'no');S.cfg['copy dave and erik']=on?'yes':'no';if(typeof logAdd==='function')logAdd([['Settings','Chain of command','Copy Dave and Erik',on?'no':'yes',on?'yes':'no']]);toast(on?'You and Erik see every line from the start.':'You and Erik see only what reaches you.');render()}catch(e){toast('Not saved: '+e.message)}}

/* ---------- Settings › Chain of command ---------- */
function cocCard(){if(!STF.rows&&!STF.tried){STF.tried=1;stfLoad(true).then(()=>{if(view.tab==='settings')render()});return '<div class="card spad"><h2 class="sh">Chain of command</h2><p class="sub">Loading staff…</p></div>'}
  if(!STF.rows||STF.fallback)return '<div class="card spad"><h2 class="sh">Chain of command</h2><p class="sub" style="color:var(--red)">Couldn\'t load the Staff records from the database. Refresh and try again.</p></div>';
  const M=cocById(),R=cocRows(),G=cocGroups(),O=cocOwnersCfg();
  /* tree layout: each person's width is the width of everyone under them */
  const CW=138,CH=128,GX=6,ROW=CH+50,GUT=84,kids=id=>R.filter(r=>{const b=cocBoss(r,M);return id?b&&b.id===id:!b}).sort((a,b)=>(cocSeat(a)-cocSeat(b))||(a.full===b.full?0:a.full?-1:1)||a.name.localeCompare(b.name));
  const W={},seen=new Set(),wid=x=>{if(seen.has(x.id))return W[x.id]=CW;seen.add(x.id);const k=kids(x.id);return W[x.id]=k.length?Math.max(CW,k.reduce((t,c)=>t+wid(c),0)+GX*(k.length-1)):CW};
  const roots=kids(''),total=roots.reduce((t,r)=>t+wid(r),0)+GX*Math.max(0,roots.length-1);const nodes=[],lines=[];let maxD=0;const placed=new Set();
  const chips=x=>{if(cocSeat(x)){const u=cocUp(x,M);return `<span class="cocchip">Items go to ${esc(u?cocFirst(u.name):'Dave')}</span>`}
    if(x.full)return '<span class="cocchip">All of 640</span>';
    return [...(x.groups||[]).map(g=>{const o=cocOwnerRec(g);return o&&o.id===x.id?`<span class="cocchip own">Owns ${esc(g)}</span>`:`<span class="cocchip">${esc(g)}</span>`}),...(x.jobs||[]).map(j=>`<span class="cocchip">${esc(j)}</span>`)].join('')};
  const place=(x,left,d)=>{if(placed.has(x.id))return;placed.add(x.id);maxD=Math.max(maxD,d);const cx=left+W[x.id]/2,y=d*ROW+10;
    nodes.push(`<button type="button" class="coccard${cocSeat(x)?' seat':''}${d===0?' top':''}" data-coc="card" data-id="${esc(x.id)}" style="left:${GUT+cx-CW/2}px;top:${y}px;width:${CW}px;height:${CH}px"><b>${esc(cocSeat(x)?'Open seat':x.name)}</b><span class="t">${esc(x.title||x.role||'')}</span><span class="cs">${chips(x)}</span>${!cocSeat(x)&&!(x.emails||[]).length?'<span class="t" style="color:var(--red)">No sign-in</span>':''}</button>`);
    const k=kids(x.id).filter(c=>!placed.has(c.id));if(!k.length)return;const mid=y+CH+24;lines.push([GUT+cx-1,y+CH,2,24]);
    let l=left+(W[x.id]-(k.reduce((t,c)=>t+W[c.id],0)+GX*(k.length-1)))/2;const xs=[];k.forEach(c=>{xs.push(l+W[c.id]/2);place(c,l,d+1);l+=W[c.id]+GX});
    if(k.length>1)lines.push([GUT+xs[0],mid,xs[xs.length-1]-xs[0]+2,2]);xs.forEach(c=>lines.push([GUT+c-1,mid,2,(d+1)*ROW+10-mid]))};
  let lx=0;roots.forEach(r=>{place(r,lx,0);lx+=W[r.id]+GX});
  const bands=[];for(let d=0;d<=maxD;d++){const up=R.filter(r=>!cocSeat(r)&&cocDepth(r,M)===d-1).sort((a,b)=>kids(b.id).length-kids(a.id).length);const boss=up.find(r=>!r.full)||up[0];
    bands.push(`<div class="cocband" style="top:${d*ROW+2}px;height:${CH+16}px"></div><div class="coctier" style="top:${d*ROW+16}px"><b>Tier ${d+1}</b><button type="button" class="btn ghost sm" data-coc="add" data-boss="${esc(boss?boss.id:'')}" title="Add a person on this tier">+ Add</button></div>`)}
  const W2=GUT+total+8,H2=maxD*ROW+CH+24;
  /* things to fix */
  const fix=[];const tops=roots.filter(r=>!cocSeat(r));if(tops.length>1)fix.push(`${tops.length} people don't report to anyone: ${tops.filter(r=>!/director/i.test(r.title||'')).map(r=>esc(r.name)).join(', ')}. Open their card and pick who they report to.`);
  G.forEach(g=>{const id=O[g],o=id&&M[id];if(!o){const t=cocTopOf(g);if(t.length>1)fix.push(`${esc(g)} has ${t.length} people at the top (${t.map(r=>esc(cocFirst(r.name))).join(', ')}). Pick its owner below.`);else if(!t.length)fix.push(`Nobody owns ${esc(g)} yet. Pick its owner below.`)}});
  R.filter(cocSeat).forEach(s=>fix.push(`Open seat: ${esc(s.title||'')} under ${esc((cocUp(s,M)||{}).name||'nobody')}. Its items go to them until it's filled.`));
  const people=R.filter(r=>!cocSeat(r)&&!r.full).sort((a,b)=>a.name.localeCompare(b.name));
  const own=G.map(g=>{const cur=O[g]&&M[O[g]]?O[g]:'',auto=cocTopOf(g);return `<label class="sub cocown">${esc(g)}<select class="in" data-cocown="${esc(g)}"><option value="">${auto.length===1?'Top of '+esc(g)+': '+esc(auto[0].name):'Pick the owner…'}</option>${R.filter(cocSeat).concat(people.filter(r=>r.role==='Manager')).map(r=>`<option value="${esc(r.id)}" ${cur===r.id?'selected':''}>${esc(cocSeat(r)?'Open seat ('+(r.title||'')+')':r.name)}</option>`).join('')}</select></label>`}).join('');
  return `<div class="card spad"><div class="axbar" style="margin:0;flex-wrap:wrap;gap:10px"><div style="flex:1 1 420px"><h2 class="sh" style="margin:0">Chain of command</h2><p class="sub" style="margin:4px 0 0">Built from each person's Staff card. Click anyone to open their card. Red chips show who owns each group's lines.</p></div>
    <label class="cocsw"><input type="checkbox" data-coc="copy" ${cocCopy()?'checked':''}> Copy Dave and Erik on every escalation from the start</label></div>
  <div class="cocrules"><div><b>Everyone in a group sees its lines.</b> FDC managers see FDC lines, DFS sees DFS.</div><div><b>The owner always has it.</b> They keep it or assign it, and it stays on their list until it's done.</div><div><b>24 hours, then up one.</b> Whoever has it gets a day, then it goes to the person they report to.</div><div><b>Off today?</b> The person above covers. Attendance can still be entered by anyone.</div></div>
  ${fix.length?`<div class="note" style="margin:10px 0 0;border-left:5px solid var(--gold)">${fix.map(x=>`<div>${x}</div>`).join('')}</div>`:''}
  <div class="cocwrap"><div class="coctree" style="width:${W2}px;height:${H2}px">${bands.join('')}${lines.map(([x,y,w,h])=>`<div class="cocln" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`).join('')}${nodes.join('')}</div></div>
  <h3 class="sh" style="font-size:15px;margin:14px 0 4px">Who owns each group</h3><p class="sub" style="margin:0 0 6px">The owner's name is on every line in that group. Usually the Operations Manager over it. If they're not in the group yet, saving adds it to their card so they see its lines.</p>
  <div class="cocowns">${own}</div>${COC.msg?`<p class="sub" style="margin:6px 0 0">${esc(COC.msg)}</p>`:''}
  <p class="sub" style="margin:10px 0 0">Moving one person moves everyone under them. Every change goes to History.</p></div>`}
document.addEventListener('change',async e=>{const s=e.target.closest('[data-cocown]');if(!s||COC.busy)return;const g=s.dataset.cocown,id=s.value,O={...cocOwnersCfg()},was=O[g]||'';if(id)O[g]=id;else delete O[g];
  COC.busy=true;try{await setCfg('Group owners',JSON.stringify(O));S.cfg['group owners']=JSON.stringify(O);const M=cocById(),r=id&&M[id];let add='';
    if(r&&!cocSeat(r)&&!r.full&&!(r.groups||[]).includes(g)&&!PREVIEW){const gs=[...(r.groups||[]),g];const {error}=await DBC.from('staff').update({groups:gs}).eq('id',r.id);if(error)throw error;add=' '+g+' was added to their card so they see its lines.';await stfLoad(true);if(typeof stfWriteDerived==='function')await stfWriteDerived()}
    if(typeof logAdd==='function')logAdd([['Settings','Group owners',g,(M[was]||{}).name||'',(r||{}).name||'(top of group)']]);COC.msg=g+(r?' owner: '+(cocSeat(r)?'open seat':r.name)+'.':' owner: whoever is at the top.')+add}
  catch(x){COC.msg='Not saved: '+(x.message||x);toast(COC.msg)}finally{COC.busy=false;render()}},true);
document.addEventListener('change',e=>{const c=e.target.closest('input[data-coc="copy"]');if(!c)return;e.stopPropagation();cocSetCopy(c.checked)},true);

/* the Settings tab */
{const i=SG_TABS.findIndex(x=>x[0]==='access');SG_TABS.splice(i+1,0,['coc','Chain of command','Who reports to whom, who owns each group, and how a line climbs when it sits 24 hours.'])}
{const _rs=rSettings;rSettings=function(){const h=_rs.apply(this,arguments);if(!isAdmin())return h;return h.replace('<div data-sgp="mgr">',`<div data-sgp="coc">${sgNow()==='coc'?cocCard():''}</div><div data-sgp="mgr">`)}}

/* open seats aren't people: they never sign in, aren't picked as a manager and aren't on Staff Attendance */
{const _a=stfActive;stfActive=function(){return _a().filter(r=>!cocSeat(r))}}
