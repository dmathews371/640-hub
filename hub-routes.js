/* names */
const NSUF=new Set(['jr','sr','ii','iii','iv']);
function ntoks(s){s=String(s||'');if(s.includes(',')){const i=s.indexOf(',');s=s.slice(i+1)+' '+s.slice(0,i)}return s.toLowerCase().replace(/[^a-z\s]/g,'').split(/\s+/).filter(t=>t&&!NSUF.has(t))}
/* lev() lives in hub-pages.js (one copy, 12/23) */
function close(a,b){if(a===b)return true;const m=Math.min(a.length,b.length);if(m>=3&&(a.startsWith(b)||b.startsWith(a)))return true;if(m<4)return false;return lev(a,b)<=(m>=7&&a.slice(0,4)===b.slice(0,4)?3:m>=7?2:1)}
/* speed (Dave 12/28): the same two names are compared thousands of times a render; remember the answer (names only, so it never goes stale) */
const NM_C=new Map();function nameMatch(a,b){const k=String(a||'')+'\u0001'+String(b||'');let v=NM_C.get(k);if(v!==undefined)return v;if(NM_C.size>200000)NM_C.clear();v=nameMatch0(a,b);NM_C.set(k,v);return v}
function nameMatch0(a,b){const A=ntoks(a),B=ntoks(b);const [s,l]=A.length<=B.length?[A,B]:[B,A];return s.length>=2&&s.every(t=>l.some(u=>close(t,u)))}
function normKey(k){return String(k||'').toUpperCase().replace(/\s+/g,'').replace(/(TURN)?\d$/,'').replace(/TURN$/,'')}
function byKey(key){const k=normKey(key);if(k.length<6)return null;
  return S.people.find(p=>String(p.login||'').split(/[\s\/]+/).map(normKey).some(l=>l.length>=6&&(l===k||(Math.min(l.length,k.length)>=8&&(l.startsWith(k)||k.startsWith(l))))))||null}
function byName(n){const c=S.people.filter(p=>nameMatch(p.name,n));return c.find(p=>p.status==='Active')||c[0]||null}
function byLine(line){const lt=ntoks(line.replace(/,/g,' '));let best=null,bs=0;
  S.people.forEach(p=>{const pt=ntoks(p.name);if(pt.length<2)return;const last=pt[pt.length-1],first=pt[0];if(!lt.some(u=>close(last,u)))return;
    const full=pt.every(t=>lt.some(u=>close(t,u))),part=lt.some(u=>u.length>=2&&u.slice(0,2)===first.slice(0,2)&&u!==last);if(!full&&!part)return;
    const sc=(full?100:0)+pt.join('').length+(p.status==='Active'?1:0);if(sc>bs){bs=sc;best=p}});return best}
const t12=(h,m)=>`${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`;
function normTime(s){const m=String(s||'').match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP])?/i);if(!m)return '';if(!m[3])return t12(+m[1],+m[2]);let h=+m[1]%12;if(m[3].toUpperCase()==='P')h+=12;return t12(h,+m[2])}

/* files */
function b64bytes(s){const bin=atob(s.replace(/[^A-Za-z0-9+/=]/g,''));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
function qpBytes(s){s=s.replace(/=\r?\n/g,'');const out=[];for(let i=0;i<s.length;i++){if(s[i]==='='&&/^[0-9A-F]{2}$/i.test(s.substr(i+1,2))){out.push(parseInt(s.substr(i+1,2),16));i+=2}else out.push(s.charCodeAt(i)&255)}return new Uint8Array(out)}
function mimeParts(raw,out){
  const cut=raw.search(/\r?\n\r?\n/);const head=(cut<0?raw:raw.slice(0,cut)).replace(/\r?\n[ \t]+/g,' ');let body=cut<0?'':raw.slice(cut).replace(/^\r?\n\r?\n/,'');
  const hv=n=>{const m=head.match(new RegExp('^'+n+':\\s*(.*)$','im'));return m?m[1]:''};
  const ct=hv('Content-Type').toLowerCase(),bm=hv('Content-Type').match(/boundary="?([^";]+)"?/i);
  if(ct.startsWith('multipart')&&bm){body.split('--'+bm[1]).slice(1).forEach(p=>{if(!p.startsWith('--'))mimeParts(p.replace(/^\r?\n/,''),out)});return out}
  const fn=(hv('Content-Disposition').match(/filename\*?="?([^";]+)"?/i)||hv('Content-Type').match(/name="?([^";]+)"?/i)||[])[1]||'';
  const enc=hv('Content-Transfer-Encoding').toLowerCase();
  const bytes=enc==='base64'?b64bytes(body):enc==='quoted-printable'?qpBytes(body):Uint8Array.from(body,c=>c.charCodeAt(0)&255);
  out.push({type:ct.split(';')[0].trim(),name:fn,bytes});return out}
function emlSubject(raw){const m=raw.match(/^Subject:\s*(.*)$/im);return m?m[1].trim():''}
function csvRows(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===','){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(f);f='';if(r.some(x=>x!==''))rows.push(r);r=[]}else f+=c}
  r.push(f);if(r.some(x=>x!==''))rows.push(r);return rows}

