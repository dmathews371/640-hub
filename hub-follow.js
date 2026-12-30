/* ===== Work emails, the always-Cc, and asking managers for repair updates =====
   Settings "Work emails" = {hub sign-in: Estes email}. Set per person on Settings › Access (the person's panel).
   Every email the hub opens Cc's Dave and Erik's work emails, on top of whatever Cc is already there (never twice).
   Outside repairs (any vendor but Loves) that were emailed and are still not Fixed 1+ day later go on the to-do,
   and "no update" = no Equipment note on that unit for 2+ days. Only Dave and Erik see the Ask for update buttons. */
function workEmails(){try{return JSON.parse((S.cfg&&S.cfg['work emails'])||'{}')||{}}catch(e){return {}}}
/* sign-in (full email or just the part before @, as Defects "Sent by" keeps it) -> Estes email */
function workOf(login){const W=workEmails(),l=String(login||'').trim().toLowerCase();if(!l)return '';
  if(W[l])return W[l];if(/@estes-express\.com$/.test(l))return l;
  const k=Object.keys(W).find(k=>k.split('@')[0]===l.split('@')[0]);return k?W[k]:''}
function addrList(s){return String(s||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)}
function mergeAddr(...lists){const seen=new Set(),out=[];lists.forEach(l=>(Array.isArray(l)?l:addrList(l)).forEach(a=>{const k=a.toLowerCase();if(a&&!seen.has(k)){seen.add(k);out.push(a)}}));return out.join(', ')}
function bossCc(){return addrList(mergeAddr(admins().map(workOf).filter(Boolean)))}
/* everyone with a work email (not Dave and Erik, who are always on Cc), one line per person: for the pick lists */
function workPeople(){const W=workEmails(),boss=new Set(bossCc().map(x=>x.toLowerCase())),seen=new Set(),out=[];
  Object.entries(W).forEach(([lg,e])=>{const k=String(e).toLowerCase();if(!e||boss.has(k)||seen.has(k))return;seen.add(k);
    out.push({n:(typeof maName==='function'?maName(lg):lg.split('@')[0]).replace(/\s*\(.*\)$/,''),e,mgr:isMgr(lg)})});
  return out.sort((a,b)=>(b.mgr-a.mgr)||a.n.localeCompare(b.n))}
function mgrWork(){const pa=pageAccess(),adm=admins();return addrList(mergeAddr(Object.keys(pa).filter(em=>!adm.includes(em)&&(pa[em]||[]).includes('mgr')).map(workOf).filter(Boolean)))}
/* Cc with Dave and Erik added, minus anyone already on To */
function ccBoss(cc,to){const t=new Set(addrList(to).map(x=>x.toLowerCase()));return mergeAddr(addrList(cc),bossCc()).split(', ').filter(a=>a&&!t.has(a.toLowerCase())).join(', ')}
/* the same for a ready-made mailto: link (the forms send these) */
function mailtoBoss(u){u=String(u||'');const i=u.indexOf('?'),to=decodeURIComponent((i<0?u:u.slice(0,i)).replace(/^mailto:/i,'')),q=i<0?[]:u.slice(i+1).split('&');
  let cc='';const rest=q.filter(p=>{if(/^cc=/i.test(p)){cc=decodeURIComponent(p.slice(3));return false}return !!p});
  const nc=ccBoss(cc,to);return 'mailto:'+u.slice(7,i<0?u.length:i)+'?'+(nc?'cc='+encodeURIComponent(nc).replace(/%40/g,'@').replace(/%2C%20/g,',')+'&':'')+rest.join('&')}

/* ---- outside repairs still down ---- */
const FU_DAYS=1,FU_STALE=2;
const fuDay=s=>pd(String(s||'').split(',')[0]);
const fuAgo=d=>d?Math.max(0,Math.floor((new Date().setHours(0,0,0,0)-new Date(d).setHours(0,0,0,0))/864e5)):'';
function fuLastNote(unit){const L=((typeof EQ!=='undefined'&&EQ.notes)||[]).filter(n=>n.unit===String(unit).toUpperCase()&&pd(n.date));return L.sort((a,b)=>pdn(a.date)-pdn(b.date)).pop()||null}
/* last update = newest of the email going out and the newest Equipment note on the unit */
function fuInfo(unit,since){const n=fuLastNote(unit),nd=n?pd(n.date):null,s=since||null,last=nd&&(!s||nd>=s)?nd:s;
  return {note:n&&(!s||nd>=s)?n:null,last,stale:last?fuAgo(last)>=FU_STALE:true,quiet:last?fuAgo(last):''}}
