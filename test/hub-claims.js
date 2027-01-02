/* ===== Claims (Dave 12/30/2026, from the claims mockup v2) =====
   One card per Sedgwick claim # (or chargeback). The checklist is the 27 What's Left items from Dave's Estes Claims program.
   Idelic stays the system of record: no dollars from Idelic here, the hub never writes to Idelic and never sends email.
   Customer address, phone and email are not stored here: the hub reads them from the THDClaims emails each time it needs them (items 12, 13, 19 record only that we have them). */
const CL={rows:null,busy:false,err:'',sel:'',filter:'open',mail:0,adding:0,nrm:0,ck:0,typed:{}};
/* Dave 12/30: every try and every tick keeps when, who, what came of it and a note */
const CL_RES={reached:'Reached',cb:'Called back',vm:'Left voicemail',text:'Texted',email:'Emailed',ring:'No answer, no voicemail',no:'No answer',bad:'Bad number'};
const CL_RBTN={cus:['reached','cb','vm','text','email','ring','bad'],drv:['reached','vm','text','no']};
const clHitR=r=>r==='reached'||r==='cb';
const CL_CH={1:['Reviewed','Wrong market (642)','Info missing, asked THDClaims'],2:['Pulled from Route Planner','Not found in Route Planner','Asked THDClaims for the order #'],
  12:['Have it: from the tender','Have it: from the customer','Have it: from Sedgwick','Still need it'],13:['Have it: from the tender','Have it: from the customer','Have it: from Sedgwick','Bad number','Still need it'],
  19:['Have it: from the tender','Have it: from the customer','Have it: from Sedgwick','Still need it'],20:['Named on the tender','Got it from THDClaims','Still need it'],
  25:['Received from customer','Received from driver','Pulled from POD','Asked, not received'],27:['Received','Customer has no quote yet','Asked, not received']};
const clBadRes=r=>/still need|not received|no quote|not found|asked|bad number|wrong market|missing/i.test(String(r||''));
const clIt=(c,n)=>{const v=(c.items||{})[n];return v===true?{res:'Done',note:'(checked before details were kept)'}:v&&typeof v==='object'?v:null};
const clTm=s=>{const d=s&&new Date(s);return d&&!isNaN(d)?d.toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):''};
const clNowL=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())};
const CL_ITEMS=[['Review the tender letter','auto'],['Get the order details (POD pictures, route, notes)','auto'],['Call the driver','call'],['Call the customer','call'],
  ["Driver's Name",'auto'],['Type','auto'],['Market','auto'],['Date of incident','auto'],['Customer Order Number','auto'],['Work Order Number','auto'],["Customer's Name",'auto'],
  ["Customer's Mailing Address",'check'],["Customer's Phone Number",'check'],['Damage Claim Description','text'],['Summary of Incident','text'],['Total Amount of Claim','text'],
  ['Check Payable To','text'],['Mail Check To','text'],["Customer's Email",'check'],['Sedgwick Adjuster','check'],['Cause','text'],['What the driver should have done','text'],
  ['Preventable / Chargeback','yn'],['Corrective action','text'],['Damage photos','check'],['Manager Investigation Form','auto'],['Quote / estimate','check']];
/* the text items, by number: where each is kept on the claim */
const CL_TXT={14:'desc',15:'summary',16:'amount',17:'payto',18:'mailto',21:'cause',22:'should',24:'ca'};
const CL_HELP={2:'Route, stop and POD pictures for that day',12:'In the tender letter; goes in the email, not kept in the hub',13:'In the tender letter; goes in the email, not kept in the hub',
  14:'What the customer says happened',15:'What you found',17:'Usually the customer',18:'Never fills itself: checks often go somewhere else',19:'In the tender letter; goes in the email, not kept in the hub',
  20:'From the tender letter',21:'What made the damage happen (not a retelling)',22:'The step that would have prevented it',23:'Yes or no on each',24:'What will be trained, by whom, by when, follow-up date',
  25:'Must show the damage, not the delivery',26:'Built from 21 to 24 once all four are in',27:'If the customer sent one'};