async function readRouteFiles(list){
  const csvs=[],imgs=[],names=[];
  for(const f of list){const n=f.name.toLowerCase();
    if(n.endsWith('.eml')){const raw=new TextDecoder('latin1').decode(await f.arrayBuffer());names.push(emlSubject(raw)||f.name);
      mimeParts(raw,[]).forEach(p=>{if(/\.csv$/i.test(p.name))csvs.push(new TextDecoder().decode(p.bytes));else if(p.type.startsWith('image/')&&p.bytes.length>40000)imgs.push(new Blob([p.bytes],{type:p.type}))})}
    else if(n.endsWith('.csv')){csvs.push(await f.text());names.push(f.name)}
    else if(/\.(png|jpe?g)$/.test(n)){imgs.push(f);names.push(f.name)}
    else if(n.endsWith('.msg'))toast('Outlook .msg files can\'t be read. Save the email as .eml, or drop its attachments.')}
  let routes=[],man=null;
  csvs.forEach(t=>{const rows=csvRows(t),h=rows[0]||[];
    if(h.includes('Driver Key')&&h.includes('TruckKey')){const di=h.indexOf('DriverFirstName');
      rows.slice(1).forEach(c=>{if(c.length===h.length+1&&di>=0)c=c.slice(0,di).concat([c[di].trim()+', '+c[di+1].trim()],c.slice(di+2));const d={};h.forEach((k,i)=>d[k]=c[i]||'');
        const sd=d.StartDate||'',dm=sd.match(/(\d{4})-(\d{2})-(\d{2})/);
        routes.push({id:d['Route ID'],name:d.DriverFirstName,truck:d.TruckKey,key:d['Driver Key'],start:normTime(sd.slice(11,16).replace(/^(\d\d):(\d\d)$/,(x,a,b)=>t12(+a,+b))),date:dm?`${+dm[2]}/${+dm[3]}/${dm[1]}`:'',stops:null,relay:'',src:'CSV'})})}
    else if(h.includes('Route ID')&&h.includes('Stop Number')&&h.includes('MS #')){man=man||{};const ix=k=>h.indexOf(k);
      rows.slice(1).forEach(c=>{const id=c[ix('Route ID')],ms=c[ix('MS #')],ok=c[ix('Order Key')];if(!id)return;const m=man[id]=man[id]||{orders:new Set(),relay:''};
        if(ms==='RELAY'){if(!m.relay)m.relay=normTime(c[ix('Earliest Time Window')])}else if(ok)m.orders.add(ok)})}});
  if(imgs.length&&!routes.length&&!(R.routes.some(r=>r.src==='CSV')))routes=await ocrRoutes(imgs);
  if(!routes.length){toast('No routes found in those files.');return}
  if(man)routes.forEach(r=>{const m=man[r.id];if(m){if(r.stops==null)r.stops=m.orders.size;if(!r.relay)r.relay=m.relay}});
  // one entry per route id; CSV beats screenshots
  const seen={};routes.forEach(r=>{if(r.src!=='CSV'){seen[r.id+'|'+r.name]=r;return}const o=seen[r.id];if(!o||(o.src!=='CSV'&&r.src==='CSV'))seen[r.id]={...(o||{}),...r,stops:r.stops??(o&&o.stops),relay:r.relay||(o&&o.relay)||''};else if(o){if(o.stops==null)o.stops=r.stops;if(!o.relay)o.relay=r.relay}});
  const fresh=Object.values(seen),cnt={};fresh.forEach(r=>{if(r.date)cnt[r.date]=(cnt[r.date]||0)+1});const date=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||'';fresh.forEach(r=>r.date=date);
  if(R.date&&date===R.date){const keep=R.routes.filter(r=>!seen[r.id]&&!(r.src!=='CSV'&&fresh.some(f=>f.src==='CSV')));R.routes=keep.concat(fresh);R.files=[...new Set(R.files.concat(names))]}
  else{R.routes=fresh;R.files=names}
  R.date=date;saveRoutesLocal();
}

