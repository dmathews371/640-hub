/* ===== Repairs: which vendor a check-in defect goes to, and the copy-paste emails managers send =====
   Settings row "Repair vendors" = JSON list, set on Settings. First vendor that matches wins.
   Built-in last rule: trailers and straight trucks out of service, anything but tires = Loves tracker (added at check-in).
   Defects tab: K Status (Open / Sent / Fixed), M Closed by, N Closed at, O Problem, P Vendor, Q Sent by, R Sent at. */
const CI_PROB=['Tires','Brakes','Lights','Air leak','Hydraulics / boom','Deck / body','Straps / chains','Other'];
const VEN_DEF=[{name:'Tire vendor',to:'',cc:'',subject:'640 Dallas tire repair',kinds:['Tractor','Trailer','Box truck','Straight truck'],probs:['Tires'],minor:true},
  {name:'Moffett / Palfinger vendor',to:'',cc:'',subject:'640 Dallas moffett repair',kinds:['Moffett'],probs:[],minor:true}];
const LOVES='Loves tracker';
function venAll(){try{const v=JSON.parse((S.cfg&&S.cfg['repair vendors'])||'null');return Array.isArray(v)?v:VEN_DEF}catch(e){return VEN_DEF}}
function vendors(){return venAll().filter(v=>!v.loves)}
/* Loves gets an email too, on top of the tracker; its To/CC/subject live in the same Settings list */
function venLoves(){return venAll().find(v=>v.loves)||{name:LOVES,loves:true,to:'',cc:'',subject:'640 Dallas Loves repair'}}
const venByName=n=>n===LOVES?venLoves():vendors().find(x=>x.name===n);
/* d = {type, prob, sev} */
function venFor(d){if(!d||!d.type||!d.prob||!d.sev||d.sev==='Cosmetic')return '';
  const v=vendors().find(x=>(x.kinds||[]).includes(d.type)&&(!(x.probs||[]).length||x.probs.includes(d.prob))&&(x.minor||d.sev==='Out of service'));if(v)return v.name;
  if((d.type==='Trailer'||d.type==='Straight truck')&&d.prob!=='Tires'&&d.sev==='Out of service')return LOVES;return ''}