const CB_STEPS=[['Chargeback email to THDClaims','Order #, what happened, who the driver was'],['CB# received','The claims desk replies with CB# 640-xxxxx'],['Driver talked to','Logged on the driver\'s Driver Lookup']];
const clDb=()=>typeof DBC!=='undefined'&&!PREVIEW;
const clMe=()=>whoName(me)||me;
const clMine=c=>!!c.owner&&mgK(c.owner)===mgK(clMe());
const clCan=c=>isAdmin()||clMine(c);
const clMd=s=>{const d=s&&new Date(String(s).slice(0,10)+'T12:00');return d&&!isNaN(d)?(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear():''};
async function clLoad(force){if(!clDb()||CL.busy)return;if(!force&&CL.rows&&Date.now()-CL.at<60000)return;CL.busy=true;
  try{const {data,error}=await DBC.from('claims').select('*').order('id');if(error)throw error;CL.rows=data||[];CL.at=Date.now();CL.err=''}
  catch(e){CL.err=e.message||String(e);CL.rows=CL.rows||[]}finally{CL.busy=false}}
async function clSave(c,patch,what){const p={...patch,updated_by:clMe()};if(what)p.log=[...(c.log||[]),{at:new Date().toISOString(),by:clMe(),what}].slice(-200);
  const {data,error}=await DBC.from('claims').update(p).eq('id',c.id).eq('version',c.version).select();if(error)throw error;
  if(!data||!data.length){await clLoad(true);throw new Error('someone else just changed this claim, try again')}const i=CL.rows.findIndex(x=>x.id===c.id);CL.rows[i]=data[0];return data[0]}

/* which of the 27 are done: filled-in fields count by themselves; the rest are ticked */
function clDone(c){const I=c.items||{},V=c.inv||{},cl=c.calls||{},hit=a=>(a||[]).some(x=>clHitR(x.res)),d={},tk=n=>{const v=clIt(c,n);return !!v&&!clBadRes(v.res)};
  const has=v=>!!String(v||'').trim();
  d[1]=tk(1)&&!(clIt(c,1)||{}).auto;d[2]=tk(2);d[3]=hit(cl.drv);d[4]=hit(cl.cus);d[5]=has(c.driver);d[6]=has(c.driver_type);d[7]=has(c.market);d[8]=has(c.loss_date);
  d[9]=has(c.order_no);d[10]=has(c.wo_no);d[11]=has(c.claimant);
  Object.entries(CL_TXT).forEach(([n,k])=>d[n]=has(V[k]));d[23]=has(V.prev)&&has(V.cb);
  [12,13,19,20,25,27].forEach(n=>d[n]=tk(n));d[26]=d[21]&&d[22]&&d[23]&&d[24];return d}
const clLeft=c=>{const d=clDone(c);return CL_ITEMS.filter((_,i)=>!d[i+1]).length};
/* not responding (Dave 12/30): tries on 3 different days, at least one voicemail or text left, never reached and no callback */
const clTries=c=>((c.calls||{}).cus||[]);
const clNR=c=>{const a=clTries(c);if(a.some(x=>clHitR(x.res)))return false;const t=a.filter(x=>x.res!=='bad');
  return new Set(t.map(x=>String(x.at).slice(0,10))).size>=3&&t.some(x=>x.res==='vm'||x.res==='text')};
const clNRSent=c=>{const v=(c.items||{}).nrSent;return v&&v.at?v:null};
/* the day the owner should try the customer again: 7 days after the email to THDClaims or the last try after it */
const clRetry=c=>{const s=clNRSent(c);if(!s||!clNR(c))return null;const last=clTries(c).map(x=>x.at).filter(a=>a>s.at).sort().pop();return new Date(new Date(last||s.at).getTime()+7*864e5)};
const clBadNo=c=>{const a=clTries(c);return a.length&&a[a.length-1].res==='bad'};
const clCbDone=c=>{const I=c.items||{};return [!!I.cb1,!!(I.cb2||c.cb_no),!!I.cb3]};
const clOpen=c=>c.status==='open';
const clAgeD=c=>{const t=c.tender_date||c.created_at;if(!t)return 0;const d=c.tender_date?new Date(c.tender_date+'T00:00'):new Date(c.created_at),n=new Date();d.setHours(0,0,0,0);n.setHours(0,0,0,0);return Math.max(0,Math.round((n-d)/864e5))};   /* 12/31: whole days in Dallas time (a card made this morning said -1 days) */
function clTag(c){if(c.status==='closed')return ['Closed','g'];if(c.status==='submitted')return ['Submitted','g'];if(!c.owner)return ['Needs owner','r'];
  if(c.kind==='cb'){const n=clCbDone(c).filter(x=>!x).length;return [n?n+' of 3 left':'Done','b']}if(clNR(c))return ['Not responding','r'];return [clLeft(c)+' left','b']}
const CL_F=[['open','Open',c=>clOpen(c)],['owner','Needs owner',c=>clOpen(c)&&!c.owner],['nr','Not responding',c=>clOpen(c)&&c.kind==='claim'&&clNR(c)],['mine','Mine',c=>clOpen(c)&&clMine(c)],
  ['claims','Claims',c=>clOpen(c)&&c.kind==='claim'],['cb','Chargebacks',c=>clOpen(c)&&c.kind==='cb'],['sub','Submitted',c=>c.status==='submitted'],['closed','Closed',c=>c.status==='closed']];

function rClaims(){if(isAdmin()&&clDb()&&typeof CLM!=='undefined'&&!CLM.rows&&!CLM.busy)clMailLoad().then(()=>{if(view.tab==='claims')render()});if(PREVIEW&&!CL.rows)CL.rows=[{id:1,kind:'claim',market:'640',claim_no:'20260000001',claimant:'Sample customer',loss_date:'2026-12-01',tender_date:'2026-12-03',driver:'',owner:'',status:'open',items:{},calls:{drv:[],cus:[]},inv:{},log:[],version:1}];
  if(!clDb()&&!PREVIEW)return '<div class="empty">Claims need the hub database.</div>';
  if(!CL.rows){clLoad().then(()=>{if(view.tab==='claims')render()});return '<div class="empty">Loading claims…</div>'}
  const R=CL.rows,F0=CL_F.find(f=>f[0]===CL.filter)||CL_F[0],qq=String(CL.q||'').trim().toLowerCase(),
    /* search (Dave 12/31): any word matches name, claim #, CB#, order #, WO #, driver, owner or Idelic #, across every status */
    F=qq?[F0[0],F0[1],x=>qq.split(/\s+/).every(w=>[x.claimant,x.claim_no,x.cb_no,x.order_no,x.wo_no,x.driver,x.owner,x.idelic_no,x.status].join(' ').toLowerCase().includes(w))]:F0,list=R.filter(F[2]).sort((a,b)=>(a.owner?1:0)-(b.owner?1:0)||clAgeD(b)-clAgeD(a));
  let c=R.find(x=>String(x.id)===String(CL.sel));if(!c||!F[2](c))c=list[0]||null;if(c)CL.sel=String(c.id);
  const open=R.filter(clOpen),stat=(n,t,r)=>`<div class="clstat"><b${r&&n?' class="r"':''}>${n}</b><span>${t}</span></div>`;
  const stats=stat(open.length,'Open (claims and chargebacks)')+stat(open.filter(x=>!x.owner).length,'Need an owner',1)+stat(open.filter(x=>x.kind==='claim'&&clNR(x)).length,'Customer not responding',1)+stat(open.filter(x=>x.kind==='cb').length,'Chargebacks open')+stat(R.filter(x=>x.status==='submitted').length,'Submitted');
  const chips=CL_F.map(([k,t,f])=>`<button type="button" class="chip${CL.filter===k?' on':''}" data-cl="f" data-k="${k}">${esc(t)} · ${R.filter(f).length}</button>`).join('');
  const rows=list.map(x=>{const [tg,tc]=clTag(x);return `<button type="button" class="clrow${c&&x.id===c.id?' on':''}" data-cl="sel" data-k="${x.id}"><div class="clr1"><span class="clkind ${x.kind}">${x.kind==='cb'?'Chargeback':'Claim'}</span><b>${esc(x.claimant||'(no name)')}</b><span class="sub">${esc(x.kind==='cb'?(x.cb_no?'CB# '+x.cb_no:'no CB# yet'):'#'+(x.claim_no||''))}</span><span class="cltag ${tc}">${esc(tg)}</span></div><div class="sub">${esc(x.owner||'No owner yet')}${x.kind==='claim'&&clOpen(x)?` · ${clLeft(x)} of 27 left`:''}${clOpen(x)?` · ${clAgeD(x)} days`:''}</div></button>`}).join('')||'<div class="empty">Nothing here.</div>';
  return `<div class="cltop"><div><h2 class="sh" style="margin:0">Claims and chargebacks</h2><p class="sub" style="margin:2px 0 0">Idelic stays the record. This is our side: who owns it, what's left, and the email to THDClaims. No dollars from Idelic here.</p></div>${isAdmin()?`<button type="button" class="btn red sm" data-cl="add">Add a claim or chargeback</button>`:''}</div>
  ${CL.err?`<p class="err">${esc(CL.err)}</p>`:''}${CL.adding?clAddForm():''}
  <div class="clstats">${stats}</div>
  <div class="clwrap"><div class="card spad cllist"><input class="in clq" id="clQ" type="search" placeholder="Search name, claim #, CB#, order #, driver, owner" value="${esc(CL.q||'')}" aria-label="Search claims">${qq?`<p class="sub" style="margin:4px 0 6px">${list.length} match${list.length===1?'':'es'} in every status. Clear the search to use the filters.</p>`:`<div class="tvchips">${chips}</div>`}${rows||(qq?'<p class="sub">No claim matches that.</p>':'')}</div><div class="cldet">${c?clCard(c):'<div class="card spad empty">Pick a claim.</div>'}</div></div>`}

function clAddForm(){return `<div class="card spad"><h3 style="margin:0 0 8px">Add a claim or chargeback</h3><div class="clform">
  <label>Type<select class="in" id="clnKind"><option value="claim">Claim (Sedgwick tender)</option><option value="cb">Chargeback</option></select></label>
  <label>Sedgwick claim # <input class="in" id="clnNo" placeholder="20261103949"></label><label>Customer (claimant)<input class="in" id="clnName"></label>
  <label>Date of loss<input class="in" type="date" id="clnDol"></label><label>Tender received<input class="in" type="date" id="clnTd"></label>
  <label>Driver<input class="in" id="clnDrv" list="clPeople"></label><label>Customer order #<input class="in" id="clnOrd"></label><label>Work order #<input class="in" id="clnWo"></label></div>
  <datalist id="clPeople">${(S.people||[]).filter(p=>p.status==='Active').map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>
  <div class="actions"><button class="btn ghost" data-cl="addx">Cancel</button><button class="btn red" data-cl="addsave">Add it</button></div></div>`}

/* ===== customer tries, contacts and the not-responding email (Dave 12/30) ===== */
const clViaName=v=>({tp1:'Phone 1 from the tender',tp2:'Phone 2 from the tender',te1:'Email from the tender',te2:'Email 2 from the tender',other:'Another number or email'})[v]||'';
/* phone, email and address come from the THDClaims emails each time; they are never saved on the claim (Dave 12/30) */
/* numbers and emails seen on 2+ different claims are someone's signature, not the customer's */
let CL_SIG=null,CL_SIGN=-1;function clSig(){if(CL_SIG&&CL_SIGN===CLM.rows.length)return CL_SIG;const by={};
  CLM.rows.filter(m=>/thdclaims|sedgwick/i.test(m.mfrom||'')).forEach(m=>{const t=m.subj+'\n'+(m.body||''),nos=new Set(t.match(/\b20\d{9}\b/g)||[]);if(!nos.size)return;
    [...(t.match(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g)||[]).map(x=>x.replace(/\D/g,'')),...(t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)||[]).map(x=>x.toLowerCase())].forEach(k=>{by[k]=by[k]||new Set();nos.forEach(n=>by[k].add(n))})});
  CL_SIG=new Set(Object.keys(by).filter(k=>by[k].size>=2));CL_SIGN=CLM.rows.length;return CL_SIG}
