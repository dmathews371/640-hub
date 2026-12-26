/* ===== Repairs: which vendor a check-in defect goes to, and the copy-paste emails managers send =====
   Settings row "Repair vendors" = JSON list, set on Settings. First vendor that matches wins.
   Built-in last rule: trailers and straight trucks out of service, anything but tires = Loves tracker (added at check-in).
   Defects tab: K Status (Open / Sent / Fixed), M Closed by, N Closed at, O Problem, P Vendor, Q Sent by, R Sent at. */
const CI_PROB=['Tires','Brakes','Lights','Air leak','Hydraulics / boom','Deck / body','Straps / chains','Other'];
/* starting list only; the real names, emails and phones live in Settings › Repair vendors (the sheet), never in this public code */
const VEN_DEF=[
  {name:'Day cabs',to:'',cc:'',subject:'Estes 640 Dallas | Day cab repair',kinds:['Tractor'],probs:[],minor:true,phone:'',esc:''},
  {name:'Moffetts',to:'',cc:'',subject:'Estes 640 Dallas | Lift repair',kinds:['Moffett'],probs:[],minor:true,phone:'',esc:''},
  {name:'Tires',to:'',cc:'',subject:'Estes 640 Dallas | Tire repair',kinds:['Trailer','Box truck','Straight truck'],probs:['Tires'],minor:true,phone:'',esc:''}];
const LOVES='Loves tracker',RP_FDC='THD FDC 5824, Grand Prairie';
function venAll(){try{const v=JSON.parse((S.cfg&&S.cfg['repair vendors'])||'null');return Array.isArray(v)?v:VEN_DEF}catch(e){return VEN_DEF}}
function vendors(){return venAll().filter(v=>!v.loves)}
/* Loves gets an email too, on top of the tracker; its To/CC/subject live in the same Settings list */
function venLoves(){return venAll().find(v=>v.loves)||{name:LOVES,loves:true,to:'',cc:'',subject:'Estes 640 Dallas | Trailer repair',phone:'',esc:''}}
const venByName=n=>n===LOVES?venLoves():vendors().find(x=>x.name===n);
/* d = {type, prob, sev} */
const venUnits=v=>String(v.units||'').toUpperCase().split(/[\s,;]+/).filter(Boolean);
function venFor(d){if(!d||!d.type||!d.prob||!d.sev||d.sev==='Cosmetic')return '';
  const f=typeof CI!=='undefined'&&CI.f,u=ciNum(d.unit||(f?({Tractor:f.tractor,Trailer:f.trailer,Moffett:f.moffett,'Box truck':f.box||f.tractor,'Straight truck':f.box||f.tractor})[d.type]:''));
  const ok=x=>(!(x.probs||[]).length||x.probs.includes(d.prob))&&(x.minor||d.sev==='Out of service');
  /* vendors set to certain unit numbers (Ryder, Penske leases) come first, then by kind of unit in list order */
  const ow=u?rpOwner(u).toLowerCase():'';
  /* unit numbers first, then the unit's owner in Fleetio (Penske, Ryder), then kind of unit, in list order */
  const v=vendors().find(x=>venUnits(x).length&&u&&venUnits(x).includes(u)&&ok(x))||(ow?vendors().find(x=>venOwners(x).includes(ow)&&ok(x)):null)||vendors().find(x=>!venUnits(x).length&&!venOwners(x).length&&(x.kinds||[]).includes(d.type)&&ok(x));if(v)return v.name;
  if((d.type==='Trailer'||d.type==='Straight truck')&&d.prob!=='Tires'&&d.sev==='Out of service')return LOVES;return ''}