const RP={sel:{},busy:''};
/* ---- the repairs view on the Check-in page ---- */
function rRepairs(){if(!T.trk&&!T.trkBusy&&!T.trkErr)thdTracker().then(()=>{if(CI.view==='repairs')render()}).catch(()=>{});const D=(CI.defs||[]).filter(x=>x.status!=='Fixed'),V=vendors(),me1=String(me||'').split('@')[0];
  const loc=u=>{const f=typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===u);return f&&f.loc||''};
  const sd=d=>String(d||'').replace(/\/\d{4}$/,'');
  const row=(x,chk)=>`<tr>${chk?`<td><input type="checkbox" data-rpsel="${esc(x.id)}" ${RP.sel[x.id]!==false?'checked':''}></td>`:''}<td><b>${esc(x.type)} ${esc(x.unit)}</b><div class="sub" style="margin:0">${esc(loc(x.unit))}</div></td><td>${esc(x.prob||'')}${x.prob?' · ':''}<span class="tag ${x.sev==='Out of service'?'bad':''}">${esc(x.sev)}</span><div>${esc(x.what)}</div></td><td>${esc(sd(x.date))}<div class="sub" style="margin:0">${esc(x.name||x.by||'')}</div></td>
    <td style="white-space:nowrap">${x.status==='Sent'?`<span class="tag warn">Sent ${esc(sd(x.sentAt))}${x.sentBy?' · '+esc(x.sentBy):''}</span> `:''}${x.vendor&&x.status==='Open'?`<button class="btn ghost sm" data-rp="mail" data-v="${esc(x.vendor)}" data-id="${esc(x.id)}" title="Email just this unit">Email</button> <button class="btn ghost sm" data-rp="sent" data-v="${esc(x.vendor)}" data-id="${esc(x.id)}">Sent</button> `:''}<button class="btn ghost sm" data-rp="fixed" data-id="${esc(x.id)}">${RP.arm===x.id?'Tap again: fixed':'Fixed'}</button></td></tr>`;
  const tbl=(rows,chk)=>`<div class="scroll"><table class="t"><thead><tr>${chk?'<th></th>':''}<th>Unit</th><th>Problem</th><th>Reported</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  let out=`<div class="cihead"><button class="btn ghost sm" data-rp="back">‹ Check-in</button><h1 style="margin:0;flex:1">Repairs to send</h1><button class="btn red sm" data-rp="add">+ Report a problem</button></div>
  <p class="sub">Defects from check-ins, grouped by the vendor they go to. <b>Email checked</b> puts every checked unit in one email; <b>Email</b> on a row sends just that unit. Either one opens your own mail app with everything filled in; check it and send it yourself, then mark it sent. Found something on a walk, not at check-in? Use <b>Report a problem</b>. Vendors and their emails are set on Settings.</p>`;
  [...V,venLoves()].forEach(v=>{const open=D.filter(x=>x.vendor===v.name&&x.status==='Open'),sent=D.filter(x=>x.vendor===v.name&&x.status==='Sent');
    out+=`<div class="card spad"><div class="bar" style="margin:0 0 6px"><h2 class="sh" style="margin:0;flex:1">${esc(v.loves?'Loves':v.name)} <span class="tag ${open.length?'bad':'ok'}">${open.length} to send</span></h2>
      ${open.length?`<button class="btn red sm" data-rp="mail" data-v="${esc(v.name)}">Email checked</button><button class="btn ghost sm" data-rp="copy" data-v="${esc(v.name)}">Copy</button><button class="btn ghost sm" data-rp="sent" data-v="${esc(v.name)}">${RP.busy===v.name?'Saving…':'Mark checked sent'}</button>`:''}</div>
      <p class="sub" style="margin:0 0 6px">${v.loves?'Already added to the Loves tracker; this is the email to go with it. ':''}To: ${esc(v.to||'not set')}${v.cc?' · CC: '+esc(v.cc):''}${!v.to?' · set it on Settings':''}</p>
      ${open.length?tbl(open.map(x=>row(x,1)),1):'<p class="sub" style="margin:0">Nothing to send.</p>'}
      ${sent.length?`<p class="sub" style="margin:10px 0 4px"><b>Sent, waiting on the repair (${sent.length})</b></p>${tbl(sent.map(x=>row(x,0)),0)}`:''}${v.loves?rpTrkList():''}</div>`});
  const none=D.filter(x=>!x.vendor&&x.sev!=='Cosmetic');
  out+=`  <div class="card spad"><h2 class="sh">No vendor set <span class="tag">${none.length}</span></h2><p class="sub" style="margin:0 0 6px">Problems that don't match a vendor on Settings, or older check-ins from before vendors were set. Handle them the usual way and tap Fixed.</p>${none.length?tbl(none.map(x=>row(x,0)),0):'<p class="sub" style="margin:0">None.</p>'}</div>`;
  return out}
function rpPicked(vn,id){return (CI.defs||[]).filter(x=>x.vendor===vn&&(id?x.id===id&&x.status!=='Fixed':x.status==='Open'&&RP.sel[x.id]!==false))}
function rpBody(vn,id){const L=rpPicked(vn,id),who=(S.people.find(p=>p.email===me)||{}).name||'';
  const loc=u=>{const f=typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===u);return f&&f.loc||''};
  return `Hello,\n\nPlease set up repairs for the following 640 Dallas equipment:\n\n${L.map((x,i)=>`${i+1}. ${x.type} ${x.unit}: ${x.prob?x.prob+', ':''}${x.sev.toLowerCase()}\n   ${x.what}\n   Reported ${x.date}${x.name||x.by?' by '+(x.name||x.by):''}${loc(x.unit)?'\n   Location: '+loc(x.unit):''}`).join('\n\n')}\n\nPlease reply with when it can be done.\n\nThank you${who?',\n'+who:''}`}
