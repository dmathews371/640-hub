/* driver back counts against us only when it says No. N/A or blank means the customer didn't answer (Dave 12/22, Irma's sheet) */
const dbNo=v=>/^no\b/i.test(String(v??'').trim());
/* ===== Dispatch emails from Gmail (Power Automate sends them there) ===== */
const GMAIL_SCOPE='https://www.googleapis.com/auth/gmail.readonly',GM='https://gmail.googleapis.com/gmail/v1/users/me';
function gmailOn(){try{return localStorage.getItem('hubGmail')==='1'}catch(e){return false}}
function grantGmail(){if(!tokenClient)return;let h='';try{h=localStorage.getItem('hubWho')||''}catch(e){}
  tokenWait=new Promise(ok=>{window.__tokOk=ok});tokenClient.requestAccessToken({scope:SCOPES+' '+DRIVE_SCOPE+' '+GMAIL_SCOPE,prompt:'',login_hint:h});
  tokenWait.then(()=>{try{localStorage.setItem('hubGmail','1')}catch(e){}return pullGmail(true)})}
function b64u(s){const b=atob(String(s).replace(/-/g,'+').replace(/_/g,'/'));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
let gmPulling=false,gmLast=0;
async function pullGmail(loud){if(PREVIEW||gmPulling)return;gmPulling=true;R.busy='Checking Gmail for dispatch emails…';render();
  try{const q=encodeURIComponent('subject:"640 ROUTES" newer_than:3d');
    let r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${q}&maxResults=20`);
    if(r.status===403||r.status===401){const t=await r.text();if(/has not been used|disabled/i.test(t))throw new Error('Gmail access isn\'t switched on for the hub yet.');try{localStorage.removeItem('hubGmail')}catch(e){}R.gmState='need';return}
    const ids=((await r.json()).messages||[]).map(m=>m.id);if(!ids.length){if(loud)toast('No dispatch emails in Gmail from the last 3 days.');return}
    const msgs=[];for(const id of ids){const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();
      const subj=((m.payload.headers||[]).find(h=>/^subject$/i.test(h.name))||{}).value||'';const dm=subj.match(/(\d{1,2})[\/_](\d{1,2})[\/_](\d{4})/);
      const kind=/lane/i.test(subj)?'lane':/csv/i.test(subj)?'csv':/routes/i.test(subj)?'shots':'other';
      /* a date in the subject only counts if it's a real date near today: THD sent "Violations Report 14/28/2026" on 12/28, which read as
         February 2027 and made the hub skip that night's route files (Dave 12/29) */
      const okd=dm&&+dm[1]>=1&&+dm[1]<=12&&+dm[2]>=1&&+dm[2]<=31,dd=okd?new Date(+dm[3],dm[1]-1,+dm[2]).getTime():0;
      msgs.push({m,subj,kind,day:dd&&Math.abs(dd-Date.now())<10*864e5?dd:0,ts:+m.internalDate})}
    /* the newest night is set by the route files themselves (CSV, route screenshots), not by side emails like Violations or Special Request */
    const rk=msgs.filter(x=>x.kind==='csv'||x.kind==='shots');const day=Math.max(...(rk.length?rk:msgs).map(x=>x.day));const pick={};
    msgs.filter(x=>x.day===day).forEach(x=>{if(!pick[x.kind]||x.ts>pick[x.kind].ts)pick[x.kind]=x});
    /* the manifest (Lane Assignments) only adds stops and relay times to the routes with the same Route ID, so the newest one is used
       whatever date its subject says (Dave 12/24: Thursday's email for Saturday's routes still says 12/24) */
    {const ln=msgs.filter(x=>x.kind==='lane').sort((a,b)=>b.ts-a.ts)[0];if(ln&&(!pick.lane||ln.ts>pick.lane.ts))pick.lane=ln}
    const files=[];
    for(const x of Object.values(pick)){const parts=[];(function walk(p){if(!p)return;if(p.filename&&p.body&&p.body.attachmentId)parts.push(p);(p.parts||[]).forEach(walk)})(x.m.payload);
      for(const p of parts){if(!/\.(eml|csv|png|jpe?g)$/i.test(p.filename))continue;
        const a=await (await mfetch(`${GM}/messages/${x.m.id}/attachments/${p.body.attachmentId}`)).json();
        files.push(new File([b64u(a.data)],p.filename,{type:p.mimeType||''}))}}
    if(!files.length){if(loud)toast('Found the emails, but nothing attached to read.');return}
    const before=R.date+'|'+R.files.join();R.busy='Reading dispatch emails…';render();
    await readRouteFiles(files);await shareRoutes();R.res=null;R.resState='';await loadRes();
    if(loud||before!==R.date+'|'+R.files.join())toast('Routes for '+R.date+' pulled from Gmail');
  }catch(e){bgErr('Gmail',e,loud)}finally{gmPulling=false;gmLast=Date.now();R.busy='';render()}}

/* ===== THD Call page (only the people in Settings "THD call page"; Dave by default) ===== */
/* the hub owner (first admin email on Settings) runs the THD Call pulls; no address is kept in this public code */
const thdDef=()=>[(typeof admins==='function'&&admins()[0])||''];
const RESEND_URL='https://make.powerautomate.com/environments/Default-c942162c-9620-4dc1-b829-7bc1fd0b0d04/flows/f7cf370f-3f44-4c99-8c8a-09b78c88f038/details';
const TRACKER_ID='1Ha7fGoX7xP_zNZx11V-v1mgIDh56PV15jjARI5pZgzo';
/* your own sheet that keeps every report once it's read, so no device has to read Gmail for it again */
const THD_DATA_DEFAULT='1e3np8t6VDxlpEfeeN6mH_0WC0Gi5z5d692cyV3qA964';
function thdDataId(){return (S.cfg&&S.cfg['thd data sheet'])||THD_DATA_DEFAULT}
async function dapi(path,opt={}){const r=await gfetch('https://sheets.googleapis.com/v4/spreadsheets/'+thdDataId()+path,{...opt,headers:{'Content-Type':'application/json'}});if(!r.ok)throw new Error('data sheet '+r.status);return r.json()}
/* 12/23 audit: saved reports live in the database (thd_store / thd_heads), not the separate Google sheet.
   The first time Dave opens the page, whatever is in the old sheet is copied over once. */
const thdDb=()=>typeof DB_LIVE!=='undefined'&&DB_LIVE&&typeof DBC!=='undefined';
async function thdDbLoad(H){let d=[],h=[];for(let f=0;;f+=1000){const {data,error}=await DBC.from('thd_store').select('id,kind,rd,subj,at').range(f,f+999);if(error)throw new Error('saved reports: '+error.message);d=d.concat(data||[]);if(!data||data.length<1000)break}
  for(let f=0;;f+=1000){const {data,error}=await DBC.from('thd_heads').select('id,subj,ts').range(f,f+999);if(error)throw new Error('saved reports: '+error.message);h=h.concat(data||[]);if(!data||data.length<1000)break}
  T.store={};d.forEach(r=>{T.store[r.id]={row:0,kind:r.kind,rd:r.rd,subj:r.subj,at:+r.at||0}});T.storeHeads=new Set();h.forEach(r=>{T.storeHeads.add(r.id);if(!H[r.id])H[r.id]={s:r.subj||'',ts:+r.ts||0}})}
async function thdDbCopyOld(){if(!thdOwner()||PREVIEW)return;try{if(localStorage.getItem('thdCopied'))return}catch(e){}
  try{const j=await dapi('/values:batchGet?ranges='+encodeURIComponent('Data!A2:AD5000')+'&ranges='+encodeURIComponent('Heads!A2:C20000'));const [d,h]=j.valueRanges.map(v=>v.values||[]);
    const D=d.filter(r=>r[0]).map(r=>{let data=null;try{data=JSON.parse(r.slice(5).join(''))}catch(e){}return {id:r[0],kind:r[1]||'',rd:r[2]||'',subj:r[3]||'',at:+r[4]||0,data}}).filter(x=>x.data);
    for(let i=0;i<D.length;i+=20){const {error}=await DBC.from('thd_store').upsert(D.slice(i,i+20),{onConflict:'id',ignoreDuplicates:true});if(error)throw new Error(error.message)}
    const Hh=h.filter(r=>r[0]).map(r=>({id:r[0],subj:r[1]||'',ts:+r[2]||0}));for(let i=0;i<Hh.length;i+=500){const {error}=await DBC.from('thd_heads').upsert(Hh.slice(i,i+500),{onConflict:'id',ignoreDuplicates:true});if(error)throw new Error(error.message)}
    try{localStorage.setItem('thdCopied',String(Date.now()))}catch(e){}if(D.length)toast(`Copied ${D.length} saved THD reports into the database.`)}catch(e){console.warn('THD copy',e)}}
async function thdStoreLoad(H){if(thdDb()){try{await thdDbCopyOld();await thdDbLoad(H)}catch(e){T.store=T.store||{};T.storeHeads=T.storeHeads||new Set();T.storeErr=e.message}return}
  try{const j=await dapi('/values:batchGet?ranges='+encodeURIComponent('Data!A2:E5000')+'&ranges='+encodeURIComponent('Heads!A2:C20000'));
    const [d,h]=j.valueRanges.map(v=>v.values||[]);T.store={};d.forEach((r,i)=>{if(r[0])T.store[r[0]]={row:i+2,kind:r[1],rd:r[2],subj:r[3],at:+r[4]||0}});
    T.storeHeads=new Set();h.forEach(r=>{if(r[0]){T.storeHeads.add(r[0]);if(!H[r[0]])H[r[0]]={s:r[1]||'',ts:+r[2]||0}}})}
  catch(e){T.store=T.store||{};T.storeHeads=T.storeHeads||new Set();T.storeErr=e.message}}
async function thdStoreGet(ids){if(thdDb()){const out={};for(let i=0;i<ids.length;i+=20){const {data,error}=await DBC.from('thd_store').select('id,data').in('id',ids.slice(i,i+20));if(error)throw new Error(error.message);(data||[]).forEach(r=>{out[r.id]=r.data})}return out}
  const rows=ids.map(id=>T.store[id].row),out={};if(!rows.length)return out;
  for(let i=0;i<rows.length;i+=40){const part=rows.slice(i,i+40);const j=await dapi('/values:batchGet?'+part.map(r=>'ranges='+encodeURIComponent(`Data!F${r}:AD${r}`)).join('&'));
    j.valueRanges.forEach((v,k)=>{const id=ids[i+k];try{out[id]=JSON.parse(((v.values||[])[0]||[]).join(''))}catch(e){}})}return out}
function thdStoreRow(id,m){const js=JSON.stringify(m.data),ch=[];for(let i=0;i<js.length;i+=45000)ch.push(js.slice(i,i+45000));const d=new Date(m.rd);
  return [id,m.kind,d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),m.subj,String(m.at),...ch]}
function thdUsers(){const v=(S.cfg&&S.cfg['thd call page'])||'';const l=v.split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);return l.length?l:thdDef()}
function canThd(){return PREVIEW||canTab('thd')}
function thdOwner(){return PREVIEW||String(me||'').toLowerCase()===thdDef()[0]}
const T={msgs:{},state:'',busy:'',last:0,trk:null,trkErr:'',wk:'',day:'',sec:'all',notes:null,store:null,storeHeads:null,pres:false,fold:{},csf:'bad'};
const mdL=d=>(d.getMonth()+1)+'/'+d.getDate();
function wkDates(sat){const e=pd(sat);if(!e)return [];return [6,5,4,3,2,1,0].map(i=>{const d=new Date(e);d.setDate(d.getDate()-i);return d})}
function satOf(d){const x=new Date(d);x.setDate(x.getDate()+(6-x.getDay()));return fd(x)}
function wkShift(sat,n){const d=pd(sat);d.setDate(d.getDate()+7*n);return fd(d)}
function mdToDate(s,ref){const m=String(s).match(/(\d+)\/(\d+)/);if(!m)return null;const r=ref||new Date();let d=new Date(r.getFullYear(),m[1]-1,+m[2]);if(d-r>60*864e5)d.setFullYear(d.getFullYear()-1);return d}
const THD_KINDS=[['eod','End of day · FDC','usually ~7 PM the night before'],['dfs','DFS Combined (CSAT file)','usually ~9:00 AM'],['call',"Irma's ESTES CALL",'usually ~9:00 AM'],['dlm','Driver Level Metrics','usually ~9:50 AM']];
function thdKind(s){s=String(s||'');return /ESTES CALL/i.test(s)?'call':/DFS Combined/i.test(s)?'dfs':/Driver Level Metrics/i.test(s)?'dlm':/End Of Day Report.*Dallas FDC/i.test(s)?'eod':''}
/* cache: slim Dallas-only data per Gmail message, kept on this browser */
function thdCache(){try{return JSON.parse(localStorage.getItem('thdC')||'{}')}catch(e){return {}}}
function thdSave(){const c={},cut=Date.now()-45*864e5,cutD=Date.now()-16*864e5;Object.entries(T.msgs).forEach(([k,v])=>{if(v.ts>(v.kind==='dlm'?cutD:cut))c[k]=v});
  try{localStorage.setItem('thdC',JSON.stringify(c))}catch(e){try{const ks=Object.keys(c).sort((a,b)=>c[a].ts-c[b].ts);ks.slice(0,Math.ceil(ks.length/2)).forEach(k=>delete c[k]);localStorage.setItem('thdC',JSON.stringify(c))}catch(e2){}}}
/* --- cell + date helpers --- */
function cv(v){if(v==null)return '';if(v instanceof Date)return v;if(typeof v==='object'){if(v.richText)return v.richText.map(x=>x.text).join('');if('result' in v)return cv(v.result);if(v.text)return cv(v.text);return ''}return v}
function md(v){if(v instanceof Date)return (v.getUTCMonth()+1)+'/'+v.getUTCDate();const s=String(v||'');let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return (+m[2])+'/'+(+m[3]);m=s.match(/^(\d{1,2})\/(\d{1,2})/);return m?(+m[1])+'/'+(+m[2]):''}
function mdNum(s){const m=String(s).match(/(\d+)\/(\d+)/);return m?+m[1]*100+ +m[2]:0}
const txt=v=>String(cv(v)??'').trim();
async function sheetsOf(bytes){await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes);const o={};
  wb.worksheets.forEach(ws=>{const rows=[];ws.eachRow({includeEmpty:false},r=>{rows.push(r.values.slice(1).map(cv))});o[ws.name.trim()]=rows});return o}
function hdrRows(rows,need){const hi=rows.findIndex(r=>r.some(c=>String(c).trim()===need));if(hi<0)return [];const h=rows[hi].map(c=>String(c||'').trim());
  return rows.slice(hi+1).map(r=>{const o={};h.forEach((k,i)=>{if(k&&!(k in o))o[k]=r[i]??''});return o})}
/* --- email unpacking (nested .eml attachments) --- */
const lat=b=>new TextDecoder('latin1').decode(b);
function emlOpen(raw,out){out=out||{files:[],html:'',subject:'',date:''};
  if(!out.subject){out.subject=emlSubject(raw);const d=raw.match(/^Date:\s*(.*)$/im);out.date=d?d[1].trim():''}
  mimeParts(raw,[]).forEach(p=>{
    if(/\.eml$/i.test(p.name)||p.type==='message/rfc822'){const sub={files:[],html:'',subject:'',date:''};emlOpen(lat(p.bytes),sub);out.files.push(...sub.files);if(sub.csv)out.csv=(out.csv||[]).concat(sub.csv);if(!out.html&&sub.html)out.html=sub.html;out.inner=(out.inner||[]).concat([sub.subject])}
    else if(/\.xls[xb]$/i.test(p.name))out.files.push({name:p.name,bytes:p.bytes});
    else if(/\.csv$/i.test(p.name))(out.csv=out.csv||[]).push({name:p.name,bytes:p.bytes}); /* kept apart so files[0] fallbacks still get the workbook */
    else if(p.type==='text/html'&&!out.html)out.html=new TextDecoder('utf-8').decode(p.bytes)});
  return out}
async function gmAttach(m){const parts=[];(function walk(p){if(!p)return;if(p.filename&&p.body&&p.body.attachmentId)parts.push(p);(p.parts||[]).forEach(walk)})(m.payload);
  const p=parts.find(x=>/\.eml$/i.test(x.filename));
  if(!p){/* a hand-forwarded email read straight from Gmail: the files are attached directly, no .eml wrapper */
    const out={files:[],html:'',subject:'',date:''};for(const x of parts){if(!/\.(xls[xb]|csv)$/i.test(x.filename))continue;
      const a=await (await mfetch(`${GM}/messages/${m.id}/attachments/${x.body.attachmentId}`)).json(),f={name:x.filename,bytes:b64u(a.data)};
      if(/\.csv$/i.test(x.filename))(out.csv=out.csv||[]).push(f);else out.files.push(f)}
    return out.files.length||out.csv?out:null}
  const a=await (await mfetch(`${GM}/messages/${m.id}/attachments/${p.body.attachmentId}`)).json();return emlOpen(lat(b64u(a.data)))}
/* --- parsers: keep Dallas only, keep it small --- */
async function parseCall(e){const f=e.files.find(x=>/ESTES/i.test(x.name)&&/\.xlsx$/i.test(x.name))||e.files[0];if(!f)throw new Error("no file in Irma's email");
  const s=await sheetsOf(f.bytes),mr=s['Metric Recap']||[];let i=mr.findIndex(r=>String(r[0]).trim()==='Estes');if(i<0)i=0;
  const kpis={};for(let j=i+1;j<mr.length&&j<i+10;j++){const n=String(mr[j][0]||'').trim();if(!n||n==='Metric')continue;kpis[n.replace(/\s+$/,'')]={goal:mr[j][1],prev:mr[j][2],wtd:mr[j][3],day:mr[j][4],wtdc:mr[j][5]}}
  const L=hdrRows(s['Lates']||[],'Work Order').filter(r=>r['Delivery Date']).map(r=>({d:md(r['Delivery Date']),drv:txt(r['Driver']),ord:txt(r['Cust Ord Nbr']),wo:txt(r['Work Order']),win:txt(r['Delivery Window Type']),exc:txt(r['Exception Detail'])}));
  const M=hdrRows(s['Misses']||[],'Work Order').filter(r=>r['Delivery Date']).map(r=>({d:md(r['Delivery Date']),drv:txt(r['Driver']),ord:txt(r['Cust Ord Nbr']),wo:txt(r['Work Order']),exc:txt(r['Exception Detail']),dc:txt(r['Driver Comments'])}));
  const C=hdrRows(s['CSAT']||[],'Order Number').filter(r=>r['Order Number']).map(r=>({d:md(r['Delivery Date']),ord:txt(r['Order Number']),cs:+cv(r['CSAT'])||0,db:txt(r['Driver Back']),cm:txt(r['Suggestion Comment']),drv:txt(r['Driver'])}));
  return {kind:'call',file:f.name,kpis,lates:L,misses:M,csat:C}}
async function parseDfs(e){const f=e.files.find(x=>/CSAT/i.test(x.name));let csat=[],lt={};
  const g=e.files.find(x=>/DMS/i.test(x.name));if(g){const s=await sheetsOf(g.bytes);const hm=v=>v instanceof Date?String(v.getUTCHours()).padStart(2,'0')+':'+String(v.getUTCMinutes()).padStart(2,'0'):txt(v).slice(11,16);
    hdrRows(s['Late Orders']||[],'CUST_ORD_ID').filter(r=>/Dallas/i.test(txt(r['MARKET']))).forEach(r=>{const o={arr:hm(r['ACTUAL_ARRIVAL_TIME']),done:hm(r['STOP_COMPLETED_TIME']),d:md(r['DELIVERY_DATE'])};[txt(r['CUST_ORD_ID']),txt(r['DWO_NBR'])].forEach(k=>{if(k)lt[k]=o})})}
  if(f){const s=await sheetsOf(f.bytes);csat=hdrRows(s['Rolling 10 Day CSAT Data']||[],'CUST_ORD_ID').filter(r=>/Dallas/i.test(txt(r['DLVY_MKT_DESC']))).map(r=>({d:md(r['DELV_TS']),ord:txt(r['CUST_ORD_ID']),store:txt(r['STORE']),floc:txt(r['FLOC_TYPE']),v:+cv(r['CSAT_METRIC_VAL'])||0,db:txt(r['DRIVER_BACK_SCORE1']),cm:txt(r['OE_SUGG_CMTS'])||txt(r['OE_DIFF_CMTS']),dk:txt(r['DRIVERKEY'])}))}
  return {kind:'dfs',file:f?f.name:'',csat,lt}}
async function parseDlm(e){const f=e.files.find(x=>/Driver_Level|Driver Level/i.test(x.name))||e.files[0];if(!f)throw new Error('no file in the Driver Level Metrics email');
  const s=await sheetsOf(f.bytes),stops=[];let day='';
  ['FDC','DFS'].forEach(ch=>hdrRows(s['Stop Level Summary-'+ch]||[],'CUST_ORD_ID').forEach(r=>{if(!/Dallas/i.test(txt(r['DLVY_MKT_DESC'])))return;
    const pre=txt(r['PRECALL_COMPLIANCE']),pod=txt(r['POD_COMPLIANCE']);const d=md(r['DELIVERY_DATE']);if(d)day=d;
    stops.push({d,ch,ord:txt(r['CUST_ORD_ID']),drv:txt(r['DRIVER_NAME']),st:txt(r['DELV_STATUS']),pre,pod,podc:pod==='0'?txt(r['POD_COMMENTS']).slice(0,160):'',dc:pod==='0'?txt(r['DELIVERY_COMMENTS']).slice(0,240):''})}));
  return {kind:'dlm',file:f.name,day,stops}}
function parseEod(e){const doc=new DOMParser().parseFromString(e.html||'','text/html'),out={kind:'eod',routes:'',eq:{},eqNote:'',prem:[],gen:[],miss:[]};
  const all=(doc.body&&doc.body.innerText||doc.body&&doc.body.textContent||'');const rc=all.match(/Route Count Flat:\s*(\d+)/i);out.routes=rc?rc[1]:'';
  const sm=String(e.subject).match(/(\d{4})-(\d{2})-(\d{2})/);out.day=sm?(+sm[2])+'/'+(+sm[3]):'';
  let sec='';doc.querySelectorAll('tr').forEach(tr=>{if(tr.querySelector('table'))return;const c=[...tr.children].map(td=>td.textContent.replace(/\s+/g,' ').trim());const j=c.join(' ');
    if(/^Premium Violations/i.test(j)){sec='prem';return}if(/^Generated Violations/i.test(j)){sec='gen';return}if(/^Missed Deliveries/i.test(j)){sec='miss';return}if(/^Equipment Summary/i.test(j)){sec='eq';return}
    if(sec==='eq'){if(c.length>=2&&/^(Total|OOS)/i.test(c[0]))out.eq[c[0]]=c[1];else if(c.length===1&&c[0].length>8)out.eqNote=c[0];return}
    const m=c[0]&&c[0].match(/^(\S+)\s*\/\s*(\S+)/);if(!m||!sec||c.length<6)return;
    out[sec].push({wo:m[1],ord:m[2],drv:c[1],arr:c[2],win:c[3],rc:c[4],nt:c[5]})});
  return out}
/* --- pull from Gmail --- */
function thdHeads(){try{return JSON.parse(localStorage.getItem('thdH')||'{}')}catch(e){return {}}}
function repDate(s,kind,ts){s=String(s||'');const rv=s.match(/rcvd (\d{4})-(\d{2})-(\d{2})/),rc=rv?new Date(+rv[1],rv[2]-1,+rv[3]):new Date(ts);rc.setHours(0,0,0,0);
  const s2=s.replace(/rcvd \d{4}-\d{2}-\d{2}/,''),iso=s2.match(/(\d{4})-(\d{2})-(\d{2})/);
  if((kind==='eod'||kind==='dfs')&&iso)return new Date(+iso[1],iso[2]-1,+iso[3]);
  if(kind==='call'){const m=s2.match(/ESTES CALL\s*(\d{1,2})[\/\-](\d{1,2})/i);if(m){const d=new Date(rc.getFullYear(),m[1]-1,+m[2]);if(d-rc>60*864e5)d.setFullYear(d.getFullYear()-1);return d}}
  if(kind==='dlm'){const d=new Date(rc);d.setDate(d.getDate()-1);return d}return rc}
function thdNeed(kind,rd,wk){const w=wkDates(wk),day=864e5,t=+rd;if(!w.length)return false;
  if(kind==='eod'||kind==='dlm')return t>=+w[0]&&t<=+w[6];
  if(kind==='call')return t>=+w[1]+day&&t<=+w[6]+3*day;
  if(kind==='dfs')return t>=+w[1]+day&&t<=+w[6]+4*day;return false}
async function thdPull(loud){if(PREVIEW||T.busy)return;T.pulledAt=Date.now();T.busy='Checking Gmail…';render();
  try{Object.assign(T.msgs,thdCache());const H=thdHeads(),q=encodeURIComponent('subject:"640 THD |"');let ids=[],pt='';
    if(!T.store){T.busy='Opening your THD data sheet…';render();await thdStoreLoad(H)}
    const useGm=mailOn(),own=thdOwner();
    if(useGm)do{const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${q}&maxResults=500${pt?'&pageToken='+pt:''}`);
      if(r.status===403||r.status===401){try{localStorage.removeItem('hubGmail')}catch(e){}T.state='needGmail';return}
      const j=await r.json();ids.push(...(j.messages||[]).map(m=>m.id));pt=j.nextPageToken||''}while(pt&&ids.length<3000);
    if(useGm&&(ibDb()||!gmailOn())&&T.store){const have=new Set(ids);Object.keys(T.store).forEach(id=>{if(have.has(id))return;ids.push(id);const x=T.store[id];if(!H[id])H[id]={s:x.subj||'',ts:x.at||0}})}
    if(!useGm){ids=Object.keys(T.store||{});ids.forEach(id=>{const x=T.store[id];if(!H[id])H[id]={s:x.subj||'',ts:x.at||0}})}
    const fresh=ids.filter(id=>!H[id]);let i=0;
    for(const id of fresh){i++;if(i%10===1){T.busy=`Listing reports (${i} of ${fresh.length})…`;render()}
      const m=await (await mfetch(`${GM}/messages/${id}?format=metadata&metadataHeaders=Subject`)).json();
      const sj=((m.payload&&m.payload.headers)||[]).find(h=>/^subject$/i.test(h.name));H[id]={s:sj?sj.value:'',ts:+m.internalDate}}
    const live=new Set(ids);Object.keys(H).forEach(k=>{if(!live.has(k))delete H[k]});try{localStorage.setItem('thdH',JSON.stringify(H))}catch(e){}
    const newH=useGm&&own?ids.filter(id=>H[id]&&!T.storeHeads.has(id)):[];if(newH.length&&!T.storeErr&&thdDb()){try{const {error}=await DBC.from('thd_heads').upsert(newH.map(id=>({id,subj:H[id].s,ts:H[id].ts})),{onConflict:'id'});if(error)throw error;newH.forEach(id=>T.storeHeads.add(id))}catch(e){}}else if(newH.length&&!T.storeErr){try{await dapi('/values/'+encodeURIComponent('Heads!A:C')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',body:JSON.stringify({values:newH.map(id=>[id,H[id].s,String(H[id].ts)])})});newH.forEach(id=>T.storeHeads.add(id))}catch(e){}}
    if(!T.wk){const y=new Date();y.setDate(y.getDate()-1);T.wk=satOf(y)}
    const heads=ids.map(id=>{const h=H[id],kind=thdKind(h.s),sd=!useGm&&T.store[id]&&String(T.store[id].rd||'').match(/(\d{4})-(\d{2})-(\d{2})/);return {id,subj:h.s,ts:h.ts,kind,rd:sd?new Date(+sd[1],sd[2]-1,+sd[3]):kind?repDate(h.s,kind,h.ts):null}}).filter(h=>h.kind);
    /* newest copy per kind + report day, only what this week needs */
    const pick={};heads.filter(h=>thdNeed(h.kind,h.rd,T.wk)).forEach(h=>{const k=h.kind+'|'+(+h.rd);const cur=pick[k];
      if(!cur||(!T.msgs[cur.id]&&T.msgs[h.id])||(!!T.msgs[cur.id]===!!T.msgs[h.id]&&h.ts>cur.ts))pick[k]=h});
    Object.values(pick).forEach(h=>{if(T.msgs[h.id])T.msgs[h.id].rd=+h.rd});
    const fromSheet=Object.values(pick).filter(h=>!T.msgs[h.id]&&T.store[h.id]);
    if(fromSheet.length){T.busy=`Loading ${fromSheet.length} saved report${fromSheet.length>1?'s':''}…`;render();try{const got=await thdStoreGet(fromSheet.map(h=>h.id));
      fromSheet.forEach(h=>{if(got[h.id])T.msgs[h.id]={subj:h.subj,ts:h.ts,at:T.store[h.id].at||h.ts,rd:+h.rd,kind:h.kind,data:got[h.id]}})}catch(e){}}
    let n=0;const todo=Object.values(pick).filter(h=>!T.msgs[h.id]);const toStore=Object.values(pick).filter(h=>T.msgs[h.id]&&T.msgs[h.id].data&&!T.store[h.id]).map(h=>h.id);
    for(const h of todo){n++;T.busy=`Reading ${h.kind==='eod'?'end of day':h.kind==='dlm'?'Driver Level Metrics':h.kind==='call'?"Irma's file":'DFS Combined'} (${n} of ${todo.length})…`;render();
      try{const m=await (await mfetch(`${GM}/messages/${h.id}?format=full`)).json();const e=await gmAttach(m);if(!e)continue;
        const data=h.kind==='call'?await parseCall(e):h.kind==='dfs'?await parseDfs(e):h.kind==='dlm'?await parseDlm(e):parseEod(e);
        T.msgs[h.id]={subj:h.subj,ts:h.ts,at:Date.parse(e.date)||h.ts,rd:+h.rd,kind:h.kind,data};if(!T.store[h.id])toStore.push(h.id)}catch(er){console.warn('THD read',h.subj,er);toast('Could not read: '+h.subj.slice(0,60))}}
    /* drop other copies of the same report */
    const keep=new Set(Object.values(pick).map(h=>h.id));heads.forEach(h=>{if(T.msgs[h.id]&&!keep.has(h.id)&&thdNeed(h.kind,h.rd,T.wk))delete T.msgs[h.id]});
    if(toStore.length&&!T.storeErr&&thdDb()){try{for(const id of toStore){const x=T.msgs[id],d=new Date(x.rd);const {error}=await DBC.from('thd_store').upsert({id,kind:x.kind,rd:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),subj:x.subj,at:x.at,data:x.data},{onConflict:'id'});if(error)throw error;T.store[id]={row:0,kind:x.kind,subj:x.subj,at:x.at}}}catch(e){toast('Read from Gmail, but not saved to the database: '+e.message)}}
    else if(toStore.length&&!T.storeErr&&own){try{const r=await dapi('/values/'+encodeURIComponent('Data!A:AD')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',body:JSON.stringify({values:toStore.map(id=>thdStoreRow(id,T.msgs[id]))})});
      const m=String(r.updates&&r.updates.updatedRange||'').match(/!A(\d+)/),r0=m?+m[1]:0;toStore.forEach((id,i)=>{const x=T.msgs[id];T.store[id]={row:r0+i,kind:x.kind,subj:x.subj,at:x.at}})}catch(e){toast('Read from Gmail, but not saved to your data sheet: '+e.message)}}
    thdSave();T.state='ok';if(loud)toast(n?`Loaded ${n} report${n>1?'s':''}`:'Nothing new in Gmail');
  }catch(e){bgErr('Gmail',e,loud)}finally{T.busy='';T.last=Date.now();render()}
  if(!T.trk&&!T.trkErr)thdTracker();if(!T.notes)thdNotesLoad()}
/* --- your notes and edits (THD Notes tab on the hub sheet) --- */
async function thdNotesLoad(){try{const v=(await api('/values/'+encodeURIComponent("'THD Notes'!A2:H3000"))).values||[];const o={};
    v.forEach((r,i)=>{if(!r[0])return;let f={};try{f=JSON.parse(r[5]||'{}')}catch(e){}o[r[0]]={row:i+2,kind:r[1],ord:r[2],day:r[3],note:r[4]||'',f,by:r[6]||'',upd:r[7]||''}});T.notes=o}
  catch(e){T.notes={};T.notesErr=e.message}render()}
async function thdNoteSave(key,kind,ord,day,note,f){const by=String(me||'').split('@')[0],upd=new Date().toLocaleString('en-US');
  const ex=T.notes[key],prev=ex?{note:ex.note||'',f:{...(ex.f||{})}}:{note:'',f:{}},row=[key,kind,ord,day,note,JSON.stringify(f),by,upd];
  if(ex){/* make sure that row still holds this note; if not, find it again */
    const chk=((await api('/values/'+encodeURIComponent(`'THD Notes'!A${ex.row}`))).values||[[]])[0]||[];
    if(String(chk[0]||'')!==key){const all=(await api('/values/'+encodeURIComponent("'THD Notes'!A2:A3000"))).values||[];const i=all.findIndex(r=>String(r[0]||'')===key);if(i<0)throw new Error('That note moved on the sheet. Refresh and try again.');ex.row=i+2}
    await api('/values/'+encodeURIComponent(`'THD Notes'!A${ex.row}:H${ex.row}`)+'?valueInputOption=RAW',{method:'PUT',body:JSON.stringify({values:[row]})})}
  else{const r=await api('/values/'+encodeURIComponent("'THD Notes'!A:H")+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',body:JSON.stringify({values:[row]})});
    const m=String(r.updates&&r.updates.updatedRange||'').match(/!A(\d+)/);T.notes[key]={row:m?+m[1]:0}}
  Object.assign(T.notes[key],{kind,ord,day,note,f,by,upd});if(!T.notes[key].row)thdNotesLoad();
  try{const when=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),rec=(kind==='late'?'Late ':kind==='miss'?'Miss ':'CSAT ')+ord+' ('+day+')',out=[],o=prev.f,lab={b4pre:'Day before pre-call',b4con:'Day before contact',sys:'Notes in system',dpre:'Day of pre-call',dcon:'Day of contact',res:'Customer resolution',plan:'Action plan',din:'Driver in',dout:'Driver out'};
    if(prev.note!==note)out.push([when,me||'','THD Notes',rec,kind==='miss'?'Carrier notes':'Carrier comments',prev.note,note]);
    [...new Set([...Object.keys(o),...Object.keys(f)])].forEach(k=>{if((o[k]||'')!==(f[k]||''))out.push([when,me||'','THD Notes',rec,lab[k]||k,o[k]||'',f[k]||''])});
    if(out.length&&!PREVIEW)await api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:out})})}catch(e){}}