function clContacts(c){const o={phones:[],emails:[],addr:'',from:''},no=c.claim_no;if(!no||typeof CLM==='undefined'||!CLM.rows)return o;const SG=clSig();
  const ms=CLM.rows.filter(m=>/thdclaims|sedgwick/i.test(m.mfrom||'')&&String(m.subj+'\n'+(m.body||'')).includes(no)).sort((a,b)=>a.ts-b.ts);
  ms.forEach(m=>{const t=String(m.body||'');(t.match(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g)||[]).forEach(x=>{const d=x.replace(/\D/g,'');if(d.length===10&&!SG.has(d)&&!o.phones.some(p=>p.replace(/\D/g,'')===d))o.phones.push('('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6))});
    (t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)||[]).forEach(x=>{if(!/estes|homedepot|sedgwick|idelic|thdclaims/i.test(x)&&!SG.has(x.toLowerCase())&&!o.emails.includes(x.toLowerCase()))o.emails.push(x.toLowerCase())});
    if(!o.addr){const a=t.match(/\b\d{2,6}\s+[A-Za-z0-9 .'-]{3,40}\b(St|Street|Ave|Avenue|Dr|Drive|Rd|Road|Ln|Lane|Blvd|Ct|Court|Way|Pkwy|Cir|Trl|Hwy|Pl)\b\.?[^\n]{0,60}/i);if(a)o.addr=a[0].split(/\.\s|\s{2,}|\t/)[0].replace(/(\b\d{5}(-\d{4})?\b).*$/,'$1').trim()}
    if(!o.from)o.from='THDClaims email '+clMd(new Date(+m.ts).toISOString())});
  return o}
const clViaVal=(c,v)=>{const K=clContacts(c);return {tp1:K.phones[0],tp2:K.phones[1],te1:K.emails[0],te2:K.emails[1]}[v]||''};
function clCallSum(c,k){const a=((c.calls||{})[k])||[];if(!a.length)return k==='drv'?'Not called yet':'Not tried yet';const h=a.find(x=>clHitR(x.res)),l=a[a.length-1];
  return esc(h?CL_RES[h.res]+' '+clTm(h.at):a.length+' tr'+(a.length===1?'y':'ies')+' · last '+clTm(l.at)+' '+CL_RES[l.res])}
function clCallsUI(c,can){const K=clContacts(c);
  return ['drv','cus'].map(k=>{const a=((c.calls||{})[k])||[];
    const rows=a.map((x,i)=>`<tr><td>${esc(clTm(x.at))}</td><td class="${clHitR(x.res)?'ok':x.res==='bad'?'bad':''}">${esc(CL_RES[x.res]||x.res)}</td>${k==='cus'?`<td>${esc(clViaName(x.via)||'')}</td>`:''}<td>${esc(x.note||'')}</td><td>${esc(String(x.by||'').split(' ')[0])}</td><td>${can?`<button class="clx" data-cl="calldel" data-k="${k}" data-i="${i}" aria-label="Remove this try">✕</button>`:''}</td></tr>`).join('');
    const vias=k==='cus'?[...K.phones.slice(0,2).map((p,i)=>['tp'+(i+1),'Phone from the tender · '+p]),...K.emails.slice(0,2).map((e,i)=>['te'+(i+1),'Email from the tender · '+e]),...(CL.typed[c.id]||[]).map(t=>['other','Typed · '+t]),['other','Another number or email']]:[];
    const add=can?`<div class="clta"><input class="in" type="datetime-local" id="clTAt${k}" value="${clNowL()}" aria-label="Day and time">${k==='cus'?`<select class="in" id="clTVia${k}" aria-label="Number or email used">${vias.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('')}</select><button class="btn ghost sm" data-cl="typed" title="Not saved on the claim; used for the THDClaims email">+ number</button>`:''}<input class="in" id="clTNote${k}" placeholder="Brief note (optional)" style="flex:1;min-width:160px"></div>
      <div class="cltb">${CL_RBTN[k].map(r=>`<button class="btn ${clHitR(r)?'dark':'ghost'} sm" data-cl="call" data-k="${k}" data-r="${r}">${CL_RES[r]}</button>`).join('')}</div>`:'';
    return `<div class="clcall2"><b>${k==='drv'?'Driver'+(c.driver?' · '+esc(c.driver):''):'Customer · '+esc(c.claimant||'')}</b>${k==='cus'&&!K.phones.length&&!K.emails.length?' <span class="sub">No phone or email found in the THDClaims emails yet. Use + number.</span>':''}
      ${a.length?`<table class="cltt"><tr><th>Day and time</th><th>How</th>${k==='cus'?'<th>Used</th>':''}<th>Note</th><th>Who</th><th></th></tr>${rows}</table>`:`<div class="sub">${k==='drv'?'Not called yet.':'Not tried yet.'}</div>`}${add}</div>`}).join('')}
function clOwnerMail(c){const o=String(c.owner||'');if(!o)return '';try{for(const [lg,e] of Object.entries(workEmails()))if(e&&mgK(whoName(lg))===mgK(o))return e}catch(e){}
  try{for(const g of egLoad())for(const p of (g.people||[]))if(p.e&&mgK(p.n)===mgK(o))return p.e}catch(e){}return ''}
function clDesk(){try{for(const g of egLoad())for(const p of (g.people||[]))if(/thdclaims/i.test(p.e||''))return p.e}catch(e){}return ''}
/* the THDClaims email that came in for this claim, so the reply stays on that thread */
function clThread(c){if(typeof CLM==='undefined'||!CLM.rows||!c.claim_no)return null;return CLM.rows.filter(m=>/thdclaims|sedgwick/i.test(m.mfrom||'')&&String(m.subj+'\n'+(m.body||'')).includes(c.claim_no)).sort((a,b)=>a.ts-b.ts)[0]||null}
function clNRMail(c){const K=clContacts(c),V=c.inv||{},a=clTries(c),t=a.filter(x=>!clHitR(x.res)),days=new Set(t.map(x=>String(x.at).slice(0,10))).size,th=clThread(c);
  const used=[...new Set(a.map(x=>clViaVal(c,x.via)||(x.via==='other'?'':'')).filter(Boolean)),...(CL.typed[c.id]||[])];
  const contacts=[...new Set([...used,...K.phones,...K.emails])];
  const subj=th?'RE: '+String(th.subj).replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,''):`640 - Claim # ${c.claim_no||''} - ${c.claimant||''} - Unable to reach customer`;
  const facts=[['Claim #',c.claim_no],['Customer',c.claimant],['Date of loss',clMd(c.loss_date)],['Tendered',clMd(c.tender_date)],['Order #',c.order_no],['Work order #',c.wo_no],['Driver',c.driver?(c.driver+(c.driver_type?' ('+c.driver_type+')':'')):''],['Idelic #',c.idelic_no?c.idelic_no+(c.idelic_status?' ('+c.idelic_status+')':''):''],['Address on file',K.addr],['What happened',V.desc],['What we found',V.summary]].filter(x=>String(x[1]||'').trim());
  const tl=x=>`${clTm(x.at)}  ${CL_RES[x.res]||x.res}${clViaVal(c,x.via)?'  '+clViaVal(c,x.via):''}${x.note?'  ('+x.note+')':''}  (${x.by||''})`;
  const n=(r)=>t.filter(x=>x.res===r).length,me=clMe();
  const intro=`We have not been able to reach the customer on this claim. We tried on ${days} different days and left ${n('vm')} voicemail${n('vm')===1?'':'s'} and ${n('text')} text${n('text')===1?'':'s'}. No answer and no callback.`;
  const close='Please send another number or email for the customer if you have one, or let us know if this claim should be closed.';
  const text=`THDClaims,\n\n${intro}\n\nCONTACTS WE TRIED\n${contacts.length?contacts.map(x=>'  • '+x).join('\n'):'  • (put the number or email here)'}\n\nTRIES\n${t.map(x=>'  • '+tl(x)).join('\n')}\n\nCLAIM\n${facts.map(([k,v])=>'  '+(k+':').padEnd(18)+v).join('\n')}\n\n${close}\n\nThank you,\n${me}\nEstes Logistics · 640 Dallas`;
  const td='style="padding:3px 10px 3px 0;vertical-align:top"';
  const html=`<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">THDClaims,<br><br>${esc(intro)}<br><br><b>Contacts we tried</b><ul style="margin:4px 0">${(contacts.length?contacts:['(put the number or email here)']).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><b>Tries</b><table style="border-collapse:collapse;margin:4px 0 10px">${t.map(x=>`<tr><td ${td}>${esc(clTm(x.at))}</td><td ${td}><b>${esc(CL_RES[x.res]||x.res)}</b></td><td ${td}>${esc(clViaVal(c,x.via))}</td><td ${td}>${esc(x.note||'')}</td><td ${td}>${esc(x.by||'')}</td></tr>`).join('')}</table><b>Claim</b><table style="border-collapse:collapse;margin:4px 0 10px">${facts.map(([k,v])=>`<tr><td ${td}><b>${esc(k)}</b></td><td ${td}>${esc(v)}</td></tr>`).join('')}</table>${esc(close)}<br><br>Thank you,<br>${esc(me)}<br>Estes Logistics · 640 Dallas</div>`;
  const desk=clDesk(),own=clOwnerMail(c);
  const cc=addrList(ccBoss(own,desk)).map(x=>x.replace(/^.*<|>$/g,''));
  return {to:desk?[desk]:[],cc,subj,text,html,thread:th}}
async function clClip(m){try{if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([m.html],{type:'text/html'}),'text/plain':new Blob([m.text],{type:'text/plain'})})]);return true}}catch(e){}
  try{await navigator.clipboard.writeText(m.text);return true}catch(e){return false}}
function clNRBox(c,can){const nr=clNR(c),sent=clNRSent(c);if(!nr&&!sent)return '';
  if(!nr)return `<div class="clnr ok">Customer reached after the not-responding email to THDClaims (${esc(clTm(sent.at))}).</div>`;
  const rt=clRetry(c),m=CL.nrm?clNRMail(c):null,th=clThread(c);
  const head=sent?`<div class="clnr b"><b>Not responding · THDClaims emailed ${esc(clTm(sent.at))} by ${esc(String(sent.by||'').split(' ')[0])}</b>${rt?` · try the customer again by ${esc(clMd(rt.toISOString()))}`:''}</div>`:`<div class="clnr r"><b>Customer not responding. Email THDClaims.</b> Tries on 3 different days, a voicemail or text left, never reached.</div>`;
  const how=th?`Reply on the THDClaims email from ${esc(clMd(new Date(+th.ts).toISOString()))} (subject: ${esc(th.subj)}). In Outlook, search the claim # <b>${esc(c.claim_no||'')}</b>, open that email, click Reply all, and paste.`:`No THDClaims email on file for this claim, so this is a new email. "Open a new email" fills in To, Cc and the subject; paste the text.`;
  const box=m?`<div class="clmail"><div class="sub" style="margin-bottom:6px">${how}</div><div class="clmh"><b>To</b> ${esc(m.to.join(', ')||'THDClaims is missing from the email groups (Settings › Access)')}<br><b>Cc</b> ${esc(m.cc.join(', '))}<br><b>Subject</b> ${esc(m.subj)}</div><pre>${esc(m.text)}</pre>
    <div class="clacts"><button class="btn red sm" data-cl="nrcopy">Copy the email</button>${th?'':`<button class="btn ghost sm" data-cl="nropen">Open a new email</button>`}${can&&!sent?`<button class="btn ghost sm" data-cl="nrsent">I sent it</button>`:''}</div><div class="sub">The hub doesn't send it. When the claims email feed sees it go to THDClaims, it logs it here and clears the to-do. "I sent it" is the backup.</div></div>`:'';
  return head+`<div class="clacts"><button class="btn ${sent?'ghost':'red'} sm" data-cl="nrm">${CL.nrm?'Hide the email':(sent?'Show the THDClaims email again':'Build the THDClaims email')}</button></div>`+box}