async function rpMark(vn,id){const L=rpPicked(vn,id);if(!L.length)return toast('Check at least one');RP.busy=vn;render();
  const by=String(me||'').split('@')[0],at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{if(L.some(x=>!x.row))await ciLoad(true);const data=[];L.forEach(x=>{const r=(CI.defs.find(y=>y.id===x.id)||{}).row;if(r){data.push({range:`'Defects'!K${r}`,values:[['Sent']]},{range:`'Defects'!Q${r}:R${r}`,values:[[by,at]]})}});
    if(!PREVIEW)await write(data,{log:false});L.forEach(x=>{const y=CI.defs.find(z=>z.id===x.id);if(y){y.status='Sent';y.sentBy=by;y.sentAt=at}});toast(`Marked ${L.length} sent`)}
  catch(e){toast('Not saved: '+e.message)}RP.busy='';render()}
async function rpFixed(id){const x=(CI.defs||[]).find(y=>y.id===id);if(!x)return;const by=String(me||'').split('@')[0],at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{if(!x.row)await ciLoad(true);const y=CI.defs.find(z=>z.id===id);if(!PREVIEW&&y&&y.row)await write([{range:`'Defects'!K${y.row}`,values:[['Fixed']]},{range:`'Defects'!M${y.row}:N${y.row}`,values:[[by,at]]}],{log:false});
    (y||x).status='Fixed';toast(`${x.unit} marked fixed`)}catch(e){toast('Not saved: '+e.message)}render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rp]');if(!b)return;e.stopPropagation();const a=b.dataset.rp,vn=b.dataset.v;
  if(a==='back'){CI.view='';render()}else if(a==='open'){CI.view='repairs';CI.f=null;render();window.scrollTo(0,0)}
  else if(a==='mail'){const v=venByName(vn),id=b.dataset.id;if(!v)return;if(!rpPicked(vn,id).length)return toast('Check at least one');
    const one=id&&rpPicked(vn,id)[0],body=rpBody(vn,id),u=`mailto:${encodeURIComponent(v.to||'').replace(/%2C/gi,',').replace(/%40/g,'@')}?${v.cc?'cc='+encodeURIComponent(v.cc)+'&':''}subject=${encodeURIComponent((v.subject||'640 Dallas repair')+(one?' - '+one.type+' '+one.unit:'')+' '+todayStr())}&body=${encodeURIComponent(body)}`;
    if(u.length>1900){navigator.clipboard&&navigator.clipboard.writeText(body);toast('Too long to open directly. The email is copied; paste it into a new email.');return}
    location.href=u;toast(id?'Opening your mail app. Send it, then tap Sent on that unit.':'Opening your mail app. Send it, then tap Mark checked sent.')}
  else if(a==='copy'){if(!rpPicked(vn).length)return toast('Check at least one');const v=venByName(vn)||{};const t=rpBody(vn);
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast(`Copied. To: ${v.to||'(not set)'} · Subject: ${v.subject||''} ${todayStr()}`),()=>toast('Copy failed, select the text by hand'))}
  else if(a==='sent')rpMark(vn,b.dataset.id);
  else if(a==='add')rpAddOpen('');else if(a==='addu')rpAddOpen(b.dataset.u||'');
  else if(a==='fixed'){const id=b.dataset.id;if(RP.arm!==id){RP.arm=id;render();setTimeout(()=>{if(RP.arm===id){RP.arm='';render()}},5000)}else{RP.arm='';rpFixed(id)}}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rpsel)RP.sel[t.dataset.rpsel]=t.checked});
