/* ===== Claims (Dave 12/30/2026, from the claims mockup v2) =====
   One card per Sedgwick claim # (or chargeback). The checklist is the 27 What's Left items from Dave's Estes Claims program.
   Idelic stays the system of record: no dollars from Idelic here, the hub never writes to Idelic and never sends email.
   Customer address, phone and email are not stored here (items 12, 13, 19 are a check that they're in the email). */
const CL={rows:null,busy:false,err:'',sel:'',filter:'open',mail:0,adding:0};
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
function clDone(c){const I=c.items||{},V=c.inv||{},cl=c.calls||{},hit=a=>(a||[]).some(x=>x.res==='reached'),d={};
  const has=v=>!!String(v||'').trim();
  d[1]=has(c.tender_date)||!!I[1];d[2]=!!I[2]||has(c.order_no)&&!!I[2];d[3]=hit(cl.drv);d[4]=hit(cl.cus);d[5]=has(c.driver);d[6]=has(c.driver_type);d[7]=has(c.market);d[8]=has(c.loss_date);
  d[9]=has(c.order_no);d[10]=has(c.wo_no);d[11]=has(c.claimant);
  Object.entries(CL_TXT).forEach(([n,k])=>d[n]=has(V[k]));d[23]=has(V.prev)&&has(V.cb);
  [2,12,13,19,20,25,27].forEach(n=>d[n]=!!I[n]);d[26]=d[21]&&d[22]&&d[23]&&d[24];return d}
const clLeft=c=>{const d=clDone(c);return CL_ITEMS.filter((_,i)=>!d[i+1]).length};
const clNR=c=>{const a=(c.calls||{}).cus||[];return !a.some(x=>x.res==='reached')&&a.filter(x=>x.res==='no').length>=3};
const clCbDone=c=>{const I=c.items||{};return [!!I.cb1,!!(I.cb2||c.cb_no),!!I.cb3]};
const clOpen=c=>c.status==='open';
const clAgeD=c=>{const t=c.tender_date||c.created_at;if(!t)return 0;return Math.floor((Date.now()-new Date(String(t).slice(0,10)+'T12:00'))/864e5)};
function clTag(c){if(c.status==='closed')return ['Closed','g'];if(c.status==='submitted')return ['Submitted','g'];if(!c.owner)return ['Needs owner','r'];
  if(c.kind==='cb'){const n=clCbDone(c).filter(x=>!x).length;return [n?n+' of 3 left':'Done','b']}if(clNR(c))return ['Not responding','r'];return [clLeft(c)+' left','b']}
const CL_F=[['open','Open',c=>clOpen(c)],['owner','Needs owner',c=>clOpen(c)&&!c.owner],['nr','Not responding',c=>clOpen(c)&&c.kind==='claim'&&clNR(c)],['mine','Mine',c=>clOpen(c)&&clMine(c)],
  ['claims','Claims',c=>clOpen(c)&&c.kind==='claim'],['cb','Chargebacks',c=>clOpen(c)&&c.kind==='cb'],['sub','Submitted',c=>c.status==='submitted'],['closed','Closed',c=>c.status==='closed']];