const RP={sel:{},busy:''};
/* managers = admins or anyone with a page besides Check-in; check-in-only staff can report and email, not close or reroute */
const rpMgr=()=>isMgr(me);
/* ---- the repairs view on the Check-in page ---- */
function rRepairs(){rpLovesSync();
  /* pick up problems other people reported since this page loaded (it used to only load once per visit to the hub) */
  if(!PREVIEW&&CI.rows&&!CI.rl&&Date.now()-(CI.at||0)>60000){CI.rl=1;ciLoad(true).finally(()=>{CI.rl=0;if(view.tab==='repairs'||CI.view==='repairs'||view.tab==='equip')render()})}if(typeof EQ!=='undefined'&&!EQ.fleet&&!EQ.busy&&!EQ.err)eqLoad().then(()=>{if(CI.view==='repairs')render()});if(!T.trk&&!T.trkBusy&&!T.trkErr)thdTracker().then(()=>{if(CI.view==='repairs')render()}).catch(()=>{});const D=(CI.defs||[]).filter(x=>x.status!=='Fixed'),V=vendors(),me1=String(me||'').split('@')[0];
  const loc=u=>{const f=typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===u);return f&&f.loc||''};
  const sd=d=>String(d||'').replace(/\/\d{4}$/,'');
  const row=(x,chk)=>`<tr>${chk?`<td><input type="checkbox" data-rpsel="${esc(x.id)}" ${RP.sel[x.id]!==false?'checked':''}></td>`:''}<td><b>${esc(x.type)} ${esc(x.unit)}</b>${x.status==='Open'&&x.vendor?`<div style="margin-top:4px"><input class="in" data-rploc="${esc(x.id)}" list="rpl-${esc(x.id)}" value="${esc(x.loc||RP_FDC)}" title="Where the unit is: pick one or type an address" style="width:300px;max-width:100%;font-size:12px;padding:3px 6px">${rpLocDL('rpl-'+x.id,x.unit)}</div>`:`<div class="sub" style="margin:0">${esc(x.loc||RP_FDC)}</div>`}</td><td>${esc(x.prob||'')}${x.prob?' · ':''}<span class="tag ${x.sev==='Out of service'?'bad':''}">${esc(x.sev)}</span><div>${esc(x.what)}</div></td><td>${esc(sd(x.date))}<div class="sub" style="margin:0">${esc(x.name||whoName(x.by)||'')}</div></td>
    <td style="white-space:nowrap">${x.status==='Open'&&rpMgr()&&rpAlts(x).length?`<select class="in" data-rpven="${esc(x.id)}" style="max-width:190px;margin:0 6px 4px 0" title="Send to a different vendor">${[x.vendor,...rpAlts(x)].map(n=>`<option ${n===x.vendor?'selected':''}>${esc(n)}</option>`).join('')}</select><br>`:''}${typeof ruLine==='function'&&x.stage?ruLine(x)+'<br>':''}${x.status==='Sent'?`<span class="tag warn">Sent ${esc(sd(x.sentAt))}${x.sentBy?' · '+esc(whoName(x.sentBy)):''}</span> `:''}${x.vendor&&x.status==='Open'?`<button class="btn ghost sm" data-rp="mail" data-v="${esc(x.vendor)}" data-id="${esc(x.id)}" title="Email just this unit">Email</button> <button class="btn ghost sm" data-rp="sent" data-v="${esc(x.vendor)}" data-id="${esc(x.id)}">Sent</button> `:''}${x.status==='Sent'&&isAdmin()?`<button class="btn ghost sm" data-askupd="${esc(x.id)}" title="Email the manager for a status update">Ask for update</button> `:''}${typeof ruBtn==='function'?ruBtn(x):''}${rpMgr()?`<button class="btn ghost sm" data-rp="fixed" data-id="${esc(x.id)}">${RP.arm===x.id?'Tap again: fixed':'Fixed'}</button>`:''}</td></tr>`;
  const tbl=(rows,chk)=>`<div class="scroll"><table class="t"><thead><tr>${chk?'<th></th>':''}<th>Unit</th><th>Problem</th><th>Reported</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  let out=`<div class="cihead">${view.tab==='repairs'?'':'<button class="btn ghost sm" data-rp="back">‹ Check-in</button>'}<h1 style="margin:0;flex:1">${view.tab==='repairs'?'Repairs':'Repairs to send'}</h1><button class="btn red sm" data-rp="add">+ Report a problem</button></div>
  <div class="card spad" style="padding:10px 14px"><span>Estes contact on your emails: <b>${esc(rpPoc()||'none set')}</b></span><p class="sub" style="margin:4px 0 0">${rpPoc()?'Set by Dave or Erik on Settings › Access.':'Dave or Erik can add yours on Settings › Access. Until then your Outlook signature covers it.'}</p></div>
  <ol class="sub" style="margin:0 0 12px;padding-left:20px;line-height:1.6"><li>Check where each unit is (the box under it). Pick one or type an address.</li><li><b>Email checked</b> for several units, or <b>Email</b> on one row. Outlook opens with To, CC and subject filled in.</li><li>Click in the body and press <b>Ctrl+V</b>. The whole formatted email pastes in. Add anyone else for that location.</li><li>Send it. Clicking Email marks the units sent here; tap <b>Undo</b> if you didn't send it. (Used Copy instead? Tap <b>Sent</b> after.)</li></ol>`;
  [...V,venLoves()].forEach(v=>{const open0=D.filter(x=>x.vendor===v.name&&x.status==='Open'),open=rpUniq(open0),sent=rpUniq(D.filter(x=>x.vendor===v.name&&x.status==='Sent')),twice=open.filter(x=>open0.filter(y=>rpKey(y)===rpKey(x)).length>1);
    out+=`<div class="card spad"><div class="bar" style="margin:0 0 6px"><h2 class="sh" style="margin:0;flex:1">${esc(v.loves?'Loves':v.name)} <span class="tag ${open.length?'bad':'ok'}">${open.length} to send</span></h2>
      ${open.length?`<button class="btn red sm" data-rp="mail" data-v="${esc(v.name)}">Email checked</button><button class="btn ghost sm" data-rp="copy" data-v="${esc(v.name)}">Copy</button><button class="btn ghost sm" data-rp="sent" data-v="${esc(v.name)}">${RP.busy===v.name?'Saving…':'Mark checked sent'}</button>`:''}</div>
      <p class="sub" style="margin:0 0 6px">${v.loves?'Already added to the Loves tracker; this is the email to go with it. ':''}To: ${esc(v.to||'not set')}${v.cc?' · CC: '+esc(v.cc):''}${!v.to?' · set it on Settings':` <button class="btn ghost sm" data-rp="addr" data-v="${esc(v.name)}">Copy To</button>${v.cc?` <button class="btn ghost sm" data-rp="addrcc" data-v="${esc(v.name)}">Copy CC</button>`:''}`}${v.phone?'<br>Call: '+esc(v.phone):''}${v.esc?'<br>Escalations: '+esc(v.esc):''}</p>
      ${open.length?tbl(open.map(x=>row(x,1)),1):'<p class="sub" style="margin:0">Nothing to send.</p>'}${twice.length?`<p class="sub" style="margin:6px 0 0">${esc(twice.map(x=>x.type+' '+x.unit+' ('+(x.prob||x.what||'')+') was reported '+open0.filter(y=>rpKey(y)===rpKey(x)).length+' times').join('; '))}. It's one repair: one line in the email, and sending or fixing it covers every report.</p>`:''}
      ${sent.length?`<p class="sub" style="margin:10px 0 4px"><b>Sent, waiting on the repair (${sent.length})</b></p>${tbl(sent.map(x=>row(x,0)),0)}`:''}${v.loves?rpTrkList():''}</div>`});
  const none=D.filter(x=>!x.vendor&&x.sev!=='Cosmetic');
  out+=`  <div class="card spad"><h2 class="sh">No vendor set <span class="tag">${none.length}</span></h2><p class="sub" style="margin:0 0 6px">Problems that don't match a vendor on Settings, or older check-ins from before vendors were set. Handle them the usual way and tap Fixed.</p>${none.length?tbl(none.map(x=>row(x,0)),0):'<p class="sub" style="margin:0">None.</p>'}</div>`;
  return out}
/* the same unit, vendor and problem reported more than once is ONE repair: one line on the page and in the email, one count everywhere.
   Sending or fixing it covers every report of it. (audit 12/23: badge said 4, Equipment said 3) */
const rpKey=x=>[String(x.unit||'').toUpperCase(),x.vendor||'',String(x.prob||x.what||'').trim().toLowerCase()].join('|');
function rpUniq(L){const m=new Map();L.forEach(x=>{const k=rpKey(x),o=m.get(k);if(!o||(pd(x.date)||0)>(pd(o.date)||0))m.set(k,x)});return [...m.values()]}
function rpSibs(x){return (CI.defs||[]).filter(y=>y.id!==x.id&&y.status===x.status&&rpKey(y)===rpKey(x))}
/* the count every page shows: open repairs with a vendor, one per unit + problem */
function rpToSend(mine){const ok=u=>!mine||(typeof eqMine==='function'&&eqMine(String(u||'').toUpperCase()));return rpUniq((CI.defs||[]).filter(x=>x.status==='Open'&&x.vendor&&x.sev!=='Cosmetic'&&ok(x.unit)))}
function rpPicked0(vn,id){const ids=id?String(id).split(','):null;return (CI.defs||[]).filter(x=>x.vendor===vn&&(id?ids.includes(x.id)&&x.status!=='Fixed':x.status==='Open'&&RP.sel[x.id]!==false))}
function rpPicked(vn,id){const L=rpPicked0(vn,id),out=[...L];L.forEach(x=>rpSibs(x).forEach(y=>{if(y.vendor===vn&&!out.includes(y))out.push(y)}));return out}
function rpBody(vn,id){return rpMail(vn,rpUniq(rpPicked(vn,id)).map(rpDefRow)).text}
/* ---- the email itself: THD wants their serial (last 6 of the VIN), OOS date, a short description and a carrier contact ---- */
/* no Fleetio list loaded = no VINs: don't build the email (12/26: managers' emails went out with no VIN) */
function rpFleetReady(){if(typeof EQ==='undefined'||EQ.fleet)return true;if(!EQ.busy)eqLoad(true).then(()=>render());toast(EQ.err&&EQ.err!=='none'?'The Fleetio report didn\'t load ('+EQ.err+'), so VINs would be missing. Email not made.':'Loading the Fleetio report for VINs. Tap again in a few seconds.');return false}
const rpFleet=u=>typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===String(u).toUpperCase())||null;
const rpSN=(u,type)=>{const f=rpFleet(u);if(f&&f.vin)return f.vin.replace(/[^A-Z0-9]/g,'').slice(-6);return /trailer/i.test(type||'')&&/^\d{6}$/.test(String(u))?String(u):''};
/* Fleetio's "Ownership Custom" column: Home Depot, Penske, Ryder, Estes Leasing */
const rpOwner=u=>{const f=rpFleet(u);return f&&f.owner||''};
const rpThd=u=>/home depot/i.test(rpOwner(u));
const rpRoad=r=>(r.loc||RP_FDC)!==RP_FDC;
/* tire sizes added to tire emails; change them on Settings › Repair vendors */
const TIRE_DEF={Trailer:'295/75/22.5',Moffett:'31X15.50-15'};
function tireSizes(){try{return Object.assign({},TIRE_DEF,JSON.parse((S.cfg&&S.cfg['tire sizes'])||'{}'))}catch(e){return {...TIRE_DEF}}}
const venOwners=v=>String(v.owners||'').split(/[,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
/* a vendor's account number, when it applies: Home Depot units only, certain kinds, roadside only (not at the FDC) */
function rpAcct(v,R){if(!v||!String(v.acct||'').trim())return null;
  const ok=R.filter(r=>(!v.acctThd||rpThd(r.unit))&&(!(v.acctKinds||[]).length||v.acctKinds.includes(r.kind))&&(!v.acctRoad||rpRoad(r)));
  return ok.length?{label:v.acctLabel||((v.loves?"Love's":v.name)+' account #'),acct:String(v.acct).trim(),units:ok,all:ok.length===R.length}:null}
const rpLoc=u=>{const f=rpFleet(u);const l=f&&f.loc||'';return !l||/5824|FDC|GRAND PRAI/i.test(l)?'FDC 5824, Grand Prairie':l};
function rpContacts(){try{return JSON.parse((S.cfg&&S.cfg['repair contacts'])||'{}')||{}}catch(e){return {}}}
function rpPoc(){return rpContacts()[String(me||'').toLowerCase()]||''}
const rpDays=d=>{const t=pd(d);return t?Math.max(0,Math.round((Date.now()-t)/864e5)):''};
function rpDefRow(x){const f=rpFleet(x.unit),oos=x.sev==='Out of service';
  return {sn:rpSN(x.unit,x.type),unit:x.unit,kind:x.type,loc:x.loc||RP_FDC,vin:f&&f.vin||'',plate:f&&f.plate||'',ymm:f&&f.ymm||'',what:[f&&f.ymm,x.type].filter(Boolean).join(' '),prob:x.prob||'',desc:x.what,
    isOos:oos,oos:oos?'Yes, since '+x.date.replace(/\/\d{4}$/,''):'No, '+String(x.sev).toLowerCase(),date:x.date,days:rpDays(x.date),
    tag:oos?(x.tag==='No'?'Not yet':x.tag!=='Yes'?'Not recorded':'Yes, '+ciTagSpot(x.type).replace(/^on /,'on the ').replace('the the','the')):'',owner:f&&f.owner||'',tire:x.prob==='Tires'?(tireSizes()[x.type]||''):'',by:x.name?x.name+' (driver), at check-in':(x.by?x.by+', '+(x.rec==='Reported outside check-in'?'found outside check-in':'at check-in'):''),stat:''}}
function rpTrkRow(o){const u=String(o['Unit #']).toUpperCase(),f=rpFleet(u),ty=/not in list/i.test(o['Unit Type']||'')||!o['Unit Type']?(f?eqKind(f.type):'Trailer'):o['Unit Type'];
  return {sn:rpSN(u,ty),unit:u,kind:ty,loc:RP_FDC,vin:f&&f.vin||'',plate:f&&f.plate||'',ymm:f&&f.ymm||'',what:[f&&f.ymm,ty].filter(Boolean).join(' '),prob:o['Repair Category']||'',desc:o['Reason / Complaint']||'',
    isOos:true,oos:'Yes, since '+String(o['Date Down']||'?').replace(/\/\d{4}$/,''),date:o['Date Down']||'',days:rpDays(o['Date Down']),tag:'',by:'',owner:f&&f.owner||'',tire:/tire/i.test(o['Repair Category']||'')?(tireSizes()[ty]||''):'',stat:[o['Repair Status'],o['ETC Date']?'ETC '+o['ETC Date']:''].filter(Boolean).join(', ')}}
function rpMail(vn,R,follow){const poc=rpPoc(),n=R.length,O=R.filter(r=>r.isOos),locs=[...new Set(R.map(r=>r.loc||RP_FDC))],loc=locs.length===1?locs[0]:'the locations below';
  const tagged=O.length&&O.every(r=>/^Yes/.test(r.tag||''));
  const intro=follow?`Please send an update and a ready date on ${n>1?'these '+n+' units':'this unit'} from the Loves tracker, at ${loc}.`:`Please set up repair on ${n>1?'these '+n+' units':'this unit'} at ${loc}.${O.length?(n>1?(tagged?' Out-of-service units are red tagged.':''):(tagged?' It is out of service and red tagged.':' It is out of service.')):''}`;
  const acct=rpAcct(venByName(vn),R);
  const html=rpRich(R,intro,follow,poc,acct);
  const kn=r=>/trailer/i.test(r.kind||'')?'Trailer':/tractor/i.test(r.kind||'')?'Tractor':(r.kind||'Unit');
  const text=`Hello,\n\n${intro}\n\n${R.map(r=>[`${kn(r)}: ${r.unit}`,r.sn&&r.sn!==r.unit?`THD serial: ${r.sn}`:'',r.vin?`VIN: ${r.vin}`:'',r.plate?`Plate: ${r.plate}`:'',`Problem: ${r.prob||'Repair'}${r.desc?' - '+r.desc:''}`,r.tire?`Tire size: ${r.tire}`:'',
    r.isOos?`Status: OUT OF SERVICE since ${r.date}${r.tag?' - red tagged: '+r.tag:''}`:`Status: still running (${r.oos.replace(/^No, /,'')})`,locs.length>1?`Location: ${r.loc||RP_FDC}`:'',r.stat?`Last status: ${r.stat}`:''].filter(Boolean).join('\n')).join('\n\n')}${locs.length===1?'\n\nLocation: '+locs[0]:''}${acct?`\n\n${acct.label}: ${acct.acct}${acct.all?'':' (units '+acct.units.map(r=>r.unit).join(', ')+')'}`:''}${poc?'\n\nEstes contact: '+poc:''}`;
  return {html,text}}
/* the formatted email: option A (one table) for several units, option B (a card) for one unit */
function rpRich(R,intro,follow,poc,acct){const F="font-family:Arial,sans-serif;mso-ascii-font-family:Arial;mso-hansi-font-family:Arial;font-size:11pt;color:#2B2B2B",sp=(t,x)=>`<span style="${F}${x||''}">${t}</span>`,e=esc;
  const pill=t=>`<span style="${F};font-size:9.5pt;font-weight:bold;color:#C8102E">${t}</span>`;  /* red words, no white text: Outlook drops white text on paste */
  const mono=t=>`<span style="font-family:Consolas,'Courier New',monospace;font-size:10.5pt;color:#2B2B2B">${e(t)}</span>`;
  const kindName=r=>/trailer/i.test(r.kind||'')?'Trailer':/tractor/i.test(r.kind||'')?'Tractor':(r.kind||'Unit');
  const head=`<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td bgcolor="#FFB81C" style="background:#FFB81C;padding:12px 16px">${sp('<b>Estes 640 Dallas &nbsp;|&nbsp; '+(follow?'Repair follow-up':'Repair request')+'</b>',';font-size:14pt;font-weight:bold')}<br>${sp(R.length+' unit'+(R.length>1?'s':'')+' &nbsp;&middot;&nbsp; '+e(new Set(R.map(r=>r.loc||RP_FDC)).size>1?'Several locations':(R[0].loc||RP_FDC))+' &nbsp;&middot;&nbsp; '+todayStr(),';font-size:10pt')}</td></tr></table>`;
  const top=`${head}<p style="${F};margin:14px 0">${sp('Hello,')}<br><br>${sp(e(intro))}</p>`;
  const bill=acct?`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:14px"><tr><td style="border-left:4px solid #FFB81C;padding:6px 12px">${sp('<b>Billing</b>',';font-size:10pt;font-weight:bold')}<br>${sp('<b>'+e(acct.label)+':</b> '+e(acct.acct)+(acct.all?'':' (for '+e(acct.units.map(r=>r.unit).join(', '))+')'),';font-size:10.5pt')}</td></tr></table>`:'';
  const foot=bill+`${poc?`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:14px"><tr><td style="border-left:4px solid #FFB81C;padding:6px 12px">${sp('<b>Estes contact</b>',';font-size:10pt;font-weight:bold')}<br>${sp(e(poc),';font-size:10pt')}</td></tr></table>`:''}`;  /* no closing line: the manager's own Outlook signature ends the email */
  const oosCell=r=>r.isOos?`${pill('OUT OF SERVICE')}<br>${sp('Since '+e(r.date)+(r.days!==''?' ('+r.days+' day'+(r.days===1?'':'s')+')':''),';font-size:10pt')}`:sp('Still running, '+e(r.oos.replace(/^No, /,'')),';font-size:10pt');
  if(R.length>1){
    const th=t=>`<td bgcolor="#FFE3A3" style="background:#FFE3A3;padding:7px 9px;border:1px solid #D0CCC4;border-bottom:2px solid #FFB81C">${sp('<b>'+t+'</b>',';font-size:9.5pt;font-weight:bold')}</td>`;
    const td=t=>`<td style="padding:7px 9px;border:1px solid #D0CCC4;vertical-align:top">${t}</td>`;
    const last=follow?'Your last status':'Red tagged';
    const many=new Set(R.map(r=>r.loc||RP_FDC)).size>1,tire=R.some(r=>r.tire);
    return top+`<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr>${['THD serial','Full VIN','Unit',...(many?['Location']:[]),'Problem',...(tire?['Tire size']:[]),'Out of service',last].map(th).join('')}</tr>`+
      R.map(r=>`<tr>${td(sp('<b>'+e(r.sn||r.unit)+'</b>',';font-size:12pt;font-weight:bold')+(r.sn&&r.sn!==r.unit?'<br>'+sp('Estes '+e(r.unit),';font-size:9pt;color:#666666'):''))}${td(r.vin?mono(r.vin):sp('Not in Fleetio',';font-size:10pt;color:#666666'))}${td(sp('<b>'+e(kindName(r)+' '+r.unit)+'</b>',';font-size:10pt;font-weight:bold')+(r.ymm?'<br>'+sp(e(r.ymm),';font-size:9pt;color:#666666'):'')+(r.plate?'<br>'+sp('Plate '+e(r.plate),';font-size:9pt;color:#666666'):'')+(r.owner?'<br>'+sp('Owner '+e(r.owner),';font-size:9pt;color:#666666'):''))}${many?td(sp(e(r.loc||RP_FDC),';font-size:10pt')):''}${td(sp('<b>'+e(r.prob)+'</b>',';font-size:10pt;font-weight:bold')+'<br>'+sp(e(r.desc),';font-size:10pt'))}${tire?td(sp(e(r.tire||''),';font-size:10pt')):''}${td(oosCell(r))}${td(sp(e(follow?(r.stat||'None yet'):(r.tag||'n/a')),';font-size:10pt'))}</tr>`).join('')+`</table>`+foot}
  const r=R[0],rows=[['Full VIN',r.vin?mono(r.vin):sp('Not in Fleetio',';color:#666666')],['Unit',sp('<b>'+e(kindName(r)+' '+r.unit)+'</b>'+(r.ymm||r.plate?e('  ·  '+[r.ymm,r.plate?'plate '+r.plate:''].filter(Boolean).join('  ·  ')):''))],
    ...(r.owner?[['Owner',sp(e(r.owner))]]:[]),['Problem',sp('<b>'+e(r.prob)+'</b>: '+e(r.desc))],...(r.tire?[['Tire size',sp('<b>'+e(r.tire)+'</b>')]]:[]),['Out of service',r.isOos?sp('Since '+e(r.date)+(r.days!==''?' ('+r.days+' day'+(r.days===1?'':'s')+')':'')):sp('No, still running ('+e(r.oos.replace(/^No, /,''))+')')],
    ...(follow?[['Your last status',sp(e(r.stat||'None yet'))]]:[['Red tagged',sp(e(r.tag||'n/a'))]]),['Location',sp(e(r.loc||RP_FDC))],...(r.by?[['Reported by',sp(e(r.by))]]:[])];
  return top+`<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #D0CCC4"><tr><td colspan="2" bgcolor="#FFE3A3" style="background:#FFE3A3;padding:9px 12px;border-bottom:2px solid #FFB81C">${sp('<b>'+kindName(r)+' &nbsp;'+e(r.sn||r.unit)+'</b>',';font-size:13pt;font-weight:bold')}${r.sn?' &nbsp;'+sp('THD serial (last 6 of VIN)',';font-size:9.5pt;color:#555555'):''}${r.isOos?' &nbsp;'+pill('OUT OF SERVICE'):''}</td></tr>`+
    rows.map(([k,v])=>`<tr><td width="130" bgcolor="#F7F5F0" style="background:#F7F5F0;padding:6px 12px;border-top:1px solid #EEEAE2">${sp(k,';font-size:9.5pt;color:#666666')}</td><td style="padding:6px 12px;border-top:1px solid #EEEAE2">${v}</td></tr>`).join('')+`</table>`+foot}
/* a draft email file: opens in Outlook as a new, unsent email with To, CC, subject and the formatted body */
function rpDraft(v,m,subj){const b64=str=>btoa(unescape(encodeURIComponent(str))).replace(/.{76}/g,'$&\r\n');
  const html=`<html><head><meta charset="utf-8"></head><body>${m.html}</body></html>`;
  const eml=[`To: ${v.to||''}`,...(v.cc?[`Cc: ${v.cc}`]:[]),`Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subj)))}?=`,'X-Unsent: 1','MIME-Version: 1.0','Content-Type: text/html; charset="utf-8"','Content-Transfer-Encoding: base64','',b64(html)].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([eml],{type:'message/rfc822'}));a.download=subj.replace(/[^\w\- ]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)+'.eml';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  toast('Email ready: click the download (bottom of Chrome) and it opens in Outlook filled out. Add your signature (Insert › Signature) and Send.',11000)}
/* copy the formatted email; Outlook keeps the table when pasted */
async function rpClip(m){try{if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([m.html],{type:'text/html'}),'text/plain':new Blob([m.text],{type:'text/plain'})})]);return 'html'}}catch(e){}
  try{await navigator.clipboard.writeText(m.text);return 'text'}catch(e){return ''}}