/* ---- Settings card ---- */
function venCard(){if(!view.venEdit){view.venEdit=JSON.parse(JSON.stringify(vendors()));view.venLoves=JSON.parse(JSON.stringify(venLoves()))}const V=view.venEdit,LV=view.venLoves,K=CI_UNITS;
  const ck=(i,f,o,on)=>`<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 4px 0;font-weight:400"><input type="checkbox" data-vck="${i}" data-f="${f}" data-o="${esc(o)}" ${on?'checked':''}>${esc(o)}</label>`;
  return `<div class="card spad" id="sVen"><h2 class="sh">Repair vendors</h2><p class="sub" style="margin:0 0 10px">Where check-in defects go. The first vendor that matches the unit and the problem gets it. Anything left that's a trailer or straight truck out of service (not tires) goes on the Loves tracker. Cosmetic problems never go anywhere. Managers send the emails from their own mail from Check-in › Repairs to send.</p>
  ${V.map((v,i)=>`<div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><div class="bar" style="margin:0 0 6px"><b style="flex:1">${i+1}.</b>${i?`<button class="btn ghost sm" data-ven="up" data-i="${i}">Move up</button>`:''}<button class="btn ghost sm" data-ven="del" data-i="${i}">Remove</button></div>
    <div class="form" style="grid-template-columns:1fr 1fr"><label>Vendor name<input class="in" data-vf="${i}" data-f="name" value="${esc(v.name)}"></label><label>Subject<input class="in" data-vf="${i}" data-f="subject" value="${esc(v.subject||'')}"></label>
    <label>To (emails, comma between)<input class="in" data-vf="${i}" data-f="to" value="${esc(v.to||'')}"></label><label>CC<input class="in" data-vf="${i}" data-f="cc" value="${esc(v.cc||'')}"></label></div>
    <div style="margin:6px 0 0;font-size:13px"><b>Units:</b> ${K.map(o=>ck(i,'kinds',o,(v.kinds||[]).includes(o))).join('')}</div>
    <div style="font-size:13px"><b>Problems</b> (none checked = all): ${CI_PROB.map(o=>ck(i,'probs',o,(v.probs||[]).includes(o))).join('')}</div>
    <div style="font-size:13px">${ck(i,'minor','Send "Needs repair" too, not only out of service',v.minor)}</div></div>`).join('')}
  <div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><b>Loves</b><p class="sub" style="margin:2px 0 6px">Trailers and straight trucks out of service, anything but tires. They go on the Loves tracker automatically; this is the email that goes with them.</p>
    <div class="form" style="grid-template-columns:1fr 1fr 1fr"><label>To<input class="in" data-vfl="to" value="${esc(LV.to||'')}"></label><label>CC<input class="in" data-vfl="cc" value="${esc(LV.cc||'')}"></label><label>Subject<input class="in" data-vfl="subject" value="${esc(LV.subject||'')}"></label></div></div>
  <div class="bar" style="margin:6px 0 0"><button class="btn ghost sm" data-ven="add">+ Add a vendor</button><span style="flex:1"></span><span class="sub" style="margin:0">${esc(view.venMsg||'')}</span><button class="btn red" data-ven="save">Save vendors</button></div></div>`}
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.vf!==undefined&&view.venEdit)view.venEdit[+t.dataset.vf][t.dataset.f]=t.value;if(t.dataset&&t.dataset.vfl&&view.venLoves)view.venLoves[t.dataset.vfl]=t.value});
document.addEventListener('change',e=>{const t=e.target;if(!(t.dataset&&t.dataset.vck!==undefined&&view.venEdit))return;const v=view.venEdit[+t.dataset.vck],f=t.dataset.f;
  if(f==='minor'){v.minor=t.checked;return}const L=new Set(v[f]||[]);t.checked?L.add(t.dataset.o):L.delete(t.dataset.o);v[f]=[...L]});
document.addEventListener('click',e=>{const b=e.target.closest('[data-ven]');if(!b)return;e.stopPropagation();const a=b.dataset.ven,V=view.venEdit,i=+b.dataset.i;
  if(a==='add')V.push({name:'New vendor',to:'',cc:'',subject:'640 Dallas repair',kinds:[],probs:[],minor:true});
  else if(a==='del')V.splice(i,1);else if(a==='up')[V[i-1],V[i]]=[V[i],V[i-1]];
  else if(a==='save'){const bad=V.find(v=>!String(v.name).trim()||!(v.kinds||[]).length||String(v.name).trim()===LOVES);if(bad){view.venMsg='Each vendor needs a name (not "Loves tracker") and at least one unit.';render();return}
    setCfg('Repair vendors',JSON.stringify([...V.map(v=>({...v,name:String(v.name).trim()})),{...view.venLoves,name:LOVES,loves:true}])).then(()=>{view.venMsg='Saved';view.venEdit=null;view.venLoves=null;render()},er=>{view.venMsg='Not saved: '+er.message;render()});view.venMsg='Saving…'}
  render()},true);