function clCard(c){const A=isAdmin(),can=clCan(c),d=clDone(c),V=c.inv||{},I=c.items||{};
  const owners=['',...new Set([...(typeof mgPeople==='function'?mgPeople():[]),...(c.owner?[c.owner]:[])])];
  const own=A?`<label class="clown">Owner (Dave or Erik pick)<select class="in" data-cl="owner">${owners.map(o=>`<option value="${esc(o)}"${o===(c.owner||'')?' selected':''}>${esc(o||'Pick an owner')}</option>`).join('')}</select></label>`:`<div class="clown"><span class="sub">Owner</span><b>${esc(c.owner||'Not picked yet')}</b>${c.owner?'':' <button type="button" class="btn red sm" data-cl="take">Take this claim</button>'}</div>`;
  const drv=c.driver?`<span class="lnk" data-look="${esc(c.driver)}">${esc(c.driver)}</span>`:'not named yet';
  const head=`<div class="clhead"><div><h1 style="margin:0;font-size:22px">${esc(c.claimant||'(no name)')}</h1><div class="sub">${c.kind==='cb'?(c.cb_no?'CB# '+esc(c.cb_no):'No CB# yet'):'Sedgwick #'+esc(c.claim_no||'')} · loss ${esc(clMd(c.loss_date))} · driver ${drv}</div><div class="sub">Idelic: ${esc(c.idelic_status||'no alert matched yet')}${c.idelic_no?' · '+esc(c.idelic_no):''} (status only, no dollars)</div></div>${own}</div>`;
  const log=`<details class="cllog"><summary>History (${(c.log||[]).length})</summary>${(c.log||[]).slice().reverse().map(l=>`<div class="sub">${esc(new Date(l.at).toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}))} · ${esc(l.by)} · ${esc(l.what)}</div>`).join('')||'<div class="sub">Nothing yet.</div>'}</details>`;
  const status=can?`<div class="clacts">${c.status==='open'?`<button class="btn ghost sm" data-cl="st" data-k="submitted">Mark sent to THDClaims</button>`:`<button class="btn ghost sm" data-cl="st" data-k="open">Back to open</button>`}${A&&c.status!=='closed'?`<button class="btn ghost sm" data-cl="st" data-k="closed">Close (Idelic shows it closed)</button>`:''}</div>`:'';
  if(c.kind==='cb'){const D=clCbDone(c);return `<div class="card spad">${head}<div class="clcb">${CB_STEPS.map(([t,h],i)=>`<div class="clit${D[i]?' ok':''}"><button type="button" class="clbox" data-cl="cbt" data-k="${i+1}"${can?'':' disabled'} aria-label="Mark ${esc(t)} done">${D[i]?'✓':''}</button><div><b>${esc(t)}</b><div class="sub">${esc(h)}</div></div></div>`).join('')}
    ${can?`<label class="cltxt">CB# from the claims desk<input class="in" data-cl="fld" data-k="cb_no" value="${esc(c.cb_no||'')}" placeholder="640-24347"></label>`:''}</div>${status}${log}</div>`}
  const left=clLeft(c),pct=Math.round((27-left)/27*100);
  const calls=clCallsUI(c,can);
  const val=n=>{const k=CL_TXT[n];if(k)return V[k]||'';return {5:c.driver,6:c.driver_type,7:c.market,8:clMd(c.loss_date),9:c.order_no,10:c.wo_no,11:c.claimant,1:c.tender_date?'received '+clMd(c.tender_date):'',23:V.prev||V.cb?`Preventable: ${V.prev||'?'} · Chargeback: ${V.cb||'?'}`:'',26:d[26]?'built from 21 to 24':''}[n]||''};
  const items=CL_ITEMS.map(([t,kind],i)=>{const n=i+1,ok=d[n],tick=!!CL_CH[n],v=tick?clIt(c,n):null;
    const det=v?`<div class="cldet"><span>${esc(clTm(v.at))}</span><span>${esc(String(v.by||'').split(' ')[0])}${v.auto?' <i class="clauto">Auto</i>':''}</span><b class="${clBadRes(v.res)?'bad':'ok'}">${esc(v.res||'')}</b>${v.note?`<span>${esc(v.note)}</span>`:''}</div>`:'';
    const sub=n===3||n===4?clCallSum(c,n===3?'drv':'cus'):esc(val(n)||CL_HELP[n]||'');
    const frm=tick&&can&&CL.ck===n?`<div class="clckf"><input class="in" type="datetime-local" id="clCkAt" value="${esc(v&&v.at&&!v.auto?String(v.at).slice(0,16):clNowL())}" aria-label="Day and time"><select class="in" id="clCkRes" aria-label="What came of it">${CL_CH[n].map(o=>`<option${v&&v.res===o?' selected':''}>${esc(o)}</option>`).join('')}</select>${n===20?`<input class="in" id="clCkX" placeholder="Adjuster name">`:''}<input class="in" id="clCkNote" placeholder="Brief note" value="${esc(v&&!v.auto?v.note||'':'')}"><button class="btn red sm" data-cl="cks" data-k="${n}">Save</button>${v?`<button class="btn ghost sm" data-cl="ckdel" data-k="${n}">Clear</button>`:''}<button class="btn ghost sm" data-cl="ckx">Cancel</button></div>`:'';
    return `<div class="clit${ok?' ok':''}${kind==='auto'||kind==='call'?' hub':''}${frm?' open':''}"><span class="clbox ro">${ok?'✓':''}</span><div style="flex:1;min-width:0"><b>${n}. ${esc(t)}</b><div class="sub">${sub}</div>${det}${tick&&can&&CL.ck!==n?`<button class="btn ghost sm clckb" data-cl="ck" data-k="${n}">${v?'Change':'Log it'}</button>`:''}${frm}</div></div>`}).join('');
  const fld=(k,lab,ph,area)=>`<label class="cltxt">${lab}${area?`<textarea class="in" rows="2" data-cl="inv" data-k="${k}" placeholder="${esc(ph||'')}"${can?'':' disabled'}>${esc(V[k]||'')}</textarea>`:`<input class="in" data-cl="inv" data-k="${k}" value="${esc(V[k]||'')}" placeholder="${esc(ph||'')}"${can?'':' disabled'}>`}</label>`;
  const yn=(k,lab)=>`<label class="cltxt">${lab}<select class="in" data-cl="inv" data-k="${k}"${can?'':' disabled'}>${['','Yes','No'].map(o=>`<option${(V[k]||'')===o?' selected':''}>${o}</option>`).join('')}</select></label>`;
  const facts=`<div class="clform"><label class="cltxt">Driver<input class="in" data-cl="fld" data-k="driver" list="clPeople" value="${esc(c.driver||'')}"${can?'':' disabled'}></label><label class="cltxt">Type<select class="in" data-cl="fld" data-k="driver_type"${can?'':' disabled'}>${['','Employee','Contractor'].map(o=>`<option${(c.driver_type||'')===o?' selected':''}>${o}</option>`).join('')}</select></label><label class="cltxt">Customer order #<input class="in" data-cl="fld" data-k="order_no" value="${esc(c.order_no||'')}"${can?'':' disabled'}></label><label class="cltxt">Work order #<input class="in" data-cl="fld" data-k="wo_no" value="${esc(c.wo_no||'')}"${can?'':' disabled'}></label></div><datalist id="clPeople">${(S.people||[]).map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>`;
  const form=`<div class="clform">${fld('desc','14. Damage claim description','What the customer says happened',1)}${fld('summary','15. Summary of incident','What you found',1)}${fld('amount','16. Total amount of claim','From the customer\'s quote')}${fld('payto','17. Check payable to',c.claimant||'')}${fld('mailto','18. Mail check to','Ask the customer')}</div>
    <h3 class="clh3">Investigation · items 21 to 24 (fills the MIF)</h3><div class="clform">${fld('cause','21. Cause','What made the damage happen',1)}${fld('should','22. What the driver should have done','The step that would have prevented it',1)}${yn('prev','23. Preventable')}${yn('cb','23. Chargeback')}${fld('ca','24. Corrective action','What will be trained, by whom, by when, follow-up date',1)}</div>
    <p class="sub" style="margin:4px 0 0">Log the coaching or write-up step for this on the driver's Driver Lookup page too.</p>`;
  return `<div class="card spad">${head}
    <div class="clprog"><b>What's left: ${left} of 27</b><span class="clbar"><i style="width:${pct}%"></i></span><span class="sub">Gray rows fill from the claim's facts and calls. For the rest, click Log it: pick what came of it, the day and time, and a short note. Rows marked Auto were filled from the claims emails.</span></div>
    <h3 class="clh3">Calls · items 3 and 4</h3><p class="sub" style="margin:0 0 4px">Log every try when you make it. Not responding = tries on 3 different days, at least one voicemail or text left, and never reached.</p>${calls}${clNRBox(c,can)}
    <h3 class="clh3">Facts</h3>${facts}${form}
    <h3 class="clh3">The 27 items</h3><div class="clgrid">${items}</div>
    <div class="clacts"><button class="btn red" data-cl="mail">${CL.mail?'Hide the email':'Build the THDClaims email'}</button><span class="sub">Copy it into Outlook with the photos, tender, MIF and quotes attached. The hub doesn't send it.</span></div>
    ${CL.mail?`<div class="clmail"><pre id="clMail">${esc(clMailTxt(c))}</pre><button class="btn ghost sm" data-cl="copy">Copy</button></div>`:''}
    ${status}${log}</div>`}

