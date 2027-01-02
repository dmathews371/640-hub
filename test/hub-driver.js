/* ===== Driver card, last-change pop-ups, People changes today, Back (Dave 12/23) =====
   - Click a driver's name (Attendance, Routing, to-do…): a card with their facts, last 2 weeks, routes, check-ins and write-ups,
     with Edit (the People form, in place) and Full profile (Driver Lookup).
   - A field changed in the last 30 days has a small dot; hover or tap it for what it was, who changed it and when.
   - Big changes (group, position, start time, status) say what they affect and need a one-line reason. No approvals.
   - Dave and Erik get "People changes today" on the to-do: each change with Looks right / Undo, and flags for changes that look wrong.
   - Back (top left) and the phone/browser back button step back through pages; an open pop-up closes first. */
const PCH={rows:null,at:0,busy:false,err:''};
/* database column -> [label, People form field, sheet column] */
const PCH_F={status:['Status','status','C'],grp:['Group','group','D'],position:['Position','position','E'],start_time:['Start time','start','F'],
  hire_date:['Hire date','hire','J'],cdl_expires:['CDL expires','cdl','N'],dot_expires:['DOT card expires','dot','O'],days_off:['Days off','daysOff','P'],phone:['Phone','phone','Q'],email:['Email','email','R']};
const PCH_BIG=['status','grp','position','start_time'];
const pchDb=()=>typeof DBC!=='undefined'&&typeof DB_LIVE!=='undefined'&&DB_LIVE;
const pchFmt=v=>v==null||v===''?'blank':/^\d{4}-\d{2}-\d{2}/.test(String(v))?usd(String(v).slice(0,10)):String(v);
const pchWho=e=>{const w=typeof whoName==='function'?whoName(e):'';return (w&&!String(w).includes('@')?w:String(e||'').split('@')[0])};
const pchWhen=t=>new Date(t).toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'});
async function pchLoad(force){if(!pchDb()||PCH.busy)return;if(!force&&PCH.rows&&Date.now()-PCH.at<120000)return;PCH.busy=true;
  try{const since=new Date(Date.now()-30*864e5).toISOString();
    const [{data:L,error:e1},{data:P,error:e2}]=await Promise.all([DBC.from('change_log').select('id,at,who,record_id,changes').eq('tbl','people').gte('at',since).order('at',{ascending:false}).limit(3000),DBC.from('people').select('id,name')]);
    if(e1||e2)throw new Error((e1||e2).message);const nm=new Map((P||[]).map(x=>[x.id,x.name]));
    PCH.rows=[];(L||[]).forEach(e=>{const name=nm.get(e.record_id);if(!name)return;Object.entries(e.changes||{}).forEach(([f,v])=>{if(!PCH_F[f]&&f!=='extra')return;
      if(f==='extra'){const r=v&&v.now&&v.now['Change reason'];if(r&&(!v.was||v.was['Change reason']!==r))PCH.rows.push({id:e.id,at:e.at,who:e.who,rid:e.record_id,name,f:'reason',now:r});return}
      PCH.rows.push({id:e.id,at:e.at,who:e.who,rid:e.record_id,name,f,was:v.was,now:v.now})})});
    PCH.at=Date.now();PCH.err=''}catch(e){PCH.err=e.message||String(e)}finally{PCH.busy=false}}
const pchLast=(name,f)=>(PCH.rows||[]).find(x=>x.name===name&&x.f===f)||null;
const pchReason=(name,id)=>{const r=(PCH.rows||[]).find(x=>x.name===name&&x.f==='reason'&&x.id===id);return r?r.now:''};
/* the dot + pop-up for one field */
function pchDot(name,f){const c=pchLast(name,f);if(!c)return '';const why=pchReason(name,c.id);
  return `<span class="pdot" tabindex="0" data-tip="${esc(`Was ${pchFmt(c.was)}, now ${pchFmt(c.now)}\nby ${pchWho(c.who)} · ${pchWhen(c.at)}${why?'\n"'+why+'"':''}`)}" aria-label="Changed recently"></span>`}

