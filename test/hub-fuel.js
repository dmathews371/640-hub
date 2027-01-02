/* ===== Fuel cards: the weekly Comdata fuel report (Dave 12/24).
   Reads the report from the hub inbox (once the Outlook flow forwards it) or from a file you pick on Settings › Checks.
   Keeps 640-11 Dallas purchases in the database (fuel_tx). Card numbers: last 4 only, as Comdata sends them.
   1. Fills a blank "Fuel card (last 4)" on People when the card holder's name matches one person.
      Anything that doesn't line up goes on Dave's and Erik's to-do.
   2. Flags purchases worth a look. Managers buying unleaded is normal; drivers buying unleaded is investigated
      (stations sometimes key diesel as unleaded, so the line shows the time and whether they were on shift).
   Nobody but Dave sees lines on their own card (the database hides them). Every line: Looks OK, a fix, or Assign. Decisions are kept in fuel_review. ===== */
const FUEL={rows:null,ok:null,busy:false,err:'',at:0,msg:'',pulled:0,filled:null};
/* decisions (Looks OK, People is right, assigned, card deactivated) live in fuel_review, not the Settings cell, so they never fill it up */
const fuIsOk=k=>!!(FUEL.ok&&FUEL.ok[k]);
async function fuKeep(k,why,what){if(fuIsOk(k))return;const row={k,why,what:String(what||'').slice(0,300),by_name:whoName(me)||me};const {error}=await DBC.from('fuel_review').insert(row);if(error&&!/duplicate/i.test(error.message))throw new Error(error.message);(FUEL.ok=FUEL.ok||{})[k]={...row,at:new Date().toISOString()}}
const FU_MKT='4.640.11';
const FU_UNL=/\b(UNL|UNLEADED|PRM|ETUNL|REG\b|GASOLINE|E85|MIDGRADE)/i;
const FU_FUEL=/DIESEL|D2|ULSD|UNL|PRM|ETUNL|GASOL|MISC FUEL|\bREG\b/i,FU_DEF=/EXHAUST|\bDEF\b/i;
const fuIsFuel=p=>FU_FUEL.test(p)&&!FU_DEF.test(p);
const fuOn=()=>typeof DBC!=='undefined'&&!!DBC&&isAdmin(); /* the database hub, live or test */
function fuIso(v){if(v instanceof Date)return v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0');
  if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return d.toISOString().slice(0,10)}
  const s=String(v||'').trim(),m=s.match(/^(\d{4})-(\d\d)-(\d\d)/)||null;if(m)return m[1]+'-'+m[2]+'-'+m[3];const u=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if(u){const y=u[3].length===2?'20'+u[3]:u[3];return y+'-'+u[1].padStart(2,'0')+'-'+u[2].padStart(2,'0')}return ''}
const fuMdy=iso=>{const [y,m,d]=String(iso).split('-');return y?(+m)+'/'+(+d)+'/'+y:''};
/* ---------- reading a report file ---------- */
function fuParse(wb,label){const out=[],nd={};
  const grid=n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});
  const find=(g,need)=>{for(let i=0;i<Math.min(g.length,8);i++){const h=g[i].map(x=>String(x).trim());if(need.every(n=>h.includes(n)))return {i,h}}return null};
  wb.SheetNames.forEach(n=>{const g=grid(n),f=find(g,['Card Number','Transaction Date','Product Description']);if(!f)return;const c=k=>f.h.indexOf(k),isND=f.h.includes('Miles Away');
    g.slice(f.i+1).forEach(r=>{const mk=String(r[c('Misc 2')]||'').trim();if(mk!==FU_MKT)return;const card4=String(r[c('Card Number')]||'').replace(/\D/g,'').slice(-4);if(card4.length!==4)return;
      const d=fuIso(r[c('Transaction Date')]);if(!d)return;
      const row={card4,card_name:String(r[c('Misc 1')]||'').trim().replace(/\s+/g,' '),emp_no:String(r[c('Employee Number')]||'').trim(),d,t:String(r[c('Transaction Time')]||'').trim(),tx_no:String(r[c('Transaction #')]||'').trim(),
        merchant:String(r[c('Merchant Name')]||'').trim(),city:String(r[c('Merchant City')]||'').trim(),st:String(r[c('Merchant State')]||'').trim(),product:String(r[c('Product Description')]||'').trim(),
        qty:+r[c('Quantity')]||0,ppu:+r[c('Price Per Unit')]||0,gross:+r[c('Gross Cost')]||0,disc:+r[c('Discount')]||0,net:+r[c('Net Cost')]||0,rpt:label};
      row.k=[row.card4,row.d,row.t,row.tx_no,row.product,row.qty].join('|');
      if(isND)nd[row.k]={st:String(r[c('Discount Station')]||'').trim(),mi:+r[c('Miles Away')]||0};else out.push(row)})});
  out.forEach(r=>{const x=nd[r.k];r.nondisc=!!x;r.disc_station=x?x.st:null;r.miles=x?x.mi:null});
  return out}