function clMailTxt(c){const V=c.inv||{},b=v=>String(v||'').trim()||'[ ]',dol=clMd(c.loss_date);
  return `Subject: 640 - ${c.claim_no||''} - ${c.claimant||''} - ${c.driver||'[driver]'} - ${dol.replace(/\//g,' ')}\n\nDriver's Name: ${b(c.driver)}\nType: ${b(c.driver_type)}\nMarket: ${b(c.market)}\nDate of incident: ${b(dol)}\nCustomer Order Number: ${b(c.order_no)}\nWork Order Number: ${b(c.wo_no)}\nCustomer's Name: ${b(c.claimant)}\nCustomer's Mailing Address: [from the tender letter]\nCustomer's Phone Number: [from the tender letter]\nDamage Claim Description: ${b(V.desc)}\nSummary of Incident: ${b(V.summary)}\nTotal Amount of Claim: ${b(V.amount)}\nCheck Payable To: ${b(V.payto||c.claimant)}\nMail Check To: ${b(V.mailto)}\n\nAttached: damage photos, tender letter, Manager Investigation Form, quote`}

/* to-do lines: Dave and Erik get claims to assign, not responding and stuck ones; owners get their own open claims */
{const _cl=tdSections;tdSections=function(){const L=_cl.apply(this,arguments);try{if(!clDb())return L;if(!CL.rows){if(!CL.busy)clLoad().then(()=>{if(typeof tdRedraw==='function')tdRedraw()});return L}
  const A=isAdmin(),open=CL.rows.filter(clOpen),nm=c=>c.claimant+(c.kind==='cb'?' (chargeback)':'');
  const clDy=n=>n+' day'+(n===1?'':'s'),byAge=(a,b)=>clAgeD(b)-clAgeD(a);const asg=A?open.filter(c=>!c.owner).sort(byAge):[];if(asg.length)L.push({k:'claim',t:'Claims to assign',n:asg.length,bad:true,go:['claims','','Open Claims'],note:'Clears when you pick an owner on the Claims page.',items:asg.map(c=>({id:'asg'+c.id,b:nm(c),m:(c.kind==='cb'?'Chargeback':'#'+(c.claim_no||''))+' · '+clDy(clAgeD(c)),bad:clAgeD(c)>=2,go:['claims',String(c.id)]}))});
  const mine=open.filter(c=>c.owner&&(clMine(c)||A&&clAgeD(c)>=14)).sort(byAge);if(mine.length)L.push({k:'claim',t:A?'Claims open 14+ days':'Your claims',n:mine.length,bad:mine.some(c=>clNR(c)||clAgeD(c)>=14),go:['claims','','Open Claims'],note:'Each clears when the claim is marked sent to THDClaims.',
    items:mine.map(c=>({id:'own'+c.id,b:nm(c),m:(c.kind==='cb'?clCbDone(c).filter(x=>!x).length+' of 3 left':clLeft(c)+' of 27 left'+(clNR(c)?' · customer not responding':''))+' · '+clDy(clAgeD(c))+(A?' · '+c.owner:''),bad:clNR(c)||clAgeD(c)>=14,go:['claims',String(c.id)]}))});
  const vis=c=>A||clMine(c);
  const nr=open.filter(c=>c.kind==='claim'&&vis(c)&&clNR(c)&&!clNRSent(c));if(nr.length)L.push({k:'claim',t:'Customer not responding: email THDClaims',n:nr.length,bad:true,go:['claims','','Open Claims'],note:'Tries on 3 different days, a voicemail or text left, never reached. The email is built for you on the claim. Clears when it goes to THDClaims.',items:nr.map(c=>({id:'nr'+c.id,b:nm(c),m:'#'+(c.claim_no||'')+' · '+new Set(clTries(c).map(x=>String(x.at).slice(0,10))).size+' days of tries'+(A?' · '+(c.owner||'no owner'):''),bad:true,go:['claims',String(c.id)]}))});
  const rt=open.filter(c=>c.kind==='claim'&&vis(c)&&clRetry(c)&&clRetry(c)<=new Date());if(rt.length)L.push({k:'claim',t:'Try the customer again',n:rt.length,bad:false,go:['claims','','Open Claims'],note:'7 days since THDClaims was told the customer is not responding (or since the last try). Clears when you log a new try.',items:rt.map(c=>({id:'rt'+c.id,b:nm(c),m:'#'+(c.claim_no||'')+' · due '+clMd(clRetry(c).toISOString())+(A?' · '+(c.owner||'no owner'):''),go:['claims',String(c.id)]}))});
  const bn=open.filter(c=>c.kind==='claim'&&vis(c)&&clBadNo(c));if(bn.length)L.push({k:'claim',t:'Bad number: ask THDClaims for a good one',n:bn.length,bad:false,go:['claims','','Open Claims'],note:'The last customer try was a bad number. Clears when the next try is logged.',items:bn.map(c=>({id:'bn'+c.id,b:nm(c),m:'#'+(c.claim_no||'')+(A?' · '+(c.owner||'no owner'):''),go:['claims',String(c.id)]}))});
}catch(e){console.warn('claims todo',e)}return L}}
if(typeof TV_BTN!=='undefined')TV_BTN.claim='Open';
if(typeof tvReady==='function'){const _r=tvReady;tvReady=function(k){return k==='claim'?!!CL.rows:_r(k)}}
/* a to-do button with go ['claims', id] opens that claim */
{const _go=typeof tdGo==='function'?tdGo:null;if(_go)tdGo=function(g){if(Array.isArray(g)&&g[0]==='claims'){CL.sel=g[1]||'';CL.filter='open';view.tab='claims';if(typeof closeDim==='function')closeDim();render();scrollTo(0,0);return}return _go.apply(this,arguments)}}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-cl]');if(!b||b.tagName==='SELECT'||b.tagName==='INPUT'||b.tagName==='TEXTAREA')return;const a=b.dataset.cl,k=b.dataset.k,c=(CL.rows||[]).find(x=>String(x.id)===String(CL.sel));
  try{if(a==='f'){CL.filter=k;CL.mail=0;render();return}if(a==='sel'){CL.sel=k;CL.mail=0;render();return}
    if(a==='add'){CL.adding=1;render();return}if(a==='addx'){CL.adding=0;render();return}
    if(a==='addsave'){if(!isAdmin())return;const g=id=>(document.getElementById(id)||{}).value||'',kind=g('clnKind'),no=g('clnNo').trim(),name=g('clnName').trim();
      if(!name)return toast('Put in the customer\'s name.');if(kind==='claim'&&!/^\d{11}$/.test(no))return toast('The Sedgwick claim # is 11 digits.');
      if(no&&CL.rows.some(x=>x.claim_no===no))return toast('That claim # is already on the list.');
      const row={kind,claim_no:kind==='claim'?no:null,claimant:name,loss_date:g('clnDol')||null,tender_date:g('clnTd')||null,driver:g('clnDrv').trim()||null,order_no:g('clnOrd').trim()||null,wo_no:g('clnWo').trim()||null,created_by:clMe(),updated_by:clMe(),log:[{at:new Date().toISOString(),by:clMe(),what:'Added'}]};
      const {data,error}=await DBC.from('claims').insert(row).select();if(error)throw error;CL.rows.push(data[0]);CL.sel=String(data[0].id);CL.adding=0;toast('Added');render();return}
    if(!c)return;
    if(a==='mail'){CL.mail=CL.mail?0:1;render();return}
    if(a==='copy'){try{await navigator.clipboard.writeText(clMailTxt(c));toast('Copied. Paste it into the email to THDClaims.')}catch(er){toast('Select the text and copy it')}return}
    /* 1/1 (Dave): a manager can take a claim nobody owns yet */
    if(a==='take'){if(c.owner)return toast('Someone already owns this claim.');const {data,error}=await DBC.rpc('claim_take',{p_id:c.id});if(error){await clLoad(true);render();return toast(error.message)}const i=CL.rows.findIndex(x=>x.id===c.id);if(i>=0&&data)CL.rows[i]=data;toast('This claim is yours now.');render();return}   /* 1/1: one database function that can only make you the owner (second review) */
    if(!clCan(c))return toast('Only the owner, Dave or Erik can change this claim.');
    if(a==='ck'){CL.ck=+k;render();return}if(a==='ckx'){CL.ck=0;render();return}
    if(a==='cks'){const g=id=>(document.getElementById(id)||{}).value||'',at=g('clCkAt'),x=g('clCkX').trim(),res=g('clCkRes')+(x?': '+x:''),note=g('clCkNote').trim();
      const I={...(c.items||{})};I[k]={at:at?new Date(at).toISOString():new Date().toISOString(),by:clMe(),res,note};CL.ck=0;
      await clSave(c,{items:I},k+'. '+CL_ITEMS[k-1][0]+': '+res+(note?' · '+note:''));render();return}
    if(a==='ckdel'){const I={...(c.items||{})};delete I[k];CL.ck=0;await clSave(c,{items:I},'Cleared '+k+'. '+CL_ITEMS[k-1][0]);render();return}
    if(a==='nrm'){CL.nrm=CL.nrm?0:1;render();return}
    if(a==='nrcopy'){const m=clNRMail(c);const ok=await clClip(m);toast(ok?'Copied. Paste it into the email to THDClaims.':'Select the text and copy it');return}
    if(a==='nropen'){const m=clNRMail(c);await clClip(m);mailGo('mailto:'+m.to.join(';')+'?'+(m.cc.length?'cc='+m.cc.join(';')+'&':'')+'subject='+encodeURIComponent(m.subj));toast('New email opened. The text is copied: paste it in (Ctrl+V).',8000);return}
    if(a==='nrsent'){const I={...(c.items||{})};I.nrSent={at:new Date().toISOString(),by:clMe(),how:'marked by hand'};await clSave(c,{items:I},'Emailed THDClaims: customer not responding (marked by hand)');render();return}
    if(a==='typed'){const v=prompt('The number or email you used (it is not saved on the claim)');if(!v||!v.trim())return;(CL.typed[c.id]=CL.typed[c.id]||[]).push(v.trim());render();return}
    if(a==='cbt'){const I={...(c.items||{})},on=!I['cb'+k];I['cb'+k]=on;await clSave(c,{items:I},(on?'Done: ':'Not done: ')+CB_STEPS[k-1][0]);render();return}
    if(a==='call'){const C={drv:[],cus:[],...(c.calls||{})},r=b.dataset.r,g=id=>(document.getElementById(id+k)||{}).value||'',at=g('clTAt'),note=g('clTNote').trim(),via=g('clTVia');
      const t={at:at?new Date(at).toISOString():new Date().toISOString(),by:clMe(),res:r};if(note)t.note=note;if(via)t.via=via;
      C[k]=[...(C[k]||[]),t].sort((x,y)=>String(x.at).localeCompare(String(y.at)));await clSave(c,{calls:C},(k==='drv'?'Driver':'Customer')+': '+CL_RES[r]+(via?' · '+clViaName(via):'')+(note?' · '+note:''));render();return}
    if(a==='calldel'){const C={drv:[],cus:[],...(c.calls||{})},i=+b.dataset.i,x=(C[k]||[])[i];if(!x)return;C[k]=C[k].filter((_,j)=>j!==i);await clSave(c,{calls:C},'Removed a '+(k==='drv'?'driver':'customer')+' try: '+clTm(x.at)+' '+CL_RES[x.res]);render();return}
    if(a==='st'){if(k==='closed'&&!isAdmin())return;await clSave(c,{status:k,closed_at:k==='closed'?new Date().toISOString():null},k==='submitted'?'Marked sent to THDClaims':k==='closed'?'Closed':'Back to open');render();return}
  }catch(er){toast('Not saved: '+er.message)}},true);