/* ---- driver card ---- */
function dcHtml(name){const p=person(name);if(!p)return '';const today=todayStr(),M=typeof mgrOf==='function'?(mgrOf(p.name).list||[]):[];
  const row=(lbl,v,f)=>`<div class="dcf"><span>${esc(lbl)}</span><b>${esc(v||'—')}${f?pchDot(p.name,f):''}</b></div>`;
  const att=S.att.filter(a=>a.name===p.name&&a.code).sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,14);
  const ci=(typeof CI!=='undefined'&&CI.rows||[]).filter(x=>x.name===p.name).sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,5);
  let rts='';try{const h=R&&R.hist&&R.hist[today];if(h&&h.routes){const L=h.routes.filter(r=>{const rp=byKey(r.key)||byName(r.name);return rp&&rp.name===p.name});rts=L.map(r=>shortRoute(r.truck)||r.id).join(', ')}}catch(e){}
  let cov='';try{if(typeof rcLoadMap==='function'&&R.date===today){const L=(rcLoadMap()[p.name]||[]).filter(x=>x.cover);cov=L.map(x=>x.label).join(', ')}}catch(e){}
  try{if(!cov&&typeof covOf==='function'){const a=S.att.find(y=>y.date===today&&y.name===p.name),c=a&&covOf(a);if(c&&!c.u&&(c.n||c.s||c.o))cov=covLine(a).replace(/^Covering /,'')}}catch(e){}   /* two-tap answer (test 156) */
  let st='';try{const s=stepState(p.name);st=s&&s.last?`${s.last.action} ${s.last.date}`:''}catch(e){}
  return `<div class="dim ctr" data-act="closeDim"><div class="modal dcard" data-stop role="dialog" aria-label="${esc(p.name)}">
    <div class="dchead"><div><h2>${esc(p.name)}</h2><p class="sub" style="margin:0">${esc([p.group,p.position,p.status].filter(Boolean).join(' · '))}</p></div><button class="btn ghost sm" data-act="closeDim" aria-label="Close">✕</button></div>
    <div class="dcgrid">${row('Group',p.group,'grp')}${row('Position',p.position,'position')}${row('Start time',p.start,'start_time')}${row('Status',p.status,'status')}
      ${row('Manager',M.join(', '))}${row('Days off',p.daysOff,'days_off')}${row('Hire date',p.hire,'hire_date')}${row('Phone',p.phone,'phone')}${row('CDL expires',p.cdl,'cdl_expires')}${row('DOT card expires',p.dot,'dot_expires')}</div>
    ${PCH.err?`<p class="sub">Change history can't load: ${esc(PCH.err)}</p>`:''}
    <h3 class="dch">Today</h3><p class="sub" style="margin:0">${rts?'Routed: '+esc(rts):'Not on today\'s route file'}${cov?' · Covering '+esc(cov):''}${st?' · Last write-up step: '+esc(st):''}</p>
    <h3 class="dch">Last 2 weeks</h3><div class="dcatt">${att.length?att.map(a=>`<span class="dcd ${typeof wkCls==='function'?wkCls(a):''}" title="${esc(a.date+': '+a.code+(a.note?' · '+a.note:''))}"><i>${esc(a.date.replace(/\/\d{4}$/,''))}</i>${esc(a.code==='No Call / No Show'?'NC/NS':a.code)}</span>`).join(''):'<span class="sub">Nothing coded yet</span>'}</div>
    ${ci.length?`<h3 class="dch">Check-ins</h3><p class="sub" style="margin:0">${ci.map(x=>esc(`${x.date.replace(/\/\d{4}$/,'')} ${x.time||''}${x.tractor?' · tractor '+x.tractor:''}${x.trailer?' · trailer '+x.trailer:''}`)).join('<br>')}</p>`:''}
    <div class="actions"><button class="btn ghost" data-dc="full" data-n="${esc(p.name)}">Full profile</button><button class="btn red" data-dc="edit" data-n="${esc(p.name)}">Edit</button></div></div></div>`}
function dcOpen(name){const p=person(name);if(!p){view.who=name;view.tab='lookup';render();return}openDim(dcHtml(p.name));if(pchDb())pchLoad().then(()=>{const m=document.querySelector('.dcard');if(m&&m.getAttribute('aria-label')===p.name){closeDim();openDim(dcHtml(p.name))}})}
/* names that went to Driver Lookup now open the card first (Full profile still goes there) */
document.addEventListener('click',e=>{const t=e.target.closest('[data-look],[data-dc]');if(!t)return;
  if(t.dataset.look!==undefined&&!e.target.closest('.dcard')){e.stopImmediatePropagation();e.preventDefault();dcOpen(t.dataset.look);return}
  if(t.dataset.dc==='full'){e.stopImmediatePropagation();closeDim();view.who=t.dataset.n;view.tab='lookup';render();window.scrollTo(0,0);return}
  if(t.dataset.dc==='edit'){e.stopImmediatePropagation();const p=person(t.dataset.n);closeDim();if(p)openDim(personForm(p));return}},true);
/* tap a dot on a phone: show its pop-up */
document.addEventListener('click',e=>{const d=e.target.closest('.pdot,.rtip');document.querySelectorAll('.pdot.open,.rtip.open').forEach(x=>{if(x!==d)x.classList.remove('open')});if(d){e.stopPropagation();d.classList.toggle('open')}},true);

/* ---- big changes: say what they affect, and ask why ---- */
function pchImpact(ex,p){const out=[];
  if(p.group!==ex.group)out.push(`Group ${ex.group} → ${p.group}: moves ${ex.name.split(' ')[0]} to ${p.group} attendance, routing, check-in and the ${p.group} managers' to-do`);
  if(p.position!==ex.position)out.push(`Position ${ex.position||'blank'} → ${p.position||'blank'}: changes how they're counted on Home and the plan${/relay/i.test(ex.position+p.position)?', and relay check-in rules':''}`);
  if(p.start!==ex.start)out.push(`Start time ${ex.start||'blank'} → ${p.start||'blank'}: changes when they show as late or not coded`);
  if(p.status!==ex.status)out.push(`Status ${ex.status} → ${p.status}: ${p.status==='Terminated'?'takes them off every list':p.status==='Active'?'puts them back on every list':'changes which lists they show on'}`);
  return out}