async function rpSend(v,m,subj,copyOnly,mode){v={...v,cc:ccBoss(v.cc,v.to)};if(mode==='draft')return rpDraft(v,m,subj);
  if(!copyOnly){const got=await rpClip(m);const u=`mailto:${encodeURIComponent(v.to||'').replace(/%2C/gi,',').replace(/%20/g,'').replace(/%40/g,'@')}?${v.cc?'cc='+encodeURIComponent(v.cc).replace(/%40/g,'@')+'&':''}subject=${encodeURIComponent(subj)}${got==='html'?'':'&body='+encodeURIComponent(m.text)}`;
    mailGo(u);toast(got==='html'?'Email opened with To, CC and subject. Click in the body and press Ctrl+V. Send it. The hub marked it sent.':'Email opened. Send it. The hub marked it sent.',10000);return}const got=copyOnly?await rpClip(m):'';if(copyOnly){toast(got?`Copied${got==='html'?' with the table':''}. To: ${v.to||'(not set)'} · Subject: ${subj}`:'Copy failed, select the text by hand');return}
  const u=`mailto:${encodeURIComponent(v.to||'').replace(/%2C/gi,',').replace(/%20/g,'').replace(/%40/g,'@')}?${v.cc?'cc='+encodeURIComponent(v.cc).replace(/%40/g,'@')+'&':''}subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(m.text)}`;
  if(u.length>1900){await rpClip(m);toast('Too many units to open directly. The email is copied with the table: start a new email and press Ctrl+V.',9000);return}
  mailGo(u);toast('Email opened with everything filled in. Nothing sends until you click Send. The hub marked it sent.',9000)}