/* typed boxes save when you leave them; the owner list saves on pick */
document.addEventListener('change',async e=>{const t=e.target.closest('[data-cl]');if(!t)return;const a=t.dataset.cl,k=t.dataset.k,c=(CL.rows||[]).find(x=>String(x.id)===String(CL.sel));if(!c)return;
  try{if(a==='owner'){if(!isAdmin())return;await clSave(c,{owner:t.value||null},t.value?'Owner: '+t.value:'Owner cleared');toast(t.value?'Owner set':'Owner cleared');render();return}
    if(!clCan(c))return;
    if(a==='inv'){const V={...(c.inv||{})};if((V[k]||'')===t.value)return;V[k]=t.value;await clSave(c,{inv:V},'Changed '+k);render();return}
    if(a==='fld'&&['driver','driver_type','order_no','wo_no','cb_no'].includes(k)){if((c[k]||'')===t.value)return;await clSave(c,{[k]:t.value.trim()||null},'Changed '+k.replace('_',' '));render();return}
  }catch(er){toast('Not saved: '+er.message)}},true);
setInterval(()=>{if(clDb()&&typeof view!=='undefined'&&view.tab==='claims'&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle())&&!document.activeElement.closest?.('[data-cl]'))clLoad(true).then(()=>{if(view.tab==='claims'&&!document.activeElement.closest?.('[data-cl]'))render()})},120000);
(function(){const st=document.createElement('style');st.textContent=`.cltop{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;justify-content:space-between;margin-bottom:12px}
.clstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.clstat{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px}.clstat b{display:block;font-size:26px;line-height:1.1}.clstat b.r{color:var(--red)}.clstat span{font-size:12.5px;color:var(--mute)}
.clwrap{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}.cllist{flex:1 1 340px;min-width:0;display:flex;flex-direction:column;gap:8px}.cldet{flex:999 1 560px;min-width:0}
.clrow{text-align:left;width:100%;font:inherit;color:inherit;background:#fff;border:1px solid var(--line);border-radius:10px;padding:9px 11px;cursor:pointer}.clrow.on{border:2px solid var(--red);background:#FFF8F0}.clr1{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline}
.clkind{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;background:#E8EEF6}.clkind.cb{background:var(--yel)}.cltag{margin-left:auto;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:#EEF2F7;color:#2F4A6B}.cltag.r{background:var(--pink);color:var(--red2)}.cltag.g{background:var(--grn);color:#2E7D32}
.clhead{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:flex-start;margin-bottom:10px}.clown{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600;color:var(--mute);min-width:220px}
.clprog{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#F7F6F3;border-radius:10px;padding:10px 12px}.clbar{flex:1 1 160px;height:10px;background:#E3E0DA;border-radius:999px;overflow:hidden}.clbar i{display:block;height:10px;background:#2E7D32}
.clh3{margin:14px 0 6px;font-size:14px}.clq{width:100%;margin:0 0 8px}.clcall2{padding:8px 0 10px;border-bottom:1px dashed var(--line)}.cltt{width:100%;border-collapse:collapse;margin:6px 0;font-size:13px}.cltt th{text-align:left;font-size:11.5px;color:#777;font-weight:600;padding:3px 6px;border-bottom:1px solid var(--line)}.cltt td{padding:4px 6px;border-bottom:1px solid #f0f0f0;vertical-align:top}.cltt td.ok{color:#1f7a3a;font-weight:600}.cltt td.bad{color:var(--red);font-weight:600}.clx{border:0;background:none;color:#999;cursor:pointer;padding:0 2px}.clta{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}.clta .in{font-size:13px;padding:5px 7px}.cltb{display:flex;flex-wrap:wrap;gap:5px}.cldet{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:12.5px;margin-top:3px;color:#555}.cldet b.ok{color:#1f7a3a}.cldet b.bad{color:var(--red)}.clauto{font-style:normal;font-size:10.5px;background:#e6f4ea;color:#1f7a3a;border-radius:8px;padding:0 6px;font-weight:600}.clckb{margin-top:4px}.clckf{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;padding:6px;background:#fffdf3;border:1px dashed #e8dca8;border-radius:6px}.clckf .in{font-size:13px;padding:4px 6px}.clit.open{grid-column:1/-1}.clnr{margin:8px 0 4px;padding:8px 10px;border-radius:7px;font-size:13px}.clnr.r{background:#fde8eb;color:var(--red)}.clnr.b{background:#eef2f7;color:#2c4a6b}.clnr.ok{background:#e6f4ea;color:#1f7a3a}.clmh{font-size:13px;margin-bottom:6px;line-height:1.6}.clcall{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line)}.clcall>div{flex:1 1 200px}
.clform{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}.cltxt{display:flex;flex-direction:column;gap:3px;font-size:12.5px;font-weight:600}.cltxt textarea{font:inherit}
.clgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px}.clit{display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:#fff;font-size:13px}.clit.hub{background:#F3F2EF}.clit.ok{background:var(--grn)}
.clbox{width:26px;height:26px;flex:none;border-radius:6px;border:2px solid #B9B3AA;background:#fff;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.clit.ok .clbox{background:#2E7D32;border-color:#2E7D32}.clbox.ro{cursor:default}
.clacts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}.clmail{margin-top:8px;background:#F7F6F3;border:1px solid var(--line);border-radius:10px;padding:10px 12px}.clmail pre{white-space:pre-wrap;font:13px/1.5 inherit;margin:0 0 8px}.cllog{margin-top:12px}.clcb{display:flex;flex-direction:column;gap:6px}`;document.head.appendChild(st)})();