/* screenshots (RP route detail pictures) */
function loadOCR(){return window.Tesseract?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>no(new Error('Could not load the picture reader'));document.head.appendChild(s)})}
function ocrDate(m,d){const n=new Date();let y=n.getFullYear();if(m===1&&n.getMonth()===11)y++;return `${m}/${d}/${y}`}
async function ocrRoutes(imgs){
  await loadOCR();const w=await Tesseract.createWorker('eng');await w.setParameters({tessedit_pageseg_mode:'6'});const out=[];
  for(let i=0;i<imgs.length;i++){R.busy=`Reading screenshot ${i+1} of ${imgs.length}…`;render();
    const bmp=await createImageBitmap(imgs[i]),c=document.createElement('canvas'),k=2.5;c.width=bmp.width*k;c.height=bmp.height*k;
    const x=c.getContext('2d');x.filter='grayscale(1)';x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,c.width,c.height);
    const {data}=await w.recognize(c);let cur=null;
    data.text.split('\n').forEach(line=>{const id=(line.match(/\b(27\d{6})\b/)||[])[1];
      if(id&&/\d{1,2}\/\d{1,2}\/\d{4}/.test(line)){const p=byLine(line),times=[...line.matchAll(/(\d{1,2}):(\d{2})\s*([AP])/gi)],dm=line.match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/),tm=(line.match(/FLAT[ _]?\d+[ _]?ESTES[ _]?([A-Z0-9_]+(?:[ _][A-Z0-9]+)?)/i)||[])[1]||'';
        const lt=times[times.length-1],nm=(line.match(/([A-Z][A-Za-z'\-]+(?: [A-Z][A-Za-z'\-]+)?, [A-Z][A-Za-z'\-]+)/)||[])[1]||'';
        cur={id,name:p?p.name:nm,pid:p?p.row:0,truck:/RELAY/i.test(line)?'RELAY':'',key:'',start:lt?normTime(lt[0]):'',date:dm?ocrDate(+dm[1],+dm[2]):'',stops:0,relay:'',src:'Screenshot'};out.push(cur)}
      else if(cur&&/Outside Delivery|Delivery/i.test(line)&&!/FDC 5824/.test(line))cur.stops++;
      else if(cur&&/\bRELAY\b/.test(line)&&!cur.relay){const ts=[...line.matchAll(/(\d{1,2}):(\d{2})\s*([AP])/gi)];if(ts.length>=3){const l=ts[ts.length-3];const mm=mins(normTime(l[0]))-15;cur.relay=t12(Math.floor(mm/60),mm%60)}}})}
  await w.terminate();R.busy='';
  // a screenshot can cut a route block; keep the highest stop count per route
  const m={};out.forEach(r=>{const k=r.id+'|'+r.name;if(!m[k]||r.stops>m[k].stops)m[k]=r});return Object.values(m)}

/* resource sheet (weekly file, link kept in Lists!X2) */

async function loadRes(){
  R.resState='loading';let id;
  {const db=await resFromDb(R.date);if(db){R.res=db;R.resState='ok';R.resMsg='';return}}
  try{id=await pickResourceFile()}catch(e){R.res=null;R.resState='err';R.resMsg=e.message;return}
  if(!id){R.res=null;return}
  try{R.res=await fetchRes(id);R.resState='ok';R.resMsg=''}catch(e){R.res=null;R.resState='err';R.resMsg=e.message}
}
/* next week's sheet, for the to-do (so problems get worked before the week starts) */
async function loadResNext(){const t=new Date(),rd=pd(R.date),base=rd&&rd>t?rd:t,d=new Date(base);d.setHours(12);do{d.setDate(d.getDate()+1)}while(d.getDay()!==1);let id;
  {const db=await resFromDb(fd(d));if(db){R.resNext=db;R.resNextMsg='';return}}
  try{id=await pickResourceFile(fd(d),true)}catch(e){R.resNext=null;R.resNextMsg=e.message;return}
  if(!id){R.resNext=null;R.resNextMsg='No resource sheet for the week of '+fd(d)+' in the folder yet.';return}
  try{R.resNext=await fetchRes(id);R.resNextMsg='';if(R.res&&R.resNext.title===R.res.title){R.resNext=null;R.resNextMsg='Next week\'s sheet isn\'t in the folder yet.'}}catch(e){R.resNext=null;R.resNextMsg=e.message}}
async function fetchRes(id){
const meta=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=properties.title,sheets.properties.title`).then(r=>{if(!r.ok)throw new Error(r.status===403||r.status===404?'Your Google account can\'t open that resource sheet. Ask its owner to share it with you.':r.status===401?'Sign-in expired. Click Sign in, then try again.':'Resource sheet error '+r.status);return r.json()});
    const title=meta.properties.title,tabs=meta.sheets.map(s=>s.properties.title).filter(t=>/^640 /.test(t));
    const q=tabs.map(t=>'ranges='+encodeURIComponent(`'${t}'!A1:N200`)).join('&');
    const vr=(await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet?${q}`).then(r=>r.json())).valueRanges||[];
    const T={};tabs.forEach((t,i)=>T[t]=(vr[i]&&vr[i].values)||[]);return resParse(title,T)}
/* one resource sheet (640 tabs, values as shown) -> {title,map,dates,plan}. Used for the Drive copy and the copy the inbox script saves in the database (Dave 12/26) */
function resParse(title,T){const map={},plan={};let dates=[];const tabs=Object.keys(T).filter(t=>/^640 /.test(t));
    tabs.forEach(tab=>{const rows=T[tab]||[];const hi=rows.findIndex(r=>String(r[0]).trim()==='Driver Name');if(hi<0)return;const ds=rows[hi].slice(4,10);dates=ds;
      rows.slice(0,hi).forEach(r=>{const t=normTime(r[3]);if(!t)return;ds.forEach((d,j)=>{const k=fd(pd(d)),n=parseInt(r[4+j],10);if(!k||isNaN(n))return;const g=tabGroup(tab);((plan[k]=plan[k]||{})[g]=plan[k][g]||{})[t]=n})});
      /* a driver row: "Last, First" — or a typo like "Last. First" / "Last First" with a carrier filled in (section labels have none) */
      rows.slice(hi+1).forEach(r=>{let nm=String(r[0]||'').trim();if(!nm)return;
        if(!nm.includes(',')){if(!String(r[1]||'').trim()||nm.split(/\s+/).length<2)return;nm=nm.includes('.')?nm.replace(/\.\s*/,', '):nm}
        ds.forEach((d,j)=>{const k=fd(pd(d));if(!k)return;(map[k]=map[k]||[]).push({name:nm,tab:tab,val:String(r[4+j]||'').trim(),note:r[12]||'',truck:String(r[3]||'').trim()})})})});
  return {title,map,dates,plan}}
/* the copy the inbox script saves each morning and when the sheet changes: every manager gets the plan without Drive access */
async function resFromDb(when){if(PREVIEW||typeof DBC==='undefined')return null;const d=fd(pd(when)||new Date());
  try{const {data,error}=await DBC.from('resource_sheets').select('title,week_from,week_to,tabs,fetched_at').lte('week_from',isoOf(d)).gte('week_to',isoOf(d)).order('fetched_at',{ascending:false}).limit(1);
    if(error||!data||!data.length)return null;const r=resParse(data[0].title,data[0].tabs||{});r.saved=data[0].fetched_at;return r}catch(e){return null}}
/* listed on more than one resource sheet tab (FDC, DFS, ProHub) the same day: '' or 'On both resource sheets: FDC 5:30 AM · DFS Off' */
function resBoth(name,date){const day=R.res&&R.res.map[date];if(!day)return '';const hit=day.filter(x=>nameMatch(x.name,name)),g={};hit.forEach(x=>{const k=tabGroup(x.tab);if(!g[k])g[k]=normTime(x.val)||x.val||'blank'});
  const ks=Object.keys(g);return ks.length>1?'On both resource sheets: '+ks.map(k=>k+' '+g[k]).join(' · '):''}