/* Clicking Email marks the units Sent right away (the step people forgot). Undo for a few seconds in case it didn't go out. */
async function rpAutoSent(L){L=L.filter(x=>x.status==='Open');if(!L.length)return;
  const by=String(me||'').split('@')[0],at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{for(const x of L)await defWrite(x.id,{Q:by,R:at});logAdd(L.map(x=>['Repairs',x.type+' '+x.unit,'Emailed','Open','Sent to '+x.vendor]));L.forEach(x=>{const y=CI.defs.find(z=>z.id===x.id);if(y){y.status='Sent';y.sentBy=by;y.sentAt=at}});render();
    if(typeof eqFleetAsk==='function')setTimeout(()=>eqFleetAsk([...new Set(L.map(x=>x.type+'|'+x.unit))].map(k=>k.split('|')),'Out of Service'),600)}
  catch(e){return toast('Email opened, but not marked sent: '+e.message+'. Use Sent after you send it.',8000)}
  document.querySelectorAll('.toast.rpundo').forEach(t=>t.remove());
  const t=document.createElement('div');t.className='toast rpundo';t.style.cssText='display:flex;gap:10px;align-items:center';
  t.innerHTML=`<span>Marked ${L.length===1?esc(L[0].unit):L.length+' units'} sent. Didn't send it?</span><button class="btn ghost sm" style="background:#fff">Undo</button>`;
  document.body.appendChild(t);const kill=setTimeout(()=>t.remove(),15000);
  t.querySelector('button').onclick=async()=>{clearTimeout(kill);t.remove();
    try{for(const x of L)await defWrite(x.id,{Q:'',R:''});logAdd(L.map(x=>['Repairs',x.type+' '+x.unit,'Emailed','Sent to '+x.vendor,'Undone (not sent)']));L.forEach(x=>{const y=CI.defs.find(z=>z.id===x.id);if(y){y.status='Open';y.sentBy='';y.sentAt=''}});render();toast('Back to “to send”')}
    catch(e){toast('Undo failed: '+e.message)}}}
