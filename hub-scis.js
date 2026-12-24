/* ===== Scorecard issues: the Monday scorecard job adds a Driver Issue for a D/F, or a C two weeks in a row =====
   The issue goes to the driver's managers. First time = Coaching. Trip the rule again inside the watch window (4 weeks)
   and the suggested step goes up (Verbal, Written, Final). The manager picks the step; picking a lower step than suggested
   needs a reason and goes to Dave / Erik to approve. Settings › Managers has the on/off switches. */
const SCI_TYPE='Scorecard - review',SCI_PEND='Step change pending',SCI_STEPS=['Coaching','Verbal','Written','Final'];
const sciCfg=k=>String((S.cfg&&S.cfg[k])||'');
const sciOn=()=>sciCfg('scorecard issues')==='yes';
const sciWeeks=()=>Math.max(1,+sciCfg('scorecard watch weeks')||4);
const mtdOn=()=>sciCfg('manager to-do')==='yes';
function sciOpen(){return (S.issues||[]).filter(i=>i.open==='Open'&&i.type===SCI_TYPE)}
function sciCan(i){return isAdmin()||mgIsMine(i.name)||(typeof stfApprover==='function'&&stfApprover()&&i.action===SCI_PEND)}
function sciMine(){return sciOpen().filter(i=>i.action!==SCI_PEND&&sciCan(i))}
function sciSug(i){const m=[...String(i.what||'').matchAll(/Suggested: (Coaching|Verbal|Written|Final)/g)];return m.length?m[m.length-1][1]:'Coaching'}
const sciAge=i=>{const d=pd(i.date);return d?Math.floor((new Date()-d)/864e5):0};
function sciDecide(row){const i=S.issues.find(x=>x.row===row);if(!i)return;if(!sciCan(i)){toast('Only '+(mgrOf(i.name).list.join(' or ')||'Dave or Erik')+', Dave or Erik can close this one');return}
  if(i.action===SCI_PEND){if(!(typeof isApprover==='function'?isApprover():isAdmin())){toast('Waiting on Dave or Erik to approve the step change');return}return sciApprove(row)}
  const sug=sciSug(i);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Scorecard · ${esc(i.name)}</h2><p class="sub" style="margin:0 0 10px">${esc(i.date)} · ${esc(i.what)}</p>
  <p style="margin:0 0 10px">Suggested step: <b>${esc(sug)}</b>. <a href="#" data-sci="card" data-n="${esc(i.name)}">Open the scorecard</a></p>
  <label style="display:block;font-size:13px;margin-bottom:4px" for="sciStep">Step given</label><select class="in" id="sciStep" style="width:100%">${SCI_STEPS.map(x=>`<option ${x===sug?'selected':''}>${x}</option>`).join('')}</select>
  ${typeof coachSlot==='function'?sgnSlot(sug)+coachSlot({name:i.name,rk:'scorecard',ssel:'#sciStep',step:sug}):''}
  <label style="display:block;font-size:13px;margin:10px 0 4px" for="sciNote">What you went over with the driver</label><input class="in" id="sciNote" style="width:100%" placeholder="e.g. premium windows, POD photos, selling surveys">
  <div id="sciWhyBox" style="display:none;margin-top:10px"><label style="display:block;font-size:13px;margin-bottom:4px" for="sciWhy">Why a lower step than ${esc(sug)}</label><input class="in" id="sciWhy" style="width:100%" placeholder="e.g. truck was down two days, new route">
   <p class="sub" style="margin:6px 0 0">${(typeof isApprover==='function'?isApprover():isAdmin())?'You can close it at a lower step.':'Dave or Erik approve a lower step. It stays open until they do.'}</p></div>
  <p class="err" id="sciErr" style="margin:8px 0 0"></p>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-sci="save" data-row="${row}" data-sug="${esc(sug)}">Save</button></div></div></div>`)}
function sciApprove(row){const i=S.issues.find(x=>x.row===row);if(!i)return;const m=String(i.what).match(/· (\w+) asked by ([^:]+) instead of (\w+): (.*)$/);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Approve step · ${esc(i.name)}</h2><p class="sub" style="margin:0 0 10px">${esc(i.date)} · ${esc(i.what.replace(/ · \w+ asked by .*$/,''))}</p>
  <p style="margin:0 0 12px"><b>${esc(m?m[2]:i.mgr)}</b> wants <b>${esc(m?m[1]:'')}</b> instead of ${esc(m?m[3]:'')}: ${esc(m?m[4]:'')}</p>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-sci="deny" data-row="${row}">Deny, back to the manager</button><button class="btn red" data-sci="appr" data-row="${row}">Approve</button></div></div></div>`)}