function outDown(){return (CI.defs||[]).filter(x=>x.status==='Sent'&&x.vendor&&x.vendor!==LOVES&&fuDay(x.sentAt)&&!(typeof ruQuiet==='function'&&ruQuiet(x))).map(x=>{const s=fuDay(x.sentAt);return {x,sent:s,days:fuAgo(s),...fuInfo(x.unit,s)}})
  .filter(o=>o.days>=FU_DAYS).sort((a,b)=>b.days-a.days)}
const fuLine=o=>`${o.x.stage?o.x.stage+(o.x.eta?' (back '+o.x.eta+(typeof ruEtaPast==='function'&&ruEtaPast(o.x)?', LATE':'')+')':'')+' · ':''}${o.x.vendor} · sent ${String(o.x.sentAt).split(',')[0]} (${o.days} day${o.days===1?'':'s'})${o.x.sentBy?' by '+whoName(o.x.sentBy):''} · ${o.note?'last note '+o.note.date+': '+o.note.note:'no note yet'}${o.stale?' · NO UPDATE '+o.quiet+' DAYS':''}`;

/* ---- the update request email ---- */
const FU={rows:[],to:'',all:false,subj:'',sender:[]};
function fuRowsOut(list){return list.map(o=>({...rpDefRow(o.x),stat:`Sent to ${o.x.vendor} ${String(o.x.sentAt).split(',')[0]}${o.x.sentBy?' by '+whoName(o.x.sentBy):''}. ${o.note?'Last note '+o.note.date+': '+o.note.note:'No update in the hub yet.'}`}))}
function fuRowsLoves(list){return list.map(r=>{const row=rpTrkRow(r),u=String(r['Unit #']).toUpperCase(),i=fuInfo(u,pd(r['Date Down']));
  return {...row,stat:[row.stat,i.note?'Last note '+i.note.date+': '+i.note.note:'No update in the hub yet.'].filter(Boolean).join('. ')}})}
/* who sent each one: the Defects record for that unit */
function fuSenders(units){const U=new Set(units.map(u=>String(u).toUpperCase()));
  return addrList(mergeAddr((CI.defs||[]).filter(x=>U.has(String(x.unit).toUpperCase())&&x.sentBy).map(x=>workOf(x.sentBy)).filter(Boolean)))}
function fuOpen(kind,id){let R=[],units=[];
  if(kind==='out'){const L=outDown().filter(o=>!id||o.x.id===id);R=fuRowsOut(L);units=L.map(o=>o.x.unit)}
  else if(kind==='one'){const x=(CI.defs||[]).find(y=>y.id===id);if(!x)return;const s=fuDay(x.sentAt),o={x,sent:s,days:fuAgo(s),...fuInfo(x.unit,s)};R=fuRowsOut([o]);units=[x.unit]}
  else if(kind==='loves'){const L=(T.trk||[]).filter(r=>fuAgo(pd(r['Date Down']))>2);R=fuRowsLoves(L);units=L.map(r=>r['Unit #'])}
  if(!R.length)return toast('Nothing to ask about right now.');
  FU.rows=R;FU.sender=fuSenders(units);FU.all=false;FU.to=FU.sender.join(', ');pkHub();PK.open=null;
  FU.subj=`Estes 640 Dallas | Repair status needed${R.length>1?' ('+R.length+' units)':': '+R[0].unit}`;
  openDim(fuDialog())}
function fuDialog(){const to=FU.to,cc=ccBoss('',to),miss=!FU.sender.length,on=new Set(addrList(to).map(x=>x.toLowerCase()));
  const side=pkPanel('fuTo');
  return `<div class="dim" data-act="closeDim">${side?`<div class="pkside" data-stop>${side}</div>`:''}<div class="drawer t191" data-stop><h2>Ask for an update: ${FU.mode==='gen'?esc(FU.title):FU.rows.length+' unit'+(FU.rows.length===1?'':'s')}</h2>
  <p class="sub">Opens in Outlook. Click in the body and press Ctrl+V for the table, then Send. ${FU.mode==='gen'?esc((FU_INTRO[FU.k]||'It lists what needs doing in the hub today.')+(FU.src?' Resource sheet: '+FU.src+'.':'')):'It asks them to put the status and a ready date in the unit\'s note on the Repairs page today.'}</p>
  <label class="sub" style="display:block;margin:8px 0 2px">To ${FU.mode==='gen'?'(pick from a group, or type an email)':miss?'<span style="color:var(--red)">(no sender on file for these, add who you want)</span>':'(who sent the repair email)'}</label>
  <input class="in" id="fuTo" value="${esc(to)}" style="width:100%">
  ${pkBar('fuTo')}
  <p class="sub" style="margin:0">Cc: ${esc(cc||'Dave and Erik (add their work emails on Settings › Access)')}</p>
  <ul class="t191l">${FU.mode==='gen'?FU.items.slice(0,12).map(i=>`<li><b>${esc(i.b)}</b> ${esc(i.m)}</li>`).join('')+(FU.items.length>12?`<li>…and ${FU.items.length-12} more</li>`:''):''}${FU.mode==='gen'?'':FU.rows.slice(0,12).map(r=>`<li><b>${esc(r.unit)}</b> ${esc(r.stat||'')}</li>`).join('')}${FU.mode!=='gen'&&FU.rows.length>12?`<li>…and ${FU.rows.length-12} more</li>`:''}</ul>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-fusend="1">Open in Outlook</button></div></div></div>`}