/* ---- report a problem without a check-in (yard walk, driver call, etc.) ---- */
const ciKindOf=u=>{const f=typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===u);if(!f)return '';const c=eqCat(f.type);return {Trailers:'Trailer',Pup:'Trailer',Tractors:'Tractor',Moffetts:'Moffett','Box trucks':'Box truck','Straight trucks':'Straight truck'}[c]||''};
function rpAddOpen(u){u=ciNum(u);RP.add={unit:u,type:ciKindOf(u),prob:'',sev:'',what:'',cat:'',err:''};if(typeof EQ!=='undefined'&&!EQ.fleet)eqLoad().then(rpAddDraw);if(!T.trk&&!T.trkBusy)thdTracker().catch(()=>{});rpAddDraw()}
function rpAddDraw(){const d=RP.add;if(!d)return;const ven=venFor(d);if(ven===LOVES&&!T.eqCats&&!RP.catTry){RP.catTry=1;ciCats().then(rpAddDraw)}
  const seg=(k,opts)=>`<div class="ciseg" style="margin:4px 0 8px">${opts.map(o=>`<button type="button" class="${d[k]===o?'on'+(o==='Out of service'?' neg':''):''}" data-rpa="${k}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
  const opts=typeof EQ!=='undefined'&&EQ.fleet?EQ.fleet.filter(x=>!/CAR|EXPENSE/i.test(x.type)).map(x=>`<option value="${esc(x.unit)}">${esc(eqKind(x.type))} · ${esc(x.status)}</option>`).join(''):'';
  const html=`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Report a problem" style="max-width:520px;border-top:4px solid var(--gold)">
  <h2>Report a problem</h2><p class="sub" style="margin:0 0 10px">For something found outside check-in: a yard walk, a driver calling it in, a vendor's note. It lands in Repairs to send like a check-in defect.</p>
  <label class="sub" style="display:block">Unit<input class="in" id="rpaU" list="rpaDL" value="${esc(d.unit)}" placeholder="Pick or type" autocapitalize="characters" autocomplete="off" style="width:100%;margin-top:4px"><datalist id="rpaDL">${opts}</datalist></label>
  ${d.unit?ciUnitTag(d.unit):''}
  <div class="cil">Kind of unit</div>${seg('type',CI_UNITS)}
  <div class="cil">Problem</div>${seg('prob',CI_PROB)}
  <div class="cil">How bad</div>${seg('sev',CI_SEV)}
  <input class="in" id="rpaW" placeholder="What's wrong" value="${esc(d.what)}" style="width:100%">
  ${ven===LOVES?`<label class="sub" style="display:block;margin:8px 0 0">Goes on the Loves tracker as<select class="in" id="rpaC" style="width:100%;margin-top:4px">${['<option value="">Repair category</option>',...(T.eqCats||[]).map(c=>`<option ${d.cat===c?'selected':''}>${esc(c)}</option>`)].join('')}</select></label>`:ven?`<p class="sub" style="margin:8px 0 0">Goes to <b>${esc(ven)}</b>.</p>`:d.type&&d.prob&&d.sev&&d.sev!=='Cosmetic'?'<p class="sub" style="margin:8px 0 0">No vendor set for this one. It shows under No vendor set.</p>':''}
  <div class="err">${esc(d.err||'')}</div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-rpa="save">Save</button>${ven&&venByName(ven)?'<button class="btn red" data-rpa="savemail">Save and email now</button>':''}</div></div></div>`;
  const sy=(document.querySelector('.dim .modal')||{}).scrollTop||0;closeDim();openDim(html);const m=document.querySelector('.dim .modal');if(m)m.scrollTop=sy}
