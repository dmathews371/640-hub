/* ===== Managers by group (Settings › Managers) + manager on each driver (exceptions) ===== */
const MG_DEF={FDC:['Person Name',"Person Name"],DFS:["Person Name"],ProHub:['Person Name']};
const MG={ed:null,busy:false,msg:'',add:''};
function mgGroups(){try{const j=JSON.parse((S.cfg&&S.cfg['managers by group'])||'');if(j&&typeof j==='object')return j}catch(e){}return JSON.parse(JSON.stringify(MG_DEF))}
function mgExc(){try{return JSON.parse((S.cfg&&S.cfg['driver manager exceptions'])||'{}')||{}}catch(e){return {}}}
function mgGroupKey(g){g=String(g||'').trim().toLowerCase().replace(/\s+/g,'');const G=mgGroups();return Object.keys(G).find(k=>k.toLowerCase().replace(/\s+/g,'')===g)||''}
/* managers over a driver: their exception if set, else their group's managers */
function mgrOf(name,fallbackGroup){const ex=mgExc()[name];if(ex&&ex.length)return {list:ex,exc:true};
  const p=(S.people||[]).find(x=>x.name===name),g=mgGroupKey(p&&p.group)||mgGroupKey(fallbackGroup);return {list:(mgGroups()[g]||[]).slice(),exc:false,group:g}}
const mgK=x=>String(x||'').replace(/\([^)]*\)/g,'').toLowerCase().replace(/[^a-z]/g,'');
function mgIsMine(name,fallbackGroup){const n=mgK(whoName(me));return !!n&&mgrOf(name,fallbackGroup).list.some(w=>mgK(w)===n)}
function mgPeople(){const s=new Set(staffNames());Object.values(mgGroups()).forEach(l=>l.forEach(n=>s.add(n)));return [...s].filter(Boolean).sort()}
/* Settings › Managers */
function mgCard(){if(!MG.ed)MG.ed={g:mgGroups(),x:mgExc()};const G=MG.ed.g,X=MG.ed.x,ppl=mgPeople(),drivers=(S.people||[]).filter(p=>p.status!=='Terminated'&&p.status!=='Never started').map(p=>p.name).sort();
  const opt=(l,cur)=>l.map(n=>`<option ${n===cur?'selected':''}>${esc(n)}</option>`).join('');
  return `<div class="card spad"><div class="axbar" style="margin:0"><h2 class="sh" style="margin:0;flex:1">Managers by group</h2><button class="btn red sm" data-mg="save" ${MG.busy?'disabled':''}>${MG.busy?'Saving…':'Save'}</button></div>
  <p class="sub" style="margin:4px 0 12px">Each driver gets the managers of their group on People. These managers decide that driver's premium earlies, and the driver shows on their scorecard list. ${esc(MG.msg)}</p>
  <table class="t stab"><thead><tr><th>Group</th><th>Managers</th><th style="width:230px">Add a manager</th><th></th></tr></thead><tbody>
  ${Object.keys(G).map(g=>`<tr><td><b>${esc(g)}</b></td><td>${G[g].length?G[g].map((n,j)=>`<span class="tag" style="margin:0 4px 4px 0;white-space:nowrap;display:inline-flex;align-items:center;gap:2px">${esc(n)} <button class="btn ghost sm" style="padding:0 4px;min-height:0" data-mg="rm" data-g="${esc(g)}" data-j="${j}" aria-label="Remove ${esc(n)}">×</button></span>`).join(''):'<span class="no">No one. Only Dave and Erik.</span>'}</td>
    <td><select class="in" data-mgadd="${esc(g)}" style="width:100%"><option value="">Pick…</option>${opt(ppl.filter(n=>!G[g].includes(n)))}</select></td>
    <td>${G[g].length?'':`<button class="btn ghost sm" data-mg="delg" data-g="${esc(g)}">Remove group</button>`}</td></tr>`).join('')}
  </tbody></table>
  <div class="axbar" style="margin:10px 0 0"><input class="in" id="mgNewG" placeholder="New group name" style="max-width:220px"><button class="btn ghost sm" data-mg="addg">+ Group</button></div>
  <label style="display:flex;gap:8px;align-items:center;margin:14px 0 0"><input type="checkbox" data-mgown ${String((S.cfg&&S.cfg['scorecards own drivers only'])||'')==='yes'?'checked':''}> Managers see only their own drivers on Drivers › Scorecards (you and Erik always see everyone)</label>
  <h3 style="margin:20px 0 4px">Exceptions</h3><p class="sub" style="margin:0 0 8px">A driver who reports to someone other than their group's managers. You can also set this on the driver's file.</p>
  <table class="t stab"><thead><tr><th>Driver</th><th>Group</th><th>Managers</th><th></th></tr></thead><tbody>
  ${Object.keys(X).sort().map(d=>{const p=(S.people||[]).find(x=>x.name===d)||{};return `<tr><td>${esc(d)}</td><td>${esc(p.group||'')}</td><td>${esc(X[d].join(', '))}</td><td><button class="btn ghost sm" data-mg="rmx" data-d="${esc(d)}">Back to group</button></td></tr>`}).join('')||'<tr><td colspan="4" class="empty">No exceptions.</td></tr>'}
  <tr><td><select class="in" id="mgXd"><option value="">Driver…</option>${opt(drivers)}</select></td><td></td><td><select class="in" id="mgXm"><option value="">Manager…</option>${opt(ppl)}</select></td><td><button class="btn ghost sm" data-mg="addx">+ Exception</button></td></tr>
  </tbody></table></div>`}