document.addEventListener('change',e=>{if(e.target.id!=='sciStep')return;const b=document.querySelector('[data-sci="save"]');if(!b)return;
  document.getElementById('sciWhyBox').style.display=SCI_STEPS.indexOf(e.target.value)<SCI_STEPS.indexOf(b.dataset.sug)?'block':'none'});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sci]');if(!b)return;e.preventDefault();e.stopPropagation();const by=whoName(me),d=todayStr(),a=b.dataset.sci;
  if(a==='card'){closeDim();view.who=b.dataset.n;view.tab='lookup';view.lkt='sc';render();scrollTo(0,0);return}
  if(a==='open'){sciDecide(+b.dataset.row);return}
  const row=+b.dataset.row,i=S.issues.find(x=>x.row===row);if(!i)return;
  const err=t=>{const el=document.getElementById('sciErr');if(el)el.textContent=t};
  try{if(a==='save'){if(!sciCan(i))return;const step=document.getElementById('sciStep').value,note=document.getElementById('sciNote').value.trim(),sug=b.dataset.sug;
      if(!note){err('Type what you went over with the driver.');return}
      const sgn=sgnVal(b.closest('.modal')),needSgn=sgnNeeded(step);if(needSgn&&!sgn){err('Pick whether the driver signed the write-up.');return}
      const lower=SCI_STEPS.indexOf(step)<SCI_STEPS.indexOf(sug),why=(document.getElementById('sciWhy')||{}).value||'';
      if(lower&&!why.trim()){err('Type why a lower step than '+sug+'.');return}
      if(lower&&!(typeof isApprover==='function'?isApprover():isAdmin())){const what=`${i.what} · ${step} asked by ${by} instead of ${sug}: ${why.trim()} (went over: ${note})`;
        await write([{range:`'Driver Issues'!E${row}:H${row}`,values:[[what,SCI_PEND,by,'Open']]}]);Object.assign(i,{what,action:SCI_PEND,mgr:by});closeDim();toast('Sent to Dave and Erik to approve');render();return}
      const what=`${i.what} · ${step} by ${by} on ${d}: ${note}${lower?' (lower than '+sug+': '+why.trim()+')':''}`;
      await write([{range:`'Driver Issues'!E${row}:I${row}`,values:[[what,step,by,'Closed',d]]}]);Object.assign(i,{what,action:step,mgr:by,open:'Closed',closed:d});if(needSgn)await sgnAfter(row,i.name,step,sgn);closeDim();toast(step+' saved');render()}
    else if(a==='appr'||a==='deny'){if(!(typeof isApprover==='function'?isApprover():isAdmin()))return;if(!isAdmin()&&new RegExp('asked by '+String(whoName(me)||'~').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' instead').test(i.what)){toast('Someone else has to approve your own request');return}const m=String(i.what).match(/· (\w+) asked by ([^:]+) instead of (\w+): (.*)$/);
      if(a==='appr'&&m){const what=i.what.replace(/ · (\w+) asked by ([^:]+) instead of (\w+): (.*)$/,` · ${m[1]} by ${m[2]} (lower than ${m[3]}, approved by ${by}): ${m[4]}`);
        await write([{range:`'Driver Issues'!E${row}:I${row}`,values:[[what,m[1],i.mgr,'Closed',d]]}]);Object.assign(i,{what,action:m[1],open:'Closed',closed:d});toast('Approved')}
      else{const what=i.what.replace(/ · (\w+) asked by ([^:]+) instead of (\w+): (.*)$/,(x,s,w,g,y)=>` · ${s} instead of ${g} denied by ${by} (asked by ${w}: ${y})`);
        await write([{range:`'Driver Issues'!E${row}:H${row}`,values:[[what,'','','Open']]}]);Object.assign(i,{what,action:'',mgr:''});toast('Sent back to the manager')}closeDim();render()}}
  catch(er){toast('Not saved: '+er.message)}},true);