async function rpMark(vn,id,how){const L=rpPicked(vn,id);if(!L.length)return toast('Check at least one');RP.busy=vn;render();
  const by=String(me||'').split('@')[0],at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{for(const x of L)await defWrite(x.id,how?{Q:by,R:at,U:'At the shop'}:{Q:by,R:at});logAdd(L.map(x=>['Repairs',x.type+' '+x.unit,how||'Marked sent','Open',(how?how+': ':'Sent to ')+x.vendor]));
    L.forEach(x=>{const y=CI.defs.find(z=>z.id===x.id);if(y){y.status='Sent';y.sentBy=by;y.sentAt=at;if(how)y.stage='At the shop'}});toast(`Marked ${L.length} sent`);
    if(typeof eqFleetAsk==='function')eqFleetAsk([...new Set(L.map(x=>x.type+'|'+x.unit))].map(k=>k.split('|')),'Out of Service')}
  catch(e){toast('Not saved: '+e.message)}RP.busy='';render()}
async function rpFixed(id,auto){if(!auto&&!rpMgr())return toast('Only managers can mark repairs fixed');const x=(CI.defs||[]).find(y=>y.id===id);if(!x)return;
  let warned=0;const by=auto?'Loves tracker':String(me||'').split('@')[0],at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{await defWrite(id,{K:'Fixed',M:by,N:at});logAdd([['Repairs',x.type+' '+x.unit,'Fixed',x.status,auto?'Fixed (off the Loves tracker)':'Fixed']]);x.status='Fixed';x.closedBy=by;x.closedAt=at;if(!auto&&typeof eqFleetAsk==='function')setTimeout(()=>eqFleetAsk([[x.type,x.unit]],'Active'),400);
    /* Loves: a hub "Fixed" also checks the unit off the tracker (the tracker script then archives it) */
    if(!auto&&x.vendor===LOVES&&!PREVIEW){try{const f=await trkFresh(),cc=f.h.findIndex(h=>/^estes (check-?off|review)/i.test(h))+1,hit=f.rows.filter(r=>String(r.o['Unit #']).toUpperCase()===x.unit&&!r.o['Date Returned to Service']);
      const ok=hit.filter(r=>/ready for pickup|returned to service/i.test(String(r.o['Repair Status']||'')));   /* 12/26 audit: same rule as Check-Off (Dave 12/23), only a repair Loves has finished */
      if(hit.length>ok.length)warned=1,toast(`Fixed here. Loves still shows ${hit.find(r=>!ok.includes(r)).o['Repair Status']||'no status'} on the tracker, so it wasn't checked off there.`,8000);
      if(cc&&ok.length){await trkPut(ok.map(r=>({range:`'Repair Tracker'!${colL(cc)}${r.row}`,values:[['Yes']]})));setTimeout(()=>thdTracker().catch(()=>{}),70000)}}catch(e){toast('Fixed here, but the Loves tracker didn\'t update: '+e.message,8000)}}
    if(!auto&&!warned)toast(`${x.unit} marked fixed${x.vendor===LOVES?' and checked off on the Loves tracker':''}`)}catch(e){toast('Not saved: '+e.message)}render()}
/* the other way: a Loves unit the hub added that's no longer on the tracker (checked off and archived) is fixed */
function rpLovesSync(){if(!rpMgr()||!T.trk||T.trkErr||!T.trk.length||!CI.defs||RP.syncAt===T.trkAt)return;RP.syncAt=T.trkAt;
  const on=new Set(T.trk.map(o=>String(o['Unit #']||'').toUpperCase()).filter(Boolean));
  (CI.defs||[]).filter(x=>x.vendor===LOVES&&x.status!=='Fixed'&&/^Added/.test(x.loves||'')&&!on.has(x.unit)).forEach(x=>rpFixed(x.id,true))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rp]');if(!b)return;e.stopPropagation();const a=b.dataset.rp,vn=b.dataset.v;
  if(a==='back'){CI.view='';render()}else if(a==='open'){CI.view='repairs';CI.f=null;render();window.scrollTo(0,0)}
  else if(a==='mail'||a==='copy'){const v=venByName(vn),id=b.dataset.id;if(!v)return;const L=rpPicked(vn,id);if(!L.length)return toast('Check at least one');if(!rpFleetReady())return;
    
    const U=rpUniq(L),subj=`${v.subject||'Estes 640 Dallas | Repair'}${U.length===1?' | '+U[0].type+' '+(rpSN(U[0].unit,U[0].type)||U[0].unit):' | '+U.length+' units'} | ${todayStr()}`;
    rpSend(v,rpMail(vn,U.map(rpDefRow)),subj,a==='copy',b.dataset.mode);if(a==='mail')rpAutoSent(L)}
  else if(a==='sent')rpMark(vn,b.dataset.id);
  else if(a==='atven'){const L=rpPicked(vn,b.dataset.id);if(!L.length)return;if(!confirm(`${L[0].type} ${L[0].unit}: ${vn} already has it?\n\nNo email goes out. It's marked sent to ${vn} and moves to Down: get it back.`))return;rpMark(vn,b.dataset.id,'At vendor already')}
  else if(a==='addr'||a==='addrcc'){const v=venByName(vn)||{},t=a==='addr'?v.to:v.cc;navigator.clipboard.writeText(t||'').then(()=>toast('Copied: '+t),()=>toast(t))}
  else if(a==='add')rpAddOpen('');else if(a==='addu')rpAddOpen(b.dataset.u||'');
  else if(a==='fixed'){const id=b.dataset.id;if(RP.arm!==id){RP.arm=id;render();setTimeout(()=>{if(RP.arm===id){RP.arm='';render()}},5000)}else{RP.arm='';const x=(CI.defs||[]).find(y=>y.id===id),sib=x?rpSibs(x).map(y=>y.id):[];(async()=>{await rpFixed(id);for(const s_ of sib)await rpFixed(s_)})()}}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rpsel)RP.sel[t.dataset.rpsel]=t.checked});