function fuIntro(n){return `Update the note on ${n>1?'each of these '+n+' units':'this unit'} on the hub's Repairs page today: where the repair stands and the ready date. https://dmathews371.github.io/640-hub/`}
async function fuSend(){const to=(document.getElementById('fuTo')||{}).value||'',R=FU.rows;
  if(FU.mode==='gen'){const intro=(FU_INTRO[FU.k]||'These need to be done in the hub today.')+(FU.src?' Resource sheet: '+FU.src+'.':''),html=fuGenHtml(intro,FU.items),text=intro+'\n\n'+FU.items.map(i=>`${i.b}: ${i.m}`).join('\n')+'\n\nHub: https://dmathews371.github.io/640-hub/';
    const got=await rpClip({html,text}),cc=ccBoss('',to),enc=s=>encodeURIComponent(s).replace(/%40/g,'@').replace(/%2C%20/g,',').replace(/%2C/g,',');
    let u=`mailto:${enc(to)}?${cc?'cc='+enc(cc)+'&':''}subject=${encodeURIComponent(FU.subj)}`;if(got!=='html'&&(u+text).length<1800)u+='&body='+encodeURIComponent(text);
    mailGo(u);logAdd([['To-do',FU.title,'Asked for update',FU.items.length+' items',to]]);closeDim();
    toast(got==='html'?'Email opened. Click in the body and press Ctrl+V, then Send.':'Email opened. Send it.',9000);return}
  const html=rpRich(R,fuIntro(R.length),true,rpPoc(),null);
  const text=`${fuIntro(R.length)}\n\n${R.map(r=>`${r.kind} ${r.unit}: ${r.prob||'Repair'}${r.desc?' - '+r.desc:''}\n${r.stat||''}`).join('\n\n')}`;
  const got=await rpClip({html,text}),cc=ccBoss('',to),enc=s=>encodeURIComponent(s).replace(/%40/g,'@').replace(/%2C%20/g,',').replace(/%2C/g,',');
  mailGo(`mailto:${enc(to)}?${cc?'cc='+enc(cc)+'&':''}subject=${encodeURIComponent(FU.subj)}${got==='html'?'':'&body='+encodeURIComponent(text)}`);
  logAdd(R.map(r=>['Repairs',r.kind+' '+r.unit,'Asked for update','',to]));closeDim();
  toast(got==='html'?'Email opened. Click in the body and press Ctrl+V, then Send.':'Email opened with the list in it. Send it.',9000)}