const MISSF=[['b4pre','Day before: THD pre-call made'],['b4con','Day before: THD pre-call contact made'],['sys','Notes in system'],['dpre','Day of: carrier pre-call made'],['dcon','Day of: THD contact made']];
function thdEdit(kind,ord,day){const D=thdData(),key=kind+'|'+ord,n=(T.notes&&T.notes[key])||{f:{}},f=n.f||{},e=D.eodBy[ord]||Object.values(D.eodBy).find(x=>x.ord===ord);
  const st=stopOf(D,ord,day),lt=D.lt[ord]||{};
  const yn=(k,l,auto)=>`<label style="display:flex;gap:10px;align-items:center;margin:6px 0">${l}<select class="in" data-nf="${k}" style="margin-left:auto;width:120px"><option value="">${auto?'Auto: '+auto:'Blank'}</option><option ${f[k]==='Y'?'selected':''}>Y</option><option ${f[k]==='N'?'selected':''}>N</option></select></label>`;
  const inp=(k,l,auto)=>`<label style="display:block;margin:8px 0 2px;font-size:13px;font-weight:600">${l}</label><input class="in" data-nf="${k}" style="width:100%" value="${esc(f[k]||'')}" placeholder="${esc(auto?'Auto: '+auto:'')}">`;
  const auto=e?[e.rc,e.nt].filter(Boolean).join(' - '):'';
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog" aria-label="Edit ${esc(ord)}"><h2>${esc(ord)}</h2><p class="sub" style="margin:0 0 12px">${kind==='late'?'Late':kind==='miss'?'Miss':'CSAT'} · ${esc(day)} · What you type here goes into Irma's file and wins over the automatic value.</p>
    <label style="display:block;font-size:13px;font-weight:600">${kind==='miss'?'Carrier notes':'Carrier comments'}</label><textarea class="in" id="thdNote" rows="4" style="width:100%" placeholder="${esc(auto?'Auto: '+auto:kind==='csat'?'What the manager found when checking this survey':'')}">${esc(n.note||'')}</textarea>
    ${kind==='late'?inp('din','Driver in',lt.arr)+inp('dout','Driver out',lt.done):''}
    ${kind==='miss'?MISSF.map(([k,l])=>yn(k,l,k==='dpre'&&st?(st.pre==='1'?'Y':st.pre==='0'?'N':''):'')).join('')+inp('res','Customer resolution','')+inp('plan','If opportunity: action plan',''):''}
    ${n.by?`<p class="sub" style="margin:10px 0 0">Last saved by ${esc(whoName(n.by)||n.by)} · ${esc(n.upd)}</p>`:''}
    <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-thd="saveNote" data-k="${esc(kind)}" data-o="${esc(ord)}" data-d="${esc(day)}">Save</button></div></div></div>`)}
function thdCsatAdd(ord){const n=ord&&T.notes&&T.notes['csat|'+ord],f=(n&&n.f)||{},days=wkDates(T.wk).slice(1).map(mdL),day=(n&&n.day)||T.day||days.find(d=>d===mdL(new Date(Date.now()-864e5)))||days[0];
  const ppl=(S.people||[]).filter(p=>p.status==='Active').map(p=>p.name).sort();
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal sm" data-stop role="dialog" aria-label="Add a CSAT"><h2>${ord?'Edit added CSAT':'Add a CSAT'}</h2><p class="sub" style="margin:0 0 12px">For a survey that isn't in Irma's file or the DMS report yet. It shows in the CSAT list with an "Added by us" tag.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <label style="font-size:13px;font-weight:600">Day<select class="in" id="ca_d" style="width:100%">${days.map(d=>`<option ${d===day?'selected':''}>${d}</option>`).join('')}</select></label>
      <label style="font-size:13px;font-weight:600">Order number<input class="in" id="ca_o" style="width:100%" value="${esc(ord||'')}" ${ord?'disabled':''}></label>
      <label style="font-size:13px;font-weight:600;grid-column:1/3">Driver<input class="in" id="ca_drv" list="ca_ppl" style="width:100%" value="${esc(f.drv||'')}"><datalist id="ca_ppl">${ppl.map(p=>`<option value="${esc(p)}">`).join('')}</datalist></label>
      <label style="font-size:13px;font-weight:600">Score<select class="in" id="ca_cs" style="width:100%">${[5,4,3,2,1].map(v=>`<option ${String(f.cs||'')===String(v)?'selected':''}>${v}</option>`).join('')}</select></label>
      <label style="font-size:13px;font-weight:600">Driver back<select class="in" id="ca_db" style="width:100%">${['Yes','No'].map(v=>`<option ${f.db===v?'selected':''}>${v}</option>`).join('')}</select></label>
      <label style="font-size:13px;font-weight:600;grid-column:1/3">Customer comment<textarea class="in" id="ca_cm" rows="2" style="width:100%">${esc(f.cm||'')}</textarea></label>
      <label style="font-size:13px;font-weight:600;grid-column:1/3">What the manager found<textarea class="in" id="ca_note" rows="3" style="width:100%">${esc((n&&n.note)||'')}</textarea></label></div>
    <p class="sub" id="ca_err" style="color:var(--red);margin:6px 0 0"></p>
    <div class="actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">${ord?'<button class="btn ghost" data-thd="csatDel" data-o="'+esc(ord)+'" style="margin-right:auto">Remove</button>':''}<button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-thd="csatSave" data-o="${esc(ord||'')}">Save</button></div></div></div>`)}
