/* ===== Hiring: set anyone's status by hand (Dave & Erik, 12/21/2026) =====
   Status button on every Incoming row and every card in the hiring-email pop-up. A stage sets Incoming H and
   Decision "Set to <stage>" (holds until a newer hiring email, hSetKeep). Not coming uses the usual Decision. */
const HST_OPTS=[['Applied','Applied, nothing back yet'],['Background','Background / drug test running'],['Safety approved','Safety approved'],['Paperwork sent','DocuSign / paperwork sent'],['Start date set','Has a start date'],['Started','Showed up and started'],['Not coming','Not coming (moves to Handled)'],['Removed','Removed from the process']];
function hstOpen(row){const x=(S.inc||[]).find(y=>y.row===+row);if(!x||!isAdmin())return;
  openDim(`<div class="dim hstDim" data-hstbg="1"><div class="drawer" style="max-width:460px"><h2>${esc(x.name)}</h2><p class="sub">${esc(x.group)} · ${esc(POSLABEL[x.pos]||x.pos)} · now <b>${esc(x.status)}</b>${x.dec?' · '+esc(x.dec):''}</p>
  <div class="hstList">${HST_OPTS.map(([k,l])=>`<button class="btn ${x.status===k&&!/^Not coming/.test(x.dec)?'red':'ghost'}" data-hstset="${esc(k)}" data-row="${x.row}"><b>${esc(k)}</b><span class="sub" style="margin:0 0 0 8px">${esc(l)}</span></button>`).join('')}</div>
  <div id="hstDate" hidden style="margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:8px"><label>Start date <input type="date" id="hstD" value="${(m=>m?`${m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`:'')(String(x.conf||x.start||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/))}"></label> <button class="btn red sm" data-hstset="Start date set" data-row="${x.row}" data-d="1">Save start date</button></div>
  ${incOnPeople(x)?'':`<p class="sub" style="margin-top:10px">Started? Use <b>Add to People</b> so they show on Attendance.</p><button class="btn ghost sm" data-hstadd="${x.row}">Add to People</button>`}
  <div class="err" id="hstErr"></div><div class="actions"><button class="btn ghost" data-hstclose="1">Close</button></div></div></div>`)}
function hstTop(){const d=[...document.querySelectorAll('.hstDim')];return d[d.length-1]}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-hst],[data-hstset],[data-hstbg],[data-hstclose],[data-hstadd]');if(!b)return;
  if(b.dataset.hstbg!==undefined&&e.target!==b)return;e.stopPropagation();e.preventDefault();
  if(b.dataset.hst){hstOpen(b.dataset.hst);return}
  if(b.dataset.hstbg||b.dataset.hstclose){const t=hstTop();if(t)t.remove();return}
  if(b.dataset.hstadd){const t=hstTop();if(t)t.remove();closeDim();const x=(S.inc||[]).find(y=>y.row===+b.dataset.hstadd);if(!x)return;incAdding=x.row;
    openDim(personForm({name:x.name,status:'Active',group:x.group,position:x.pos,via:x.via,hire:todayStr(),review:'Added from hiring email - finish their info'}));return}
  const x=(S.inc||[]).find(y=>y.row===+b.dataset.row),st=b.dataset.hstset,err=document.getElementById('hstErr');if(!x)return;
  /* a start date needs the date (Dave 12/23: Renaudo got "Start date set" with no date) */
  let sd='';if(st==='Start date set'){if(!b.dataset.d){const box=document.getElementById('hstDate');if(box){box.hidden=false;box.querySelector('input').focus();return}}
    const v=(document.getElementById('hstD')||{}).value||'';if(!v){if(err)err.textContent='Pick the start date first.';return}const [Y,M,D]=v.split('-');sd=`${+M}/${+D}/${Y}`}
  b.disabled=true;
  const by=String(me||'').split('@')[0],when=todayStr(),was=`${x.status}${x.dec?' ('+x.dec+')':''}`;
  try{if(st==='Not coming'){x.dec='Not coming';x.by=by;x.when=when;if(!PREVIEW)await write([{range:`Incoming!K${x.row}:M${x.row}`,values:[['Not coming',by,when]]}],{log:false})}
    else{x.status=st;x.dec='Set to '+st;x.by=by;x.when=when;const w=[{range:`Incoming!H${x.row}`,values:[[st]]},{range:`Incoming!K${x.row}:M${x.row}`,values:[[x.dec,by,when]]}];if(sd){x.conf=sd;w.push({range:`Incoming!O${x.row}`,values:[[sd]]})}if(!PREVIEW)await write(w,{log:false})}
    logAdd([['Incoming',x.name,'Hiring status',was,st+(sd?' '+sd:'')]]);toast(`${x.name}: ${st}${sd?' '+sd:''}`);
    const t=hstTop();if(t)t.remove();
    const c=document.querySelector(`.hrCard[data-hrk="${CSS.escape(x.key)}"] .hrMeta .tag`);if(c){c.textContent=st==='Not coming'?'Not coming':st;c.className='tag '+(st==='Removed'||st==='Not coming'?'bad':st==='Started'||st==='Start date set'?'warn':'')}
    if(!document.querySelector('.hrRev'))render()}
  catch(er){if(err)err.textContent='Not saved: '+er.message;b.disabled=false}},true);