/* called by the People save before writing: true = go ahead */
function pchGate(ex,p){if(!ex)return true;const im=pchImpact(ex,p);if(!im.length)return true;const err=document.getElementById('pErr');let r=document.getElementById('pReason');
  if(!r){const box=document.createElement('div');box.className='pgate';box.innerHTML=`<b>Before you save:</b><ul>${im.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><label>Why the change? (one line, shows on the change history)<input class="in" id="pReason" maxlength="160" placeholder="Moved to relays 12/23"></label>`;
    err.parentNode.insertBefore(box,err);r=document.getElementById('pReason');setTimeout(()=>r.focus(),30);err.textContent='Add the reason, then save again.';return false}
  if(!r.value.trim()){err.textContent='Add the reason, then save again.';r.focus();return false}return true}
const pchReasonText=()=>{const r=document.getElementById('pReason');return r?r.value.trim():''};

/* ---- People changes today (Dave and Erik) ---- */
const pchOkSet=()=>{try{return new Set(JSON.parse((S.cfg&&S.cfg['people changes ok'])||'[]'))}catch(e){return new Set()}};
function pchToday(){if(!PCH.rows)return [];const t0=new Date();t0.setHours(0,0,0,0);const ok=pchOkSet();
  return PCH.rows.filter(x=>x.f!=='reason'&&new Date(x.at)>=t0&&!ok.has(x.id+'|'+x.f))}
function pchFlags(c){const out=[],wk=Date.now()-7*864e5,n=(PCH.rows||[]).filter(x=>x.name===c.name&&x.f===c.f&&new Date(x.at)>=wk).length,p=person(c.name);
  if(n>=2)out.push(`${PCH_F[c.f][0].toLowerCase()} changed ${n} times this week`);
  if(c.f==='position'&&p&&/relay/i.test(p.position||'')){try{const h=R.hist&&R.hist[todayStr()];if(h&&h.routes.some(r=>{const rp=byKey(r.key)||byName(r.name);return rp&&rp.name===p.name&&!/RELAY/i.test(r.truck||'')}))out.push('listed Relay but routed on an FDC route today')}catch(e){}}
  if(c.f==='start_time'&&p){try{const day=R.res&&R.res.map&&R.res.map[todayStr()],x=day&&day.find(y=>nameMatch(y.name,p.name)&&normTime(y.val));if(x&&normTime(x.val)!==normTime(c.now))out.push(`resource sheet says ${normTime(x.val)}`)}catch(e){}}
  return out}
{const tdSections0=tdSections;tdSections=function(){const L=tdSections0();if(!isAdmin()||!pchDb())return L;if(!PCH.rows&&!PCH.busy)pchLoad().then(()=>{if(typeof tdRedraw==='function')tdRedraw()});
  const T=pchToday();if(!T.length)return L;
  return L.concat([{k:'pch',t:'People changes today',n:T.length,items:T.map(c=>{const fl=pchFlags(c),why=pchReason(c.name,c.id);return {b:c.name,bad:fl.length>0,m:`${PCH_F[c.f][0]}: ${pchFmt(c.was)} → ${pchFmt(c.now)} · by ${pchWho(c.who)} ${pchWhen(c.at)}${why?' · "'+why+'"':''}${fl.length?' · check: '+fl.join(', '):''}`,go:['pch',c.id+'|'+c.f]}})}])}}