async function rpAddSave(mail){const d=RP.add;if(!d||d.busy)return;d.unit=ciNum(d.unit);
  if(!d.unit||!d.type||!d.prob||!d.sev||!String(d.what).trim()){d.err='Fill in the unit, kind, problem, how bad, and what\'s wrong.';return rpAddDraw()}
  const ven=venFor(d);if(ven===LOVES&&!d.cat){d.err='Pick the repair category for the Loves tracker.';return rpAddDraw()}
  d.busy=1;const by=String(me||'').split('@')[0],dt=todayStr(),id='DW-'+(([m,dd,y])=>y+m.padStart(2,'0')+dd.padStart(2,'0'))(dt.split('/'))+'-'+Math.random().toString(16).slice(2,6).toUpperCase();
  const row=[id,'Reported outside check-in',dt,d.type,d.unit,d.sev,String(d.what).trim(),'',by,'','Open','','','',d.prob,ven,'',''];
  try{if(ven===LOVES){try{await trkAddUnit(d.unit,d.cat,dt,row[6]+' (reported by '+by+')');row[11]='Added '+dt}catch(e){row[11]='Not added: '+e.message;toast('Loves tracker: '+e.message)}}
    if(!PREVIEW)await appendRows("'Defects'!A:R",[row],{log:false});
    (CI.defs=CI.defs||[]).push({id,rec:row[1],date:dt,type:d.type,unit:d.unit,sev:d.sev,what:row[6],by,name:'',status:'Open',loves:row[11],prob:d.prob,vendor:ven});
    RP.add=null;closeDim();toast(d.unit+' saved'+(ven?' for '+(ven===LOVES?'Loves':ven):''));render();
    if(mail&&ven){const b=document.createElement('button');b.dataset.rp='mail';b.dataset.v=ven;b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()}}
  catch(e){d.busy=0;d.err='Not saved: '+e.message;rpAddDraw()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rpa]');if(!b||!RP.add)return;e.stopPropagation();const k=b.dataset.rpa;
  const u=document.getElementById('rpaU'),w=document.getElementById('rpaW'),c=document.getElementById('rpaC');if(u)RP.add.unit=u.value;if(w)RP.add.what=w.value;if(c)RP.add.cat=c.value;
  if(k==='save'||k==='savemail')return rpAddSave(k==='savemail');RP.add[k]=b.dataset.v;RP.add.err='';rpAddDraw()},true);
document.addEventListener('change',e=>{if(!RP.add)return;const t=e.target;if(t.id==='rpaU'){RP.add.unit=ciNum(t.value);const k=ciKindOf(RP.add.unit);if(k)RP.add.type=k;const w=document.getElementById('rpaW');if(w)RP.add.what=w.value;setTimeout(rpAddDraw,0)}else if(t.id==='rpaC')RP.add.cat=t.value});

/* ---- units already on the Loves tracker (added on the tracker, the THD call page, or before the hub) ---- */
function rpTrk(){const hub=new Set((CI.defs||[]).filter(x=>x.vendor===LOVES&&x.status!=='Fixed').map(x=>x.unit));
  return (T.trk||[]).filter(o=>o['Unit #']&&!hub.has(String(o['Unit #']).toUpperCase()))}
const rpTrkMailed=o=>{const m=String(o['Estes Manager Update']||'').match(/(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?) emailed Loves/gi);return m?m[m.length-1].replace(/ emailed Loves/i,''):''};
function rpTrkList(){if(!T.trk)return `<p class="sub" style="margin:10px 0 0">${T.trkErr?'Couldn\'t read the Loves tracker: '+esc(T.trkErr):'Reading the Loves tracker…'}</p>`;
  const L=rpTrk();if(!L.length)return '';RP.tsel=RP.tsel||{};
  return `<div class="bar" style="margin:14px 0 4px"><b style="flex:1;font-size:14px">Already on the tracker (${L.length})</b><button class="btn ghost sm" data-rp="tmail">Email checked</button><button class="btn ghost sm" data-rp="tcopy">Copy</button><button class="btn ghost sm" data-rp="tsent">${RP.busy==='trk'?'Saving…':'Mark checked sent'}</button></div>
  <p class="sub" style="margin:0 0 6px">Units added on the tracker itself or the THD FDC Call page. Nothing is checked until you check it. Marking sent adds "emailed Loves" to the tracker's Estes Manager Update.</p>
  <div class="scroll"><table class="t"><thead><tr><th></th><th>Unit</th><th>Problem</th><th>Down since</th><th>Repair status</th><th></th></tr></thead><tbody>${L.map(o=>{const k=trkKey(o),em=rpTrkMailed(o);return `<tr><td><input type="checkbox" data-rptk="${esc(k)}" ${RP.tsel[k]?'checked':''}></td><td><b>${esc(o['Unit #'])}</b><div class="sub" style="margin:0">${esc(o['Unit Type']||'')}</div></td><td>${esc([o['Repair Category'],o['Reason / Complaint']].filter(Boolean).join(' · '))}</td><td>${esc(o['Date Down']||'')}</td><td>${esc(o['Repair Status']||'')}${o['ETC Date']?`<div class="sub" style="margin:0">ETC ${esc(o['ETC Date'])}</div>`:''}</td>
    <td style="white-space:nowrap">${em?`<span class="tag warn">Emailed ${esc(em)}</span> `:''}<button class="btn ghost sm" data-rp="tmail" data-k="${esc(k)}">Email</button> <button class="btn ghost sm" data-rp="tsent" data-k="${esc(k)}">Sent</button></td></tr>`}).join('')}</tbody></table></div>`}