/* ---- every other to-do section: one email listing what's open, To left for you unless the hub knows who ---- */
const FU_SKIP=['fuel4','fuel','fueldeact','dbsize','afmdrive','afmstuck','afmmiss','eqinuse','nodrv','tamine','taover','taback','appr','inbox','psmail','pe','hire','dsrev','feeds','hireskip','names','dc','sedit'];
const FU_INTRO={notes:'These attendance entries have no note, or the note doesn\'t say what happened. Add it in the hub today: the reason for a call out, the arrival time for a late, and who tried to reach them and when for a no call / no show.',
  att:'These attendance days are still blank in the hub. Code every one of them on the Attendance page today.',
  start:'These new hires were scheduled and nothing is coded. Confirm on Attendance today whether each one started, and update the start date if it moved.',
  steps:'These write-up steps are due. Do them today and log each one in Driver Issues.',
  term:'Termination paperwork is not done for these. Make it on Drivers › Forms today.',
  t191:'A T-191 is due for each of these drivers (out 3+ days in a row). Make them on Drivers › Forms today.',
  rtw:'These drivers are back to work. Get the physician\'s release and finish Section C of the T-191 today.',
  iss:'These Driver Issues have been open 14+ days. Close them out or update them in the hub today.',
  res:'The resource sheet and People don\'t match on these. Fix the resource sheet today.',
  resn:'Next week\'s resource sheet and People don\'t match on these. Fix them before the week starts.',
  swap:'These trailers were swapped off routes. Put a note on each unit on the Equipment page today: why, and whether it is down.',
  ci:'These drivers were routed but never checked in. Check them in or note why on the Check-in page today.',
  ng:'These people still need a Gmail to get into the hub. Get it to me today.',
  equip:'These units need action today: pull anything that went out while down, get updates on long-down units, send the repairs that are waiting. Do it on the Equipment page.',
  eqfix:'Fleetio, the Loves tracker and THD don\'t match on these units. Fix each one today and note what you did on the Equipment page.',
  thd:'These THD reports are missing in the hub. Find them and forward them today.',
  plan:'Review the weekly plan in the hub today.',
  ppl:'These People records need fixing. Update them in the hub today.',
  staff:'These Staff Attendance items need to be done today.'};
function fuEqItems(){const D=eqData(),o=[];
  D.dfs.filter(z=>!z.done).forEach(z=>o.push({b:z.x.unit,m:`${z.x.type}: used by DFS or assigned to a DFS driver (${z.x.op||'no driver'}) but in the FDC pool. Fix the assignment in Fleetio or THD.`}));
  D.going.forEach(z=>o.push({b:z.u,m:`Down on the Loves tracker since ${z.o['Date Down']}, but THD still sent it out ${z.days.map(y=>y.date).join(', ')}. Still down, or fixed?`}));
  D.fvl.forEach(z=>o.push({b:z.u,m:z.what}));
  D.nf.filter(z=>!z.done).forEach(z=>o.push({b:z.u,m:`Used ${z.n} time${z.n===1?'':'s'} in the last 14 days but not in Fleetio's 640 list. Add it to Fleetio.`}));
  D.rep.forEach(z=>o.push({b:z.u,m:`${z.type}: ${z.prob} reported ${z.L.length} times in 7 days and not fixed.`}));return o}
function fuSecItems(k){const L=tdSections().filter(x=>x.k===k);
  if(k==='eqfix')return fuEqItems();
  if(k==='att'){const s=L.find(x=>x.rows);if(s)return s.rows.slice().sort((a,b)=>pd(a.date)-pd(b.date)||a.name.localeCompare(b.name)).map(a=>({b:a.name,m:`${a.date} · ${(person(a.name)||{}).group||''} · not coded`}))}
  return L.flatMap(x=>(x.items||[]).map(i=>({b:i.b,m:i.m})))}
function fuSecOpen(k){const s=tdSections().find(x=>x.k===k),items=fuSecItems(k);FU.src=s&&s.src||'';if(!items.length)return toast('Nothing to ask about right now.');
  FU.mode='gen';FU.k=k;FU.title=s?s.t:k;FU.items=items;FU.rows=[];FU.sender=[];FU.to='';FU.all=false;pkHub();PK.open=null;
  FU.subj=`Estes 640 Dallas | ${FU.title}: update needed today`;openDim(fuDialog())}