if(typeof TV_AREA!=='undefined'){TV_AREA.pch='hire';TV_BTN.pch='Review';TV_BATCH.pch='People changes to review'}
function pchReview(key){const [id,f]=key.split('|'),c=(PCH.rows||[]).find(x=>String(x.id)===id&&x.f===f);if(!c)return;const why=pchReason(c.name,c.id),fl=pchFlags(c);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" style="max-width:460px"><h2>${esc(c.name)}: ${esc(PCH_F[f][0])}</h2>
    <p style="margin:6px 0"><b>${esc(pchFmt(c.was))}</b> → <b>${esc(pchFmt(c.now))}</b></p><p class="sub" style="margin:0">by ${esc(pchWho(c.who))} · ${esc(pchWhen(c.at))}${why?`<br>"${esc(why)}"`:''}</p>
    ${fl.length?`<p class="pgate" style="margin-top:10px"><b>Check:</b> ${esc(fl.join('; '))}</p>`:''}
    <div class="actions"><button class="btn ghost" data-pch="undo" data-k="${esc(key)}">Undo (put back ${esc(pchFmt(c.was))})</button><button class="btn dark" data-pch="ok" data-k="${esc(key)}">Looks right</button></div></div></div>`)}
async function pchOk(key){const o=pchOkSet();o.add(key);const v=JSON.stringify([...o].slice(-500));try{await setCfg('People changes ok',v);S.cfg['people changes ok']=v;closeDim();toast('Marked as reviewed');if(typeof tdOpen==='function')setTimeout(tdOpen,60)}catch(e){toast('Not saved: '+e.message)}}
async function pchUndo(key){const [id,f]=key.split('|'),c=(PCH.rows||[]).find(x=>String(x.id)===id&&x.f===f),p=c&&person(c.name);if(!c||!p)return toast('That driver is no longer on People');
  const cur=String(p[PCH_F[f][1]]||'');if(cur!==String(pchFmt(c.now)==='blank'?'':pchFmt(c.now)))return toast(`${PCH_F[f][0]} changed again since then (now ${cur||'blank'}). Open the driver to fix it.`);
  const back=c.was==null?'':pchFmt(c.was);try{await write([{range:`People!${PCH_F[f][2]}${p.row}`,values:[[back]]},{range:`People!AH${p.row}`,values:[[`Undo by ${pchWho(me)}: ${PCH_F[f][0]} back to ${back||'blank'}`]]}]);p[PCH_F[f][1]]=back;
    const o=pchOkSet();o.add(key);const v=JSON.stringify([...o].slice(-500));await setCfg('People changes ok',v);S.cfg['people changes ok']=v;PCH.at=0;closeDim();toast(`${PCH_F[f][0]} put back to ${back||'blank'}`);render()}catch(e){toast('Not undone: '+e.message)}}
{const tdGo0=tdGo;tdGo=function(go){if(Array.isArray(go)&&go[0]==='pch'){closeDim();pchReview(go[1]);return}return tdGo0.apply(this,arguments)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pch]');if(!b)return;e.stopPropagation();if(b.dataset.pch==='ok')pchOk(b.dataset.k);else pchUndo(b.dataset.k)},true);

/* ---- Back: top left, and the phone/browser back button ---- */
const HB={stack:[],skip:false,last:''};
const hbState=()=>({tab:view.tab,who:view.who||'',y:window.scrollY});
function hbPush(){if(HB.skip)return;const k=view.tab+'|'+(view.who||'');if(k===HB.last)return;if(HB.last){HB.stack.push({...HB.cur,y:window.scrollY});if(HB.stack.length>30)HB.stack.shift();try{history.pushState({hub:1},'',location.pathname+location.search+'#'+view.tab)}catch(e){}}HB.last=k;HB.cur=hbState();hbBtn()}
function hbBack(){if(document.querySelector('.dim:not(.keep)')){closeDim();return true}const s=HB.stack.pop();if(!s)return false;HB.skip=true;view.tab=s.tab;view.who=s.who;render();HB.skip=false;HB.last=s.tab+'|'+(s.who||'');HB.cur=s;setTimeout(()=>window.scrollTo(0,s.y||0),30);hbBtn();return true}
function hbBtn(){const b=document.getElementById('hbBack');if(b)b.disabled=!HB.stack.length}
{const r0=render;render=function(){const out=r0.apply(this,arguments);try{hbPush()}catch(e){}return out}}
window.addEventListener('popstate',()=>{if(document.querySelector('.dim')){if(document.querySelector('.dim:not(.keep)'))closeDim();try{history.pushState({hub:1},'',location.pathname+location.search+'#'+view.tab)}catch(e){}return}hbBack()});
{const tb=document.getElementById('topbar');if(tb&&!document.getElementById('hbBack')){const b=document.createElement('button');b.id='hbBack';b.className='hbback';b.type='button';b.disabled=true;b.setAttribute('aria-label','Back to the last page');b.textContent='‹ Back';
  b.addEventListener('click',()=>{if(HB.stack.length)history.back()});tb.insertBefore(b,tb.firstChild)}}