/* ---- Settings card ---- */
/* account number fields for one vendor; f = 'data-vf="i"' or 'data-vfl' */
function acctEd(f,v,kinds,i){const att=k=>f==='data-vfl'?`data-vfl="${k}"`:`${f} data-f="${k}"`,cb=(k,l)=>`<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 4px 0;font-weight:400"><input type="checkbox" data-vacb="${i}" data-k="${k}" ${v[k]?'checked':''}>${l}</label>`;
  return `<div class="form" style="grid-template-columns:1fr 1fr;margin-top:6px"><label>Account # on the email (blank = none)<input class="in" ${att('acct')} value="${esc(v.acct||'')}"></label><label>Account label<input class="in" ${att('acctLabel')} value="${esc(v.acctLabel||'')}" placeholder="${esc((v.loves?"Love's":v.name||'Vendor')+' account #')}"></label></div>
  <div style="font-size:13px">${cb('acctThd','Only on Home Depot units')}${cb('acctRoad','Only on roadside calls (not at the FDC)')}${kinds?`<br><b>Account only for:</b> ${kinds} <span class="sub">(none checked = every kind)</span>`:''}</div>`}
function venCard(){if(!view.venEdit){view.venEdit=JSON.parse(JSON.stringify(vendors()));view.venLoves=JSON.parse(JSON.stringify(venLoves()))}const V=view.venEdit,LV=view.venLoves,K=CI_UNITS;
  const ck=(i,f,o,on)=>`<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 4px 0;font-weight:400"><input type="checkbox" data-vck="${i}" data-f="${f}" data-o="${esc(o)}" ${on?'checked':''}>${esc(o)}</label>`;
  return `<div class="card spad" id="sVen"><h2 class="sh">Repair vendors</h2><p class="sub" style="margin:0 0 10px">Where check-in defects go. The first vendor that matches the unit and the problem gets it. Anything left that's a trailer or straight truck out of service (not tires) goes on the Loves tracker. Cosmetic problems never go anywhere. Managers send the emails from their own mail from Check-in › Repairs to send.</p>
  ${(()=>{const sel=view.venI==='L'||view.venI==='T'?view.venI:Math.min(+view.venI||0,V.length-1);view.venSel=sel;
    return `<div class="egpills">${V.map((v,i)=>`<button type="button" data-ven="pick" data-i="${i}" class="${sel===i?'on':''}">${i+1}. ${esc(v.name||'New vendor')}</button>`).join('')}<button type="button" data-ven="pick" data-i="L" class="${sel==='L'?'on':''}">Loves</button><button type="button" data-ven="pick" data-i="T" class="${sel==='T'?'on':''}">Tire sizes</button></div>
    <p class="sub" style="margin:-4px 0 10px">Numbered in the order they're checked: the first vendor that matches gets the repair.</p>`})()}
  ${V.map((v,i)=>view.venSel!==i?'':`<div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><div class="bar" style="margin:0 0 6px"><b style="flex:1">${i+1}. ${esc(v.name||'')}</b>${i?`<button class="btn ghost sm" data-ven="up" data-i="${i}">Move up</button>`:''}<button class="btn ghost sm" data-ven="del" data-i="${i}">Remove</button></div>
    <div class="form" style="grid-template-columns:1fr 1fr"><label>Vendor name<input class="in" data-vf="${i}" data-f="name" value="${esc(v.name)}"></label><label>Subject<input class="in" data-vf="${i}" data-f="subject" value="${esc(v.subject||'')}"></label>
    <label>To (emails, comma between)<input class="in" data-vf="${i}" data-f="to" value="${esc(v.to||'')}"></label><label>CC<input class="in" data-vf="${i}" data-f="cc" value="${esc(v.cc||'')}"></label>
    <label>Phone (shown to managers, not emailed)<input class="in" data-vf="${i}" data-f="phone" value="${esc(v.phone||'')}"></label><label>Escalations (shown to managers)<input class="in" data-vf="${i}" data-f="esc" value="${esc(v.esc||'')}"></label></div>
    <label class="sub" style="display:block;margin:6px 0 0">Only these unit numbers (comma between). Leave blank to go by kind of unit below. Unit numbers win over kinds.<input class="in" data-vf="${i}" data-f="units" value="${esc(v.units||'')}" style="width:100%;margin-top:4px" placeholder="e.g. 757703, 771833, 772737"></label>
    <div style="margin:6px 0 0;font-size:13px"><b>Units:</b> ${K.map(o=>ck(i,'kinds',o,(v.kinds||[]).includes(o))).join('')}</div>
    <div style="font-size:13px"><b>Problems</b> (none checked = all): ${CI_PROB.map(o=>ck(i,'probs',o,(v.probs||[]).includes(o))).join('')}</div>
    <div style="font-size:13px">${ck(i,'minor','Send "Needs repair" too, not only out of service',v.minor)}</div>
    <label class="sub" style="display:block;margin:6px 0 0">Owner in Fleetio (comma between). Units with this owner come here first, any problem. E.g. Penske, Ryder.<input class="in" data-vf="${i}" data-f="owners" value="${esc(v.owners||'')}" style="width:100%;margin-top:4px" placeholder="Penske"></label>
    ${acctEd('data-vf="'+i+'"',v,K.map(o=>ck(i,'acctKinds',o,(v.acctKinds||[]).includes(o))).join(''),i)}</div>`).join('')}
  ${view.venSel!=='L'?'':`<div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><b>Loves</b><p class="sub" style="margin:2px 0 6px">Trailers and straight trucks out of service, anything but tires. They go on the Loves tracker automatically; this is the email that goes with them.</p>
    <div class="form" style="grid-template-columns:1fr 1fr 1fr"><label>To<input class="in" data-vfl="to" value="${esc(LV.to||'')}"></label><label>CC<input class="in" data-vfl="cc" value="${esc(LV.cc||'')}"></label><label>Subject<input class="in" data-vfl="subject" value="${esc(LV.subject||'')}"></label><label>Phone<input class="in" data-vfl="phone" value="${esc(LV.phone||'')}"></label><label>Escalations<input class="in" data-vfl="esc" value="${esc(LV.esc||'')}"></label></div>${acctEd('data-vfl',LV,'','L')}</div>`}
  ${view.venSel!=='T'?'':`<div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><b>Tire sizes</b><p class="sub" style="margin:2px 0 6px">Added to the email when the problem is tires.</p>
    <div class="form" style="grid-template-columns:1fr 1fr 1fr 1fr">${['Trailer','Moffett','Tractor','Box truck'].map(k=>`<label>${k}<input class="in" data-vtire="${k}" value="${esc((view.venTire||tireSizes())[k]||'')}"></label>`).join('')}</div></div>`}
  <div class="bar" style="margin:6px 0 0"><button class="btn ghost sm" data-ven="add">+ Add a vendor</button><span style="flex:1"></span><span class="sub" style="margin:0">${esc(view.venMsg||'')}</span><button class="btn red" data-ven="save">Save vendors</button></div></div>`}
document.addEventListener('change',e=>{const t=e.target;if(!(t.dataset&&t.dataset.vacb!==undefined))return;const o=t.dataset.vacb==='L'?view.venLoves:view.venEdit&&view.venEdit[+t.dataset.vacb];if(o)o[t.dataset.k]=t.checked});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.vtire){view.venTire=view.venTire||tireSizes();view.venTire[t.dataset.vtire]=t.value}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.vf!==undefined&&view.venEdit)view.venEdit[+t.dataset.vf][t.dataset.f]=t.value;if(t.dataset&&t.dataset.vfl&&view.venLoves)view.venLoves[t.dataset.vfl]=t.value});
document.addEventListener('change',e=>{const t=e.target;if(!(t.dataset&&t.dataset.vck!==undefined&&view.venEdit))return;const v=view.venEdit[+t.dataset.vck],f=t.dataset.f;
  if(f==='minor'){v.minor=t.checked;return}const L=new Set(v[f]||[]);t.checked?L.add(t.dataset.o):L.delete(t.dataset.o);v[f]=[...L]});
document.addEventListener('click',e=>{const b=e.target.closest('[data-ven]');if(!b)return;e.stopPropagation();const a=b.dataset.ven,V=view.venEdit,i=+b.dataset.i;
  if(a==='pick'){view.venI=b.dataset.i==='L'||b.dataset.i==='T'?b.dataset.i:+b.dataset.i;render();return}
  if(a==='add'){view.venI=V.length;}
  if(a==='add')V.push({name:'New vendor',to:'',cc:'',subject:'Estes 640 Dallas | Repair',kinds:[],probs:[],minor:true,phone:'',esc:''});
  else if(a==='del'){V.splice(i,1);view.venI=Math.max(0,i-1)}else if(a==='up'){[V[i-1],V[i]]=[V[i],V[i-1]];view.venI=i-1}
  else if(a==='save'){const bad=V.find(v=>!String(v.name).trim()||(!(v.kinds||[]).length&&!venUnits(v).length&&!venOwners(v).length)||String(v.name).trim()===LOVES);if(bad){view.venMsg='Each vendor needs a name (not "Loves tracker") and a kind of unit, unit numbers or an owner.';render();return}
    {const nv=JSON.stringify([...V.map(v=>({...v,name:String(v.name).trim()})),{...view.venLoves,name:LOVES,loves:true}]);if(nv===String(S.cfg['repair vendors']||'')&&(!view.venTire||JSON.stringify(view.venTire)===String(S.cfg['tire sizes']||''))){view.venMsg='Nothing changed.';render();return}}
    setCfg('Repair vendors',JSON.stringify([...V.map(v=>({...v,name:String(v.name).trim()})),{...view.venLoves,name:LOVES,loves:true}])).then(()=>view.venTire?setCfg('Tire sizes',JSON.stringify(view.venTire)):0).then(()=>{view.venMsg='Saved';view.venEdit=null;view.venLoves=null;view.venTire=null;render()},er=>{view.venMsg='Not saved: '+er.message;render()});view.venMsg='Saving…'}
  render()},true);

/* ---- report a problem without a check-in (yard walk, driver call, etc.) ---- */
const ciKindOf=u=>{const f=typeof EQ!=='undefined'&&EQ.fleet&&EQ.fleet.find(x=>x.unit===u);if(!f)return '';const c=eqCat(f.type);return {Trailers:'Trailer',Pup:'Trailer',Tractors:'Tractor',Moffetts:'Moffett','Box trucks':'Box truck','Straight trucks':'Straight truck'}[c]||''};
function rpAddOpen(u){u=ciNum(u);RP.add={unit:u,type:ciKindOf(u),prob:'',sev:'',what:'',cat:'',loc:'',err:''};if(typeof EQ!=='undefined'&&!EQ.fleet)eqLoad().then(rpAddDraw);if(!T.trk&&!T.trkBusy)thdTracker().catch(()=>{});rpAddDraw()}
function rpAddDraw(){const d=RP.add;if(!d)return;const ven0=venFor(d),alts=ven0?rpAlts({vendor:ven0,type:d.type,prob:d.prob}):[],ven=d.ven&&(d.ven===ven0||alts.includes(d.ven))?d.ven:ven0;if(ven===LOVES&&!T.eqCats&&!RP.catTry){RP.catTry=1;ciCats().then(rpAddDraw)}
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
  <label class="sub" style="display:block;margin:8px 0 0">Where is it? Pick one, or type an address<input class="in" id="rpaL" list="rpaLDL" value="${esc(d.loc||RP_FDC)}" style="width:100%;margin-top:4px">${rpLocDL('rpaLDL',ciNum(d.unit))}</label>
  ${d.sev==='Out of service'?`<p class="sub" style="margin:6px 0 0;color:var(--red)">Red tag it: ${ciTagSpot(d.type)}.</p>${seg('tag',['Red tagged','Not tagged yet'])}`:''}
  ${ven===LOVES?`<label class="sub" style="display:block;margin:8px 0 0">Goes on the Loves tracker as<select class="in" id="rpaC" style="width:100%;margin-top:4px">${['<option value="">Repair category</option>',...(T.eqCats||[]).map(c=>`<option ${d.cat===c?'selected':''}>${esc(c)}</option>`)].join('')}</select></label>`:ven?(alts.length?`<div class="cil">Send to</div>${seg('ven',[ven0,...alts])}`:`<p class="sub" style="margin:8px 0 0">Goes to <b>${esc(ven)}</b>.</p>`):d.type&&d.prob&&d.sev&&d.sev!=='Cosmetic'?'<p class="sub" style="margin:8px 0 0">No vendor set for this one. It shows under No vendor set.</p>':''}
  <div class="err">${esc(d.err||'')}</div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-rpa="save">Save</button>${ven&&venByName(ven)?'<button class="btn red" data-rpa="savemail">Save and email now</button>':''}</div></div></div>`;
  const sy=(document.querySelector('.dim .modal')||{}).scrollTop||0;closeDim();openDim(html);const m=document.querySelector('.dim .modal');if(m)m.scrollTop=sy}