async function fuSave(rows){for(let i=0;i<rows.length;i+=400){const {error}=await DBC.from('fuel_tx').upsert(rows.slice(i,i+400),{onConflict:'k',ignoreDuplicates:true});if(error)throw new Error(error.message)}}
async function fuImport(bytes,label){await loadXLSX();const wb=XLSX.read(bytes,{type:'array',cellDates:true}),rows=fuParse(wb,label);
  if(!rows.length)throw new Error('no 640-11 Dallas purchases in '+label);await fuSave(rows);return rows.length}
/* the report from the hub inbox: "ComData Fuel Report WE …" or "640-11 HD-Dallas Fuel Report WE …" forwarded with the 640 THD prefix */
async function fuPull(force){if(!fuOn()||typeof mfetch!=='function'||typeof mailOn!=='function'||!mailOn())return;if(!force&&Date.now()-FUEL.pulled<6*3600e3)return;FUEL.pulled=Date.now();
  try{const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${encodeURIComponent('subject:"Fuel Report" newer_than:30d')}&maxResults=10`);if(!r.ok)return;
    const ids=(((await r.json()).messages)||[]).map(x=>x.id);let n=0;
    for(const id of ids){const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),e=await gmAttach(m);
      for(const f of (e&&e.files||[]).filter(x=>/\.xlsx$/i.test(x.name))){try{n+=await fuImport(f.bytes,f.name)}catch(x){}}}
    if(n)FUEL.msg='Read '+n+' purchase lines from the hub inbox.'}catch(e){}}
/* ---------- what's in the database ---------- */
async function fuLoad(force){if(!fuOn()||FUEL.busy)return;if(!force&&FUEL.rows&&Date.now()-FUEL.at<60*60000)return;   /* 1/2/2027 data use: hourly (it was every 15 minutes, ~280 KB each); an import reads it again right away */FUEL.busy=true;
  try{const from=new Date(Date.now()-90*864e5).toISOString().slice(0,10),all=[];
    for(let o=0;;o+=1000){const {data,error}=await DBC.from('fuel_tx').select('*').gte('d',from).order('d',{ascending:false}).range(o,o+999);if(error)throw new Error(error.message);all.push(...data);if(data.length<1000)break}
    const rv=await DBC.from('fuel_review').select('k,why,what,by_name,at').order('at',{ascending:false}).limit(5000);if(rv.error)throw new Error(rv.error.message);FUEL.ok={};(rv.data||[]).forEach(x=>FUEL.ok[x.k]=x);
    FUEL.rows=all;FUEL.at=Date.now();FUEL.err='';await fuFill()}
  catch(e){FUEL.err=/fuel_tx/.test(e.message)?'The fuel table isn\'t in the database yet.':e.message}finally{FUEL.busy=false}}
/* ---------- who holds each card ---------- */
/* speed (Dave 12/28 "laggy"): name tokens are worked out once per name, and who holds a card once per pass, not for every person on every purchase */
const FU_TK=new Map();const fuTok=s=>{const k=String(s||'');let v=FU_TK.get(k);if(v)return v;if(FU_TK.size>5000)FU_TK.clear();v=k.toUpperCase().replace(/[^A-Z\s]/g,' ').replace(/\s+(JR|SR|II|III|IV)\s*$/,'').trim().split(/\s+/).filter(Boolean);FU_TK.set(k,v);return v};
let FU_WC={st:'',m:new Map()};
let FU_ST={t:0,v:''};function fuStamp(){const n=Date.now();if(n-FU_ST.t<1500)return FU_ST.v;FU_ST={t:n,v:fuStamp0()};return FU_ST.v}
function fuStamp0(){return (FUEL.at||0)+'|'+S.people.length+'|'+S.people.map(p=>p.name+':'+(p.fuel||'')+':'+(p.status||'')).join('|')+'|'+(typeof stfActive==='function'?stfActive().length:0)}
function fuNameHit(card,name){const a=fuTok(card),b=fuTok(name);if(!a.length||!b.length)return false;
  if(a.length===1){const j=a[0],l=b[b.length-1];return j.length>=8&&(j.startsWith(b[0])&&j.endsWith(l))}
  const al=a[a.length-1],bl=b[b.length-1],f=a[0][0]===b[0][0];if(!f)return false;
  const near=(x,y)=>{if(x===y)return true;if(x.length>=5&&y.length>=5&&(x.startsWith(y)||y.startsWith(x)))return true;if(Math.abs(x.length-y.length)>1||x.length<5)return false;
    let i=0,j=0,d=0;while(i<x.length&&j<y.length){if(x[i]===y[j]){i++;j++;continue}if(++d>1)return false;if(x.length>y.length)i++;else if(y.length>x.length)j++;else{i++;j++}}return d+(x.length-i)+(y.length-j)<=1};
  return near(al,bl)}
function fuStaff(card){const L=typeof stfActive==='function'?stfActive().map(r=>r.name):[];return L.find(n=>fuNameHit(card,n))||''}
function fuWho(card4,card){const st=fuStamp();if(FU_WC.st!==st)FU_WC={st,m:new Map()};const ck=card4+'|'+card;if(FU_WC.m.has(ck))return FU_WC.m.get(ck);const r=fuWho0(card4,card);FU_WC.m.set(ck,r);return r}
function fuWho0(card4,card){const by4=S.people.filter(p=>String(p.fuel||'').trim()===card4),byN=S.people.filter(p=>fuNameHit(card,p.name));
  const act=byN.filter(p=>p.status!=='Terminated'&&p.status!=='Never started'),pick=act.length===1?act:byN;return {by4,byN:pick,staff:fuStaff(card)}}
/* fill blank last 4 on People when the name matches one person and nobody else has that card (Dave 12/24: back fill what lines up) */
async function fuFill(){if(!FUEL.rows||!isAdmin()||PREVIEW)return;const seen={},data=[],done=[];
  FUEL.rows.slice().sort((a,b)=>a.d<b.d?1:-1).forEach(r=>{const k=r.card4+'|'+r.card_name;if(seen[k])return;seen[k]=1;const w=fuWho(r.card4,r.card_name);
    if(w.staff||w.byN.length!==1||w.by4.some(q=>q.name===w.byN[0].name))return;  /* someone else can have the same last 4 on a different card (Dave 12/28) */const p=w.byN[0];if(String(p.fuel||'').trim())return;if(!p.row)return;
    data.push({range:`People!V${p.row}`,values:[[r.card4]]});done.push([p,r.card4])});
  if(!data.length){FUEL.filled=FUEL.filled||[];return}
  try{await write(data);done.forEach(([p,c])=>p.fuel=c);FUEL.filled=done.map(([p,c])=>p.name+' · '+c);
    logAdd(done.map(([p,c])=>['People',p.name,'Fuel card (last 4)','','From the Comdata report: '+c]));toast('Fuel card last 4 filled for '+done.length+' from the Comdata report')}catch(e){FUEL.err='Couldn\'t fill last 4: '+e.message}}
/* ---------- last 4 that don't line up ---------- */
function fuCards(){if(!FUEL.rows)return [];const seen={},out=[];
  FUEL.rows.slice().sort((a,b)=>a.d<b.d?1:-1).forEach(r=>{const key=r.card4+'|'+r.card_name;if(seen[key])return;seen[key]=1;const w=fuWho(r.card4,r.card_name);if(w.staff)return;
    const k='fuel4:'+key;if(fuIsOk(k))return;const pn=w.byN;
    /* the same last 4 can be on more than one card (Dave 12/28): fine when anyone holding that last 4 matches the name on the card */
    if(w.by4.some(q=>pn.some(x=>x.name===q.name)||fuNameHit(r.card_name,q.name)))return;const p4=w.by4[0];
    if(p4&&pn.length===1&&!String(pn[0].fuel||'').trim()){out.push({k,card4:r.card4,cn:r.card_name,d:r.d,b:pn[0].name+' has no card on People; Comdata used one ending '+r.card4,m:'Same last 4 as '+w.by4.map(q=>q.name).join(', ')+' — a different card. Add it to '+pn[0].name+'; '+p4.name+' keeps theirs.',fix:{to:pn[0].name,c:r.card4},who:pn[0].name});return}
    if(p4)out.push({k,card4:r.card4,cn:r.card_name,d:r.d,b:'Card '+r.card4+': People has '+p4.name+', Comdata says '+r.card_name,m:(pn.length===1?'Comdata\'s name matches '+pn[0].name+' on People':'Comdata\'s name isn\'t on People')+' · it may be a different card with the same last 4',fix:pn.length===1?{to:pn[0].name,c:r.card4}:null  /* never clears the other person's card: they may hold a different card with the same last 4 (Dave 12/28) */,who:pn.length===1?pn[0].name:p4.name});
    else if(pn.length===1&&String(pn[0].fuel||'').trim())out.push({k,card4:r.card4,cn:r.card_name,d:r.d,b:pn[0].name+': People has card '+pn[0].fuel+', Comdata used '+r.card4,m:'A new card, or the wrong one on People',fix:{to:pn[0].name,c:r.card4},who:pn[0].name});
    else if(pn.length>1)out.push({k,card4:r.card4,cn:r.card_name,d:r.d,b:'Card '+r.card4+' ('+r.card_name+') matches '+pn.length+' people',m:pn.map(x=>x.name).join(', '),fix:null,who:''});
    else if(!pn.length)out.push({k,card4:r.card4,cn:r.card_name,d:r.d,b:'Card '+r.card4+' ('+r.card_name+') isn\'t anyone on People',m:'Last used '+fuMdy(r.d)+' · a typo on the card, someone not added yet, or a card to cancel',fix:null,who:''})});
  return out}
/* ---------- purchases worth a look ---------- */
function fuShift(p,iso){const d=fuMdy(iso),y=new Date(iso+'T12:00');y.setDate(y.getDate()-1);const dy=fd(y);
  const at=dd=>attAt(p.name,dd),cw=a=>!!a&&!!a.code&&!!((S.lists.codes||{})[a.code]||{}).worked;
  const a=at(d),b=typeof isNight==='function'&&isNight(p)?at(dy):null;return {a,b,worked:cw(a)||cw(b),code:(a&&a.code)||(b&&b.code)||'not coded'}}
function fuMins(t){const m=String(t||'').match(/(\d{1,2}):(\d\d)(?::\d\d)?\s*(AM|PM)?/i);if(!m)return null;let h=+m[1]%12;if(/pm/i.test(m[3]||''))h+=12;else if(!m[3])h=+m[1];return h*60+ +m[2]}
const fuFlags=memoT(fuFlags0,3000,()=>[FUEL.rows,FUEL.rows&&FUEL.rows.length,FUEL.at,S.att.length,Object.keys(FUEL.ok||{}).length,typeof TVS!=='undefined'?TVS.rows:null,typeof TVS!=='undefined'&&TVS.rows?TVS.rows.length:0]);
function fuFlags0(){if(!FUEL.rows)return [];const tx={};
  FUEL.rows.forEach(r=>{const k=[r.card4,r.d,r.t,r.tx_no].join('|');(tx[k]=tx[k]||{k,card4:r.card4,cn:r.card_name,d:r.d,t:r.t,where:[r.merchant,r.city,r.st].filter(Boolean).join(', '),st:r.st,items:[],net:0,nondisc:false,ds:'',mi:null});
    const x=tx[k];x.items.push(r);x.net+=+r.net||0;if(r.nondisc){x.nondisc=true;x.ds=r.disc_station;x.mi=r.miles}});
  const T=Object.values(tx),out=[],perDay={};
  T.forEach(x=>{const w=fuWho(x.card4,x.cn),p=w.staff?null:(w.by4.find(q=>fuNameHit(x.cn,q.name))||w.byN[0]||w.by4[0]||null),fuel=x.items.filter(i=>fuIsFuel(i.product));
    x.p=p;x.staff=w.staff;x.gal=fuel.reduce((s,i)=>s+(+i.qty||0),0);x.prod=[...new Set(fuel.map(i=>i.product))].join(', ');
    if(fuel.length&&!w.staff){const dk=x.card4+'|'+x.d;(perDay[dk]=perDay[dk]||[]).push(x)}
    const add=(type,b,m)=>{const k='fueltx:'+x.k+'|'+type;if(!fuIsOk(k))out.push({k,type,x,b,m,who:p?p.name:(w.staff||x.cn)})};
    const tt=String(x.t).replace(/^(\d{1,2}:\d\d):\d\d/,'$1'),head=(p?p.name:(w.staff||x.cn))+' · '+fuMdy(x.d)+' '+tt,money='$'+x.net.toFixed(2);
    if(x.st&&x.st!=='TX')add('st',head+' · out of state ('+x.st+')',x.where+' · '+money+(w.staff?' · manager card':''));
    if(w.staff)return;
    const sh=p?fuShift(p,x.d):null,ctx=p?(sh.worked?'coded '+sh.code+(p.start?' · starts '+p.start:''):'coded '+sh.code):'card holder not on People';
    if(fuel.some(i=>FU_UNL.test(i.product)))add('unl',head+' · unleaded on a driver card',x.gal.toFixed(1)+' gal '+x.prod+' · '+money+' · '+x.where+' · '+ctx+' · stations sometimes key diesel as unleaded');
    if(p&&p.status==='Terminated'&&(!p.term||x.d>=fuIsoFromMdy(p.term)))add('term',head+' · card used after termination',(p.term?'Termed '+p.term+' · ':'')+money+' · '+x.where+' · deactivate the card');
    if(p&&fuel.length&&!sh.worked&&p.status!=='Terminated')add('off',head+' · fuel on a day not coded worked',ctx+' · '+x.gal.toFixed(1)+' gal · '+money+' · '+x.where);
    else if(p&&fuel.length&&sh.worked){const s=typeof shiftStart==='function'?shiftStart(p.name,fuMdy(x.d)):null,m=fuMins(x.t);
      if(s&&m!=null){const st=s.getHours()*60+s.getMinutes();let diff=m-st;if(diff<-720)diff+=1440;if(diff<-120||diff>840)add('shift',head+' · fuel outside their shift',ctx+' · bought at '+tt+' · '+money+' · '+x.where)}}
    if(x.nondisc)add('nd',head+' · skipped the discount station',(x.ds||'A discount station')+(x.mi!=null?' was '+x.mi+' mi away':'')+' · '+money)});
  /* two swipes at the same station within an hour are one fill (a tank split or a card limit) */
  Object.keys(perDay).forEach(dk=>{const L=perDay[dk].slice().sort((a,b)=>(fuMins(a.t)||0)-(fuMins(b.t)||0)),out2=[];L.forEach(y=>{const z=out2[out2.length-1];if(z&&z.where===y.where&&Math.abs((fuMins(y.t)||0)-(fuMins(z.t)||0))<=60){z.gal+=y.gal;z.net+=y.net}else out2.push({...y})});perDay[dk]=out2});
  Object.values(perDay).filter(L=>L.length>=2).forEach(L=>{const x=L[0],k='fueltx:'+x.card4+'|'+x.d+'|multi';if(fuIsOk(k))return;
    out.push({k,type:'multi',x,b:(x.p?x.p.name:x.cn)+' · '+fuMdy(x.d)+' · '+L.length+' fills in one day',m:L.map(y=>y.t+' '+y.gal.toFixed(1)+' gal $'+y.net.toFixed(2)+' '+y.where).join(' · '),who:x.p?x.p.name:x.cn})});
  const ord={term:0,unl:1,off:2,shift:3,st:4,multi:5,nd:6};return out.sort((a,b)=>(ord[a.type]-ord[b.type])||(a.x.d<b.x.d?1:-1))}
function fuIsoFromMdy(s){const d=pd(s);return d?fuIso(d):''}
/* termed people with a card on file: deactivate it */
function fuDeact(){return S.people.filter(p=>p.status==='Terminated'&&/^\d{4}$/.test(String(p.fuel||'').trim())&&!fuIsOk('deact:'+p.name+'|'+String(p.fuel).trim())).map(p=>({p,c:String(p.fuel).trim()}))}
/* ---------- to-do lines (Dave and Erik only) ---------- */
function fuTodo(){if(!isAdmin())return [];const L=[];if(!FUEL.rows&&!FUEL.busy&&!PREVIEW&&fuOn()){fuLoad().then(()=>{if(typeof tdRedraw==='function')tdRedraw()})}
  const c=fuCards();if(c.length)L.push({k:'fuel4',t:'Fuel card last 4 doesn\'t line up with Comdata',n:c.length,bad:true,go:['chk','sFuel','Open Checks'],note:'Clears when you pick which last 4 is right, or assign it to a manager to find out.',items:c.slice(0,15).map(x=>({b:x.b,m:x.m,go:['chk','sFuel']}))});
  const f=fuFlags();if(f.length)L.push({k:'fuel',t:'Fuel purchases to look into',n:f.length,bad:f.some(x=>x.type==='unl'||x.type==='term'),go:['chk','sFuel','Open Checks'],note:'From the Comdata report. Clears when you mark it Looks OK or assign it to a manager.',items:f.slice(0,15).map(x=>({b:x.b,m:x.m,go:['chk','sFuel']}))});
  const d=fuDeact();if(d.length)L.push({k:'fueldeact',t:'Deactivate fuel cards of people who left',n:d.length,bad:true,go:['chk','sFuel','Open Checks'],note:'Send the deactivation request to Comdata, then click Done.',items:d.map(x=>({b:x.p.name+' · card '+x.c,m:'Termed '+(x.p.term||''),go:['chk','sFuel']}))});
  return L}
/* ---------- Settings › Checks card ---------- */
function fuCard(){if(!isAdmin())return '';if(!FUEL.rows&&!FUEL.busy&&fuOn())fuLoad().then(()=>{if(view.tab==='settings')render()});
  const c=fuCards(),f=fuFlags(),d=fuDeact(),wk=FUEL.rows&&FUEL.rows.length?FUEL.rows.reduce((a,r)=>r.d>a?r.d:a,''):'';
  const btn=(a,k,t,x)=>`<button type="button" class="btn ghost sm" data-fu="${a}" data-k="${esc(k)}"${x?` data-x="${esc(x)}"`:''}>${t}</button>`;
  const typ={unl:'Unleaded',term:'After termination',off:'Not coded worked',shift:'Off shift',st:'Out of state',multi:'2+ fills',nd:'Missed discount'};
  return `<div class="card spad" id="sFuel"><h2 class="sh">Fuel cards (Comdata)</h2><p class="sub" style="margin:0 0 10px">The weekly Comdata fuel report, 640-11 Dallas only, last 4 of each card. Blank last 4 on People are filled when the name matches one person; anything that doesn't line up is listed here and on your to-do. Nobody but Dave sees lines on their own card.</p>
  ${FUEL.err?`<p class="sub" style="color:var(--red)">${esc(FUEL.err)}</p>`:''}
  <div class="bar" style="margin:0 0 10px"><span class="sub" style="margin:0">${!fuOn()?'Database only.':FUEL.busy?'Reading…':FUEL.rows?(FUEL.rows.length+' purchase lines in the last 90 days'+(wk?' · newest '+fuMdy(wk):'')):'Not read yet'}</span><span class="sp"></span>
  <label class="btn ghost sm" style="cursor:pointer">Load a report file<input type="file" accept=".xlsx" data-fu="file" style="display:none"></label>${btn('pull','','Check the hub inbox')}</div>
  ${FUEL.msg?`<p class="sub">${esc(FUEL.msg)}</p>`:''}${FUEL.filled&&FUEL.filled.length?`<details><summary class="sub">Last 4 filled from the report (${FUEL.filled.length})</summary><p class="sub">${FUEL.filled.map(esc).join('<br>')}</p></details>`:''}
  <h3 style="margin:14px 0 6px">Last 4 that don't line up (${c.length})</h3>
  ${c.length?`<table class="tbl"><tbody>${c.map(x=>`<tr><td><b>${esc(x.b)}</b><div class="sub" style="margin:0">${esc(x.m)}</div></td><td style="white-space:nowrap">${x.fix?btn('use',x.k,'Use '+x.card4+' for '+esc(x.fix.to.split(' ')[0]),JSON.stringify(x.fix)):''} ${btn('keep4',x.k,'People is right')} ${btn('asg',x.k,'Assign')}</td></tr>`).join('')}</tbody></table>`:'<p class="ok" style="margin:0">Every card on the report lines up with People.</p>'}
  <h3 style="margin:14px 0 6px">Purchases to look into (${f.length})</h3>
  ${f.length?`<table class="tbl"><tbody>${f.slice(0,80).map(x=>`<tr><td><span class="pill">${typ[x.type]}</span> <b>${esc(x.b)}</b><div class="sub" style="margin:0">${esc(x.m)}</div></td><td style="white-space:nowrap">${btn('ok',x.k,'Looks OK')} ${btn('asg',x.k,'Assign')}</td></tr>`).join('')}</tbody></table>${f.length>80?`<p class="sub">${f.length-80} more; they show as these clear.</p>`:''}`:'<p class="ok" style="margin:0">Nothing to look into.</p>'}
  ${d.length?`<h3 style="margin:14px 0 6px">Cards to deactivate (${d.length})</h3><table class="tbl"><tbody>${d.map(x=>`<tr><td><b>${esc(x.p.name)}</b> · card ${esc(x.c)}<div class="sub" style="margin:0">Termed ${esc(x.p.term||'')}</div></td><td style="white-space:nowrap">${btn('mail',x.p.name,'Email Comdata')} ${btn('deact',x.p.name,'Done')}</td></tr>`).join('')}</tbody></table>`:''}</div>`}
/* ---------- buttons ---------- */
function fuFind(k){return fuCards().find(x=>x.k===k)||fuFlags().find(x=>x.k===k)}
document.addEventListener('change',async e=>{const t=e.target;if(!(t.dataset&&t.dataset.fu==='file')||!t.files||!t.files[0])return;const f=t.files[0];
  try{FUEL.msg='Reading '+f.name+'…';render();const n=await fuImport(new Uint8Array(await f.arrayBuffer()),f.name);FUEL.msg='Read '+n+' purchase lines from '+f.name+'.';await fuLoad(true)}catch(x){FUEL.msg='Not read: '+x.message}render()});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-fu]');if(!b||b.dataset.fu==='file'||b.tagName==='INPUT')return;const a=b.dataset.fu,k=b.dataset.k||'';
  if(a==='pull'){FUEL.msg='Checking the hub inbox…';render();await fuPull(true);await fuLoad(true);if(!/Read/.test(FUEL.msg))FUEL.msg='No new fuel report in the hub inbox. Load the file instead, or check the Outlook flow.';render();return}
  if(a==='ok'||a==='keep4'){b.disabled=true;const x=fuFind(k);try{await fuKeep(k,a==='ok'?'Looks OK':'People is right',x?x.b:'')}catch(er){toast('Not saved: '+er.message);b.disabled=false;return};toast(a==='ok'?'Marked OK':'Kept what People has');render();return}
  if(a==='use'){let fx;try{fx=JSON.parse(b.dataset.x)}catch(er){return}const p=person(fx.to);if(!p||!p.row)return toast('Couldn\'t find '+fx.to);
    const data=[{range:`People!V${p.row}`,values:[[fx.c]]}],old=String(p.fuel||'');const q=fx.from?person(fx.from):null;if(q&&q.row&&q!==p)data.push({range:`People!V${q.row}`,values:[['']]});
    try{await write(data);p.fuel=fx.c;if(q&&q!==p)q.fuel='';logAdd([['People',p.name,'Fuel card (last 4)',old,fx.c+' (Comdata report)'],...(q&&q!==p?[['People',q.name,'Fuel card (last 4)',fx.c,'']]:[])]);toast(p.name+': card '+fx.c);await fuKeep(k,'Used Comdata\'s',fx.c)}catch(er){toast('Not saved: '+er.message)}render();return}
  if(a==='asg'){const x=fuFind(k);if(!x||typeof taForm!=='function')return;const t=new Date();if(t.getHours()>=16)t.setDate(t.getDate()+1);
    TA.f={to:[],title:('Fuel: '+x.b).slice(0,120),det:(x.b+'\n'+x.m+'\nFind out what happened and reply here.').slice(0,900),drv:x.who&&person(x.who)?x.who:'',dd:`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`,dt:'17:00',urg:false,mail:false,fuelKey:k};
    TD.tab='asg';if(typeof tdOpen==='function')tdOpen();return}
  if(a==='mail'){const p=person(k);if(!p)return;const sub='640-Fuel Card Deactivation Request - '+p.name;
    const body='Fuel Card Request\nMarket: 640\nAction: Deactivate\nCard (last 4): '+p.fuel+'\nDriver name: '+p.name+'\nLast day: '+(p.term||'')+'\n';
    mailGo('mailto:?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body));return}
  if(a==='deact'){b.disabled=true;const p=person(k);try{await fuKeep('deact:'+k+'|'+String(p&&p.fuel||'').trim(),'Card deactivation sent',k)}catch(er){toast('Not saved: '+er.message);b.disabled=false;return}toast('Done: '+k);render()}});
/* a fuel line assigned to a manager leaves the list (the task follows it) */
if(typeof taAssign==='function'){const _taA=taAssign;taAssign=async function(){const f=TA.f,k=f&&f.fuelKey;await _taA.apply(this,arguments);if(k&&TA.f===null)try{await fuKeep(k,'Assigned to a manager',f.title)}catch(e){}}}
/* admins: read the inbox for a new report every 6 hours */
setTimeout(()=>{if(fuOn())fuPull(false).then(()=>fuLoad(true))},20000);