function rClaims(){if(PREVIEW&&!CL.rows)CL.rows=[{id:1,kind:'claim',market:'640',claim_no:'20260000001',claimant:'Sample customer',loss_date:'2026-12-01',tender_date:'2026-12-03',driver:'',owner:'',status:'open',items:{},calls:{drv:[],cus:[]},inv:{},log:[],version:1}];
  if(!clDb()&&!PREVIEW)return '<div class="empty">Claims need the hub database.</div>';
  if(!CL.rows){clLoad().then(()=>{if(view.tab==='claims')render()});return '<div class="empty">Loading claims…</div>'}
  const R=CL.rows,F=CL_F.find(f=>f[0]===CL.filter)||CL_F[0],list=R.filter(F[2]).sort((a,b)=>(a.owner?1:0)-(b.owner?1:0)||clAgeD(b)-clAgeD(a));
  let c=R.find(x=>String(x.id)===String(CL.sel));if(!c||!F[2](c))c=list[0]||null;if(c)CL.sel=String(c.id);
  const open=R.filter(clOpen),stat=(n,t,r)=>`<div class="clstat"><b${r&&n?' class="r"':''}>${n}</b><span>${t}</span></div>`;
  const stats=stat(open.length,'Open (claims and chargebacks)')+stat(open.filter(x=>!x.owner).length,'Need an owner',1)+stat(open.filter(x=>x.kind==='claim'&&clNR(x)).length,'Customer not responding',1)+stat(open.filter(x=>x.kind==='cb').length,'Chargebacks open')+stat(R.filter(x=>x.status==='submitted').length,'Submitted');
  const chips=CL_F.map(([k,t,f])=>`<button type="button" class="chip${CL.filter===k?' on':''}" data-cl="f" data-k="${k}">${esc(t)} · ${R.filter(f).length}</button>`).join('');
  const rows=list.map(x=>{const [tg,tc]=clTag(x);return `<button type="button" class="clrow${c&&x.id===c.id?' on':''}" data-cl="sel" data-k="${x.id}"><div class="clr1"><span class="clkind ${x.kind}">${x.kind==='cb'?'Chargeback':'Claim'}</span><b>${esc(x.claimant||'(no name)')}</b><span class="sub">${esc(x.kind==='cb'?(x.cb_no?'CB# '+x.cb_no:'no CB# yet'):'#'+(x.claim_no||''))}</span><span class="cltag ${tc}">${esc(tg)}</span></div><div class="sub">${esc(x.owner||'No owner yet')}${x.kind==='claim'&&clOpen(x)?` · ${clLeft(x)} of 27 left`:''}${clOpen(x)?` · ${clAgeD(x)} days`:''}</div></button>`}).join('')||'<div class="empty">Nothing here.</div>';
  return `<div class="cltop"><div><h2 class="sh" style="margin:0">Claims and chargebacks</h2><p class="sub" style="margin:2px 0 0">Idelic stays the record. This is our side: who owns it, what's left, and the email to THDClaims. No dollars from Idelic here.</p></div>${isAdmin()?`<button type="button" class="btn red sm" data-cl="add">Add a claim or chargeback</button>`:''}</div>
  ${CL.err?`<p class="err">${esc(CL.err)}</p>`:''}${CL.adding?clAddForm():''}
  <div class="clstats">${stats}</div>
  <div class="clwrap"><div class="card spad cllist"><div class="tvchips">${chips}</div>${rows}</div><div class="cldet">${c?clCard(c):'<div class="card spad empty">Pick a claim.</div>'}</div></div>`}

function clAddForm(){return `<div class="card spad"><h3 style="margin:0 0 8px">Add a claim or chargeback</h3><div class="clform">
  <label>Type<select class="in" id="clnKind"><option value="claim">Claim (Sedgwick tender)</option><option value="cb">Chargeback</option></select></label>
  <label>Sedgwick claim # <input class="in" id="clnNo" placeholder="20261103949"></label><label>Customer (claimant)<input class="in" id="clnName"></label>
  <label>Date of loss<input class="in" type="date" id="clnDol"></label><label>Tender received<input class="in" type="date" id="clnTd"></label>
  <label>Driver<input class="in" id="clnDrv" list="clPeople"></label><label>Customer order #<input class="in" id="clnOrd"></label><label>Work order #<input class="in" id="clnWo"></label></div>
  <datalist id="clPeople">${(S.people||[]).filter(p=>p.status==='Active').map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>
  <div class="actions"><button class="btn ghost" data-cl="addx">Cancel</button><button class="btn red" data-cl="addsave">Add it</button></div></div>`}

