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
function fuLastNote(unit){const L=((typeof EQ!=='undefined'&&EQ.notes)||[]).filter(n=>n.unit===String(unit).toUpperCase()&&pd(n.date));return L.sort((a,b)=>pd(a.date)-pd(b.date)).pop()||null}
/* last update = newest of the email going out and the newest Equipment note on the unit */
function fuInfo(unit,since){const n=fuLastNote(unit),nd=n?pd(n.date):null,s=since||null,last=nd&&(!s||nd>=s)?nd:s;
  return {note:n&&(!s||nd>=s)?n:null,last,stale:last?fuAgo(last)>=FU_STALE:true,quiet:last?fuAgo(last):''}}
function outDown(){return (CI.defs||[]).filter(x=>x.status==='Sent'&&x.vendor&&x.vendor!==LOVES&&fuDay(x.sentAt)).map(x=>{const s=fuDay(x.sentAt);return {x,sent:s,days:fuAgo(s),...fuInfo(x.unit,s)}})
  .filter(o=>o.days>=FU_DAYS).sort((a,b)=>b.days-a.days)}
const fuLine=o=>`${o.x.vendor} · sent ${String(o.x.sentAt).split(',')[0]} (${o.days} day${o.days===1?'':'s'})${o.x.sentBy?' by '+o.x.sentBy:''} · ${o.note?'last note '+o.note.date+': '+o.note.note:'no note yet'}${o.stale?' · NO UPDATE '+o.quiet+' DAYS':''}`;

/* ---- the update request email ---- */
const FU={rows:[],to:'',all:false,subj:'',sender:[]};
function fuRowsOut(list){return list.map(o=>({...rpDefRow(o.x),stat:`Sent to ${o.x.vendor} ${String(o.x.sentAt).split(',')[0]}${o.x.sentBy?' by '+o.x.sentBy:''}. ${o.note?'Last note '+o.note.date+': '+o.note.note:'No update in the hub yet.'}`}))}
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
  FU.rows=R;FU.sender=fuSenders(units);FU.all=false;FU.to=FU.sender.join(', ');
  FU.subj=`Estes 640 Dallas | Repair status needed${R.length>1?' ('+R.length+' units)':': '+R[0].unit}`;
  openDim(fuDialog())}
function fuDialog(){const to=FU.all?mergeAddr(FU.to,mgrWork()):FU.to,cc=ccBoss('',to),miss=!FU.sender.length;
  return `<div class="dim" data-act="closeDim"><div class="drawer t191" data-stop><h2>Ask for an update: ${FU.rows.length} unit${FU.rows.length===1?'':'s'}</h2>
  <p class="sub">Opens in Outlook. Click in the body and press Ctrl+V for the table, then Send. It asks them to put the status and a ready date in the unit's note on the Repairs page today.</p>
  <label class="sub" style="display:block;margin:8px 0 2px">To ${miss?'<span style="color:var(--red)">(no sender on file for these, add who you want)</span>':'(who sent the repair email)'}</label>
  <input class="in" id="fuTo" value="${esc(to)}" style="width:100%">
  <label class="axcb" style="margin:8px 0"><input type="checkbox" id="fuAll" ${FU.all?'checked':''}> Add all managers</label>
  <p class="sub" style="margin:0">Cc: ${esc(cc||'Dave and Erik (add their work emails on Settings › Access)')}</p>
  <ul class="t191l">${FU.rows.slice(0,12).map(r=>`<li><b>${esc(r.unit)}</b> ${esc(r.stat||'')}</li>`).join('')}${FU.rows.length>12?`<li>…and ${FU.rows.length-12} more</li>`:''}</ul>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-fusend="1">Open in Outlook</button></div></div></div>`}
function fuIntro(n){return `Update the note on ${n>1?'each of these '+n+' units':'this unit'} on the hub's Repairs page today: where the repair stands and the ready date. https://dmathews371.github.io/640-hub/`}
async function fuSend(){const to=(document.getElementById('fuTo')||{}).value||'',R=FU.rows;
  const html=rpRich(R,fuIntro(R.length),true,rpPoc(),null);
  const text=`${fuIntro(R.length)}\n\n${R.map(r=>`${r.kind} ${r.unit}: ${r.prob||'Repair'}${r.desc?' - '+r.desc:''}\n${r.stat||''}`).join('\n\n')}`;
  const got=await rpClip({html,text}),cc=ccBoss('',to),enc=s=>encodeURIComponent(s).replace(/%40/g,'@').replace(/%2C%20/g,',').replace(/%2C/g,',');
  location.href=`mailto:${enc(to)}?${cc?'cc='+enc(cc)+'&':''}subject=${encodeURIComponent(FU.subj)}${got==='html'?'':'&body='+encodeURIComponent(text)}`;
  logAdd(R.map(r=>['Repairs',r.kind+' '+r.unit,'Asked for update','',to]));closeDim();
  toast(got==='html'?'Email opened. Click in the body and press Ctrl+V, then Send.':'Email opened with the list in it. Send it.',9000)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-askupd],[data-fusend]');if(!b)return;e.stopPropagation();e.preventDefault();
  if(b.dataset.fusend){fuSend();return}if(!isAdmin())return;const k=b.dataset.askupd;fuOpen(k==='loves'||k==='out'?k:'one',k==='loves'||k==='out'?'':k)},true);
document.addEventListener('change',e=>{if(e.target.id==='fuAll'){FU.to=document.getElementById('fuTo').value;FU.all=e.target.checked;
  if(!FU.all){const m=new Set(mgrWork().map(x=>x.toLowerCase()));FU.to=addrList(FU.to).filter(a=>!m.has(a.toLowerCase())||FU.sender.map(s=>s.toLowerCase()).includes(a.toLowerCase())).join(', ')}
  const d=document.querySelector('.dim .drawer.t191');if(d)d.closest('.dim').outerHTML=fuDialog()}});