async function rpAddSave(mail){const d=RP.add;if(!d||d.busy)return;d.unit=ciNum(d.unit);
  if(!d.unit||!d.type||!d.prob||!d.sev||!String(d.what).trim()){d.err='Fill in the unit, kind, problem, how bad, and what\'s wrong.';return rpAddDraw()}
  if(d.sev==='Out of service'&&!d.tag){d.err='Tap Red tagged or Not tagged yet.';return rpAddDraw()}
  const ven0=venFor(d),ven=d.ven&&rpAlts({vendor:ven0,type:d.type,prob:d.prob}).includes(d.ven)?d.ven:ven0;if(ven===LOVES&&!d.cat){d.err='Pick the repair category for the Loves tracker.';return rpAddDraw()}
  d.busy=1;const by=String(me||'').split('@')[0],dt=todayStr(),id='DW-'+(([m,dd,y])=>y+m.padStart(2,'0')+dd.padStart(2,'0'))(dt.split('/'))+'-'+Math.random().toString(16).slice(2,6).toUpperCase();
  const row=[id,'Reported outside check-in',dt,d.type,d.unit,d.sev,String(d.what).trim(),'',by,'','Open','','','',d.prob,ven,'','',d.sev==='Out of service'?(d.tag==='Red tagged'?'Yes':'No'):'',String(d.loc||'').trim()||RP_FDC];
  try{if(ven===LOVES){try{await trkAddUnit(d.unit,d.cat,dt,row[6]+' (reported by '+by+')');row[11]='Added '+dt}catch(e){row[11]='Not added: '+e.message;toast('Loves tracker: '+e.message)}}
    if(!PREVIEW){const ir=await appendRows("'Defects'!A:L",[row.slice(0,12)],{log:false});await write([{range:`'Defects'!O${ir}:T${ir}`,values:[row.slice(14,20)]}],{log:false})}
    logAdd([['Repairs',d.type+' '+d.unit,'Reported','',[d.prob,d.sev,ven].filter(Boolean).join(' · ')]]);
    (CI.defs=CI.defs||[]).push({id,rec:row[1],date:dt,type:d.type,unit:d.unit,sev:d.sev,what:row[6],by,name:'',status:'Open',loves:row[11],prob:d.prob,vendor:ven,tag:row[18],loc:row[19]});
    RP.add=null;closeDim();toast(d.unit+' saved'+(ven?' for '+(ven===LOVES?'Loves':ven):''));render();
    if(mail&&ven){const b=document.createElement('button');b.dataset.rp='mail';b.dataset.v=ven;b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()}}
  catch(e){d.busy=0;d.err='Not saved: '+e.message;rpAddDraw()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rpa]');if(!b||!RP.add)return;e.stopPropagation();const k=b.dataset.rpa;
  const u=document.getElementById('rpaU'),w=document.getElementById('rpaW'),c=document.getElementById('rpaC'),l=document.getElementById('rpaL');if(u)RP.add.unit=u.value;if(w)RP.add.what=w.value;if(c)RP.add.cat=c.value;if(l)RP.add.loc=l.value;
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
function rpTrkBody(L){return rpMail(LOVES,L.map(rpTrkRow),true).text}
async function rpTrkMark(k){const L=rpTrkPicked(k);if(!L.length)return toast('Check at least one');RP.busy='trk';render();const by=meName(),d=todayStr().replace(/\/\d{4}$/,'');
  try{const f=await trkFresh(),cu=f.h.indexOf('Estes Manager Update')+1;if(!cu)throw new Error('no Estes Manager Update column on the tracker');const data=[];
    L.forEach(o=>{const hit=f.rows.filter(x=>trkKey(x.o)===trkKey(o));if(hit.length===1){const old=String(hit[0].o['Estes Manager Update']||'').trim(),line=`${d} emailed Loves (${by})`;data.push({range:`'Repair Tracker'!${colL(cu)}${hit[0].row}`,values:[[old?old+'\n'+line:line]]});o['Estes Manager Update']=old?old+'\n'+line:line}});
    if(!data.length)throw new Error('those units are no longer on the tracker');await trkPut(data);L.forEach(o=>{delete RP.tsel[trkKey(o)]});toast(`Marked ${data.length} emailed on the tracker`)}
  catch(e){toast('Not saved: '+e.message)}RP.busy='';render()}
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rptk){RP.tsel=RP.tsel||{};RP.tsel[t.dataset.rptk]=t.checked}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rp="tmail"],[data-rp="tcopy"],[data-rp="tsent"]');if(!b)return;e.stopPropagation();const a=b.dataset.rp,k=b.dataset.k||'';
  if(a==='tsent')return rpTrkMark(k);const L=rpTrkPicked(k);if(!L.length)return toast('Check at least one');if(!rpFleetReady())return;const v=venLoves();
  const subj=`${v.subject||'Estes 640 Dallas | Trailer repair'} | Follow-up${L.length===1?' | '+(rpSN(L[0]['Unit #'],'Trailer')||L[0]['Unit #']):' | '+L.length+' units'} | ${todayStr()}`;
  rpSend(v,rpMail(LOVES,L.map(rpTrkRow),true),subj,a==='tcopy',b.dataset.mode)},true);