function clCard(c){const A=isAdmin(),can=clCan(c),d=clDone(c),V=c.inv||{},I=c.items||{};
  const owners=['',...new Set([...(typeof mgPeople==='function'?mgPeople():[]),...(c.owner?[c.owner]:[])])];
  const own=A?`<label class="clown">Owner (Dave or Erik pick)<select class="in" data-cl="owner">${owners.map(o=>`<option value="${esc(o)}"${o===(c.owner||'')?' selected':''}>${esc(o||'Pick an owner')}</option>`).join('')}</select></label>`:`<div class="clown"><span class="sub">Owner</span><b>${esc(c.owner||'Not picked yet')}</b></div>`;
  const drv=c.driver?`<span class="lnk" data-look="${esc(c.driver)}">${esc(c.driver)}</span>`:'not named yet';
  const head=`<div class="clhead"><div><h1 style="margin:0;font-size:22px">${esc(c.claimant||'(no name)')}</h1><div class="sub">${c.kind==='cb'?(c.cb_no?'CB# '+esc(c.cb_no):'No CB# yet'):'Sedgwick #'+esc(c.claim_no||'')} · loss ${esc(clMd(c.loss_date))} · driver ${drv}</div><div class="sub">Idelic: ${esc(c.idelic_status||'no alert matched yet')}${c.idelic_no?' · '+esc(c.idelic_no):''} (status only, no dollars)</div></div>${own}</div>`;
  const log=`<details class="cllog"><summary>History (${(c.log||[]).length})</summary>${(c.log||[]).slice().reverse().map(l=>`<div class="sub">${esc(new Date(l.at).toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}))} · ${esc(l.by)} · ${esc(l.what)}</div>`).join('')||'<div class="sub">Nothing yet.</div>'}</details>`;
  const status=can?`<div class="clacts">${c.status==='open'?`<button class="btn ghost sm" data-cl="st" data-k="submitted">Mark sent to THDClaims</button>`:`<button class="btn ghost sm" data-cl="st" data-k="open">Back to open</button>`}${A&&c.status!=='closed'?`<button class="btn ghost sm" data-cl="st" data-k="closed">Close (Idelic shows it closed)</button>`:''}</div>`:'';
  if(c.kind==='cb'){const D=clCbDone(c);return `<div class="card spad">${head}<div class="clcb">${CB_STEPS.map(([t,h],i)=>`<div class="clit${D[i]?' ok':''}"><button type="button" class="clbox" data-cl="cbt" data-k="${i+1}"${can?'':' disabled'} aria-label="Mark ${esc(t)} done">${D[i]?'✓':''}</button><div><b>${esc(t)}</b><div class="sub">${esc(h)}</div></div></div>`).join('')}
    ${can?`<label class="cltxt">CB# from the claims desk<input class="in" data-cl="fld" data-k="cb_no" value="${esc(c.cb_no||'')}" placeholder="640-24347"></label>`:''}</div>${status}${log}</div>`}
  const left=clLeft(c),pct=Math.round((27-left)/27*100);
  const calls=['drv','cus'].map(k=>{const a=(c.calls||{})[k]||[];return `<div class="clcall"><div><b>${k==='drv'?'Driver':'Customer'}${k==='drv'&&c.driver?' · '+esc(c.driver):k==='cus'?' · '+esc(c.claimant):''}</b><div class="sub">${a.length?a.map(x=>esc(clMd(x.at).replace(/\/\d{4}$/,'')+' '+(x.res==='reached'?'reached':'no answer')+(x.by?' ('+String(x.by).split(' ')[0]+')':''))).join(' · '):'not called yet'}</div></div>${can?`<button class="btn ghost sm" data-cl="call" data-k="${k}" data-r="no">No answer</button><button class="btn dark sm" data-cl="call" data-k="${k}" data-r="reached">Reached</button>`:''}</div>`}).join('');
  const val=n=>{const k=CL_TXT[n];if(k)return V[k]||'';return {5:c.driver,6:c.driver_type,7:c.market,8:clMd(c.loss_date),9:c.order_no,10:c.wo_no,11:c.claimant,1:c.tender_date?'received '+clMd(c.tender_date):'',23:V.prev||V.cb?`Preventable: ${V.prev||'?'} · Chargeback: ${V.cb||'?'}`:'',26:d[26]?'built from 21 to 24':''}[n]||''};
  const items=CL_ITEMS.map(([t,kind],i)=>{const n=i+1,ok=d[n],tick=kind==='check'||n===1||n===2;
    return `<div class="clit${ok?' ok':''}${kind==='auto'||kind==='call'?' hub':''}">${tick&&can?`<button type="button" class="clbox" data-cl="tick" data-k="${n}" aria-label="Mark item ${n} done">${ok?'✓':''}</button>`:`<span class="clbox ro">${ok?'✓':''}</span>`}<div><b>${n}. ${esc(t)}</b><div class="sub">${esc(val(n)||CL_HELP[n]||'')}</div></div></div>`}).join('');
  const fld=(k,lab,ph,area)=>`<label class="cltxt">${lab}${area?`<textarea class="in" rows="2" data-cl="inv" data-k="${k}" placeholder="${esc(ph||'')}"${can?'':' disabled'}>${esc(V[k]||'')}</textarea>`:`<input class="in" data-cl="inv" data-k="${k}" value="${esc(V[k]||'')}" placeholder="${esc(ph||'')}"${can?'':' disabled'}>`}</label>`;
  const yn=(k,lab)=>`<label class="cltxt">${lab}<select class="in" data-cl="inv" data-k="${k}"${can?'':' disabled'}>${['','Yes','No'].map(o=>`<option${(V[k]||'')===o?' selected':''}>${o}</option>`).join('')}</select></label>`;
  const facts=`<div class="clform"><label class="cltxt">Driver<input class="in" data-cl="fld" data-k="driver" list="clPeople" value="${esc(c.driver||'')}"${can?'':' disabled'}></label><label class="cltxt">Type<select class="in" data-cl="fld" data-k="driver_type"${can?'':' disabled'}>${['','Employee','Contractor'].map(o=>`<option${(c.driver_type||'')===o?' selected':''}>${o}</option>`).join('')}</select></label><label class="cltxt">Customer order #<input class="in" data-cl="fld" data-k="order_no" value="${esc(c.order_no||'')}"${can?'':' disabled'}></label><label class="cltxt">Work order #<input class="in" data-cl="fld" data-k="wo_no" value="${esc(c.wo_no||'')}"${can?'':' disabled'}></label></div><datalist id="clPeople">${(S.people||[]).map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>`;
  const form=`<div class="clform">${fld('desc','14. Damage claim description','What the customer says happened',1)}${fld('summary','15. Summary of incident','What you found',1)}${fld('amount','16. Total amount of claim','From the customer\'s quote')}${fld('payto','17. Check payable to',c.claimant||'')}${fld('mailto','18. Mail check to','Ask the customer')}</div>
    <h3 class="clh3">Investigation · items 21 to 24 (fills the MIF)</h3><div class="clform">${fld('cause','21. Cause','What made the damage happen',1)}${fld('should','22. What the driver should have done','The step that would have prevented it',1)}${yn('prev','23. Preventable')}${yn('cb','23. Chargeback')}${fld('ca','24. Corrective action','What will be trained, by whom, by when, follow-up date',1)}</div>
    <p class="sub" style="margin:4px 0 0">Log the coaching or write-up step for this on the driver's Driver Lookup page too.</p>`;
  return `<div class="card spad">${head}
    <div class="clprog"><b>What's left: ${left} of 27</b><span class="clbar"><i style="width:${pct}%"></i></span><span class="sub">Gray rows fill from the claim's facts and calls. Ticks are for what the hub can't see.</span></div>
    <h3 class="clh3">Calls · items 3 and 4</h3><p class="sub" style="margin:0 0 4px">Every try is logged with the date. 3 tries with no answer from the customer = "Not responding".</p>${calls}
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
  const asg=A?open.filter(c=>!c.owner):[];if(asg.length)L.push({k:'claim',t:'Claims to assign',n:asg.length,bad:true,go:['claims','','Open Claims'],note:'Clears when you pick an owner on the Claims page.',items:asg.map(c=>({id:'asg'+c.id,b:nm(c),m:(c.kind==='cb'?'Chargeback':'#'+(c.claim_no||''))+' · '+clAgeD(c)+' days',bad:clAgeD(c)>=2,go:['claims',String(c.id)]}))});
  const mine=open.filter(c=>c.owner&&(clMine(c)||A&&clAgeD(c)>=14));if(mine.length)L.push({k:'claim',t:A?'Claims open 14+ days':'Your claims',n:mine.length,bad:mine.some(c=>clNR(c)||clAgeD(c)>=14),go:['claims','','Open Claims'],note:'Each clears when the claim is marked sent to THDClaims.',
    items:mine.map(c=>({id:'own'+c.id,b:nm(c),m:(c.kind==='cb'?clCbDone(c).filter(x=>!x).length+' of 3 left':clLeft(c)+' of 27 left'+(clNR(c)?' · customer not responding':''))+' · '+clAgeD(c)+' days'+(A?' · '+c.owner:''),bad:clNR(c)||clAgeD(c)>=14,go:['claims',String(c.id)]}))});
  const nr=A?open.filter(c=>c.kind==='claim'&&clNR(c)&&!(clAgeD(c)>=14)):[];if(nr.length)L.push({k:'claim',t:'Customer not responding',n:nr.length,bad:false,go:['claims','','Open Claims'],note:'3 tries with no answer. Clears when the customer is reached.',items:nr.map(c=>({id:'nr'+c.id,b:nm(c),m:c.owner+' · 3 tries',go:['claims',String(c.id)]}))});
}catch(e){console.warn('claims todo',e)}return L}}
if(typeof TV_BTN!=='undefined')TV_BTN.claim='Open';
if(typeof tvReady==='function'){const _r=tvReady;tvReady=function(k){return k==='claim'?!!CL.rows:_r(k)}}
/* a to-do button with go ['claims', id] opens that claim */
{const _go=typeof tdGo==='function'?tdGo:null;if(_go)tdGo=function(g){if(Array.isArray(g)&&g[0]==='claims'){if(g[1])CL.sel=g[1];CL.filter='open';view.tab='claims';if(typeof closeDim==='function')closeDim();render();scrollTo(0,0);return}return _go.apply(this,arguments)}}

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
    if(!clCan(c))return toast('Only the owner, Dave or Erik can change this claim.');
    if(a==='tick'){const I={...(c.items||{})},on=!I[k];I[k]=on;await clSave(c,{items:I},(on?'Checked ':'Unchecked ')+k+'. '+CL_ITEMS[k-1][0]);render();return}
    if(a==='cbt'){const I={...(c.items||{})},on=!I['cb'+k];I['cb'+k]=on;await clSave(c,{items:I},(on?'Done: ':'Not done: ')+CB_STEPS[k-1][0]);render();return}
    if(a==='call'){const C={drv:[],cus:[],...(c.calls||{})},r=b.dataset.r;C[k]=[...(C[k]||[]),{at:new Date().toISOString(),by:clMe(),res:r}];await clSave(c,{calls:C},(k==='drv'?'Driver':'Customer')+' call: '+(r==='reached'?'reached':'no answer'));render();return}
    if(a==='st'){if(k==='closed'&&!isAdmin())return;await clSave(c,{status:k,closed_at:k==='closed'?new Date().toISOString():null},k==='submitted'?'Marked sent to THDClaims':k==='closed'?'Closed':'Back to open');render();return}
  }catch(er){toast('Not saved: '+er.message)}},true);
/* typed boxes save when you leave them; the owner list saves on pick */
document.addEventListener('change',async e=>{const t=e.target.closest('[data-cl]');if(!t)return;const a=t.dataset.cl,k=t.dataset.k,c=(CL.rows||[]).find(x=>String(x.id)===String(CL.sel));if(!c)return;
  try{if(a==='owner'){if(!isAdmin())return;await clSave(c,{owner:t.value||null},t.value?'Owner: '+t.value:'Owner cleared');toast(t.value?'Owner set':'Owner cleared');render();return}
    if(!clCan(c))return;
    if(a==='inv'){const V={...(c.inv||{})};if((V[k]||'')===t.value)return;V[k]=t.value;await clSave(c,{inv:V},'Changed '+k);render();return}
    if(a==='fld'&&['driver','driver_type','order_no','wo_no','cb_no'].includes(k)){if((c[k]||'')===t.value)return;await clSave(c,{[k]:t.value.trim()||null},'Changed '+k.replace('_',' '));render();return}
  }catch(er){toast('Not saved: '+er.message)}},true);
setInterval(()=>{if(clDb()&&typeof view!=='undefined'&&view.tab==='claims'&&!document.hidden&&!document.activeElement.closest?.('[data-cl]'))clLoad(true).then(()=>{if(view.tab==='claims'&&!document.activeElement.closest?.('[data-cl]'))render()})},120000);
(function(){const st=document.createElement('style');st.textContent=`.cltop{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;justify-content:space-between;margin-bottom:12px}
.clstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.clstat{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px}.clstat b{display:block;font-size:26px;line-height:1.1}.clstat b.r{color:var(--red)}.clstat span{font-size:12.5px;color:var(--mute)}
.clwrap{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}.cllist{flex:1 1 340px;min-width:0;display:flex;flex-direction:column;gap:8px}.cldet{flex:999 1 560px;min-width:0}
.clrow{text-align:left;width:100%;font:inherit;color:inherit;background:#fff;border:1px solid var(--line);border-radius:10px;padding:9px 11px;cursor:pointer}.clrow.on{border:2px solid var(--red);background:#FFF8F0}.clr1{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline}
.clkind{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;background:#E8EEF6}.clkind.cb{background:var(--yel)}.cltag{margin-left:auto;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:#EEF2F7;color:#2F4A6B}.cltag.r{background:var(--pink);color:var(--red2)}.cltag.g{background:var(--grn);color:#2E7D32}
.clhead{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:flex-start;margin-bottom:10px}.clown{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600;color:var(--mute);min-width:220px}
.clprog{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#F7F6F3;border-radius:10px;padding:10px 12px}.clbar{flex:1 1 160px;height:10px;background:#E3E0DA;border-radius:999px;overflow:hidden}.clbar i{display:block;height:10px;background:#2E7D32}
.clh3{margin:14px 0 6px;font-size:14px}.clcall{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line)}.clcall>div{flex:1 1 200px}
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
async function clMailLoad(){if(!clDb()||CLM.busy)return;CLM.busy=true;try{const {data,error}=await DBC.from('claim_mail').select('*').order('ts').limit(400);if(!error)CLM.rows=data||[]}catch(e){}finally{CLM.busy=false;CLM.at=Date.now()}}
async function clMailSync(){if(!clDb()||!CL.rows||CLM.busy||Date.now()-CLM.at<5*60000)return;await clMailLoad();if(!CLM.rows)return;let ch=0;
  for(const m of CLM.rows.filter(x=>!x.done_at)){try{const r=await clMailOne(m);if(r)ch++}catch(e){console.warn('claim mail',e)}}
  if(ch&&typeof render==='function'&&view.tab==='claims')render()}
async function clTake(m,note){const {data}=await DBC.from('claim_mail').update({done_at:new Date().toISOString(),done_by:clMe(),done_note:note}).eq('id',m.id).is('done_at',null).select();if(data&&data.length){Object.assign(m,data[0]);return true}return false}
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
    if(!c){const row={kind:'cb',claimant:'Chargeback '+(ord||m.subj.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,'').slice(0,60)),order_no:ord||null,cb_no:cbm?cbm[1]:null,loss_date:when.slice(0,10),created_by:'Claims email',updated_by:'Claims email',items:cbm?{cb1:true,cb2:true}:(CL_RE.desk.test(to)?{cb1:true}:{}),log:[{at:when,by:who,what:'Email: '+short}]};
      const {data,error}=await DBC.from('claims').insert(row).select();if(!error&&data)CL.rows.push(data[0]);return 1}
    const I={...(c.items||{})};if(CL_RE.desk.test(to)&&!CL_RE.desk.test(from))I.cb1=true;if(cbm)I.cb2=true;await clSave(c,{items:I,...(cbm&&!c.cb_no?{cb_no:cbm[1]}:{})},who+': '+(cbm?'CB# '+cbm[1]:short));return 1}
  const {c,no,P}=clFind(m);
  if(!no){await clTake(m,'no claim #');return 0}   /* stays listed under Emails to match (done_note = no claim #) */
  if(!c){/* a new claim: open a card from the tender, or from the first email that names it */
    if(!(await clTake(m,'opened card')))return 0;const row={kind:'claim',claim_no:no,claimant:P.name||'(name from tender)',loss_date:P.dol,tender_date:when.slice(0,10),created_by:'Claims email',updated_by:'Claims email',items:CL_RE.tender.test(body)?{1:true}:{},log:[{at:when,by:who,what:(CL_RE.tender.test(body)?'Tender: ':'Email: ')+short+(files?' · files: '+files.slice(0,160):'')}]};
    const {data,error}=await DBC.from('claims').insert(row).select();if(!error&&data)CL.rows.push(data[0]);return 1}
  if(!(await clTake(m,'→ '+no)))return 0;
  const ours=!CL_RE.desk.test(from),toDesk=CL_RE.desk.test(to),p={},I={...(c.items||{})};let what=who+': '+short;
  if(ours&&toDesk&&(CL_RE.packet.test(files)||CL_RE.form.test(body)&&CL_RE.form2.test(body))){if(c.status==='open'){p.status='submitted'}what='Sent up to THDClaims by '+who+(files?' · '+files.slice(0,160):'');delete I.ask}
  else if(!ours&&CL_RE.paid.test(body)){p.status='closed';p.closed_at=when;what='THDClaims: '+short}
  else if(!ours&&CL_RE.payreq.test(body)){what='THDClaims (payment): '+short;delete I.ask}
  else if(!ours&&CL_RE.ask.test(body)){I.ask=when;what=who+' asked for an update: '+short}
  else if(ours&&toDesk&&I.ask){delete I.ask;what=who+' answered THDClaims: '+short}
  p.items=I;await clSave(c,p,what);return 1}