function rpTrkPicked(k){return rpTrk().filter(o=>k?trkKey(o)===k:(RP.tsel||{})[trkKey(o)])}
function rpTrkBody(L){const who=(S.people.find(p=>p.email===me)||{}).name||'';
  return `Hello,\n\nFollowing up on these 640 Dallas units on the Loves tracker:\n\n${L.map((o,i)=>`${i+1}. ${[o['Unit Type'],o['Unit #']].filter(Boolean).join(' ')}: ${[o['Repair Category'],o['Reason / Complaint']].filter(Boolean).join(', ')}\n   Down since ${o['Date Down']||'?'}${o['Repair Status']?'\n   Status on the tracker: '+o['Repair Status']:''}${o['ETC Date']?'\n   ETC: '+o['ETC Date']:''}`).join('\n\n')}\n\nPlease send an update and when each will be ready.\n\nThank you${who?',\n'+who:''}`}
async function rpTrkMark(k){const L=rpTrkPicked(k);if(!L.length)return toast('Check at least one');RP.busy='trk';render();const by=String(me||'').split('@')[0],d=todayStr().replace(/\/\d{4}$/,'');
  try{const f=await trkFresh(),cu=f.h.indexOf('Estes Manager Update')+1;if(!cu)throw new Error('no Estes Manager Update column on the tracker');const data=[];
    L.forEach(o=>{const hit=f.rows.filter(x=>trkKey(x.o)===trkKey(o));if(hit.length===1){const old=String(hit[0].o['Estes Manager Update']||'').trim(),line=`${d} emailed Loves (${by})`;data.push({range:`'Repair Tracker'!${colL(cu)}${hit[0].row}`,values:[[old?old+'\n'+line:line]]});o['Estes Manager Update']=old?old+'\n'+line:line}});
    if(!data.length)throw new Error('those units are no longer on the tracker');await trkPut(data);L.forEach(o=>{delete RP.tsel[trkKey(o)]});toast(`Marked ${data.length} emailed on the tracker`)}
  catch(e){toast('Not saved: '+e.message)}RP.busy='';render()}
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rptk){RP.tsel=RP.tsel||{};RP.tsel[t.dataset.rptk]=t.checked}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rp="tmail"],[data-rp="tcopy"],[data-rp="tsent"]');if(!b)return;e.stopPropagation();const a=b.dataset.rp,k=b.dataset.k||'';
  if(a==='tsent')return rpTrkMark(k);const L=rpTrkPicked(k);if(!L.length)return toast('Check at least one');const v=venLoves(),body=rpTrkBody(L);
  if(a==='tcopy'){(navigator.clipboard?navigator.clipboard.writeText(body):Promise.reject()).then(()=>toast(`Copied. To: ${v.to||'(not set)'} · Subject: ${v.subject||''} ${todayStr()}`),()=>toast('Copy failed, select the text by hand'));return}
  const u=`mailto:${encodeURIComponent(v.to||'').replace(/%2C/gi,',').replace(/%40/g,'@')}?${v.cc?'cc='+encodeURIComponent(v.cc)+'&':''}subject=${encodeURIComponent((v.subject||'640 Dallas Loves repair')+(k?' - '+L[0]['Unit #']:'')+' '+todayStr())}&body=${encodeURIComponent(body)}`;
  if(u.length>1900){navigator.clipboard&&navigator.clipboard.writeText(body);toast('Too long to open directly. The email is copied; paste it into a new email.');return}
  location.href=u;toast('Opening your mail app. Send it, then tap Sent.')},true);