/* other vendors that also cover this kind of unit and problem (e.g. Conlan or Southern Tire Mart for tires) */
function rpAlts(x){if(!x||!x.vendor||x.vendor===LOVES)return [];return vendors().filter(v=>v.name!==x.vendor&&(v.kinds||[]).includes(x.type)&&(!(v.probs||[]).length||v.probs.includes(x.prob))&&!venUnits(v).length).map(v=>v.name)}
async function rpMove(id,to){if(!rpMgr())return;const x=(CI.defs||[]).find(y=>y.id===id);if(!x||x.vendor===to)return;const was=x.vendor;x.vendor=to;render();
  try{await defWrite(id,{P:to});logAdd([['Repairs',x.type+' '+x.unit,'Vendor',was,to]]);toast(`${x.unit} moved to ${to}`)}catch(e){x.vendor=was;toast('Not moved: '+e.message)}render()}
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rpven)rpMove(t.dataset.rpven,t.value)});

/* where the unit is: the FDC, a store from Fleetio, or a typed address (roadside, in the field) */
function rpLocDL(id,u){const F=(typeof EQ!=='undefined'&&EQ.fleet)||[],f=F.find(x=>x.unit===u),set=new Set([RP_FDC]);if(f&&f.loc&&!/5824/.test(f.loc))set.add('THD store '+f.loc.replace(/\s+/g,' ').trim());
  F.map(x=>String(x.loc||'').replace(/\s+/g,' ').trim()).filter(l=>/^\d{3,4} - /.test(l)&&!/5824/.test(l)).sort((a,b)=>parseInt(a)-parseInt(b)).forEach(l=>set.add('THD store '+l));
  return `<datalist id="${id}">${[...set].map(l=>`<option value="${esc(l)}">`).join('')}<option value="Roadside: ">Type the address or cross streets</option></datalist>`}
async function rpSetLoc(id,v){const x=(CI.defs||[]).find(y=>y.id===id);v=String(v||'').trim()||RP_FDC;if(!x||x.loc===v)return;const was=x.loc;x.loc=v;
  try{await defWrite(id,{T:v});logAdd([['Repairs',x.type+' '+x.unit,'Location',was,v]]);toast(`${x.unit}: location saved`)}catch(e){x.loc=was;toast('Not saved: '+e.message)}}
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.rploc)rpSetLoc(t.dataset.rploc,t.value)});

/* write cells on a defect's row only after finding that defect's id on the tab (sorting or deleting rows can't misdirect a write) */
async function defRowOf(id){const [a]=await batchGet(["'Defects'!A2:A"]);const i=(a||[]).findIndex(r=>r[0]===id);if(i<0)throw new Error('that defect is no longer on the sheet');const y=(CI.defs||[]).find(z=>z.id===id);if(y)y.row=i+2;return i+2}
async function defWrite(id,cells){if(PREVIEW)return;const r=await defRowOf(id);await write(Object.entries(cells).map(([c,v])=>({range:`'Defects'!${c}${r}`,values:[[v]]})),{log:false})}

/* Estes contact per person, set here once and used on every computer */
function rpContactCard(){const C=view.rpCon||(view.rpCon={...rpContacts()}),pa=typeof pageAccess==='function'?pageAccess():{},adm=typeof admins==='function'?admins():[];
  const ems=[...new Set([...adm,...Object.keys(pa).filter(em=>(pa[em]||[]).includes('checkin')),...Object.keys(C)].map(x=>String(x).toLowerCase()).filter(Boolean))].sort();
  return `<div class="card" style="padding:10px 12px;margin:0 0 8px;background:#FBFAF7"><b>Estes contact on each person's emails</b><p class="sub" style="margin:2px 0 8px">Shows in a box at the bottom of the vendor emails that person sends, on any computer. Leave blank to rely on their Outlook signature.</p>
  <div class="scroll"><table class="t"><thead><tr><th>Hub account</th><th>Contact line (name · phone · email)</th></tr></thead><tbody>${ems.map(em=>`<tr><td>${esc(em)}</td><td><input class="in" data-rpcon="${esc(em)}" value="${esc(C[em]||'')}" placeholder="e.g. First Last · 214-555-0100 · first.last@estes-express.com" style="width:100%"></td></tr>`).join('')}</tbody></table></div>
  <div class="bar" style="margin:6px 0 0"><span style="flex:1"></span><span class="sub" style="margin:0">${esc(view.rpConMsg||'')}</span><button class="btn ghost sm" data-rpcon-save="1">Save contacts</button></div></div>`}
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.rpcon!==undefined&&view.rpCon)view.rpCon[t.dataset.rpcon]=t.value});
document.addEventListener('click',e=>{const b=e.target.closest('[data-rpcon-save]');if(!b)return;e.stopPropagation();const C={};Object.entries(view.rpCon||{}).forEach(([k,v])=>{if(String(v).trim())C[k]=String(v).trim()});
  view.rpConMsg='Saving…';render();setCfg('Repair contacts',JSON.stringify(C)).then(()=>{view.rpConMsg='Saved';view.rpCon=null;render()},er=>{view.rpConMsg='Not saved: '+er.message;render()})},true);

/* its own sidebar page under Equipment (the Check-in button still opens the same view) */
function rRepairsPage(){if(!CI.rows){ciLoad().then(()=>{if(view.tab==='repairs')render()});return '<h1>Repairs</h1><p class="sub">Loading…</p>'}return rRepairs()}