document.addEventListener('change',e=>{const s=e.target.closest('[data-mgadd]');if(!s||!MG.ed||!s.value)return;const g=s.dataset.mgadd;if(!MG.ed.g[g].includes(s.value))MG.ed.g[g].push(s.value);MG.msg='Not saved yet.';render()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-mg]');if(!b||!MG.ed)return;e.stopPropagation();const a=b.dataset.mg,G=MG.ed.g,X=MG.ed.x;
  if(a==='rm')G[b.dataset.g].splice(+b.dataset.j,1);
  else if(a==='delg')delete G[b.dataset.g];
  else if(a==='addg'){const n=(document.getElementById('mgNewG').value||'').trim();if(!n||mgK(n)in Object.fromEntries(Object.keys(G).map(k=>[mgK(k),1]))){toast(n?'That group is already there':'Type a group name');return}G[n]=[]}
  else if(a==='rmx')delete X[b.dataset.d];
  else if(a==='addx'){const d=document.getElementById('mgXd').value,m=document.getElementById('mgXm').value;if(!d||!m){toast('Pick a driver and a manager');return}X[d]=(X[d]||[]).concat(X[d]&&X[d].includes(m)?[]:[m])}
  else if(a==='save'){mgSave();return}
  MG.msg='Not saved yet.';render()},true);
async function mgSave(){{const g=JSON.stringify(MG.ed.g),x=JSON.stringify(MG.ed.x);if(g===String(S.cfg['managers by group']||'')&&x===String(S.cfg['driver manager exceptions']||'{}')){MG.msg='Nothing changed.';render();return}}
  MG.busy=true;render();try{const g=JSON.stringify(MG.ed.g),x=JSON.stringify(MG.ed.x);await setCfg('Managers by group',g);await setCfg('Driver manager exceptions',x);
  S.cfg['managers by group']=g;S.cfg['driver manager exceptions']=x;MG.msg='Saved.';logAdd([['Settings','Managers by group','Managers','',Object.entries(MG.ed.g).map(([k,v])=>k+': '+v.join(' / ')).join('; ')]])}catch(er){MG.msg='Not saved: '+er.message}MG.busy=false;render()}
/* driver file: manager line with change (admins) */
function mgLine(name){const m=mgrOf(name),adm=isAdmin();
  return `<div class="fr"><dt>Manager</dt><dd>${m.list.length?esc(m.list.join(', ')):'<span class="no">No group manager</span>'} <span class="sub" style="margin:0;font-size:12px">${m.exc?'(exception)':'(by group)'}</span>${adm?` <button class="btn ghost sm" data-mgd="${esc(name)}">Change</button>`:''}</dd></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mgd]');if(!b)return;e.stopPropagation();const name=b.dataset.mgd,m=mgrOf(name),ppl=mgPeople();
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog"><h2>Manager · ${esc(name)}</h2><p class="sub" style="margin:0 0 10px">By group: ${esc((mgGroups()[mgrOf(name,'').group||mgGroupKey(((S.people||[]).find(x=>x.name===name)||{}).group)]||[]).join(', ')||'no one')}. Tick who this driver reports to.</p>
  <div style="display:grid;gap:6px">${ppl.map(n=>`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-mgx value="${esc(n)}" ${m.list.includes(n)?'checked':''}> ${esc(n)}</label>`).join('')}</div>
  <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">${m.exc?`<button class="btn ghost" data-mgdo="grp" data-n="${esc(name)}">Back to group</button>`:''}<button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-mgdo="set" data-n="${esc(name)}">Save</button></div></div></div>`)},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-mgdo]');if(!b)return;e.stopPropagation();const n=b.dataset.n,X=mgExc();
  if(b.dataset.mgdo==='grp')delete X[n];else{const l=[...document.querySelectorAll('[data-mgx]:checked')].map(x=>x.value);const g=mgrOf(n).group;
    if(!l.length||(!mgExc()[n]&&JSON.stringify(l.slice().sort())===JSON.stringify((mgGroups()[g]||[]).slice().sort())))delete X[n];else X[n]=l}
  try{const v=JSON.stringify(X);await setCfg('Driver manager exceptions',v);S.cfg['driver manager exceptions']=v;MG.ed=null;logAdd([['People',n,'Manager','',X[n]?X[n].join(', '):'By group']]);closeDim();toast('Saved');render()}catch(er){toast('Not saved: '+er.message)}},true);
document.addEventListener('change',async e=>{const c=e.target.closest('[data-mgown]');if(!c)return;const v=c.checked?'yes':'no';
  try{await setCfg('Scorecards own drivers only',v);S.cfg['scorecards own drivers only']=v;toast(c.checked?'Managers now see only their own drivers':'Managers see every driver');logAdd([['Settings','Scorecards','Own drivers only','',v]])}catch(er){toast('Not saved: '+er.message);c.checked=!c.checked}});