/* ===== claim emails (Dave 12/30): the "640 Claims to Gmail" flow + the Claims script fill claim_mail; the hub reads each new one once =====
   tender → opens a card · sent to THDClaims with the packet → Submitted · THDClaims/Sedgwick asking for an update → owner's to-do
   paid / closed / cancelled → Closed · the CB# → chargeback card · 640 Idelic alert → Idelic # and status (no dollars)
   Emails with no claim # they can be tied to wait on the Claims page under "Emails to match". */
const CLM={rows:null,at:0,busy:false};
const clNorm=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
const clWho=s=>{const m=String(s||'').match(/^\s*"?([^"<]+?)"?\s*</);let n=(m?m[1]:String(s||'').split('@')[0]).trim();if(/,/.test(n)){const [l,f]=n.split(',');n=(f||'').trim().split(/\s+/)[0]+' '+l.trim()}return n.replace(/\s+[A-Z]\.$/,'')};
const clName=s=>{s=String(s||'').trim();if(/,/.test(s)){const [l,f]=s.split(',');s=(f||'').trim()+' '+l.trim()}return s.split(/\s+/).map(w=>/^[A-Z'.-]+$/.test(w)||/^[a-z]/.test(w)?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w).join(' ').trim()};
function clParseSubj(s){s=String(s||'').replace(/^\s*((re|fw|fwd)\s*:\s*|\[external\]\s*)+/gi,'');const no=(s.match(/\b(20\d{9})\b/)||[])[1]||'';
  const dol=(s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)||[]);const rest=s.replace(/\^?1889\^?/g,' ').replace(/[\^]/g,' ').replace(/\b20\d{9}\b/,' ').replace(/^\s*640\s*[-:]?\s*/,'').replace(/^\s*(tender|claim|home depot claim|dallas\s*-\s*claim)\s*[:#-]?\s*/i,'');
  const nm=rest.split(/\s+-\s+|\s+–\s+/).map(x=>x.trim()).find(x=>/[a-z]{2}/i.test(x)&&!/date of loss|escalation|tender|notice|items left|^gl$|^\d/i.test(x))||'';
  return {no,name:clName(nm.replace(/\s*\d{1,2}\/\d{1,2}\/\d{4}.*/,'')),dol:dol.length?`${dol[3]}-${String(dol[1]).padStart(2,'0')}-${String(dol[2]).padStart(2,'0')}`:null}}
const CL_RE={desk:/thdclaims|sedgwick/i,packet:/claim\.docx|\bmif\b|investigation|pictures\.pdf/i,form:/driver.?s name\s*:/i,form2:/total amount|check payable|summary of incident/i,
  ask:/need (a|an) update|update on (this|the above) claim|has (this|the) customer been contacted|emailing for an update|no one has (contacted|reached)/i,
  paid:/check (was|has been) (mailed|sent)|paid and closed|has already been paid|claim (is now |has been )?closed|claim closed|customer (has )?cancel+ed|customer accepted the gift card/i,
  payreq:/check request submitted|payment has (already )?been requested|check has been requested|process for payment/i,tender:/tender letter attached|see tender/i,cb:/CB#\s*(640-\d{3,6})/i};
async function clMailLoad(){if(!clDb()||CLM.busy)return;CLM.busy=true;try{const [o,d]=await Promise.all([DBC.from('claim_mail').select('*').is('done_at',null).order('ts').limit(1000),DBC.from('claim_mail').select('*').not('done_at','is',null).order('ts',{ascending:false}).limit(400)]);if(!o.error&&!d.error)CLM.rows=[...(o.data||[]),...(d.data||[]).reverse()].sort((a,b)=>+a.ts-+b.ts)}catch(e){}finally{CLM.busy=false;CLM.at=Date.now()}}
/* the newest copy of a card from the database (by claim #, CB# or order #), added to this hub's list if it wasn't there */
async function clFresh(kind,no,ord){try{let q=DBC.from('claims').select('*').eq('kind',kind);
  if(kind==='claim'){if(!no)return null;q=q.eq('claim_no',no)}else{const f=[];if(no)f.push('cb_no.eq.'+no);if(ord)f.push('order_no.eq.'+ord);if(!f.length)return null;q=q.or(f.join(','))}
  const {data}=await q.order('id').limit(1);const r=data&&data[0];if(!r)return null;const i=CL.rows.findIndex(x=>x.id===r.id);if(i>=0)CL.rows[i]=r;else CL.rows.push(r);return r}catch(e){return null}}
/* search box: redraw as you type and keep the cursor in the box */
document.addEventListener('input',e=>{if(!e.target||e.target.id!=='clQ')return;CL.q=e.target.value;const pos=e.target.selectionStart;render();const q=document.getElementById('clQ');if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch(x){}}},true);
async function clMailSync(){if(!isAdmin()||!clDb()||!CL.rows||CLM.busy||Date.now()-CLM.at<5*60000)return;await clMailLoad();if(!CLM.rows)return;let ch=0;
  /* 1/1 (second review): the email is taken first so two hubs can't both work it, but if the claim doesn't save it's handed back and tried again next time */
  for(const m of CLM.rows.filter(x=>!x.done_at||clStale(x))){if(clStale(m))Object.assign(m,{done_at:null});try{const r=await clMailOne(m);await clFinish(m);if(r)ch++}catch(e){console.warn('claim mail',e);await clGiveBack(m)}}
  if(ch&&typeof render==='function'&&view.tab==='claims')render()}
async function clGiveBack(m){if(!m.done_at)return;try{const {error}=await DBC.from('claim_mail').update({done_at:null,done_by:null,done_note:null}).eq('id',m.id).eq('done_at',m.done_at);if(!error)Object.assign(m,{done_at:null,done_by:null,done_note:null})}catch(e){}}
/* 1/1 (third review): an email is taken as "working ..." first and only gets its final note after the claim saves (clMailSync).
   If the browser closes or loses signal in between, a "working" email older than 10 minutes is free to take again. */
const CL_WORK='working ',clStale=m=>!!m.done_at&&String(m.done_note||'').startsWith(CL_WORK)&&Date.now()-new Date(m.done_at).getTime()>10*60000;
async function clTake(m,note){const cut=new Date(Date.now()-10*60000).toISOString();
  const {data}=await DBC.from('claim_mail').update({done_at:new Date().toISOString(),done_by:clMe(),done_note:CL_WORK+note}).eq('id',m.id).or(`done_at.is.null,and(done_note.like.${CL_WORK.trim()}*,done_at.lt.${cut})`).select();
  if(data&&data.length){Object.assign(m,data[0]);return true}return false}
async function clFinish(m){const n=String(m.done_note||'');if(!m.done_at||!n.startsWith(CL_WORK))return;const {data,error}=await DBC.from('claim_mail').update({done_note:n.slice(CL_WORK.length)}).eq('id',m.id).eq('done_at',m.done_at).select();if(!error&&data&&data[0])Object.assign(m,data[0])}
function clFind(m){const P=clParseSubj(m.subj),txt=(m.subj+'\n'+(m.body||'')),no=P.no||(txt.match(/\b(20\d{9})\b/)||[])[1]||'';if(no){const c=CL.rows.find(x=>x.claim_no===no);return {c,no,P}}return {c:null,no:'',P}}
async function clMailOne(m){const from=m.mfrom||'',to=(m.mto||'')+';'+(m.mcc||''),body=m.body||m.preview||'',all=m.subj+'\n'+body,files=(m.files||[]).join('; '),who=clWho(from),when=new Date(+m.ts).toISOString();
  const short=String(body).replace(/\s+/g,' ').replace(/^(this message is from an external sender.*?report suspicious\s*)/i,'').slice(0,140);
  /* not 640: a 642 subject with no 640 */
  if(/\b642\b/.test(m.subj)&&!/\b640\b/.test(m.subj)){await clTake(m,'other market');return 0}
  /* Idelic alert */
  if(/idelic/i.test(from)){const row=String(body).match(/(CL\d{6,})\s+4-640-\d+\s+HD-Dallas\s+(.+?)\s+(?:(.+?)\s+\(\d+\)\s+)?(\d{1,2}\/\d{1,2}\/\d{4})\s+(THD Claim|Physical Damage|GL|General Liability|Cargo|[A-Z][\w ]+?)\s+(Open|Closed|Reopened)/i);if(!row){await clTake(m,'idelic, not 640');return 0}
    const [,cl,claimant,drv,dol,,status]=row,d=dol.split('/'),iso=`${d[2]}-${d[0].padStart(2,'0')}-${d[1].padStart(2,'0')}`,chg=(String(body).match(/Cost Center\s+(.+?)\s+(Payment Requested|Ready To Process|Closed|Paid)/i)||[])[2];
    const c=CL.rows.find(x=>x.idelic_no===cl)||CL.rows.find(x=>x.kind==='claim'&&x.loss_date===iso&&clNorm(x.claimant)&&(clNorm(x.claimant)===clNorm(clName(claimant))||clNorm(claimant).includes(clNorm(x.claimant).slice(-5))));
    if(!(await clTake(m,c?'idelic → '+c.claim_no:'idelic, no card yet')))return 0;if(!c)return 0;
    const st=chg||status;await clSave(c,{idelic_no:cl,idelic_status:st+' ('+clMd(when).replace(/\/\d{4}$/,'')+')',...(drv&&!c.driver?{driver:drv}:{})},'Idelic: '+(/created/i.test(m.subj)?'record created':'changed')+' · '+st);return 1}
  /* chargeback with the CB# */
  const cbm=all.match(CL_RE.cb);if(/chargeback/i.test(m.subj)||cbm){const ord=(all.match(/\b(H\d{4}-\d{6})\b/)||[])[1];let c=CL.rows.find(x=>x.kind==='cb'&&(cbm&&x.cb_no===cbm[1]||ord&&String(x.claimant+' '+(x.order_no||'')).includes(ord)));
    if(!(await clTake(m,'chargeback')))return 0;
    if(!c)c=await clFresh('cb',cbm&&cbm[1],ord);   /* 12/31: check the database too: this hub's list can be older than a card another hub just made (made a second card for H0542-576220) */
    if(!c){const row={kind:'cb',claimant:'Chargeback '+(ord||m.subj.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,'').slice(0,60)),order_no:ord||null,cb_no:cbm?cbm[1]:null,loss_date:when.slice(0,10),created_by:'Claims email',updated_by:'Claims email',items:cbm?{cb1:true,cb2:true}:(CL_RE.desk.test(to)?{cb1:true}:{}),log:[{at:when,by:who,what:'Email: '+short}]};
      const {data,error}=await DBC.from('claims').insert(row).select();if(error)throw error;if(data&&data[0])CL.rows.push(data[0]);return 1}
    const I={...(c.items||{})};if(CL_RE.desk.test(to)&&!CL_RE.desk.test(from))I.cb1=true;if(cbm)I.cb2=true;await clSave(c,{items:I,...(cbm&&!c.cb_no?{cb_no:cbm[1]}:{})},who+': '+(cbm?'CB# '+cbm[1]:short));return 1}
  const {c,no,P}=clFind(m);
  if(!no){await clTake(m,'no claim #');return 0}   /* stays listed under Emails to match (done_note = no claim #) */
  let cf=c;if(!cf)cf=await clFresh('claim',no);if(!c&&cf){if(!(await clTake(m,'→ '+no)))return 0;return clMailOne2(m,cf)}
  if(!c){/* a new claim: open a card from the tender, or from the first email that names it */
    if(!(await clTake(m,'opened card')))return 0;const row={kind:'claim',claim_no:no,claimant:P.name||'(name from tender)',loss_date:P.dol,tender_date:when.slice(0,10),created_by:'Claims email',updated_by:'Claims email',items:(()=>{const I={};if(CL_RE.tender.test(body))I[1]={at:when,by:'Hub',res:'Tender received',note:'THDClaims email. Log it once you have read it.',auto:1};clAutoItems(I,m,when,who,body,files);return I})(),log:[{at:when,by:who,what:(CL_RE.tender.test(body)?'Tender: ':'Email: ')+short+(files?' · files: '+files.slice(0,160):'')}]};
    const {data,error}=await DBC.from('claims').insert(row).select();if(error)throw error;if(data&&data[0])CL.rows.push(data[0]);return 1}
  if(!(await clTake(m,'→ '+no)))return 0;
  return clMailOne2(m,c)}
/* an email for a claim that already has a card */
async function clMailOne2(m,c){const from=m.mfrom||'',to=(m.mto||'')+';'+(m.mcc||''),body=m.body||m.preview||'',files=(m.files||[]).join('; '),who=clWho(from),when=new Date(+m.ts).toISOString();
  const short=String(body).replace(/\s+/g,' ').replace(/^(this message is from an external sender.*?report suspicious\s*)/i,'').slice(0,140);
  const ours=!CL_RE.desk.test(from),toDesk=CL_RE.desk.test(to),p={},I={...(c.items||{})};let what=who+': '+short;
  if(ours&&toDesk&&(CL_RE.packet.test(files)||CL_RE.form.test(body)&&CL_RE.form2.test(body))){if(c.status==='open'){p.status='submitted'}what='Sent up to THDClaims by '+who+(files?' · '+files.slice(0,160):'');delete I.ask}
  else if(!ours&&CL_RE.paid.test(body)){p.status='closed';p.closed_at=when;what='THDClaims: '+short}
  else if(!ours&&CL_RE.payreq.test(body)){what='THDClaims (payment): '+short;delete I.ask}
  else if(!ours&&CL_RE.ask.test(body)){I.ask=when;what=who+' asked for an update: '+short}
  else if(ours&&toDesk&&/(unable|not been able|could not|couldn.t|can.t) (to )?(reach|contact|get (a )?hold of)/i.test(body)){if(!I.nrSent)I.nrSent={at:when,by:who,how:'email'};delete I.ask;what=who+' told THDClaims the customer is not responding'}
  else if(ours&&toDesk&&I.ask){delete I.ask;what=who+' answered THDClaims: '+short}
  clAutoItems(I,m,when,who,body,files);p.items=I;await clSave(c,p,what);return 1}
/* Auto rows on the checklist (Dave 12/30): only fills an item nobody has logged yet; the manager can change it */
function clAutoItems(I,m,when,who,body,files){const set=(n,res,note)=>{if(!I[n])I[n]={at:when,by:'Hub',res,note,auto:1}};const desk=/thdclaims|sedgwick/i.test(m.mfrom||'');
  if(desk&&(CL_RE.tender.test(body)||/tender/i.test(m.subj||''))){if(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/.test(body))set(13,'Have it: from the tender','Phone in the THDClaims email');
    if(/[\w.+-]+@(?!.*(estes|homedepot|sedgwick|idelic))[\w-]+(\.[\w-]+)+/i.test(body))set(19,'Have it: from the tender','Email in the THDClaims email');
    if(/\b\d{2,6}\s+[A-Za-z0-9 .'-]{3,40}\b(St|Street|Ave|Avenue|Dr|Drive|Rd|Road|Ln|Lane|Blvd|Ct|Court|Way|Pkwy|Cir|Trl|Hwy|Pl)\b/i.test(body))set(12,'Have it: from the tender','Address in the THDClaims email');
    const adj=body.match(/adjuster\s*(name)?\s*[:\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z'.-]+){1,2})/);if(adj)set(20,'Named on the tender: '+adj[2],'From the THDClaims email')}
  const fl=String(files||'');if(/pic|photo|image|\.jpe?g|\.png|\.heic/i.test(fl.replace(/\bimage\d+\.(png|jpe?g|gif)\b/gi,'')))set(25,/thdclaims|sedgwick/i.test(m.mfrom||'')?'Received from customer':'Received from driver',fl.slice(0,120)+' · from '+who);
  if(/estimate|quote|invoice|repair bill/i.test(fl))set(27,'Received',fl.slice(0,120)+' · from '+who)}
/* THDClaims asked for an update and nobody answered: a to-do line for the owner (and Dave/Erik) */
{const _cl2=tdSections;tdSections=function(){const L=_cl2.apply(this,arguments);try{if(!clDb()||!CL.rows)return L;clMailSync();const A=isAdmin();
  const ask=CL.rows.filter(c=>c.status!=='closed'&&(c.items||{}).ask&&(A||clMine(c)));if(ask.length)L.push({k:'claim',t:'THDClaims asked for an update',n:ask.length,bad:true,go:['claims','','Open Claims'],note:'Clears when someone on our side answers THDClaims on that claim.',items:ask.map(c=>({id:'ask'+c.id,b:c.claimant,m:'#'+(c.claim_no||'')+' · asked '+clMd((c.items||{}).ask).replace(/\/\d{4}$/,'')+(A?' · '+(c.owner||'no owner'):''),bad:true,go:['claims',String(c.id)]}))});
  const um=A&&CLM.rows?CLM.rows.filter(x=>x.done_note==='no claim #'):[];if(um.length)L.push({k:'claim',t:'Claim emails to match',n:um.length,bad:false,go:['claims','','Open Claims'],note:'These had no Sedgwick claim # the hub could read. Match each to a claim on the Claims page, or mark it not a claim.',items:um.slice(0,10).map(x=>({id:'um'+x.id,b:String(x.subj).slice(0,70),m:clWho(x.mfrom)+' · '+clMd(new Date(+x.ts).toISOString()),go:['claims','um']}))});
}catch(e){console.warn('claims ask',e)}return L}}