async function thdTracker(){T.trkBusy=true;try{const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${TRACKER_ID}/values/${encodeURIComponent("'Repair Tracker'!A4:Y400")}`);
    if(!r.ok)throw new Error(r.status===403||r.status===404?'this Google account can\'t open the Loves repair tracker':'tracker '+r.status);
    const v=(await r.json()).values||[],h=v[0]||[],ix=n=>h.indexOf(n);T.trkHdr=h.map(x=>String(x||'').trim());T.trk=v.slice(1).map((r,i)=>{const o={_row:5+i};h.forEach((k,j)=>o[String(k||'').trim()]=String(r[j]||'').trim());return o}).filter(o=>o['Unit #']&&!o['Date Returned to Service']);if(T.trkArch)Object.keys(T.trkArch).forEach(k=>{if(!T.trk.some(o=>trkKey(o)===k)||Date.now()-T.trkArch[k]>15*60000)delete T.trkArch[k]});T.trkErr='';T.trkAt=Date.now()}
  catch(e){T.trkErr=e.message}T.trkBusy=false;render()}
/* the tracker gets edited during the call: reload it when you come back to this tab (at most every 20 seconds) and every 2 minutes while the page is open */
function thdTrkAuto(){if(view.tab!=='thd'||T.trkBusy||PREVIEW||!token)return;if(T.trkAt&&Date.now()-T.trkAt<20000)return;thdTracker()}
window.addEventListener('focus',thdTrkAuto);document.addEventListener('visibilitychange',()=>{if(!document.hidden)thdTrkAuto()});setInterval(()=>{if(T.trkAt&&Date.now()-T.trkAt>=120000&&!(typeof hubIdle==='function'&&hubIdle()))thdTrkAuto()},30000);
/* --- build the week --- */
function thdData(){const list=Object.entries(T.msgs).map(([id,v])=>({id,...v})).filter(x=>x.data);
  const calls=list.filter(x=>x.kind==='call').sort((a,b)=>b.at-a.at);
  const datesOf=x=>[...new Set([...x.data.lates,...x.data.misses,...x.data.csat].map(r=>r.d).filter(Boolean))];
  if(!T.wk){const c=calls[0];const ds=c?datesOf(c).map(d=>mdToDate(d,new Date(c.at))).filter(Boolean).sort((a,b)=>b-a):[];
    const y=new Date();y.setDate(y.getDate()-1);T.wk=satOf(ds[0]||y)}
  const wd=wkDates(T.wk),wk=wd.map(mdL),days=T.day?[T.day]:wk;
  const inWeek=d=>days.includes(d);
  /* Irma's file for this week: the newest one with rows in it (her file is week to date) */
  const inWk=x=>[...x.data.lates,...x.data.misses].filter(r=>wk.includes(r.d)).length;
  const callsW=calls.filter(x=>datesOf(x).some(d=>wk.includes(d)));
  const call=callsW.slice().sort((a,b)=>inWk(b)-inWk(a)||b.at-a.at)[0]||null;
  /* every file of hers that week, newest first; a row seen in two files is kept once */
  const merged={lates:[],misses:[],csat:[]};const seenR=new Set();callsW.forEach(x=>['lates','misses','csat'].forEach(k=>x.data[k].forEach(r=>{if(!wk.includes(r.d))return;const key=k+'|'+r.d+'|'+(r.wo||'')+'|'+r.ord;if(seenR.has(key))return;seenR.add(key);merged[k].push(r)})));
  const hm12=v=>{const m=String(v||'').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);if(!m)return v||'?';let h=+m[1];if(m[3]){if(/pm/i.test(m[3])&&h<12)h+=12;if(/am/i.test(m[3])&&h===12)h=0}return String(h).padStart(2,'0')+':'+m[2]};
  /* days Irma's files cover: from the first to the last day with lates or misses in each file */
  const cov=d=>calls.some(x=>{const n=[...x.data.lates,...x.data.misses].map(r=>mdNum(r.d)).filter(Boolean);return n.length&&mdNum(d)>=Math.min(...n)&&mdNum(d)<=Math.max(...n)});
  const eodFill=new Set();list.filter(x=>x.kind==='eod'&&wk.includes(x.data.day)&&!cov(x.data.day)).sort((a,b)=>b.at-a.at).forEach(x=>{const d=x.data.day;if(eodFill.has(d))return;eodFill.add(d);
    x.data.prem.forEach(r=>merged.lates.push({d,drv:r.drv,ord:r.ord,wo:r.wo,win:'Premium',exc:hm12(r.arr)+' / '+hm12(r.win),src:'eod'}));
    x.data.miss.forEach(r=>merged.misses.push({d,drv:r.drv,ord:r.ord,wo:r.wo,exc:'Miss-End of day-'+(r.rc||''),dc:'',src:'eod'}))});
  const eods=list.filter(x=>x.kind==='eod').sort((a,b)=>b.at-a.at),dlms=list.filter(x=>x.kind==='dlm').sort((a,b)=>b.at-a.at);
  const dfsW=list.filter(x=>x.kind==='dfs'&&x.rd&&thdNeed('dfs',new Date(x.rd),T.wk)).sort((a,b)=>b.rd-a.rd),dfs=dfsW[0]||null;
  const lt={};dfsW.slice().reverse().forEach(x=>Object.assign(lt,x.data.lt||{}));
  const eodBy={};eods.filter(x=>inWeek(x.data.day)).forEach(x=>['prem','gen','miss'].forEach(s=>x.data[s].forEach(r=>{const o={...r,sec:s,day:x.data.day};[r.wo,r.ord].forEach(k=>{if(k&&!eodBy[k])eodBy[k]=o})})));
  const stops=[];const seenDay=new Set();dlms.forEach(x=>{if(seenDay.has(x.data.day))return;seenDay.add(x.data.day);if(inWeek(x.data.day))stops.push(...x.data.stops)});
  const stopBy={};stops.forEach(s=>{(stopBy[s.ord]=stopBy[s.ord]||[]).push(s)});
  const eodW=eods.filter(x=>inWeek(x.data.day));
  return {list,calls,call,merged,eodFill:[...eodFill].sort((a,b)=>mdNum(a)-mdNum(b)),wd,wk,days,eods,eodLast:eodW[0]||eods[0]||null,eodDays:[...new Set(eodW.map(x=>x.data.day))],dlmDays:[...seenDay].filter(inWeek).sort((a,b)=>mdNum(a)-mdNum(b)),dfs,lt,eodBy,stops,stopBy,inWeek}}
function myNote(kind,ord){const n=T.notes&&T.notes[kind+'|'+ord];if(!n)return '';const ks=Object.entries(n.f||{}).filter(([k,v])=>v&&!['man','drv','cs','db','cm','del'].includes(k)).length;
  return `<div style="margin-top:6px;padding:6px 8px;background:#FFF8E5;border-left:3px solid var(--gold);border-radius:4px;font-size:13px;color:var(--ink)"><b>Your note:</b> ${esc(n.note)||'<span class="sub">—</span>'}${ks?` <span class="sub">· ${ks} field${ks>1?'s':''} set</span>`:''}</div>`}
function edBtn(kind,ord,d){const has=T.notes&&T.notes[kind+'|'+ord];return `<button class="btn ghost sm" data-thd="edit" data-k="${kind}" data-o="${esc(ord)}" data-d="${esc(d)}" title="Add or change notes for Irma's file">${has?'Edit':'Add'}</button>`}
const isOnTime=t=>/(made it|arriv\w*|was)( \w+){0,6} on time|on site on time|arrived .{0,30}before/i.test(t);
function stopOf(D,ord,d){const l=D.stopBy[ord]||[];return l.find(s=>s.d===d)||l[0]||null}
function pcCell(D,ord,d,kind){const nf=kind&&T.notes&&T.notes[kind+'|'+ord],ov=nf&&nf.f&&nf.f.dpre;if(ov){const s0=stopOf(D,ord,d);return `<td><span class="tag ${ov==='Y'?'ok':'bad'}" title="You set this">${ov==='Y'?'Yes':'Missed'} ✎</span></td><td>${s0?(s0.pod==='1'?'<span class="tag ok">Pass</span>':s0.pod==='0'?'<span class="tag bad">Fail</span>':'—'):'<span class="sub">—</span>'}</td>`}const s=stopOf(D,ord,d);if(!s)return D.dlmDays.includes(d)?'<td class="sub" title="Not in that day\'s Driver Level Metrics">—</td><td class="sub">—</td>':'<td class="sub" title="That day\'s Driver Level Metrics isn\'t loaded">…</td><td class="sub">…</td>';
  const pre=s.pre==='1'?'<span class="tag ok">Yes</span>':s.pre==='0'?'<span class="tag bad">Missed</span>':'<span class="sub">—</span>';
  const disp=s.pod==='0'&&/signature/i.test(s.podc)&&/^The delivery is compliant/i.test(s.dc);
  const pod=s.pod==='1'?'<span class="tag ok">Pass</span>':s.pod==='0'?`<span class="tag ${disp?'warn':'bad'}" title="${esc(s.podc)}">${disp?'Fail, dispute':'Fail'}</span>`:'<span class="sub">—</span>';
  return `<td>${pre}</td><td>${pod}</td>`}
function thdFlags(D){const nm=r=>{if(r.drv)return r;const s0=stopOf(D,r.ord,r.d);return s0&&s0.drv?{...r,drv:s0.drv}:r};const C0={lates:D.merged.lates.map(nm),misses:D.merged.misses.map(nm),csat:D.merged.csat},C={lates:C0.lates.filter(x=>D.inWeek(x.d)),misses:C0.misses.filter(x=>D.inWeek(x.d)),csat:C0.csat.filter(x=>D.inWeek(x.d))};
  {const have=new Set(C.csat.map(x=>x.ord));Object.values(T.notes||{}).forEach(n=>{const f=n.f||{};if(n.kind!=='csat'||f.man!=='1'||f.del==='1'||have.has(n.ord)||!D.inWeek(n.day))return;C.csat.push({d:n.day,ord:n.ord,cs:+f.cs||0,db:f.db||'',cm:f.cm||'',drv:f.drv||'',man:1})})}
  const lates=C.lates.map(l=>{const e=D.eodBy[l.wo]||D.eodBy[l.ord];const t=e?(e.rc+' '+e.nt):'';const f=[];
    if(!e){if(D.eodDays.includes(l.d))f.push(['warn','Not in end of day'])}else{if(/^driver error/i.test(e.rc)||/driver error/i.test(e.nt))f.push(['bad','Ours']);if(/breakdown|mechanical/i.test(t))f.push(['warn','Equipment']);if(isOnTime(e.nt))f.push(['ok','Note says on time: ask THD to remove'])}
    if(l.src)f.unshift(['warn',"From end of day, not in Irma's file"]);const a=String(l.exc).match(/Arrived:\s*([\d:]+).*Window:\s*([\d:]+)/i);return {...l,e,f,aw:a?a[1]+' / '+a[2]:l.exc}});
  const misses=C.misses.map(m=>{const e=D.eodBy[m.wo]||D.eodBy[m.ord];const mm=String(m.exc).match(/^Miss-(STORE\/4-WALLS|JOBSITE PICKUP|[^-]+)-(.*)$/i)||[];const grp=(mm[1]||'Other').replace('STORE/4-WALLS','Store / 4 walls').trim(),why=(mm[2]||m.exc).trim();
    return {...m,e,grp,why,carrier:/^CARRIER$/i.test(grp)}}).sort((a,b)=>(b.carrier-a.carrier)||mdNum(a.d)-mdNum(b.d));
  /* CSAT compare */
  const on=o=>String(o||'').toUpperCase().replace(/[^A-Z0-9]/g,''),isFdc=x=>x.floc==='FDC'||String(x.store).trim()==='5824';
  const dms=D.dfs?D.dfs.data.csat.filter(x=>D.inWeek(x.d)):[],dBy={};dms.forEach(x=>{dBy[x.ord]=x;dBy[on(x.ord)]=x});
  const irmaOrd=new Set(C.csat.map(x=>on(x.ord)));
  const both=C.csat.filter(x=>dBy[on(x.ord)]),onlyI=C.csat.filter(x=>!dBy[on(x.ord)]),onlyD=dms.filter(x=>!irmaOrd.has(on(x.ord))&&isFdc(x)),dfsOnly=dms.filter(x=>!irmaOrd.has(on(x.ord))&&!isFdc(x));
  both.forEach(x=>{dBy[x.ord]=dBy[on(x.ord)]});
  const diff=both.filter(x=>{const d=dBy[on(x.ord)];return (x.cs>=5)!==(d.v>=100)||(/^y/i.test(x.db))!==(/^y/i.test(d.db))});
  const lowC=C.csat.filter(x=>x.cs<5||dbNo(x.db)).map(x=>({...x,note:(x.cs>=5&&dbNo(x.db))?'5 stars but driver back No: ask THD':(x.cs<=2&&/great|on time|courteous|perfect|friendly|excellent/i.test(x.cm))?"Comment doesn't match the score: ask THD":''}));
  const podDisp=D.stops.filter(s=>s.pod==='0'&&/signature/i.test(s.podc)&&/^The delivery is compliant/i.test(s.dc));
  const trk=T.trk||[];const pend=trk.filter(r=>/pend|wait/i.test(r['THD Approval']+' '+r['Repair Status'])&&/approv|pending/i.test(r['THD Approval']+' '+r['Repair Status']));
  return {C,lates,misses,both,onlyI,onlyD,dfsOnly,diff,lowC,dBy,podDisp,trk,pend}}
/* --- page --- */
function thdKpi(k,lab,pct){if(!k)return '';const f=v=>v===''||v==null?'—':typeof v==='number'&&pct?(Math.round(v*1000)/10)+'%':String(v);
  const num=typeof k.wtd==='number'&&typeof k.goal==='number',bad=num&&k.wtd<k.goal;
  return `<div class="tk ${num?(bad?'bad':'good'):''}"><div class="l">${lab}</div><div class="v">${f(k.wtd)}</div>${num?`<div class="tkst">${bad?'Below goal':'Meeting goal'}</div>`:''}<div class="s">Goal ${f(k.goal)} · last week ${f(k.prev)}</div></div>`}
function thdSec(id,title,count,body){const open=T.fold[id]!=null?T.fold[id]:true;return `<details class="tsec" data-fold="${id}" ${open?'open':''}><summary><h2 class="thdh">${title}${count!=null?` <span class="pill">${count}</span>`:''}</h2></summary>${body}</details>`}
function rThd(){
  if(!canThd())return '<h1>THD FDC Call</h1><p class="sub">This page isn\'t open yet.</p>';
  if(!PREVIEW&&!T.state&&!T.busy){T.state='loading';Object.assign(T.msgs,thdCache());setTimeout(()=>{thdNotesLoad();thdPull(false)},0)}
  /* page opened again later: look for emails that came in since the last check (Dave 12/23: Irma's file didn't show until Check Gmail now) */
  else if(!PREVIEW&&!T.busy&&T.pulledAt&&Date.now()-T.pulledAt>90000)setTimeout(()=>thdPull(false),0);
  const D=thdData(),F=thdFlags(D),C=F.C,CK=D.call&&D.call.data,TG='FDC';
  const tm=x=>x?new Date(x.at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'}):'';
  const today=new Date();today.setHours(0,0,0,0);const yest=new Date(today);yest.setDate(yest.getDate()-1);yest.setHours(15);
  const latest=k=>D.list.filter(x=>x.kind===k).sort((a,b)=>b.at-a.at)[0];
  const wkend=[0,6].includes(new Date().getDay());/* Irma doesn't send on weekends: Monday's file covers the week */
  /* a report that came in today but covers a day outside the week on screen (Monday's Driver Level Metrics = Sunday) */
  const headOf=k=>{const H=thdHeads();let b=null;Object.values(H).forEach(h=>{if(thdKind(h.s)===k&&(!b||h.ts>b.ts))b=h});return b};
  const feed=THD_KINDS.map(([k,l,u])=>{let x=latest(k),fresh=x&&x.at>=(k==='eod'?+yest:+today),other='';
    if(!fresh){const h=headOf(k);if(h&&h.ts>=(k==='eod'?+yest:+today)){const rd=repDate(h.s,k,h.ts),inWk=wkDates(T.wk).some(d=>+d===+rd);
      if(!inWk){fresh=true;x={at:h.ts};other=` · covers ${rd.toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'})}, not this week${k==='dlm'&&rd.getDay()===0?' (Sunday: weekly summary only, no stops)':''}`}}}
    const off=!fresh&&k==='call'&&wkend;return `<div class="stat" style="border-left:4px solid ${fresh?'#1E6B33':off?'#B8B2A7':'var(--red)'};padding:8px 12px"><div class="k" style="font-weight:700;color:var(--ink)">${l}</div><div style="font-size:13px">${fresh?'In '+tm(x)+other:off?`<b>Not sent on weekends</b> · Monday's file covers this week`:`<b style="color:var(--red)">Not in yet</b> · ${u}${x?'<br><span class="sub" style="font-size:12px">Last: '+tm(x)+'</span>':''}`}</div></div>`}).join('');
  const mode=`<span class="thdmode"><button class="${T.pres?'':'on'}" data-thd="mode0">Your view</button><button class="${T.pres?'on':''}" data-thd="mode1">Presentation mode</button></span>`;
  const head=`<h1>THD FDC Call · Dallas 640${mode}</h1><p class="sub">Week of ${mdL(D.wd[0])} – ${mdL(D.wd[6])}${CK?` · Irma's file ${esc(CK.file.replace(/\.xlsx$/i,''))}`:''}<span class="thdint">${CK?` came in ${esc(tm(D.call))}`:''}. ${thdOwner()?'Reports come from your Gmail and are saved in the hub database':'Reports load from the hub database'}${T.storeErr?' <b style="color:var(--red)">(can\'t open it: '+esc(T.storeErr)+')</b>':''}. Add or Edit on a row saves to the THD Notes tab and goes into Irma's file.</span></p>`;
  const strip=`<div class="card thdint" style="padding:10px 12px;margin-bottom:12px;border-style:dashed"><div class="bar" style="margin-bottom:8px"><span class="sub" style="margin:0;font-weight:700">Reports for today${thdOwner()?' · only you see these buttons':''}</span><span style="flex:1"></span>
    ${!thdOwner()?`<button class="btn ghost sm" data-thd="pull" ${T.busy?'disabled':''}>${T.busy?esc(T.busy):'Refresh'}</button>`:!ibDb()&&(T.state==='needGmail'||(!gmailOn()&&String(me).toLowerCase()===thdDef()[0]))?'<button class="btn ghost sm" data-act="gmailGrant">Connect Gmail</button>':`<button class="btn ghost sm" data-thd="pull" ${T.busy?'disabled':''}>${T.busy?esc(T.busy):'Check for new emails'}</button>`}
    ${thdOwner()?`<a class="btn ghost sm" style="text-decoration:none;color:var(--ink);display:inline-flex;align-items:center" href="${RESEND_URL}" target="_blank" rel="noopener" title="Opens the Resend Last Day flow. Click Run there, wait a minute, then Check for new emails.">Resend from Outlook</a>`:''}</div>
    <div class="summary" style="margin:0;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">${feed}</div></div>`;
  const dn=d=>d.toLocaleDateString('en-US',{weekday:'short'});
  const weeks=`<div class="bar"><button class="btn ghost sm" data-thdwk="-1" aria-label="Week before">‹</button><b style="font-size:15px">Week of ${mdL(D.wd[0])} – ${mdL(D.wd[6])}</b><button class="btn ghost sm" data-thdwk="1" aria-label="Week after" ${pd(T.wk)>=pd(thisSat())?'disabled':''}>›</button>${T.wk!==satOf(new Date())?'<button class="btn ghost sm" data-thdwk="0">This week</button>':''}<span style="width:10px"></span>
    <button class="chip ${!T.day?'on':''}" data-thdday="">Whole week</button>${D.wd.slice(1).map(d=>`<button class="chip ${T.day===mdL(d)?'on':''}" data-thdday="${mdL(d)}">${dn(d)} ${mdL(d)}</button>`).join('')}<span style="flex-basis:100%;height:0"></span>
    <button class="btn ghost sm" data-thd="exp1">Expand all</button><button class="btn ghost sm" data-thd="exp0">Collapse all</button>${CK?`<button class="btn ghost sm thdint" data-thd="fill" title="Downloads Irma's file with carrier comments, driver in/out, pre-calls and your notes filled in. Cells she already filled are left alone.">Fill Irma's file</button><button class="btn dark sm" data-thd="print">Print</button><button class="btn ghost sm" data-thd="email" title="Copies the presentation view so you can paste it into an email, and downloads it as an Outlook draft. Nothing is sent.">Email a copy</button>`:''}</div>`;
  if(!CK&&TG==='FDC')return head+strip+weeks+`<div class="card empty" style="padding:18px">${T.busy?'Loading…':"No ESTES CALL file from Irma for this week yet. It shows up here once she sends it and the flow forwards it."}</div>`;
  const k=CK?CK.kpis:{},miss=F.misses.filter(x=>x.carrier),ours=F.lates.filter(x=>x.f.some(f=>f[1]==='Ours')),rem=F.lates.filter(x=>x.f.some(f=>f[0]==='ok'));
  const eq=D.eodLast?D.eodLast.data.eq:{},oos=(+eq['OOS Trailers']||0)+(+eq['OOS Moffetts']||0);
  const attn=[rem.length&&`${rem.length} late${rem.length>1?'s':''} to ask THD to remove`,ours.length&&`${ours.length} late${ours.length>1?'s are':' is'} ours`,miss.length&&`${miss.length} miss${miss.length>1?'es':''} coded carrier`,F.diff.length&&`${F.diff.length} CSAT scored differently in the two reports`,F.podDisp.length&&`${F.podDisp.length} POD fail${F.podDisp.length>1?'s':''} to check for a signature in Route Planner`,F.pend.length&&`${F.pend.length} repair${F.pend.length>1?'s':''} waiting on THD approval`].filter(Boolean);
  const kp=`<div class="tkpis">${thdKpi(k['OTC FDC Controllable'],'OTC FDC controllable',1)}${thdKpi(k['Premium On-Time'],'Premium on-time',1)}${thdKpi(k['Driver Back Score'],'Driver back',1)}${thdKpi(k['CSAT Score'],'CSAT',1)}
    <div class="tk"><div class="l">Misses ${T.day?esc(T.day):'this week'}</div><div class="v">${C.misses.length}</div><div class="tkst" style="color:${miss.length?'var(--red)':'var(--mute)'}">${miss.length} coded carrier</div>${k['Misses']&&k['Misses'].wtdc!=null&&k['Misses'].wtdc!==''?`<div class="s">${esc(k['Misses'].wtdc)} week to date</div>`:''}</div>
    <div class="tk ${(T.trk&&T.trk.length)?'bad':''}"><div class="l">Equipment down</div><div class="v">${T.trk?T.trk.length:'—'}</div>${F.pend.length?`<div class="tkst">${F.pend.length} waiting on THD</div>`:''}<div class="s">${D.eodLast?`End of day ${esc(D.eodLast.data.day)} says ${oos}`:'Loves tracker'}</div></div></div>
    <p class="sub" style="margin:-4px 0 12px">Scores are Estes only, week to date, from Irma's file. ${T.day?'Tables show '+esc(T.day)+' only. ':''}${D.eodFill.length?`<b>Irma's file doesn't cover ${D.eodFill.join(', ')}</b>, so lates and misses for ${D.eodFill.length>1?'those days':'that day'} come from the end of day report. `:''}<span class="thdint">${D.dlmDays.length?`Pre-call and POD from Driver Level Metrics for ${D.dlmDays.join(', ')}.`:'No Driver Level Metrics for this week loaded yet, so Pre-call and POD show "…".'}</span></p>`;
  const tag=f=>`<span class="tag ${f[0]}">${esc(f[1])}</span>`;
  const nOf=(kind,o)=>(T.notes&&T.notes[kind+'|'+o])||null;
  const stat=done=>done?'<span class="tst done">Handled</span>':'<span class="tst open">Open</span>';
  const dfsNote=`<div class="card" style="padding:12px 16px;margin-bottom:12px"><b>DFS view.</b> <span class="sub">Irma's call file and the end of day report are FDC only, so this shows DFS CSATs from the DMS report and DFS pre-calls and PODs from Driver Level Metrics.</span></div>`;
  let h=head+strip+weeks+(TG==='DFS'?dfsNote:kp+(attn.length?`<div class="attn bad thdint"><b>To raise on the call:</b>${attn.map(a=>`<span>${a}</span>`).join('<span>·</span>')}</div>`:''));
  /* premium lates */
  if(TG==='FDC'){const done=l=>{const n=nOf('late',l.ord);return !!(n&&n.note)},op=F.lates.filter(l=>!done(l)).length;
   h+=thdSec('lates','Premium lates',F.lates.length,`<div class="tsum"><span class="o">${op} open</span><span class="h">${F.lates.length-op} handled</span><span class="thdint">${F.lates.filter(l=>l.e).length} of ${F.lates.length} matched to the end of day</span></div>
    <div class="card scroll"><table class="t"><thead><tr><th>Day</th><th>Driver / order</th><th>Arrived / window</th><th>Pre-call</th><th>POD</th><th>Why (end of day)</th><th>What we did</th><th>Status</th><th class="thdint"></th></tr></thead><tbody>
    ${F.lates.map(l=>{const n=nOf('late',l.ord);return `<tr><td>${esc(l.d)}</td><td><b>${esc(l.drv)}</b><br><span class="sub" style="font-size:12px">${esc(l.ord)}</span></td><td>${esc(l.aw)}</td>${pcCell(D,l.ord,l.d)}<td class="nt" style="max-width:420px">${l.e?`<b>${esc(l.e.rc||'(no reason)')}</b><br>${esc(l.e.nt)}`:D.eodDays.includes(l.d)?'<span class="sub">Not in end of day</span>':'<span class="sub" title="That day\'s end of day isn\'t loaded">…</span>'}</td><td class="nt res">${n&&n.note?esc(n.note):'<span class="sub">—</span>'}</td><td>${stat(n&&n.note)}${l.f.length?'<div class="thdint" style="margin-top:4px">'+l.f.map(tag).join(' ')+'</div>':''}</td><td class="thdint">${edBtn('late',l.ord,l.d)}</td></tr>`}).join('')||'<tr><td colspan="9" class="sub">Nothing late in this period.</td></tr>'}</tbody></table></div>`)}
  /* misses */
  if(TG==='FDC'){const g={};F.misses.forEach(m=>{g[m.grp]=(g[m.grp]||0)+1});const cap=r=>r.toLowerCase().replace(/^./,c=>c.toUpperCase());
   const ans=m=>{const n=nOf('miss',m.ord);return n&&(n.note||(n.f&&(n.f.plan||n.f.res)))?n:null};const cOpen=miss.filter(m=>!ans(m)).length;
   h+=thdSec('miss','Misses',F.misses.length,`<div class="tsum"><span>${Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([r,n])=>`${esc(cap(r))} ${n}`).join(' · ')||'None'}</span>${miss.length?(cOpen?`<span class="o">${cOpen} carrier miss${cOpen>1?'es':''} to answer</span>`:`<span class="h">Carrier miss${miss.length>1?'es':''} answered</span>`):''}</div>
    <p class="sub" style="margin:6px 0 0">Only carrier-coded misses need our answer. THD reschedules the rest.</p>
    <div class="card scroll"><table class="t"><thead><tr><th>Day</th><th>Driver / order</th><th>THD code</th><th>Pre-call</th><th>POD</th><th>Driver comment</th><th class="thdint">End of day</th><th class="thdint"></th></tr></thead><tbody>
    ${F.misses.map(m=>{const a=m.carrier?ans(m):null;return `<tr${m.carrier?' style="box-shadow:inset 4px 0 0 var(--red)"':''}><td>${esc(m.d)}</td><td><b>${esc(m.drv)}</b><br><span class="sub" style="font-size:12px">${esc(m.ord)}</span></td><td>${m.carrier?'<b style="color:var(--red)">Carrier</b>':esc(cap(m.grp))}<br><span class="sub" style="font-size:12px">${esc(m.why)}</span></td>${pcCell(D,m.ord,m.d,'miss')}<td class="nt">${m.src?'<span class="sub">—</span><span class="tag warn thdint">From end of day, not in Irma\'s file</span>':esc(m.dc)||'<span class="sub">—</span>'}${m.carrier?`<div class="tans"><b>Our answer:</b> ${a?esc([a.note,a.f&&a.f.plan].filter(Boolean).join(' · ')):'<span class="sub">Not answered yet</span>'} ${a?'<span class="tst done">Answered</span>':'<span class="tst open">Open</span>'}</div>`:''}</td><td class="nt thdint">${m.e?`<b>${esc(m.e.rc)}</b> ${esc(m.e.nt)}`:D.eodDays.includes(m.d)?'<span class="tag warn">Not in end of day</span>':'<span class="sub" title="That day\'s end of day isn\'t loaded">…</span>'}${m.carrier?'':myNote('miss',m.ord)}</td><td class="thdint">${edBtn('miss',m.ord,m.d)}</td></tr>`}).join('')||'<tr><td colspan="8" class="sub">No misses in this period.</td></tr>'}</tbody></table></div>`)}
  /* CSAT + POD side by side */
  {const badI=x=>x.cs<5||dbNo(x.db),lowD=F.dfsOnly.filter(x=>x.v<100||dbNo(x.db));
   const rows=TG==='FDC'?[...C.csat.map(x=>({...x,bad:badI(x)})),...F.onlyD.map(x=>{const st=stopOf(D,x.ord,x.d);return {d:x.d,ord:x.ord,drv:(st&&st.drv)||'',store:x.store,cs:null,v:x.v,db:x.db,cm:x.cm,bad:x.v<100||dbNo(x.db),dms:1}})].sort((a,b)=>mdNum(a.d)-mdNum(b.d)):F.dfsOnly.map(x=>({d:x.d,ord:x.ord,drv:'',store:x.store,cs:null,v:x.v,db:x.db,cm:x.cm,bad:x.v<100||dbNo(x.db),dms:1}));
   const nb=rows.filter(r=>r.bad).length,ng=rows.length-nb,cf=T.csf||'bad',vis=rows.filter(r=>cf==='all'||(cf==='bad')===r.bad);
   const note=x=>{const l=F.lowC.find(y=>y.ord===x.ord);return l&&l.note?`<br><span class="tag ok thdint">${esc(l.note)}</span>`:''};
   const cs=`<div class="tfilt"><button class="chip ${cf==='all'?'on':''}" data-thdcsf="all">All ${rows.length}</button><button class="chip ${cf==='bad'?'on':''}" data-thdcsf="bad">Bad ${nb}</button><button class="chip ${cf==='good'?'on':''}" data-thdcsf="good">Good ${ng}</button><span class="sub" style="font-size:12px">Bad = under 5 stars or driver back No</span><span style="flex:1"></span>${TG==='FDC'?'<button class="btn ghost sm thdint" data-thd="csatAdd">+ Add CSAT</button>':''}</div>
    ${TG==='DFS'?(D.dfs?'':'<p class="sub" style="margin:6px 0 0">No DFS Combined file for this week yet.</p>'):D.dfs?`<p class="sub thdint" style="margin:6px 0 0">vs DMS: ${F.both.length} in both · ${F.onlyI.length} only Irma · ${F.onlyD.length} only DMS${F.diff.length?` · <b style="color:var(--red)">${F.diff.length} scored differently</b>`:''}</p>`:'<p class="sub thdint" style="margin:6px 0 0">No DFS Combined file for this week, so no DMS comparison.</p>'}
    ${TG==='FDC'&&F.diff.length?`<div class="card thdint" style="padding:10px 12px;margin-top:8px"><b>Scored differently</b> · ask THD which one counts${F.diff.map(x=>{const d=F.dBy[x.ord];return `<div style="font-size:13px;margin-top:4px"><b>${esc(x.ord)}</b> · ${esc(x.drv)} · ${esc(x.d)}: Irma ${x.cs}, driver back ${esc(x.db)} · DMS ${d.v>=100?'top box':'not top box'}, driver back ${esc(d.db)}</div>`}).join('')}</div>`:''}
    <div class="card scroll"><table class="t"><thead><tr><th>Day</th><th>Driver / order</th><th>Score</th><th>Driver back</th><th>Pre-call</th><th>POD</th><th>Comment</th><th class="thdint"></th></tr></thead><tbody>
    ${vis.map(x=>{if(!x.drv){const st=stopOf(D,x.ord,x.d);if(st&&st.drv)x={...x,drv:st.drv}}return x}).map(x=>`<tr><td>${esc(x.d)}</td><td>${x.drv?`<b>${esc(x.drv)}</b>`:`<span class="sub">Store ${esc(x.store)}</span>`}<br><span class="sub" style="font-size:12px">${esc(x.ord)}</span></td><td>${x.cs==null?(x.v>=100?'<span class="tag ok">Top box</span>':'<span class="tag bad">Low</span>'):x.cs<5?`<span class="tag bad">${x.cs}</span>`:`<span class="tag ok">${x.cs}</span>`}</td><td>${dbNo(x.db)?'<span class="tag bad">No</span>':esc(x.db||'—')}</td>${pcCell(D,x.ord,x.d,'csat')}<td class="nt">${esc(x.cm)||'<span class="sub">No comment</span>'}${x.dms?' <span class="tag warn">DMS only</span>':''}${x.man?' <span class="tag thdint">Added by us</span>':''}${note(x)}${myNote('csat',x.ord)}</td><td class="thdint">${x.man?`<button class="btn ghost sm" data-thd="csatAdd" data-o="${esc(x.ord)}">Edit</button>`:edBtn('csat',x.ord,x.d)}</td></tr>`).join('')||`<tr><td colspan="8" class="sub">${cf==='bad'?'No low scores or driver back No in this period.':'Nothing here.'}</td></tr>`}</tbody></table></div>`;
   const by=ch=>{const s=D.stops.filter(x=>x.ch===ch),pm=s.filter(x=>x.pre==='0'),pf=s.filter(x=>x.pod==='0'),top=l=>{const c={};l.forEach(x=>c[x.drv]=(c[x.drv]||0)+1);return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([n,v])=>esc(n)+' '+v).join(' · ')};
      return `<div class="tk"><div class="l">${ch} stops</div><div class="v">${s.length}</div></div><div class="tk ${pm.length?'bad':''}"><div class="l">Pre-calls missed</div><div class="v">${pm.length}</div><div class="s">${top(pm)||'—'}</div></div><div class="tk ${pf.length?'bad':''}"><div class="l">POD failed</div><div class="v">${pf.length}</div><div class="s">${top(pf)||'—'}</div></div>`};
   const pod=`<p class="sub" style="margin:0 0 8px">${D.dlmDays.length?`Every Dallas stop from Driver Level Metrics for ${D.dlmDays.join(', ')}.`:'No Driver Level Metrics loaded for this week yet.'}</p><div class="tkpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">${by(TG)}</div>
    ${F.podDisp.filter(x=>x.ch===TG).length?`<div class="card" style="padding:12px 14px;margin-top:8px"><b>POD fails: review Route Planner for a signature</b><p class="sub" style="margin:2px 0 6px">Marked "No signature," but THD's photo review says the delivery is compliant. Check Route Planner for a captured signature. If there isn't one (for example, dispatch uploaded the POD), the fail stands.</p>${F.podDisp.filter(x=>x.ch===TG).map(s=>`<div style="font-size:14px;margin:3px 0"><b>${esc(s.ord)}</b> · ${esc(s.drv)} · ${esc(s.ch)} · ${esc(s.d)}</div>`).join('')}</div>`:''}`;
   h+=`${thdSec('csat','CSAT',rows.length,cs)}${thdSec('pod','POD and pre-calls',null,pod)}`}   /* Dave 12/31: CSAT full width, POD and pre-calls under it */
  /* equipment */
  if(TG==='FDC'){const now=new Date(),dd=s=>{const d=pd(s);return d?Math.round((now-d)/864e5):''},cnt={};F.trk.forEach(r=>cnt[r['Unit #']]=(cnt[r['Unit #']]||0)+1);
   const eodUnits=D.eodLast?[...new Set((D.eodLast.data.eqNote.match(/\b\d{6}\b/g)||[]))]:[],trkUnits=new Set(F.trk.map(r=>r['Unit #'])),notOn=eodUnits.filter(u=>!trkUnits.has(u));
   const tr=F.trk,days=tr.map(r=>+dd(r['Date Down'])||0),noEtc=tr.filter(r=>!pd(r['ETC Date'])).length,over7=days.filter(d=>d>7).length;
   const bk=[['0–2 days',d=>d<=2,0],['3–7 days',d=>d>=3&&d<=7,0],['8–14 days',d=>d>=8&&d<=14,1],['15+ days',d=>d>=15,1]].map(([l,f,r])=>[l,days.filter(f).length,r]),mx=Math.max(1,...bk.map(b=>b[1]));
   const tblOpen=T.fold.eqt!=null?T.fold.eqt:!T.pres;
   const trkBar=`<div class="bar" style="margin:0 0 8px"><span class="sub" style="margin:0">Loves tracker${T.trkAt?' · updated '+new Date(T.trkAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):''}</span><button class="btn ghost sm" data-thd="trkReload" ${T.trkBusy?'disabled':''}>${T.trkBusy?'Reloading…':'↻ Reload tracker'}</button><button class="btn ghost sm thdint" data-teq="add">+ Add a unit</button></div>`;
   const body=trkBar+`${T.trkErr?`<p class="sub">Loves tracker: ${esc(T.trkErr)}.</p>`:!T.trk?'<p class="sub">Loading the Loves tracker…</p>':`<div class="teqs"><div class="tk ${tr.length?'bad':''}"><div class="l">Total down</div><div class="v">${tr.length}</div></div><div class="tk ${F.pend.length?'bad':''}"><div class="l">Waiting on THD</div><div class="v">${F.pend.length}</div></div><div class="tk"><div class="l">No ETC</div><div class="v">${noEtc}</div></div><div class="tk ${over7?'bad':''}"><div class="l">Over 7 days</div><div class="v">${over7}</div></div>
     <div class="tage"><b style="font-size:13px">Days down</b>${bk.map(([l,n,r])=>`<div class="row"><span>${l}</span><div class="b ${r?'r':''}" style="width:${Math.round(n/mx*100)}%"></div><span>${n}</span></div>`).join('')}</div></div>
    ${D.eodLast?`<div class="card thdint" style="padding:10px 14px;margin-top:10px"><b>End of day ${esc(D.eodLast.data.day)}</b> · ${Object.entries(D.eodLast.data.eq).map(([a,b])=>`${esc(a)} <b>${esc(b)}</b>`).join(' · ')}${D.eodLast.data.eqNote?`<div class="sub" style="margin:6px 0 0">${esc(D.eodLast.data.eqNote)}</div>`:''}${notOn.length?`<div style="margin-top:6px"><span class="tag warn">Not on the tracker: ${notOn.map(esc).join(', ')}</span></div>`:''}</div>`:''}
    <details class="tsub" data-fold="eqt" ${tblOpen?'open':''}><summary>All ${tr.length} units</summary><div class="card scroll"><table class="t"><thead><tr><th>Unit</th><th>Type</th><th>Problem</th><th>Down since</th><th>Days</th><th>THD approval</th><th>Status</th><th>ETC</th><th class="thdint">Check</th><th class="thdint"></th></tr></thead><tbody>
    ${tr.slice().sort((a,b)=>(+dd(b['Date Down'])||0)-(+dd(a['Date Down'])||0)).map(r=>{const dy=dd(r['Date Down']),etc=pd(r['ETC Date']),past=etc&&etc<now,ch=[];
      if(/pend|wait/i.test(r['THD Approval']+' '+r['Repair Status'])&&/approv|pending/i.test(r['THD Approval']+' '+r['Repair Status']))ch.push(['bad','Ask THD to approve']);
      if(past)ch.push(['bad','ETC past due']);if(cnt[r['Unit #']]>1)ch.push(['','Listed '+cnt[r['Unit #']]+' times']);if(/ready|complete/i.test(r['Repair Status']))ch.push(['ok','Close it out']);if(r['Estes Manager Update'])ch.push(['warn',r['Estes Manager Update']]);
      return `<tr style="${T.trkArch&&T.trkArch[trkKey(r)]?'opacity:.55':''}"><td><b>${esc(r['Unit #'])}</b></td><td>${esc(r['Unit Type'])}</td><td class="nt">${esc(r['Reason / Complaint']||r['Repair Category'])}</td><td>${esc(r['Date Down'])}</td><td>${dy>7?`<b style="color:var(--red)">${dy}</b>`:dy}</td><td>${/pend/i.test(r['THD Approval'])?`<span class="tag warn">${esc(r['THD Approval'])}</span>`:esc(r['THD Approval'])}</td><td>${esc(r['Repair Status'])}</td><td>${etc?esc(r['ETC Date']):'<span class="tag bad">No ETC</span>'}</td><td class="thdint">${ch.map(tag).join(' ')}</td><td class="thdint" style="white-space:nowrap">${T.trkArch&&T.trkArch[trkKey(r)]?'<span class="tag warn">Archiving…</span>':`<button class="btn ghost sm" data-teq="edit" data-k="${esc(trkKey(r))}">Edit</button>`}</td></tr>`}).join('')}</tbody></table></div></details>`}`;
   h+=thdSec('equip','Equipment down',T.trk?T.trk.length:'—',body)}
  return h}
/* --- Fill Irma's file: Carrier Comments from the end of day --- */
async function thdFill(){const D=thdData();if(!D.call)return;T.busy="Filling Irma's file…";render();
  try{const m=await (await mfetch(`${GM}/messages/${D.call.id}?format=full`)).json(),e=await gmAttach(m),f=e&&e.files.find(x=>/ESTES/i.test(x.name));if(!f)throw new Error("couldn't open Irma's file");
    await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(f.bytes);let n=0;
    const NT=T.notes||{},yn=v=>v==='1'?'Y':v==='0'?'N':'';
    const fill=(name,keyH,kind,cols)=>{const ws=wb.getWorksheet(name);if(!ws)return;let hr=0;const ci={};ws.eachRow((r,i)=>{if(hr)return;r.eachCell((c,j)=>{const v=String(cv(c.value)).trim();if(v===keyH)hr=i;if(v&&!(v in ci))ci[v]=j})});if(!hr||!ci[keyH])return;
      const ordC=ci['Cust Ord Nbr']||ci['Order Number'];
      ws.eachRow((r,i)=>{if(i<=hr)return;const key=String(cv(r.getCell(ci[keyH]).value)).trim();if(!key)return;const ord=ordC?String(cv(r.getCell(ordC).value)).trim():key;
        const day=md(cv(r.getCell(ci['Delivery Date']||1).value)),nn=NT[kind+'|'+ord]||{f:{}},e=D.eodBy[key]||D.eodBy[ord],st=stopOf(D,ord,day),lt=D.lt[key]||D.lt[ord]||{};
        cols.forEach(([h,val])=>{const j=ci[h];if(!j)return;const c=r.getCell(j);if(String(cv(c.value)).trim())return;const v=val(nn,e,st,lt);if(v){c.value=v;n++}})})};
    const eodTxt=e=>e?[e.rc,e.nt].filter(Boolean).join(' - '):'';
    fill('Lates','Work Order','late',[['Carrier Comments',(nn,e)=>nn.note||eodTxt(e)],['Driver in',(nn,e,st,lt)=>nn.f.din||lt.arr],['Driver out',(nn,e,st,lt)=>nn.f.dout||lt.done]]);
    fill('Misses','Work Order','miss',[['Carrier Notes',(nn,e)=>nn.note||eodTxt(e)],['Day B4 THD Pre-Call made Y/N',nn=>nn.f.b4pre],['Day B4 THD Pre-Call Contact made Y/N',nn=>nn.f.b4con],['Notes in system Y/N',nn=>nn.f.sys],
      ['Day Of Carrier Pre-Call made Y/N',(nn,e,st)=>nn.f.dpre||(st?yn(st.pre):'')],['Day Of THD Contact made Y/N',nn=>nn.f.dcon],['Customer Resolution',nn=>nn.f.res],['If Opportunity - Action Plan',nn=>nn.f.plan]]);
    fill('CSAT','Order Number','csat',[['Carrier Comments',nn=>nn.note]]);
    const buf=await wb.xlsx.writeBuffer(),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    a.download=f.name.replace(/\.xlsx$/i,'')+' filled.xlsx';document.body.appendChild(a);a.click();a.remove();toast(`Filled ${n} cell${n===1?'':'s'}. Cells Irma already filled were left alone.`);
  }catch(er){toast('Could not fill: '+er.message)}finally{T.busy='';render()}}
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.dataset&&d.dataset.fold)T.fold[d.dataset.fold]=d.open},true);
document.addEventListener('click',e=>{const t=e.target.closest('[data-thd],[data-thdsec],[data-thdwk],[data-thdday],[data-thdcsf]');if(!t)return;
  if(t.dataset.thdcsf){T.csf=t.dataset.thdcsf;render();return}
  if(t.dataset.thd==='mode0'||t.dataset.thd==='mode1'){T.pres=t.dataset.thd==='mode1';delete T.fold.eqt;render();window.scrollTo(0,0);return}
  if(t.dataset.thd==='exp1'||t.dataset.thd==='exp0'){const o=t.dataset.thd==='exp1';['lates','miss','csat','pod','equip'].forEach(k=>T.fold[k]=o);render();return}
  if(t.dataset.thdsec){T.sec=t.dataset.thdsec;render()}
  else if(t.dataset.thdwk!=null){const n=+t.dataset.thdwk;T.wk=n?wkShift(T.wk,n):satOf(new Date());T.day='';render();thdPull(false)}
  else if(t.dataset.thd==='edit')thdEdit(t.dataset.k,t.dataset.o,t.dataset.d);
  else if(t.dataset.thd==='saveNote'){const f={};document.querySelectorAll('[data-nf]').forEach(x=>{if(x.value.trim())f[x.dataset.nf]=x.value.trim()});const note=(document.getElementById('thdNote')||{}).value||'';
    {const ex=T.notes&&T.notes[t.dataset.k+'|'+t.dataset.o],same=ex&&String(ex.note||'')===note.trim()&&JSON.stringify(ex.f||{})===JSON.stringify(f);
     if(!ex&&!note.trim()&&!Object.keys(f).length){closeDim();toast('Nothing to save');return}if(same){closeDim();toast('Nothing changed');return}}
    t.disabled=true;thdNoteSave(t.dataset.k+'|'+t.dataset.o,t.dataset.k,t.dataset.o,t.dataset.d,note.trim(),f).then(()=>{closeDim();toast('Saved');render()}).catch(er=>{t.disabled=false;toast('Not saved: '+er.message)})}
  else if(t.dataset.thd==='csatAdd')thdCsatAdd(t.dataset.o||'');
  else if(t.dataset.thd==='csatSave'||t.dataset.thd==='csatDel'){const v=id=>((document.getElementById(id)||{}).value||'').trim(),ord=t.dataset.o||v('ca_o').replace(/\s+/g,''),day=v('ca_d'),err=document.getElementById('ca_err');
    if(!ord){if(err)err.textContent='Order number is required.';return}
    const ex=T.notes&&T.notes['csat|'+ord];if(t.dataset.thd==='csatSave'&&!t.dataset.o&&ex){if(err)err.textContent='That order already has notes. Find it in the CSAT list and use Edit.';return}
    const del=t.dataset.thd==='csatDel',f=del?{...((ex&&ex.f)||{}),del:'1'}:{man:'1',drv:v('ca_drv'),cs:v('ca_cs'),db:v('ca_db'),cm:v('ca_cm')};
    t.disabled=true;thdNoteSave('csat|'+ord,'csat',ord,del?((ex&&ex.day)||day):day,del?((ex&&ex.note)||''):v('ca_note'),f).then(()=>{closeDim();toast(del?'Removed':'Saved');render()}).catch(er=>{t.disabled=false;toast('Not saved: '+er.message)})}
  else if(t.dataset.thdday!=null){T.day=t.dataset.thdday;render()}
  else if(t.dataset.thd==='pull')thdPull(true);
  else if(t.dataset.thd==='trkReload'){T.trkErr='';thdTracker();render()}
  else if(t.dataset.thd==='fill')thdFill();
  else if(t.dataset.thd==='email')thdEmail();
  else if(t.dataset.thd==='emailCopy'){const m=window.__thdMail;if(m){copyHtml(m.html,m.text).then(()=>{closeDim();toast('Copied. Paste into your email.')})}}
  else if(t.dataset.thd==='emailEml')thdEmailEml();
  else if(t.dataset.thd==='print'){document.body.classList.add('printthd');setTimeout(()=>{window.print();document.body.classList.remove('printthd')},50)}});