function resFor(p,name,date){const day=R.res&&R.res.map[date];if(!day)return null;return day.find(x=>p?nameMatch(x.name,p.name):nameMatch(x.name,name))||'none'}

/* checks */
const isRelay=r=>/RELAY/i.test(r.truck);
const isShut=p=>p&&(/Shuttle/i.test(p.position||'')||isNight(p));
/* routeCheck is used many times per draw; keep one result per draw (render() bumps RT_GEN) */
let RT_GEN=0,RT_MEMO=null,RT_MK='';
function routeCheck(){const mk=RT_GEN+'|'+R.date+'|'+R.routes.length+'|'+(S.att?S.att.length:0)+'|'+(S.people?S.people.length:0)+'|'+!!R.res;if(RT_MEMO&&RT_MK===mk)return RT_MEMO;RT_MK=mk;return RT_MEMO=routeCheck0()}
function routeCheck0(){
  const d=pd(R.date),byP={};
  R.routes.forEach(r=>{const p=(r.pid&&S.people.find(x=>x.row===r.pid))||byKey(r.key)||byName(r.name)||null;const k=p?'p'+p.row:'n'+r.name;(byP[k]=byP[k]||{p,name:p?p.name:r.name,routes:[]}).routes.push(r)});
  const drivers=Object.values(byP).map(x=>{x.routes.sort((a,b)=>a.truck.localeCompare(b.truck));const r0=x.routes[0],p=x.p,flags=[];
    x.relay=x.routes.some(isRelay);x.start=r0.start;x.when=x.relay?(x.routes.map(r=>r.relay).filter(Boolean).join(' / ')||(x.routes.length>1?'Turn 1 / Turn 2':'Relay')):r0.start;
    if(!p){const st=typeof ST!=='undefined'&&(ST.staff||[]).find(s=>nameMatch(s.name,x.name));flags.push(st?['warn',`Manager covering (${st.name})`]:['bad','Not on People'])}
    else{
      if(p.status!=='Active')flags.push(['bad',`${p.status} on People${p.term?' ('+p.term+')':''}`]);
      if(/Trainee/i.test(p.position))flags.push(['warn','Trainee routed']);
      if((isDrug(p)&&isCont(p))||(typeof afDrugPending==='function'&&afDrugPending(p)))flags.push(['bad','Drug test pending: can\'t drive']);
      if(!x.relay&&p.start&&mins(p.start)!==mins(r0.start))flags.push(['warn',`People says ${p.start}`]);
      const a=S.att.find(y=>y.date===R.date&&y.name===p.name),cd=a&&a.code&&S.lists.codes[a.code];
      /* out today, but someone's note says they covered this route or this driver (route not reassigned in RP) */
      const rb=a&&a.code&&cd&&!cd.worked&&typeof covRunBy==='function'?covRunBy(p.name,R.date):'';   /* two-tap answer first (test 155) */
      const cov=rb?{name:rb}:a&&a.code&&cd&&!cd.worked?S.att.find(y=>y.date===R.date&&y!==a&&y.note&&!(typeof covHas==='function'&&covHas(y))&&(x.routes.some(r=>{const k=shortRoute(r.truck).replace(/^(Relay|FDC)\s*/,'').replace(/T[12]$/,'');return k.length>=3&&y.note.toUpperCase().includes(k.toUpperCase())})||y.note.toLowerCase().includes(p.name.toLowerCase()))):null;
      if(cov)flags.push(['warn',`Attendance: ${a.code} · covered by ${cov.name}`]);
      else if(a&&a.code&&cd&&!cd.worked&&a.code!=='Routed')flags.push(['bad',`Attendance: ${a.code}`]);
      else if(d&&(offByRule(p,d)||offByPerson(p,d))&&!(a&&a.code))flags.push(['warn','Normally off that day']);
      x.att=a&&a.code||''}
    if(R.res){const rs=resFor(p,x.name,R.date);
      {const b=resBoth(p?p.name:x.name,R.date);if(b)flags.push(['warn',b])}
      if(rs==='none')flags.push(['warn','Not on resource sheet']);
      else if(rs){const rt=normTime(rs.val);x.res=rt||rs.val;/* an Extra who got a route is fine: that's what extras are for */
        if(!rt&&!/^extra$/i.test(String(rs.val).trim()))flags.push([/Term|Call|Off|SDO|Sick|Injur/i.test(rs.val)?'bad':'warn',`Resource sheet: ${rs.val||'blank'}`]);
        else if(!x.relay&&mins(rt)!==mins(r0.start))flags.push(['warn',`Resource sheet says ${rt}`])}}
    x.routes.forEach(r=>{if(r.stops===0&&r.src==='CSV')flags.push(['warn',`${shortRoute(r.truck)} has no stops`])});
    x.flags=flags;return x});
  // groups that showed up in the routes
  const groups=new Set(R.routes.map(r=>/FDC|RELAY/i.test(r.truck)?'FDC':(drivers.find(x=>x.routes.includes(r))||{}).p?.group).filter(Boolean)),routed=new Set(drivers.map(x=>x.p&&x.p.row));
  const notRouted=S.people.filter(p=>p.status==='Active'&&groups.has(p.group)&&!routed.has(p.row)&&!isShut(p)&&!/ADL|Clerk|ProHub/i.test(p.position)).map(p=>{
    const a=S.att.find(y=>y.date===R.date&&y.name===p.name),rs=R.res?resFor(p,p.name,R.date):null,rv=rs&&rs!=='none'?rs.val:'';
    /* coded Routed in Attendance but not on this route file: running for the other side (FDC <-> DFS), covering someone */
    const cross=!!(a&&a.code==='Routed'),both=R.res?resBoth(p.name,R.date):'';
    const expected=!cross&&(rs&&rs!=='none'?!!normTime(rv):false);
    return {p,att:a&&a.code||'',note:(a&&typeof covOf==='function'&&covOf(a)&&!covOf(a).u?covLine(a)+(a.note?' · '+a.note:''):a&&a.note||''),cross,both,res:rs==='none'?'Not listed':rv,expected}}).sort((a,b)=>b.expected-a.expected||mins(a.p.start)-mins(b.p.start)||a.p.name.localeCompare(b.p.name));
  return {drivers,notRouted,groups}}