function fuGenHtml(intro,items){const F="font-family:Arial,sans-serif;mso-ascii-font-family:Arial;mso-hansi-font-family:Arial;font-size:11pt;color:#2B2B2B",sp=(t,x)=>`<span style="${F}${x||''}">${t}</span>`;
  const head=`<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td bgcolor="#FFB81C" style="background:#FFB81C;padding:12px 16px">${sp('<b>Estes 640 Dallas &nbsp;|&nbsp; '+esc(FU.title)+'</b>',';font-size:14pt;font-weight:bold')}<br>${sp(items.length+' item'+(items.length===1?'':'s')+' · '+todayStr(),';font-size:10pt')}</td></tr></table>`;
  const th=t=>`<td bgcolor="#FFE3A3" style="background:#FFE3A3;padding:7px 9px;border:1px solid #D0CCC4;border-bottom:2px solid #FFB81C">${sp('<b>'+t+'</b>',';font-size:9.5pt;font-weight:bold')}</td>`,td=t=>`<td style="padding:7px 9px;border:1px solid #D0CCC4;vertical-align:top">${t}</td>`;
  return head+`<p style="${F};margin:14px 0">${sp('Hello,')}<br><br>${sp(esc(intro))}</p><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr>${th('')+th('What needs doing')}</tr>${items.map(i=>`<tr>${td(sp('<b>'+esc(i.b)+'</b>'))}${td(sp(esc(i.m),';font-size:10pt'))}</tr>`).join('')}</table><p style="${F};margin:14px 0 0">${sp('Hub: https://dmathews371.github.io/640-hub/',';font-size:10pt')}</p>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-askupd],[data-fusend]');if(!b)return;e.stopPropagation();e.preventDefault();
  if(b.dataset.fusend){fuSend();return}if(!isAdmin())return;const k=b.dataset.askupd;if(k.startsWith('sec:'))return fuSecOpen(k.slice(4));FU.mode='';fuOpen(k==='loves'||k==='out'?k:'one',k==='loves'||k==='out'?'':k)},true);
function fuRedraw(){const i=document.getElementById('fuTo');if(i)FU.to=i.value;const d=document.querySelector('.dim .drawer.t191');if(d)d.closest('.dim').outerHTML=fuDialog()}
document.addEventListener('change',e=>{if(e.target.id==='fuTo'){FU.to=e.target.value;fuRedraw()}});
function pkHub(){try{pkSet(JSON.parse((S.cfg&&S.cfg['email groups'])||'[]'))}catch(e){pkSet([])}PK.redraw=id=>{if(id==='fuTo')fuRedraw()}}

/* ===== Email button (top bar): a blank Outlook email to people picked from the email groups. Nothing about the hub, no auto Cc.
   Dave and Erik always; anyone else when ticked on Settings › Access ("Email button"). ===== */
const canMail=()=>isAdmin()||(pagesFor(me)||[]).includes('mail');
const ML={to:'',cc:'',subj:''};
function mlGrab(){const g=id=>document.getElementById(id);if(g('mlTo'))ML.to=g('mlTo').value;if(g('mlCc'))ML.cc=g('mlCc').value;if(g('mlSubj'))ML.subj=g('mlSubj').value}
function mlDialog(){const side=pkPanel('mlTo')||pkPanel('mlCc');
  return `<div class="dim" data-act="closeDim">${side?`<div class="pkside" data-stop>${side}</div>`:''}<div class="drawer ml" data-stop><h2>Email</h2>
  <p class="sub">Pick people, then Open in Outlook. It opens a blank email: write it and send it from Outlook.</p>
  <label class="sub" style="display:block;margin:10px 0 2px">To</label><input class="in" id="mlTo" value="${esc(ML.to)}" style="width:100%">${pkBar('mlTo')}
  <label class="sub" style="display:block;margin:14px 0 2px">Cc</label><input class="in" id="mlCc" value="${esc(ML.cc)}" style="width:100%">${pkBar('mlCc')}
  <label class="sub" style="display:block;margin:14px 0 2px">Subject (optional)</label><input class="in" id="mlSubj" value="${esc(ML.subj)}" style="width:100%">
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-ml="clear">Clear</button><button class="btn red" data-ml="send">Open in Outlook</button></div></div></div>`}
function mlRedraw(){mlGrab();const d=document.querySelector('.dim .drawer.ml');if(d)d.closest('.dim').outerHTML=mlDialog()}
function mlOpen(){if(!canMail())return;closeDim();try{pkSet(JSON.parse((S.cfg&&S.cfg['email groups'])||'[]'))}catch(e){pkSet([])}PK.open=null;PK.redraw=()=>mlRedraw();openDim(mlDialog())}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ml]');if(!b)return;e.preventDefault();e.stopPropagation();const a=b.dataset.ml;
  if(a==='open')return mlOpen();mlGrab();
  if(a==='clear'){ML.to=ML.cc=ML.subj='';PK.open=null;mlRedraw();return}
  if(a==='send'){if(!addrList(ML.to).length&&!addrList(ML.cc).length)return toast('Pick at least one person.');
    const enc=s=>addrList(s).map(x=>encodeURIComponent(x).replace(/%40/g,'@')).join(',');const q=[ML.cc?'cc='+enc(ML.cc):'',ML.subj?'subject='+encodeURIComponent(ML.subj):''].filter(Boolean).join('&');
    mailGo('mailto:'+enc(ML.to)+(q?'?'+q:''));closeDim();ML.to=ML.cc=ML.subj='';toast('Email opened in Outlook.')}},true);
document.addEventListener('change',e=>{if(e.target.id==='mlTo'||e.target.id==='mlCc')mlRedraw()});