/* Email a copy: the presentation view, rebuilt in the same Outlook-safe style as the attendance email
   (one font, fixed sizes, gold table headers, filled status cells). Shows a preview first; copies it or
   downloads an Outlook draft. Never sends anything. */
function thdEmailHtml(){
  const keepFold=Object.assign({},T.fold),keepPres=T.pres;
  T.pres=true;document.querySelectorAll('[data-fold]').forEach(d=>T.fold[d.dataset.fold]=true);['lates','misses','csat','pod','eq','eqt'].forEach(k=>T.fold[k]=true);
  render();const src=document.getElementById('app');
  const F='font-family:Calibri,Arial,sans-serif;',ink='#2B2B2B',mute='#6B6B6B',RED='#C8102E',GRN='#1E6B33';
  const td=F+'font-size:13px;padding:5px 10px;border:1px solid #D5D1CA;vertical-align:top;color:'+ink+';';
  const th=F+'font-size:13px;padding:5px 10px;border:1px solid #D5D1CA;background:#FFB81C;color:'+ink+';font-weight:bold;border-bottom:2px solid '+ink+';text-align:left;';
  const fills={bad:[RED,'#fff'],open:['#F6C9CF',RED],ok:['#DCEFE0',GRN],done:['#DCEFE0',GRN],warn:['#FFB81C',ink],off:['#E6E4E0',ink]};
  const hide=el=>el.matches('.thdint,.thdmode,button,.bar,.tfilt,input,select,textarea,script,style')||getComputedStyle(el).display==='none';
  const kind=el=>{const c=el.classList;return ['bad','open','ok','done','warn','off'].find(k=>c.contains(k))};
  /* inline text: keep bold and line breaks, colour small tags as text */
  const txt=n=>{if(n.nodeType===3)return esc(n.textContent);if(n.nodeType!==1||hide(n))return '';
    const inner=[...n.childNodes].map(txt).join('');if(n.tagName==='BR')return '<br>';
    if(n.matches('.tag,.tst')){const k=kind(n),f=fills[k]||['#E6E4E0',ink];return `<span style="${F}background:${f[0]};color:${f[1]};font-weight:bold;padding:1px 6px">${inner}</span>`}
    if(n.matches('.sub'))return `<span style="${F}font-size:12px;color:${mute}">${inner}</span>`;
    if(n.tagName==='B'||n.tagName==='STRONG')return `<b>${inner}</b>`;
    const col=n.style&&n.style.color;if(col&&/red/.test(col))return `<b style="color:${RED}">${inner}</b>`;
    return inner};
  const cell=(c,isTh,first)=>{const only=[...c.childNodes].filter(n=>n.nodeType===1&&!hide(n)||n.nodeType===3&&n.textContent.trim());
    const tagOnly=only.length===1&&only[0].nodeType===1&&only[0].matches('.tag,.tst');let st=isTh?th:td;
    if(tagOnly){const f=fills[kind(only[0])]||['#E6E4E0',ink];st+=`background:${f[0]};color:${f[1]};font-weight:bold;`;return `<td style="${st}">${esc(only[0].textContent)}</td>`}
    if(first)st+='border-left:4px solid '+first+';';
    return `<${isTh?'th':'td'} style="${st}">${[...c.childNodes].map(txt).join('')||'&nbsp;'}</${isTh?'th':'td'}>`};
  const table=t=>{const rows=[...t.querySelectorAll('tr')];let z=0;
    return `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 6px">`+rows.map(r=>{const cs=[...r.children].filter(c=>!hide(c));if(!cs.length)return '';
      const isH=r.parentElement.tagName==='THEAD',mark=(r.getAttribute('style')||'').includes('inset')?RED:'';const bg=isH?'':` style="background:${z++%2?'#F7F5F1':'#fff'}"`;
      return `<tr${bg}>`+cs.map((c,i)=>cell(c,isH||c.tagName==='TH',i===0?mark:'')).join('')+'</tr>'}).join('')+'</table>'};
  const cards=w=>{const cs=[...w.children].filter(c=>!hide(c));return `<table cellpadding="0" cellspacing="6" style="border-collapse:separate;margin:0 0 4px"><tr>`+cs.map(c=>{
      const bad=c.classList.contains('bad'),good=c.classList.contains('good'),edge=bad?RED:good?GRN:'#D8D3CA',vc=bad?RED:ink,q=s=>c.querySelector(s);
      return `<td style="${F}border:1px solid #D5D1CA;border-left:5px solid ${edge};padding:8px 12px;vertical-align:top;background:#fff;min-width:110px">`+
        `<div style="${F}font-size:12px;color:${mute};font-weight:bold">${q('.l')?esc(q('.l').textContent):''}</div>`+
        `<div style="${F}font-size:24px;font-weight:bold;color:${vc}">${q('.v')?esc(q('.v').textContent):''}</div>`+
        (q('.tkst')?`<div style="${F}font-size:12px;font-weight:bold;color:${bad?RED:good?GRN:mute}">${esc(q('.tkst').textContent)}</div>`:'')+
        (q('.s')?`<div style="${F}font-size:12px;color:${mute}">${esc(q('.s').textContent)}</div>`:'')+'</td>'}).join('')+'</tr></table>'};
  const out=[];
  const walk=el=>{if(el.nodeType!==1||hide(el))return;
    if(el.tagName==='TABLE')return out.push(table(el));
    if(el.matches('.tkpis')||(el.querySelector(':scope > .tk')&&!el.matches('.tk')))return out.push(cards(el));
    if(el.tagName==='H1')return out.push(`<p style="${F}font-size:20px;font-weight:bold;color:${ink};margin:0 0 2px">${txt(el).trim()}</p>`);
    if(el.matches('h2.thdh')){const pl=el.querySelector('.pill');const t=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
      return out.push(`<p style="${F}font-size:16px;font-weight:bold;color:${ink};margin:16px 0 4px;border-bottom:2px solid #FFB81C;padding-bottom:2px">${esc(t)}${pl?` (${esc(pl.textContent)})`:''}</p>`)}
    if(el.matches('.tsum')){const sp=[...el.children].filter(c=>!hide(c));return out.push(`<p style="${F}font-size:13px;margin:0 0 4px">`+sp.map(c=>`<b style="color:${c.classList.contains('o')?RED:c.classList.contains('h')?GRN:ink}">${esc(c.textContent)}</b>`).join(' &nbsp;·&nbsp; ')+'</p>')}
    if(el.tagName==='P'||el.matches('.empty')||(el.children.length===0&&el.textContent.trim())){const h=txt(el);if(h.trim())out.push(`<p style="${F}font-size:13px;color:${el.matches('.sub')?mute:ink};margin:2px 0 6px">${h}</p>`);return}
    [...el.children].forEach(walk)};
  walk(src);
  const D=thdData(),sub=`THD FDC Call - Dallas 640 - week of ${mdL(D.wd[0])} to ${mdL(D.wd[6])}`+(T.day?` (${T.day})`:'');
  const csf=T.csf||'bad';
  const html=`<div style="${F}font-size:14px;color:${ink}">${out.join('')}<p style="${F}font-size:12px;color:${mute};margin:12px 0 0">CSAT table shows ${csf==='all'?'all scores':csf==='bad'?'low scores and driver back No':'good scores'} only.</p></div>`;
  const text=src.innerText||sub;
  T.fold=keepFold;T.pres=keepPres;render();
  return {html,text,sub}}