/* Settings › Managers: switches for scorecard issues and the manager to-do */
function sciCard(){return `<div class="card spad" style="margin-top:14px"><h2 class="sh" style="margin:0">Scorecard issues and manager to-do</h2>
  <p class="sub" style="margin:4px 0 12px">Every Monday after the scorecard email, a driver who scores D or F, or C two weeks in a row, gets a Driver Issue for their manager. First time is Coaching. If they trip it again inside the watch window, the suggested step goes up: Verbal, Written, Final. A lower step needs your or Erik's approval. ADL drivers and drivers with under 2 routes that week are left out.</p>
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-scicfg="Scorecard issues" ${sciOn()?'checked':''}> Add scorecard issues every Monday</label>
  <label style="display:flex;gap:8px;align-items:center;margin-top:8px">Watch window <input class="in" type="number" min="1" max="12" value="${sciWeeks()}" data-scicfg="Scorecard watch weeks" style="width:70px"> weeks</label>
  <label style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" data-scicfg="Manager to-do" ${mtdOn()?'checked':''}> Managers get a To-do with only their own items (their drivers, and equipment by domicile)</label>
  <p class="sub" style="margin:4px 0 0">Equipment goes by Fleetio: the Manager field if it names one of the managers above or someone in the "640 managers" email group, otherwise the domicile. 5824 / FDC goes to FDC managers, any other domicile to DFS, a repair shop keeps whoever had it, and blank goes to both.</p></div>`}
document.addEventListener('change',async e=>{const c=e.target.closest('[data-scicfg]');if(!c)return;const k=c.dataset.scicfg,v=c.type==='checkbox'?(c.checked?'yes':'no'):String(Math.max(1,Math.min(12,+c.value||4)));
  try{await setCfg(k,v);S.cfg[k.toLowerCase()]=v;toast('Saved');logAdd([['Settings',k,'','',v]]);render()}catch(er){toast('Not saved: '+er.message)}});
/* who gets a piece of equipment on the manager to-do */
const EQ_SHOP=/love|speedco|penske|ryder|tire|palfinger|repair|shop|service|body|kenworth|peterbilt|freightliner|international|navistar|rush|mhc|vendor/i;
function eqOwn(){try{return JSON.parse(localStorage.getItem('eqOwn')||'{}')}catch(e){return {}}}
/* managers known to the hub: Settings › Managers groups + the "640 managers" email group */
function mgKnown(){let E=[];try{E=JSON.parse((S.cfg&&S.cfg['email groups'])||'[]')}catch(e){}const g=E.find(x=>String(x.name).toLowerCase()==='640 managers');return [...new Set(Object.values(mgGroups()).flat().concat(g?(g.people||[]).map(p=>String(p.n||'').trim()):[]))].filter(Boolean)}
/* the group of the last driver who checked in with this unit (shared data, so everyone sees the same owner; 12/23 audit) */
function eqLastGroup(u){let best=null;(CI.rows||[]).forEach(x=>{if([x.tractor,x.trailer,x.trailer2,x.moffett,x.box].some(v=>String(v||'').toUpperCase()===u)){const d=pd(x.date)||0;if(!best||d>best.d)best={d,g:x.group||((typeof person==='function'&&person(x.name))||{}).group||''}}});return best&&best.g||''}
function eqMgrs(u){u=String(u||'').trim().toUpperCase();const G=mgGroups(),all=mgKnown(),grp=k=>(G[mgGroupKey(k)]||[]).slice(),
    /* no Fleetio manager or location: the last driver's group, else every group's managers (ProHub included) */
    both=()=>{const lg=eqLastGroup(u);if(lg&&grp(lg).length)return grp(lg);return [...new Set(groupsAll().flatMap(g=>grp(g)))]};
  const f=(EQ.fleet||[]).find(x=>x.unit===u);if(!f)return both();
  if(f.mgr){const m=all.filter(n=>{const a=mgK(n),b=mgK(f.mgr);return a&&b&&(a===b||b.includes(a)||a.includes(b))});if(m.length)return m}
  const l=String(f.loc||'').trim(),O=eqOwn();if(!l)return both();
  if(EQ_SHOP.test(l)&&!/5824|FDC|GRAND PRAI/i.test(l)){const lg=eqLastGroup(u);return lg&&grp(lg).length?grp(lg):O[u]?grp(O[u]):both()}
  const k=/5824|FDC|GRAND PRAI/i.test(l)?'FDC':'DFS';if(O[u]!==k){O[u]=k;try{localStorage.setItem('eqOwn',JSON.stringify(O))}catch(e){}}return grp(k)}
function eqMine(u){return isAdmin()||eqMgrs(u).some(n=>mgK(n)===mgK(whoName(me)))}
function tdMgr(){if(isAdmin()||!mtdOn())return false;const n=mgK(whoName(me));return !!n&&(mgKnown().some(x=>mgK(x)===n)||Object.values(mgExc()).some(l=>l.some(x=>mgK(x)===n)))}