/* THDClaims asked for an update and nobody answered: a to-do line for the owner (and Dave/Erik) */
{const _cl2=tdSections;tdSections=function(){const L=_cl2.apply(this,arguments);try{if(!clDb()||!CL.rows)return L;clMailSync();const A=isAdmin();
  const ask=CL.rows.filter(c=>c.status!=='closed'&&(c.items||{}).ask&&(A||clMine(c)));if(ask.length)L.push({k:'claim',t:'THDClaims asked for an update',n:ask.length,bad:true,go:['claims','','Open Claims'],note:'Clears when someone on our side answers THDClaims on that claim.',items:ask.map(c=>({id:'ask'+c.id,b:c.claimant,m:'#'+(c.claim_no||'')+' · asked '+clMd((c.items||{}).ask).replace(/\/\d{4}$/,'')+(A?' · '+(c.owner||'no owner'):''),bad:true,go:['claims',String(c.id)]}))});
  const um=A&&CLM.rows?CLM.rows.filter(x=>x.done_note==='no claim #'):[];if(um.length)L.push({k:'claim',t:'Claim emails to match',n:um.length,bad:false,go:['claims','','Open Claims'],note:'These had no Sedgwick claim # the hub could read. Match each to a claim on the Claims page, or mark it not a claim.',items:um.slice(0,10).map(x=>({id:'um'+x.id,b:String(x.subj).slice(0,70),m:clWho(x.mfrom)+' · '+clMd(new Date(+x.ts).toISOString()),go:['claims','um']}))});
}catch(e){console.warn('claims ask',e)}return L}}