function thdEmail(){const m=thdEmailHtml();window.__thdMail=m;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Check the email before copying" style="max-width:min(1100px,96vw)"><h2>Check before you copy</h2><p class="sub" style="margin:0 0 10px">This is exactly what pastes into Outlook. Nothing is sent.</p>
  <div style="max-height:60vh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:12px;background:#fff">${m.html}</div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-thd="emailEml">Download Outlook draft</button><button class="btn red" data-thd="emailCopy">Copy for email</button></div></div></div>`);
  return m.html}
function thdEmailEml(){const m=window.__thdMail;if(!m)return;
  const b64=btoa(unescape(encodeURIComponent('<!doctype html><html><body>'+m.html+'</body></html>'))).replace(/.{76}/g,'$&\r\n');
  const eml='To: \r\nSubject: '+m.sub+'\r\nX-Unsent: 1\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+b64+'\r\n';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([eml],{type:'message/rfc822'}));a.download=m.sub.replace(/[^A-Za-z0-9 _.-]/g,'-')+'.eml';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  closeDim();toast('Draft downloaded. Open it, add who it goes to, and send.')}

/* ===== edit the Loves repair tracker from the call page (only the Estes columns) =====
   Hub saves don't fire the tracker's edit trigger, so: Estes Manager Update and new units are written here directly;
   Check-Off = Yes is saved here and the tracker's 1-minute archive sweep (runs as Dave) moves the row to Archive. */
const trkKey=o=>String(o['Unit #'])+'|'+String(o['Date Down']||'');
const TRK=`https://sheets.googleapis.com/v4/spreadsheets/${TRACKER_ID}`;
function colL(n){let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s}
async function trkFresh(){const r=await gfetch(`${TRK}/values/${encodeURIComponent("'Repair Tracker'!A4:Y400")}`);if(!r.ok)throw new Error(r.status===403?'your Google account can\'t edit the tracker':'tracker '+r.status);
  const v=(await r.json()).values||[],h=(v[0]||[]).map(x=>String(x||'').trim());return {h,rows:v.slice(1).map((x,i)=>({row:5+i,o:Object.fromEntries(h.map((k,j)=>[k,String(x[j]||'').trim()]))}))}}
async function trkPut(data){const r=await gfetch(`${TRK}/values:batchUpdate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'USER_ENTERED',data})});
  if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(e){}throw new Error(/protect/i.test(m)?'that part of the tracker is locked':r.status===403?'your Google account can\'t edit the tracker':m||'save failed '+r.status)}}
function trkEditForm(k){const o=(T.trk||[]).find(x=>trkKey(x)===k);if(!o)return toast('That unit is no longer on the tracker');T.teq={k};
  const ro=[['Problem',[o['Repair Category'],o['Reason / Complaint']].filter(Boolean).join(' · ')],['Repair status',o['Repair Status']],['ETC',o['ETC Date']||'No ETC'],['THD approval',o['THD Approval']],['Vendor notes',o['Vendor Notes']],['Last updated',o['Last Updated']]].filter(x=>x[1]);
  const days=(()=>{const d=pd(o['Date Down']);return d?Math.round((Date.now()-d)/864e5):''})();
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Edit unit" style="max-width:480px;border-top:4px solid var(--gold)">
  <h2>Edit unit ${esc(o['Unit #'])}</h2><p class="sub" style="margin:0 0 10px">${esc(o['Unit Type']||'')} · down since ${esc(o['Date Down'])}${days!==''?` (${days} days)`:''}</p>
  <div class="trkro">${ro.map(([a,b])=>`<span>${esc(a)}</span><span>${esc(b)}</span>`).join('')}</div>
  <p class="sub" style="margin:4px 0 0">Loves fills in the gray part. Only the fields below save from here.</p>
  <div class="form" style="grid-template-columns:1fr"><label>Estes manager update<textarea class="in" id="teU" rows="3">${esc(o['Estes Manager Update']||'')}</textarea></label>
  <label>Estes Check-Off<span class="seg" style="display:flex;gap:6px;margin-top:4px"><button type="button" class="chip on" data-teco="">Not yet</button><button type="button" class="chip" data-teco="Yes">Yes, back in service</button></span><span style="font-weight:400;font-size:12px;color:var(--mute)">Yes moves the unit to the Archive tab within a minute.</span></label></div>
  <div class="err" id="teErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-teq="save">Save</button></div></div></div>`)}
async function trkEditSave(){const st=T.teq,err=document.getElementById('teErr');if(!st)return;const upd=(document.getElementById('teU')||{}).value||'',co=st.co||'';
  try{const f=await trkFresh(),hit=f.rows.filter(x=>trkKey(x.o)===st.k);if(hit.length!==1)throw new Error(hit.length?'that unit is on the tracker twice for the same date, fix it in the sheet':'that unit is no longer on the tracker');
    const cu=f.h.indexOf('Estes Manager Update')+1,cc=f.h.findIndex(x=>/^estes (check-?off|review)/i.test(x))+1,row=hit[0].row,data=[];
    if(cu&&upd!==hit[0].o['Estes Manager Update'])data.push({range:`'Repair Tracker'!${colL(cu)}${row}`,values:[[upd]]});
    if(co&&cc){if(/^yes/i.test(co))trkDoneOrThrow(hit[0].o);data.push({range:`'Repair Tracker'!${colL(cc)}${row}`,values:[[co]]})}
    if(!data.length)throw new Error('nothing changed');
    await trkPut(data);logAdd([...(co?[['Loves tracker',hit[0].o['Unit #'],'Estes Check-Off','',co]]:[]),...(data.length>(co?1:0)?[['Loves tracker',hit[0].o['Unit #'],'Estes Manager Update',hit[0].o['Estes Manager Update']||'',upd]]:[])]);if(co){T.trkArch=T.trkArch||{};T.trkArch[st.k]=Date.now()}
    const o=T.trk.find(x=>trkKey(x)===st.k);if(o)o['Estes Manager Update']=upd;
    closeDim();toast(co?'Saved. Archiving shortly':'Saved to the tracker');render();setTimeout(()=>thdTracker(),co?70000:1500)}
  catch(e){if(err)err.textContent='Not saved: '+e.message}}
async function trkAddForm(){T.teq={add:1};openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Add a unit" style="max-width:480px;border-top:4px solid var(--gold)">
  <h2>Add a unit that's down</h2><div class="form" style="grid-template-columns:1fr 1fr">
  <label style="grid-column:1/3">Unit #<input class="in" id="taU" autocomplete="off" inputmode="numeric" placeholder="Type the unit number"></label><div id="taL" class="rclist" style="grid-column:1/3;margin-top:-6px">Loading the equipment list…</div>
  <label>Repair category<select class="in" id="taC"><option value="">Loading…</option></select></label>
  <label>Date down<input class="in" id="taD" type="date" value="${new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10)}"></label>
  <label style="grid-column:1/3">Reason / complaint<input class="in" id="taR" placeholder="What's wrong with it"></label></div>
  <p class="sub" style="margin:4px 0 0">THD #, type, VIN, model and home location fill in on the tracker by themselves.</p>
  <div class="err" id="taErr"></div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-teq="addsave">Add unit</button></div></div></div>`);
  try{if(!T.eqList){const r=await gfetch(`${TRK}/values:batchGet?ranges=${encodeURIComponent("'Equipment List'!A2:F2000")}&ranges=${encodeURIComponent('Lists!A2:A200')}`);if(!r.ok)throw new Error('equipment list '+r.status);
      const j=await r.json();T.eqList=(j.valueRanges[0].values||[]).filter(x=>x[0]).map(x=>({u:String(x[0]).trim(),type:x[2]||'',ymm:x[4]||'',home:x[5]||''}));T.eqCats=(j.valueRanges[1].values||[]).map(x=>String(x[0]||'').trim()).filter(Boolean)}
    const c=document.getElementById('taC');if(c)c.innerHTML='<option value="">Pick one</option>'+T.eqCats.map(x=>`<option>${esc(x)}</option>`).join('');trkAddList()}
  catch(e){const l=document.getElementById('taL');if(l)l.textContent='Could not load the equipment list: '+e.message}}
function trkAddList(){const l=document.getElementById('taL'),i=document.getElementById('taU');if(!l||!i||!T.eqList)return;const q=i.value.trim();
  if(!q){l.innerHTML='<div class="rcg">Type part of the unit number</div>';return}
  const on=new Set((T.trk||[]).map(o=>o['Unit #'])),L=T.eqList.filter(x=>x.u.includes(q)).slice(0,8);
  l.innerHTML=L.length?L.map(x=>`<button type="button" class="rcopt" data-tapick="${esc(x.u)}"><b>${esc(x.u)}</b> <span class="sub" style="margin:0">· ${esc([x.type,x.ymm,x.home].filter(Boolean).join(' · '))}</span>${on.has(x.u)?' <span class="tag bad">already on the tracker</span>':''}</button>`).join(''):'<div class="rcg">Not on the Equipment List. It can still be added; the auto-fill columns will say "Not in list".</div>'}
/* adds a down unit to the Loves tracker (Estes columns only); used by Add a unit and by check-in defects */
async function trkAddUnit(u,cat,dTxt,why){const f=await trkFresh();if(f.rows.some(x=>x.o['Unit #']===u&&!x.o['Date Returned to Service']))throw new Error(u+' is already on the tracker as down');
  const blank=f.rows.find(x=>!x.o['Unit #']&&!x.o['Repair Category']&&!x.o['Reason / Complaint']&&!x.o['Date Down']);if(!blank)throw new Error('no empty row left on the tracker');
  const c=n=>f.h.indexOf(n)+1,cu=c('Unit #'),cc=c('Repair Category'),cr=c('Reason / Complaint'),cd=c('Date Down');if(!cu||!cc||!cd)throw new Error('the tracker columns have moved');
  await trkPut([{range:`'Repair Tracker'!${colL(cu)}${blank.row}`,values:[[u]]},{range:`'Repair Tracker'!${colL(cc)}${blank.row}`,values:[[cat]]},...(cr?[{range:`'Repair Tracker'!${colL(cr)}${blank.row}`,values:[[why]]}]:[]),{range:`'Repair Tracker'!${colL(cd)}${blank.row}`,values:[[dTxt]]}]);
  logAdd([['Loves tracker',u,'Added to tracker','',[cat,dTxt,why].filter(Boolean).join(' · ')]]);
  if(T.trk)T.trk=null,thdTracker().catch(()=>{})}
async function trkAddSave(){const err=document.getElementById('taErr'),v=id=>((document.getElementById(id)||{}).value||'').trim();
  const u=v('taU'),cat=v('taC'),dd=v('taD'),why=v('taR');
  if(!u)return err.textContent='Enter the unit number.';if(!cat)return err.textContent='Pick a repair category.';if(!dd)return err.textContent='Pick the date it went down.';
  const [y,m,d]=dd.split('-').map(Number),dTxt=`${m}/${d}/${y}`;
  try{await trkAddUnit(u,cat,dTxt,why);closeDim();toast('Unit '+u+' added to the tracker')}
  catch(e){if(err)err.textContent='Not added: '+e.message}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-teq],[data-teco],[data-tapick]');if(!b)return;e.stopPropagation();
  if(b.dataset.tapick!==undefined){const i=document.getElementById('taU');if(i){i.value=b.dataset.tapick;trkAddList()}return}
  if(b.dataset.teco!==undefined){T.teq.co=b.dataset.teco;b.parentElement.querySelectorAll('[data-teco]').forEach(x=>x.classList.toggle('on',x===b));return}
  const a=b.dataset.teq;if(a==='edit')trkEditForm(b.dataset.k);else if(a==='save')trkEditSave();else if(a==='add')trkAddForm();else if(a==='addsave')trkAddSave()},true);
document.addEventListener('input',e=>{if(e.target.id==='taU')trkAddList()});

/* while the THD page is open, check for new emails every 3 minutes (the inbox saves them every 15) */
setInterval(()=>{if(!PREVIEW&&typeof view!=='undefined'&&view.tab==='thd'&&!T.busy&&T.pulledAt&&Date.now()-T.pulledAt>170000&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle())){if(typeof IB!=='undefined')IB.meta=null;thdPull(false)}},60000);