function shortRoute(t){return String(t||'').replace(/^FLAT_\d+_ESTES_/,'').replace(/^RELAY_/,'Relay ').replace(/^DALFDC/,'FDC ')}

const tabGroup=t=>/PRO/i.test(t)?'ProHub':/DFS/i.test(t)?'DFS':'FDC';
function rDate(){return R.date||todayStr()}
function routeDays(){const d=new Set(Object.keys(R.hist));if(R.date&&!R.pin)d.add(R.date);return [...d].sort((a,b)=>dnum(b)-dnum(a))}
function showRouteDay(d){const days=routeDays();if(!d||!days.length)return;const newest=days[0];
  if(!R.pin&&R.date)R.cur={routes:R.routes,date:R.date,files:R.files,at:R.at,by:R.by};
  if(d===newest&&R.cur&&R.cur.date===d){Object.assign(R,R.cur);R.pin=''}
  else{const h=R.hist[d];if(!h)return;R.routes=h.routes;R.date=h.date;R.files=h.files||[];R.at=h.at||0;R.by=h.by||'';R.pin=d===newest?'':d}
  R.res=null;R.resState='';render()}
function dayBar(){const days=routeDays();if(!days.length)return '';const i=days.indexOf(R.date),lbl=d=>{const x=pd(d);return x?x.toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'}):d};
  return `<div class="bar"><span class="sub" style="margin:0">Routes for</span><button class="btn ghost sm" data-rday="${esc(days[i+1]||'')}" ${i<0||i>=days.length-1?'disabled':''} aria-label="Earlier day">‹</button>
  <select class="in" id="rDay" style="width:auto">${days.map(d=>`<option value="${esc(d)}" ${d===R.date?'selected':''}>${esc(lbl(d))}${d===days[0]?' (latest)':''}</option>`).join('')}</select>
  <button class="btn ghost sm" data-rday="${esc(i>0?days[i-1]:'')}" ${i<=0?'disabled':''} aria-label="Later day">›</button>
  ${R.pin?`<span class="tag warn">Looking back at ${esc(lbl(R.date))}</span><button class="btn ghost sm" data-rday="${esc(days[0])}">Back to latest</button>`:''}
  <span class="sub" style="margin:0 0 0 auto">Every night is kept, starting 12/14.</span></div>`}
function routeChips(){const act=S.people.filter(p=>(p.status==='Active'||p.status==='On leave')&&fvOk(p)&&fpOk(p)) /* audit 12/31: same count as Home and Attendance (on leave included) */,c=g=>act.filter(p=>p.group===g).length;
  return `<div class="bar">${groupsAll().map(g=>`<button class="chip ${view.rg===g?'on':''}" data-rg="${g}">${g}<span class="n">${c(g)}</span></button>`).join('')}
    <span class="sub" style="margin:0 0 0 6px">${view.rg==='FDC'?'Tonight\'s routes checked against People, attendance and the resource sheet.':'What the resource sheet has for '+esc(view.rg)+' on '+esc(rDate())+', checked against People and attendance.'}</span></div>`}
function rPosRow(list){const g=view.rg;if(!POSORDER[g])return '';const c={};list.forEach(p=>{if(!p)return;const k=posKey(p)||'No position';c[k]=(c[k]||0)+1});
  const keys=[...POSORDER[g].filter(k=>c[k]||g==='ProHub'||k.startsWith('ADL')),...Object.keys(c).filter(k=>!POSORDER[g].includes(k)).sort()];
  if(keys.length<2&&!view.rpos)return '';
  return `<div class="pips" role="group" aria-label="Positions"><span class="pl">Positions</span>
    ${keys.map(k=>`<button class="pip ${!view.rpos||view.rpos===k?'on':''}" data-rpos="${esc(k)}" aria-pressed="${view.rpos===k}"><i></i>${esc(POSLABEL[k]||k)}<span class="n">${c[k]||0}</span></button>`).join('')}
    ${view.rpos?`<button class="pipall" data-rpos="*">All positions</button>`:''}</div>`}
const posOk=p=>(!view.rpos||(p&&posKey(p)===view.rpos))&&(p?(fvOk(p)&&fpOk(p)):(!view.fv.length&&!view.fp.length));
function resView(g){
  const date=rDate(),day=(R.res&&R.res.map[date]||[]).filter(x=>tabGroup(x.tab)===g);
  if(!R.res)return `<div class="card empty" style="padding:30px">${R.resState==='loading'?'Loading the resource sheet…':R.resState==='needDrive'?'Allow folder access above so the hub can find this week\'s resource sheet.':R.resState==='err'?esc(R.resMsg):'No resource sheet loaded.'}</div>`;
  const people=S.people.filter(p=>p.status==='Active'&&p.group===g),used=new Set(),rows=[];
  people.forEach(p=>{const rs=day.find(x=>nameMatch(x.name,p.name));if(rs)used.add(rs);
    /* night shifts (shuttle) are coded on the night before: same day the Attendance page and paste use (Dave 12/28) */
    const ad=isNight(p)&&typeof nightDay==='function'?nightDay(date):date,a=S.att.find(y=>y.date===ad&&y.name===p.name),val=rs?rs.val:'',rt=normTime(val),flags=[];
    {const b=resBoth(p.name,date);if(b)flags.push(['warn',b])}
    if(!rs)flags.push(['warn','Not on resource sheet']);
    else if(/Term/i.test(val))flags.push(['bad','Terminated on resource sheet, Active on People']);
    else if(rt&&p.start&&mins(rt)!==mins(p.start))flags.push(['warn',`People says ${p.start}`]);
    /* audit 12/31: same rules as Home. Available with Extra or @FDC is normal (spares, helpers at the FDC); only a code that ran needs a look */
    if(a&&rs&&!rt&&a.code&&/^(Routed|Late|Other - Pay)$/.test(a.code)&&!rcNotRoutedTag(p.name))flags.push(['warn',`${a.code} in Attendance, ${val||'blank'} on resource sheet`]);
    if(a&&a.code&&rt&&codesOf('out','away','gone').includes(a.code))flags.push(['bad',`Attendance: ${a.code}`]);
    else if(a&&a.code&&rt&&!/^(Routed|Late|Other - Pay)$/.test(a.code)&&!String(a.note||'').trim())flags.push(['warn',`On the resource sheet at ${rt} but coded ${a.code}. Add a note saying why they didn't run`]);
    rows.push({p,name:p.name,res:rs?(normTime(val)||val||'blank'):'Not listed',note:rs?rs.note:'',rt,att:a&&a.code||'',flags})});
  day.filter(x=>!used.has(x)&&!resIsStaff(x)).forEach(x=>{const p=byName(x.name),fl=[];
    /* audit 12/31: someone from another group (covering here) shows their real attendance code, so "not coded yet" stays right */
    const ad=p&&isNight(p)&&typeof nightDay==='function'?nightDay(date):date,a=p?S.att.find(y=>y.date===ad&&y.name===p.name):null,ac=a&&a.code||'';
    if(!p)fl.push(['bad','Not on People']);else if(p.status!=='Active')fl.push([normTime(x.val)?'bad':'warn',`${p.status} on People`]);else if(!(normTime(x.val)&&/^(Routed|Late|Other - Pay)$/.test(ac)))fl.push(['warn',`${p.group} on People`]);{const b=resBoth(x.name,date);if(b)fl.push(['warn',b])}
    rows.push({p,name:x.name,res:normTime(x.val)||x.val||'blank',note:x.note||(p&&p.status==='Active'&&p.group!==g?`From ${p.group}`:''),rt:normTime(x.val),att:ac,flags:fl})});
  const shown=rows.filter(x=>posOk(x.p));
  const working=shown.filter(x=>x.rt),off=shown.filter(x=>!x.rt);
  const nBad=shown.filter(x=>x.flags.some(f=>f[0]==='bad')).length,nWarn=shown.filter(x=>x.flags.length&&!x.flags.some(f=>f[0]==='bad')).length;
  const tr=x=>`<tr class="${x.flags.some(f=>f[0]==='bad')?'rbad':x.flags.length?'rwarn':''}"><td><b>${x.p?`<span class="lnk" data-look="${esc(x.p.name)}">${esc(x.name)}</span>`:esc(x.name)}</b></td>
    <td>${esc(x.p?(POSLABEL[posKey(x.p)]||posKey(x.p)):'')}</td><td>${esc(x.p?x.p.start:'')}</td><td><b>${esc(x.res)}</b>${x.note?`<div class="sub" style="margin:0">${esc(x.note)}</div>`:''}</td>
    <td>${x.att?`<span class="tag ${CODECLS[x.att]||''}">${esc(x.att)}</span>`:'<span class="sub" style="margin:0">—</span>'}</td>
    <td>${x.flags.map(f=>`<span class="tag ${f[0]}">${esc(f[1])}</span>`).join(' ')||'<span class="tag ok">OK</span>'}</td></tr>`;
  const table=(list,title)=>`<h2 class="slot">${esc(title)} <span>${list.length}</span></h2><div class="card scroll"><table class="t rt"><thead><tr><th>Name</th><th>Position</th><th>People start</th><th>Resource sheet</th><th>Attendance</th><th>Check</th></tr></thead><tbody>
    ${list.sort((a,b)=>(b.flags.length>0)-(a.flags.length>0)||(a.rt?mins(a.rt):9999)-(b.rt?mins(b.rt):9999)||a.name.localeCompare(b.name)).map(tr).join('')||'<tr><td colspan="6" class="empty">Nobody.</td></tr>'}</tbody></table></div>`;
  return rPosRow(rows.map(x=>x.p))+`<div class="summary">
    <div class="stat"><div class="k">Resource sheet for</div><div class="v" style="font-size:20px">${esc((pd(date)||new Date()).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'}))}</div></div>
    ${(()=>{/* Dave 12/28: working is people; routed is routes really run (coded on a route, and on Routing if today's file is in) */
      let NF=new Set();if(date===todayStr()&&typeof hmRc==='function'&&typeof hmToday==='function'){try{NF=new Set(((hmRc(hmToday())||{}).list||[]).filter(x=>x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='nf').map(x=>x.b))}catch(e){}}
      /* routes run on this side = worked, counted where they ran (shared rule, hub-runas.js), not a trainee, not flagged off Routing */
      const own=ranIn(g,date,NF).length;
      const rt=own,pl=resPlan(g,date)??working.length,  /* same plan as the attendance paste (hub-runas.js) */
      coded=working.filter(x=>x.att).length,sh=pl-rt;
      return `<div class="stat" style="border-top-color:${sh>0&&coded===working.length?'var(--red)':'var(--line)'}"><div class="k">Routed</div><div class="v">${rt} <span style="font-size:16px;color:var(--mute)">of ${pl}</span></div>${coded<working.length?`<div class="sub" style="margin:0">${working.length-coded} not coded yet</div>`:sh>0?`<div class="sub" style="margin:0;color:var(--red)">${sh} short</div>`:sh<0?`<div class="sub" style="margin:0;color:#9A4A00">${-sh} over</div>`:'<div class="sub" style="margin:0">On plan</div>'}</div>`})()}
    <div class="stat"><div class="k">Working</div><div class="v">${working.length}</div><div class="sub" style="margin:0">on the resource sheet</div></div>
    <div class="stat"><div class="k">Off or out</div><div class="v">${off.length}</div></div>
    <div class="stat" style="border-top-color:var(--red)"><div class="k">Problems</div><div class="v">${nBad}</div></div>
    <div class="stat"><div class="k">To look at</div><div class="v">${nWarn}</div></div></div>
    ${table(working,'Working (start time on the resource sheet)')}${table(off,'Off, out or not listed')}`}

function rRoutes(){
  const head=`<h1>Routing</h1><p class="sub">Drop tonight's dispatch emails (the FDC CSV, Lane Assignments, or the route screenshots). It checks who's routed against People, attendance and the resource sheet.</p>`;
  const drop=`<label class="drop" id="rDrop"><input type="file" id="rFile" multiple accept=".eml,.csv,.png,.jpg,.jpeg" hidden>
    <b>${R.busy?esc(R.busy):'Drop emails here, or click to choose'}</b><span>.eml files saved from Outlook, the CSV attachments, or screenshots. Add more files for the same day and they're combined.</span></label>`;
  const link=`<div class="bar"><span class="sub" style="margin:0">Resource sheet:</span>${R.res?`<b>${esc(R.res.title)}</b><span class="sub" style="margin:0">picked from the Market Resources folder for ${esc(rDate())}</span>`:R.resState==='needDrive'?`<span class="sub" style="margin:0">The hub needs permission to see the file names in the Market Resources folder. One time only.</span><span class="spacer"></span><button class="btn red" data-act="driveGrant">Allow folder access</button>`:R.resState==='err'?`<span class="tag bad">${esc(R.resMsg)}</span>`:R.routes.length?'<span class="sub" style="margin:0">looking in the folder…</span>':'<span class="sub" style="margin:0">picked automatically once routes are loaded</span>'}</div>`;
  const gm=`<div class="bar"><span class="sub" style="margin:0">Dispatch emails:</span>${mailOn()?`<span class="sub" style="margin:0">pulled ${ibDb()?'from the hub database':gmailOn()?'from Gmail':'from the hub inbox'} automatically${gmLast?' · checked '+new Date(gmLast).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):''}</span><span class="spacer"></span><button class="btn ghost sm" data-act="gmailPull">Check for new emails</button>`:`<span class="sub" style="margin:0">${R.gmState==='need'?'Gmail permission is needed again.':'Have the hub pull them from Gmail instead of dropping files. Only needed on the account that gets the emails.'}</span><span class="spacer"></span><button class="btn ghost sm" data-act="gmailGrant">Connect Gmail</button>`}${R.by?`<span class="sub" style="margin:0 0 0 10px">· loaded by ${esc(whoName(R.by))}</span>`:''}</div>`;
  if(mailOn()&&!PREVIEW&&!R.pin&&!gmPulling&&Date.now()-gmLast>15*60000){gmLast=Date.now();setTimeout(()=>pullGmail(false),0)}
  if(!PREVIEW&&!R.res&&!R.resState){loadRes().then(render)}
  const trc=trRoutesCard();
  const chips=routeChips();
  if(view.rg!=='FDC')return head+chips+link+resView(view.rg)+gm+trc+drop;
  if(!R.routes.length)return head+chips+dayBar()+link+'<div class="card empty" style="padding:18px;margin-bottom:12px">No routes loaded yet for tonight. Below is what the resource sheet has for FDC today.</div>'+resView('FDC')+gm+trc+drop;
  const ck=routeCheck(),groups=ck.groups,allDrivers=ck.drivers,drivers=allDrivers.filter(x=>posOk(x.p)),notRouted=ck.notRouted.filter(x=>posOk(x.p)),dt=pd(R.date);
  const slot=x=>x.relay?'Relays':x.start||'No time',order=['4:00 AM','4:30 AM','5:00 AM','5:30 AM','6:00 AM'];
  const slots={};drivers.forEach(x=>(slots[slot(x)]=slots[slot(x)]||[]).push(x));
  const keys=Object.keys(slots).sort((a,b)=>(a==='Relays')-(b==='Relays')||mins(a)-mins(b));
  const isBad=x=>x.flags.some(f=>f[0]==='bad')||rcCheck(x).includes('tag bad'),nBad=drivers.filter(isBad).length,nWarn=drivers.filter(x=>x.flags.length&&!isBad(x)).length,nExp=notRouted.filter(x=>x.expected).length;
  const row=x=>`<tr class="${x.flags.some(f=>f[0]==='bad')||rcCheck(x).includes('tag bad')?'rbad':x.flags.length?'rwarn':''}"><td><b>${x.p?`<span class="lnk" data-look="${esc(x.p.name)}">${esc(x.name)}</span>`:esc(x.name)}</b><div class="sub" style="margin:0">${esc(x.p?[x.p.group,x.p.position].join(' · '):'')}</div></td>
    <td>${x.routes.map(r=>`<div>${esc(r.src==='CSV'?shortRoute(r.truck)||r.id:(isRelay(r)?'Relay':'Route'))}${r.src==='CSV'&&r.stops!=null?` <span class="sub" style="margin:0">· ${r.stops} stop${r.stops===1?'':'s'}</span>`:''}${trOn(R.date,r.id)}</div>`).join('')}</td>
    <td>${esc(x.when)}</td><td>${x.att?`<span class="tag ${CODECLS[x.att]||''}">${esc(x.att)}</span>`:'<span class="sub" style="margin:0">—</span>'}</td>
    <td>${R.res?esc(x.res||'—'):'<span class="sub" style="margin:0">—</span>'}</td>
    <td>${x.flags.map(f=>`<span class="tag ${f[0]}">${esc(f[1])}</span>`).join(' ')||'<span class="tag ok">OK</span>'}${rcCheck(x)}</td>
    <td style="white-space:nowrap">${x.routes.filter(r=>r.id).map(r=>`<div><button class="btn ghost sm" data-rc="${esc(r.id)}">Change${x.routes.length>1?' '+esc(shortRoute(r.truck)):''}</button></div>`).join('')}</td></tr>`;
  return head+chips+dayBar()+gm+trc+drop+link+rPosRow(allDrivers.map(x=>x.p).concat(ck.notRouted.map(x=>x.p)))+`
  <div class="summary">
    <div class="stat"><div class="k">Routes for</div><div class="v" style="font-size:20px">${esc(dt?dt.toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'}):R.date)}</div></div>
    <div class="stat"><div class="k">Drivers / routes</div><div class="v">${drivers.length} / ${R.routes.length}</div></div>
    ${keys.map(k=>`<div class="stat"><div class="k">${esc(k)}</div><div class="v">${slots[k].length}</div></div>`).join('')}
    <div class="stat" style="border-top-color:var(--red)"><div class="k">Problems</div><div class="v">${nBad}</div></div>
    <div class="stat"><div class="k">To look at</div><div class="v">${nWarn}</div></div></div>
  <p class="sub">From: ${esc(R.files.join(' · '))}</p>
  ${keys.map(k=>`<h2 class="slot">${esc(k==='Relays'?'Relays (relay stop time)':k)} <span>${slots[k].length} driver${slots[k].length===1?'':'s'}</span></h2>
  <div class="card scroll"><table class="t rt"><thead><tr><th>Driver</th><th>Route</th><th>Time</th><th>Attendance</th><th>Resource sheet</th><th>Check</th><th></th></tr></thead><tbody>
  ${slots[k].sort((a,b)=>(b.flags.length>0)-(a.flags.length>0)||a.name.localeCompare(b.name)).map(row).join('')}</tbody></table></div>`).join('')}
  <h2 class="slot">Not routed <span>${notRouted.length}${R.res?` · ${nExp} expected on the resource sheet`:''}</span></h2>
  <p class="sub">Active ${esc([...groups].join(' / '))} people with no route. Shuttles, ADL and ProHub are left out.</p>
  <div class="card scroll"><table class="t rt"><thead><tr><th>Name</th><th>Position</th><th>People start</th><th>Attendance</th><th>Resource sheet</th><th>Check</th></tr></thead><tbody>
  ${notRouted.map(x=>`<tr class="${rcDouble(x.p.name)?'rbad':rcNotRoutedTag(x.p.name)?'':x.expected?'rbad':''}"><td><b><span class="lnk" data-look="${esc(x.p.name)}">${esc(x.p.name)}</span></b></td><td>${esc(x.p.position)}</td><td>${esc(x.p.start)}</td>
    <td>${x.att?`<span class="tag ${CODECLS[x.att]||''}">${esc(x.att)}</span>`:'—'}</td><td>${esc(x.res||'—')}</td>
    <td>${rcNotRoutedTag(x.p.name)||(x.cross?`<span class="tag ok">Routed on the other side</span>${x.note?` <span class="sub" style="margin:0">${esc(x.note)}</span>`:''}`:x.expected?'<span class="tag bad">On the resource sheet but not routed</span>':/^(Routed|Late|Other - Pay)$/.test(x.att||'')&&/\bextra\b/i.test(String((S.att.find(y=>y.name===x.p.name&&y.date===R.date)||{}).note||''))?'<span class="tag off">Extra today</span>':/^(Routed|Late|Other - Pay)$/.test(x.att||'')?`<span class="tag warn">Coded ${esc(x.att)} but no route. Where did they run?</span>`:x.att?'<span class="tag off">Accounted for</span>':'<span class="tag off">Not routed</span>')}${x.both?` <span class="tag warn">${esc(x.both)}</span>`:''}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Everyone is routed.</td></tr>'}</tbody></table></div>`;
}
async function takeRouteFiles(files){if(!files||!files.length)return;R.busy='Reading files…';render();
  try{await readRouteFiles([...files]);if(!PREVIEW){await shareRoutes();R.res=null;R.resState='';await loadRes()}}catch(e){toast('Could not read: '+e.message)}R.busy='';render()}
document.addEventListener('dragover',e=>{if(e.target.closest&&e.target.closest('#rDrop')){e.preventDefault();e.target.closest('#rDrop').classList.add('over')}});
document.addEventListener('dragleave',e=>{const d=e.target.closest&&e.target.closest('#rDrop');if(d)d.classList.remove('over')});
document.addEventListener('drop',e=>{if(e.target.closest&&e.target.closest('#rDrop')){e.preventDefault();takeRouteFiles(e.dataTransfer.files)}});
document.addEventListener('change',e=>{if(e.target.id==='rFile')takeRouteFiles(e.target.files)});

