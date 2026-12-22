/* The whole "640 Hub inbox" Apps Script project (Code.gs) = tools/hub-inbox.gs + tools/hub-scorecard.gs. Built from the sources; paste this into the project. The database token is NOT in here (Script Properties: dbToken). */
/* 640 Hub inbox — fetches dispatch, THD and plan emails from Gmail so the hub works without Dave logged in.
   Runs as Dave every 5 minutes (tick). Fetches every 15 minutes, or right away when Dave or Erik press "Run now" in the hub.
   Keeps only the data parts of each email (CSV, Excel, the email text). Screenshots are skipped.
   Saves them in the "640 – Hub inbox (data only)" spreadsheet, readable by everyone who can open the hub sheet.
   Rows older than 30 days are removed (Gmail still has the originals). Does not send email. Does not change Gmail except adding a label. */
const HUB_ID='1xWDyhwS83kFK9-S_8HWtD_9TRCQEa28SpdE5Q1M6dNA';
const LABEL='640 hub fetched';
const KEEP_DAYS=30, EVERY_MIN=15, CHUNK=45000;
const QUERY='newer_than:3d (subject:"640 ROUTES" OR subject:"640 THD" OR subject:"640 DVIR Compliance Report")';

function setup(){ // run once by hand: makes the inbox sheet and the 5-minute timer
  ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='tick')ScriptApp.deleteTrigger(t)});
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
  inboxBook_();shareSync_();fetchNow();
}
function tick(){
  const p=PropertiesService.getScriptProperties(),last=+p.getProperty('last')||0,done=+p.getProperty('reqDone')||0;
  const req=+(cfg_()['inbox run now']||0);
  if(req>done){p.setProperty('reqDone',String(req));fetchNow();return}
  if(Date.now()-last>=(EVERY_MIN-0.5)*60000)fetchNow();
}
function fetchNow(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(2000))return;
  const p=PropertiesService.getScriptProperties();let n=0,err='';
  try{
    const book=inboxBook_(),sh=book.getSheetByName('Inbox');
    /* rows saved empty by the old version (no body, no file): remove them so they are fetched again */
    if(sh.getLastRow()>1){const v=sh.getRange(2,1,sh.getLastRow()-1,6).getValues();for(let i=v.length-1;i>=0;i--)if(+v[i][4]===1&&String(v[i][5]).length<400)sh.deleteRow(i+2)}
    const have=new Set(sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,1).getValues().map(r=>String(r[0])):[]);
    const label=GmailApp.getUserLabelByName(LABEL)||GmailApp.createLabel(LABEL);
    GmailApp.search(QUERY,0,100).forEach(t=>{let any=false;
      t.getMessages().forEach(m=>{const subj=m.getSubject()||'';if(!/640 (ROUTES|THD)/i.test(subj))return;any=true;
        const id=m.getId();if(have.has(id))return;
        const b64=Utilities.base64Encode(slimEml_(m));const chunks=[];for(let i=0;i<b64.length;i+=CHUNK)chunks.push(b64.slice(i,i+CHUNK));
        const need=5+chunks.length;if(sh.getMaxColumns()<need)sh.insertColumnsAfter(sh.getMaxColumns(),need-sh.getMaxColumns());
        sh.appendRow([id,subj,m.getDate().getTime(),kind_(subj),chunks.length].concat(chunks));have.add(id);n++});
      if(any)t.addLabel(label)});
    cleanup_(sh);
    if(Date.now()-(+p.getProperty('shared')||0)>6*3600e3){shareSync_();p.setProperty('shared',String(Date.now()))}
    p.setProperty('last',String(Date.now()));
  }catch(e){err=String(e&&e.message||e)}
  try{cfgSet_('Inbox status',JSON.stringify({at:Date.now(),n:n,err:err,ok:err?(+p.getProperty('okAt')||0):Date.now()}));if(!err)p.setProperty('okAt',String(Date.now()))}catch(e){}
  lock.releaseLock();
}
function kind_(s){return /640 ROUTES/i.test(s)?'routes':/FLAT Operational Plan/i.test(s)?'plan':/640 THD/i.test(s)?'thd':''}

/* --- keep only the data parts: one small email per message, same shape the hub already reads --- */
function slimEml_(m){const keep=[],st={html:'',hd:-1,inner:[]};
  /* Read the whole raw email. GmailApp's getAttachments() leaves out attached emails (dispatch.eml),
     so reports that are only an email body (End of day, Morning recap, FDC Routes...) came through empty. */
  walk_(m.getRawContent(),keep,st,0);
  const B='b640hub'+Date.now(),wrap=s=>s.replace(/(.{76})/g,'$1\r\n');
  let out='Subject: '+(st.inner[0]||m.getSubject())+'\r\nDate: '+m.getDate().toUTCString()+'\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="'+B+'"\r\n\r\n';
  if(st.html)out+='--'+B+'\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap(st.html)+'\r\n';
  keep.forEach(f=>{out+='--'+B+'\r\nContent-Type: application/octet-stream; name="'+f.name+'"\r\nContent-Disposition: attachment; filename="'+f.name+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap(f.b64)+'\r\n'});
  return out+'--'+B+'--\r\n'}
function walk_(raw,keep,st,depth){depth=depth||0;const s=(raw.match(/^Subject:\s*(.*)$/im)||[])[1];if(s&&depth>0)st.inner.push(s.trim());
  parts_(raw,[]).forEach(p=>{
    if(/\.eml$/i.test(p.name)||p.type==='message/rfc822')walk_(latin_(p.bytes()),keep,st,depth+1);
    else if(/\.(csv|xlsx|xlsb|xls)$/i.test(p.name))keep.push({name:p.name,b64:Utilities.base64Encode(p.bytes())});
    else if(p.type==='text/html'&&depth>st.hd){st.html=Utilities.base64Encode(p.bytes());st.hd=depth}})} /* the attached original's body wins over the forward note */
/* same splitting the hub uses (hub-routes.js mimeParts); bytes are decoded only for parts we keep */
function parts_(raw,out){
  const cut=raw.search(/\r?\n\r?\n/),head=(cut<0?raw:raw.slice(0,cut)).replace(/\r?\n[ \t]+/g,' '),body=cut<0?'':raw.slice(cut).replace(/^\r?\n\r?\n/,'');
  const hv=n=>{const m=head.match(new RegExp('^'+n+':\\s*(.*)$','im'));return m?m[1]:''};
  const ctf=hv('Content-Type'),ct=ctf.toLowerCase(),bm=ctf.match(/boundary="?([^";]+)"?/i);
  if(ct.indexOf('multipart')===0&&bm){body.split('--'+bm[1]).slice(1).forEach(p=>{if(p.indexOf('--')!==0)parts_(p.replace(/^\r?\n/,''),out)});return out}
  const fn=(hv('Content-Disposition').match(/filename\*?="?([^";]+)"?/i)||ctf.match(/name="?([^";]+)"?/i)||[])[1]||'';
  const enc=hv('Content-Transfer-Encoding').toLowerCase();
  out.push({type:ct.split(';')[0].trim(),name:fn,bytes:()=>enc==='base64'?Utilities.base64Decode(body.replace(/[^A-Za-z0-9+/=]/g,'')):enc==='quoted-printable'?qp_(body):bytesOf_(body)});return out}
function qp_(s){s=s.replace(/=\r?\n/g,'');const b=[];for(let i=0;i<s.length;i++){if(s[i]==='='&&/^[0-9A-F]{2}$/i.test(s.substr(i+1,2))){b.push(parseInt(s.substr(i+1,2),16));i+=2}else b.push(s.charCodeAt(i)&255)}return b.map(x=>x>127?x-256:x)}
function bytesOf_(s){const b=new Array(s.length);for(let i=0;i<s.length;i++){const c=s.charCodeAt(i)&255;b[i]=c>127?c-256:c}return b}
function latin_(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.slice(i,i+8192).map(x=>x&255));return s}

/* --- inbox sheet, cleanup, sharing --- */
function inboxBook_(){const p=PropertiesService.getScriptProperties();let id=p.getProperty('inbox'),book=null;
  if(id){try{book=SpreadsheetApp.openById(id)}catch(e){book=null}}
  if(!book){book=SpreadsheetApp.create('640 – Hub inbox (data only)');const sh=book.getSheets()[0];sh.setName('Inbox');
    sh.getRange(1,1,1,5).setValues([['Gmail id','Subject','Received (ms)','Kind','Parts']]);sh.setFrozenRows(1);id=book.getId();p.setProperty('inbox',id)}
  if(cfg_()['hub inbox']!==id)cfgSet_('Hub inbox',id);return book}
function cleanup_(sh){const n=sh.getLastRow()-1;if(n<1)return;const cut=Date.now()-KEEP_DAYS*864e5,ts=sh.getRange(2,3,n,1).getValues();
  for(let i=n-1;i>=0;i--)if(+ts[i][0]&&+ts[i][0]<cut)sh.deleteRow(i+2)}
/* everyone who can open the hub sheet can read the inbox sheet; no notification emails */
function shareSync_(){const tok=ScriptApp.getOAuthToken(),H={Authorization:'Bearer '+tok},api='https://www.googleapis.com/drive/v3/files/';
  DriveApp.getFileById(HUB_ID);const inbox=PropertiesService.getScriptProperties().getProperty('inbox');if(!inbox)return;
  const list=id=>JSON.parse(UrlFetchApp.fetch(api+id+'/permissions?fields=permissions(id,emailAddress,role,type)',{headers:H}).getContentText()).permissions||[];
  const want=new Set(list(HUB_ID).filter(x=>x.type==='user'&&x.role!=='owner').map(x=>String(x.emailAddress).toLowerCase()));
  const have=list(inbox).filter(x=>x.type==='user'&&x.role!=='owner');
  have.forEach(x=>{const e=String(x.emailAddress).toLowerCase();if(!want.has(e))UrlFetchApp.fetch(api+inbox+'/permissions/'+x.id,{method:'delete',headers:H,muteHttpExceptions:true});else want.delete(e)});
  want.forEach(e=>UrlFetchApp.fetch(api+inbox+'/permissions?sendNotificationEmail=false',{method:'post',contentType:'application/json',headers:H,payload:JSON.stringify({type:'user',role:'reader',emailAddress:e}),muteHttpExceptions:true}))}
function cfg_(){try{const o=dbRpc_('hub_s_cfg_get',{})||{};if(Object.keys(o).length)return o}catch(e){console.warn('settings from database: '+e.message)}
  const v=SpreadsheetApp.openById(HUB_ID).getSheetByName('Settings').getRange('A2:B30').getValues(),o={};v.forEach(r=>{if(r[0])o[String(r[0]).trim().toLowerCase()]=String(r[1]||'').trim()});return o}
/* Settings saves go to the database (the hub reads them there); the sheet gets them from the backup */
function cfgSet_(k,val){dbRpc_('hub_s_cfg_set',{p_key:String(k),p_val:String(val)})}
function cfgSetSheet_(k,val){const sh=SpreadsheetApp.openById(HUB_ID).getSheetByName('Settings'),v=sh.getRange('A2:A30').getValues();
  let i=v.findIndex(r=>String(r[0]).trim().toLowerCase()===k.toLowerCase());if(i<0)i=v.findIndex(r=>!String(r[0]).trim());if(i<0)throw new Error('Settings has no free row');
  sh.getRange(i+2,1,1,2).setValues([[k,val]])}

/* GENERATED by tools/build_sc_gs.py from the hub code. Edit the hub files or tools/sc-mail-src.js, not this file. */
var S={people:[],cfg:{},issues:[]},DM={rows:[],stops:[],dvir:[]};
function pd(s){if(s instanceof Date)return s; const m=String(s||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m?new Date(+m[3],m[1]-1,+m[2]):null}
function fd(d){return d?(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear():''}
function isoOf(s){const d=pd(s);return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):''}
function fromIso(v){const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?(+m[2])+'/'+(+m[3])+'/'+m[1]:''}
function fyEndAuto(y){const d=new Date(y+1,0,31),w=d.getDay();d.setDate(d.getDate()+(w<=3?-w:7-w));return d}
function fyOverrides(){try{return JSON.parse((typeof S!=='undefined'&&S.cfg&&S.cfg['fiscal year starts'])||'{}')||{}}catch(e){return {}}}
function fyStart(y){const o=fyOverrides()[y];if(o){const d=new Date(o+'T00:00');if(!isNaN(d))return d}const d=fyEndAuto(y-1);d.setDate(d.getDate()+1);return d}
function fyEnd(y){const d=fyStart(y+1);d.setDate(d.getDate()-1);return d}
function fiscalOf(dt){const d=new Date(dt||Date.now());d.setHours(0,0,0,0);let y=d.getFullYear();
  if(d<fyStart(y))y--;else if(d>fyEnd(y))y++;
  const st=fyStart(y),days=Math.round((d-st)/864e5),fw=Math.floor(days/7)+1,q=Math.min(4,Math.ceil(fw/13)),ws=new Date(st);ws.setDate(st.getDate()+(fw-1)*7);const we=new Date(ws);we.setDate(ws.getDate()+6);
  return {fy:y,fw,q,qw:fw-(q-1)*13,start:ws,end:we,fyStart:st,fyEnd:fyEnd(y),code:y*100+fw}}
function fiscalWeek(code){code=+code;const y=Math.floor(code/100),fw=code%100,s=fyStart(y);s.setDate(s.getDate()+(fw-1)*7);const e=new Date(s);e.setDate(s.getDate()+6);return {fy:y,fw,start:s,end:e}}
const DM_AGG={TOTAL_STOPS:'st',TOTAL_ROUTES:'rt',PRODUCTIVITY:'pr',ONTIME_TO_PREMIUM_WINDOW:'otp',ONTIME_TO_WINDOW:'otw',PLANNED_ARRIVAL_ONTIME:'aot',
  ONTIME_DEPARTURES:'dep',EARLY_TO_PREMIUM_WINDOW_CNT:'ep',TOTAL_DRIVER_BACK_RESPONSES:'dbn',DRIVER_BACK_SCORE:'db',HANDHELD_COMPLIANCE:'hh',
  FOLLOWED_SEQUENCE:'seq',ARRIVED_WITHIN_A_MILE:'am',COMPLETED_WITHIN_A_MILE:'cm',DRIVE_TIME_COMPLIANCE:'dt',CARRIER_CONTROLLABLE_MISS_CNT:'ccm',
  MISS_COMMENT_COMPLIANCE:'mn',DRIVER_REFUSED_MISS_COUNT:'dr',UNABLE_TO_DELIVER_MISS_COUNT:'ud',JOBSITE_CONDITION_MISS_COUNT:'jc',EQUIPMENT_MISS_COUNT:'eq',
  VEHICLE_BREAKDOWN_MISS_COUNT:'vb',DAMAGE_MISS_COUNT:'dm',OTHER_MISS_COUNT:'oth',ERRONOUS_CODE_MISS_COUNT:'ec',CARRIER_BLANK_MISS_COUNT:'cb',
  PreCall_Rate:'pc',POD_Compliance:'pod',NAH_Compliance:'nah',NAH_15Min_Compliance:'n15',CHECKIN_COMPLIANCE_RATE:'ci'};
function dmNum(v){if(v==null||v==='')return null;if(typeof v==='number')return v;const s=String(v).trim();if(!s)return null;const n=parseFloat(s.replace(/[%,]/g,''));return isNaN(n)?null:(/%$/.test(s)?n/100:n)}
function dmIso(v){if(v instanceof Date)return v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0');
  if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
  const m=String(v||'').match(/(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4})/);return !m?'':m[1]?m[1]+'-'+m[2]+'-'+m[3]:m[6]+'-'+m[4].padStart(2,'0')+'-'+m[5].padStart(2,'0')}
function dmParseGrids(sheets,mkt){mkt=(mkt||'Dallas').toLowerCase();const weeks=[],stops=[];
  for(const [t,rows] of Object.entries(sheets)){if(!rows||!rows.length)continue;const h=rows[0].map(x=>String(x==null?'':x).trim()),ix=k=>h.indexOf(k);
    if(/^Driver Metrics-Agg-(FDC|DFS)/i.test(t)){const ch=t.slice(-3).toUpperCase(),iP=ix('AGGR_PERIOD'),iM=ix('MARKET'),iW=ix('FSCL_YR_WK'),iK=ix('DRIVER_KEY'),iN=ix('DRIVER_NAME');
      for(const r of rows.slice(1)){const per=String(r[iP]||'');if((per!=='LW'&&per!=='WTD')||String(r[iM]||'').toLowerCase()!==mkt)continue;const o={};if(per==='WTD')o.wtd=1;
        for(const [col,code] of Object.entries(DM_AGG)){const i=ix(col);if(i<0)continue;const v=dmNum(r[i]);if(v!=null)o[code]=Math.round(v*10000)/10000}
        const vh=ix('VHCL');if(vh>=0&&r[vh])o.v=String(r[vh]);
        weeks.push([String(r[iW]||'').trim(),ch,String(r[iK]||'').trim(),String(r[iN]||'').trim(),JSON.stringify(o)])}}
    if(/^Stop Level Summary-(FDC|DFS)/i.test(t)){const ch=t.slice(-3).toUpperCase(),g=k=>ix(k);
      for(const r of rows.slice(1)){if(String(r[g('DLVY_MKT_DESC')]||'').toLowerCase()!==mkt)continue;
        const st=String(r[g('DELV_STATUS')]||'').toUpperCase(),win=String(r[g('WINDOW_TYPE')]||'').toUpperCase(),f=[];
        const z=k=>{const v=r[g(k)];return v===0||v==='0'||v===false};
        if(/EARLY/.test(st))f.push(win==='PREMIUM'?'premium early':'early');if(/LATE/.test(st))f.push(win==='PREMIUM'?'premium late':'late');if(/MISS/.test(st))f.push(/CARRIER/.test(st)?'miss (ours)':'miss');
        if(z('POD_COMPLIANCE'))f.push('POD failed');if(z('PRECALL_COMPLIANCE'))f.push('no pre-call');if(z('NAH_15MIN_COMPLIANCE'))f.push('NAH under 15 min');
        const cs=r[g('CSAT_SCORE')],db=r[g('DRIVER_BACK')];if(cs!=null&&cs!=='')f.push('csat');if(db!=null&&db!=='')f.push('driver back');
        if(!f.length)continue;
        const note=(z('POD_COMPLIANCE')?String(r[g('DELIVERY_COMMENTS')]||r[g('POD_COMMENTS')]||''):'')+(r[g('MISS_REASON')]?' Miss: '+r[g('MISS_REASON')]:'')+(r[g('DRIVER_COMMENTS')]?' Driver: '+r[g('DRIVER_COMMENTS')]:'')+(r[g('CSAT_COMMENTS')]?' Customer: '+r[g('CSAT_COMMENTS')]:'');
        stops.push([dmIso(r[g('DELIVERY_DATE')]),String(r[g('CUST_ORD_ID')]||''),ch,String(r[g('DRIVER_KEY')]||''),String(r[g('DRIVER_NAME')]||''),win,st,f.join('; '),note.trim().slice(0,600),cs==null?'':String(cs),db==null?'':String(db)])}}}
  return {weeks,stops}}
function dmFileDate(name){const m=String(name||'').match(/(\d{4})-(\d{2})-(\d{2})/);return m?(+m[2])+'/'+(+m[3])+'/'+m[1]:''}
function dmTag(weeks,thru){return weeks.map(w=>{let o={};try{o=JSON.parse(w[4])}catch(e){}if(!o.wtd)return w;o.thru=thru;return [w[0],w[1],w[2],w[3],JSON.stringify(o)]})}
function dmMerge(weeks){const by={},add=[],upd=[];(DM.rows||[]).forEach(r=>by[r.wk+'|'+r.ch+'|'+r.key]=r);
  weeks.forEach(w=>{const k=w[0]+'|'+w[1]+'|'+dmKey(w[2]),old=by[k];let o={};try{o=JSON.parse(w[4])}catch(e){}
    if(!old){add.push(w);by[k]={wk:w[0],ch:w[1],key:dmKey(w[2]),name:w[3],d:o,row:0};return}
    if(!(old.d&&old.d.wtd))return;
    const newer=!o.wtd||(pd(o.thru)&&(!pd(old.d.thru)||pd(o.thru)>pd(old.d.thru)));if(!newer)return;
    if(old.row)upd.push([old.row,w]);else{const i=add.findIndex(a=>a[0]+'|'+a[1]+'|'+dmKey(a[2])===k);if(i>=0)add[i]=w}old.d=o});
  return {add,upd}}
function dmDedupe(){const W={};(DM.rows||[]).forEach(r=>{const k=r.wk+'|'+r.ch+'|'+r.key,o=W[k];if(!o||(o.d.wtd&&(!r.d.wtd||(pd(r.d.thru)&&(!pd(o.d.thru)||pd(r.d.thru)>=pd(o.d.thru))))))W[k]=r});DM.rows=(DM.rows||[]).filter(r=>W[r.wk+'|'+r.ch+'|'+r.key]===r);
  const s=new Set();DM.stops=(DM.stops||[]).filter(x=>{const k=isoOf(x.date)+'|'+x.ord+'|'+x.ch;if(s.has(k))return false;s.add(k);return true});
  const v=new Set();DM.dvir=(DM.dvir||[]).filter(x=>{const m=String(x.start||'').match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/),k=[isoOf(x.date),String(x.driver||'').trim().toLowerCase(),String(x.veh||'').trim(),String(x.type||'').toUpperCase(),m?[+m[1],+m[2],m[3],+m[4],+m[5]].join('/'):String(x.start||'')].join('|');if(v.has(k))return false;v.add(k);return true})}
function dmDone(code){code=String(code);const rows=(DM.rows||[]).filter(r=>r.wk===code);if(!rows.length)return false;if(rows.some(r=>!r.d.wtd))return true;
  const sat=fiscalWeek(code).start;sat.setDate(sat.getDate()+5);sat.setHours(0,0,0,0);return rows.some(r=>pd(r.d.thru)&&pd(r.d.thru)>=sat)}
function dmFinal(code){return (DM.rows||[]).some(r=>r.wk===String(code)&&!r.d.wtd)}
function dvirParseHtml(html){const rows=[];const re=/<tr[^>]*>([\s\S]*?)<\/tr>/gi;let m;
  while((m=re.exec(String(html||'')))){const c=[...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>x[1].replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/\u200a/g,'').trim());
    if(c.length>=5&&/TRIP/i.test(c[4]))rows.push({veh:c[0],driver:c[1],start:c[2].replace(',',''),type:c[4].toUpperCase()})}return rows}
function dvirParseGrid(g){if(!g||!g.length)return null;const h=g[0].map(x=>String(x||'').trim().toLowerCase());if(h[0]!=='vehicle')return null;
  return g.slice(1).filter(r=>r&&r[1]).map(r=>({veh:String(r[0]||''),driver:String(r[1]||'').trim(),start:String(r[2]||'').replace(',',''),type:String(r[4]||'').toUpperCase()}))}
var dmKey=k=>String(k||'').trim().toUpperCase().replace(/^0+/,'');
function dmLinks(){let L={};try{L=JSON.parse((S.cfg&&S.cfg['driver name links'])||'{}')||{}}catch(e){}const o={};Object.keys(L).forEach(k=>{o[k]=L[k];o[dmKey(k)]=L[k]});return o}
var DMC={};
function dmWho(raw,key){const k=String(raw||'').trim().toUpperCase()+'|'+dmKey(key);if(k in DMC)return DMC[k];const L=dmLinks();
  const hit=L[dmKey(key)]||L[String(raw||'').trim().toUpperCase()];if(hit)return DMC[k]=hit;
  const P=(S.people||[]).filter(p=>p.status!=='Never started'),norm=s=>String(s||'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g,'').replace(/[^a-z, ]/g,'').replace(/\s+/g,' ').trim();
  let n=norm(raw);if(n.includes(','))n=n.split(',').map(x=>x.trim()).reverse().join(' ');
  const w=n.split(' ').filter(Boolean),first=w[0]||'',last=w[w.length-1]||'';
  let p=P.find(x=>norm(x.name)===n)||P.find(x=>{const v=norm(x.name).split(' ');return v[0]===first&&v[v.length-1]===last});
  if(!p){const c=P.filter(x=>{const v=norm(x.name).split(' ');return v[v.length-1]===last&&v[0].slice(0,3)===first.slice(0,3)});if(c.length===1)p=c[0]}
  if(!p){const c=P.filter(x=>{const v=norm(x.name).split(' ');return v.includes(last)&&(v[0][0]===first[0])});if(c.length===1)p=c[0]}
  return DMC[k]=p?p.name:''}
const MG_DEF={FDC:['Person Name',"Person Name"],DFS:["Person Name"],ProHub:['Person Name']};
function mgGroups(){try{const j=JSON.parse((S.cfg&&S.cfg['managers by group'])||'');if(j&&typeof j==='object')return j}catch(e){}return JSON.parse(JSON.stringify(MG_DEF))}
function mgExc(){try{return JSON.parse((S.cfg&&S.cfg['driver manager exceptions'])||'{}')||{}}catch(e){return {}}}
function mgGroupKey(g){g=String(g||'').trim().toLowerCase().replace(/\s+/g,'');const G=mgGroups();return Object.keys(G).find(k=>k.toLowerCase().replace(/\s+/g,'')===g)||''}
function mgrOf(name,fallbackGroup){const ex=mgExc()[name];if(ex&&ex.length)return {list:ex,exc:true};
  const p=(S.people||[]).find(x=>x.name===name),g=mgGroupKey(p&&p.group)||mgGroupKey(fallbackGroup);return {list:(mgGroups()[g]||[]).slice(),exc:false,group:g}}
const mgK=x=>String(x||'').replace(/\([^)]*\)/g,'').toLowerCase().replace(/[^a-z]/g,'');
const DSC_W={prem:1,ot:1,pod:1,cus:1,mis:1,hh:1};
const DSC=[
 {k:'prem',t:'Premiums',m:[['otp','Premium on time','p',.97],['pl','Premium lates','n',0],['ep','Premium earlies','n',0]]},
 {k:'ot',t:'On time',m:[['otw','On time to window','p',.99],['aot','Arrived on plan','p',null],['dep','Left on time','p',null]]},
 {k:'pod',t:'POD & pre-call',m:[['pod','POD compliance','p',.99],['pc','Pre-call','p',.95],['nah','Not-at-home done right','p',null],['n15','Waited 15 min at NAH','p',null]]},
 {k:'cus',t:'Customer',m:[['db','Driver back','p',.95],['csat','CSAT (satisfied)','p',.76]]},
 {k:'mis',t:'Misses',m:[['ccm','Controllable misses','n',0],['mn','Miss comment left','p',1]]},
 {k:'hh',t:'Handheld',m:[['hh','Handheld compliance','p',.95],['seq','Followed sequence','p',null],['am','Arrived within a mile','p',null],['cm','Left within a mile','p',null],['dt','Drive time','p',null],['ci','Check-in (DFS)','p',1]]}];
function dscGrade(s){return s==null?'':s>=95?'A':s>=90?'B':s>=80?'C':s>=70?'D':'F'}
function dscRange(codes){let a=null,b=null;codes.forEach(c=>{const f=fiscalWeek(c);if(!a||f.start<a)a=f.start;if(!b||f.end>b)b=f.end});return [a,b]}
function dscIn(d,[a,b]){const x=pd(d);return x&&x>=a&&x<=b}
function dscAdl(name){const p=(S.people||[]).find(x=>x.name===name);return !!p&&/\bADL\b/i.test(String(p.position||''))}
function dscPeIssues(name,rng){return (S.issues||[]).filter(i=>i.name===name&&dscIn(i.date,rng)&&(i.type==='Premium early - review'||(i.type==='Compliance'&&/premium|10-2/i.test(String(i.what||''))))&&i.action!=='Excused').length}
function dscData(name,codes){if(dscAdl(name))return null;const rows=(DM.rows||[]).filter(r=>codes.includes(r.wk)&&r.d.v!=='VAN'&&dmWho(r.name,r.key)===name);if(!rows.length)return null;
  const rng=dscRange(codes),o={st:0,rt:0},w={},sum={};
  rows.forEach(r=>{const d=r.d,st=d.st||0;o.st+=st;o.rt+=d.rt||0;
    ['ep','ccm','dr','ud','jc','eq','vb','dm','oth','ec','cb','dbn'].forEach(k=>{if(d[k]!=null)o[k]=(o[k]||0)+d[k]});
    ['otp','otw','aot','dep','pod','pc','nah','n15','mn','hh','seq','am','cm','dt','ci'].forEach(k=>{if(d[k]!=null){sum[k]=(sum[k]||0)+d[k]*(st||1);w[k]=(w[k]||0)+(st||1)}});
    if(d.db!=null&&d.dbn){sum.db=(sum.db||0)+d.db*d.dbn;w.db=(w.db||0)+d.dbn}});
  Object.keys(sum).forEach(k=>o[k]=sum[k]/w[k]);
  const stops=(DM.stops||[]).filter(s=>dscIn(s.date,rng)&&dmWho(s.name,s.key)===name);
  o.pl=stops.filter(s=>/premium late/.test(s.flags)).length;o.pei=dscPeIssues(name,rng);o.ep=Math.max(o.ep||0,stops.filter(s=>/premium early/.test(s.flags)).length,o.pei);
  const cs=stops.filter(s=>s.csat!==''&&!isNaN(+s.csat)).map(s=>+s.csat);o.csn=cs.length;
  if(cs.length){const ok=v=>v<=1?v>=1:v<=5?v>=4:v<=10?v>=9:v>=80;o.csat=cs.filter(ok).length/cs.length}
  o.dbn=o.dbn||0;if(!o.dbn)delete o.db;o.pr=o.rt?o.st/o.rt:null;o.stops=stops;o.ch=[...new Set(rows.map(r=>r.ch))].join(' + ');return o}
function dscMetricScore(code,kind,goal,v){if(v==null||goal==null)return null;if(kind==='n')return v<=0?100:v===1?50:0;return Math.min(1,goal?v/goal:1)*100}
function dscScore(o){if(!o)return null;const sec={};let tw=0,ts=0;
  DSC.forEach(S0=>{const sc=S0.m.map(([c,,f,g])=>dscMetricScore(c,f,g,o[c])).filter(x=>x!=null);if(!sc.length){sec[S0.k]=null;return}
    let v=sc.reduce((a,b)=>a+b,0)/sc.length;if(S0.k==='prem'&&o.ep>0)v=Math.min(v,60);if(S0.k==='mis'&&o.ccm>0)v=Math.min(v,60);sec[S0.k]=v;tw+=DSC_W[S0.k];ts+=v*DSC_W[S0.k]});
  return {sec,all:tw?ts/tw:null}}
function dscWhy(o){const w=[];if(o.ep>0)w.push([0,o.ep+' premium earl'+(o.ep>1?'ies':'y')]);if(o.pl>0)w.push([1,o.pl+' premium late'+(o.pl>1?'s':'')]);if(o.ccm>0)w.push([2,o.ccm+' controllable miss'+(o.ccm>1?'es':'')]);
  [['pod','POD',.99],['pc','Pre-call',.95],['otp','Premium on time',.97],['otw','On time',.99],['hh','Handheld',.95],['db','Driver back',.95]].forEach(([k,l,g])=>{if(o[k]!=null&&o[k]<g-1e-9)w.push([3+(g-o[k]),l+' '+Math.round(o[k]*100)+'%'])});
  return w.sort((a,b)=>a[0]<3&&b[0]<3?a[0]-b[0]:a[0]<3?-1:b[0]<3?1:b[0]-a[0]).slice(0,2).map(x=>x[1]).join(' · ')}
var HSTAGES=[['Removed',/\bREMOVED\b|Terminated in THD|removed from the account|found employment elsewhere/i],['Started',/started today/i],['Start date set',/Start date (entered|added|updated)|Start date \S+ entered|confirmed the start date|Start Date:/i],['Paperwork sent',/Docusign/i],['Safety approved',/Safety is approved/i],['Background',/Background (Eligible|in progress|request|has returned)/i]];
function hn(s){return String(s==null?'':s).replace(/_x000D_/g,' ').replace(/\s+/g,' ').trim()}
function hTitle(s){return s===s.toUpperCase()?s.toLowerCase().replace(/\b\w/g,function(c){return c.toUpperCase()}):s}
function hRank(st){for(var i=0;i<HSTAGES.length;i++)if(HSTAGES[i][0]===st)return i;return HSTAGES.length}
function hDay(t){var d=new Date(t);if(isNaN(d))return '';return d.toLocaleDateString('en-US',{timeZone:'America/Chicago',year:'numeric',month:'numeric',day:'numeric'})}
function hNextBiz(s){var m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!m)return '';var d=new Date(+m[3],+m[1]-1,+m[2]);
  do{d.setDate(d.getDate()+1)}while(d.getDay()===0||d.getDay()===6);return (d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()}
function hStartIn(p,t){var re=/(?:Start date(?: entered in Salesforce| change to| changed to| of [A-Za-z]+day| was| for(?: [A-Za-z]+)?)?:?|start (?:him |her )?on|starting)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/ig,m,out='',e=new Date(t);if(isNaN(e))e=new Date();
  while((m=re.exec(p))){var y=m[3]?+m[3]:e.getFullYear();if(y<100)y+=2000;var d=new Date(y,+m[1]-1,+m[2]);if(!m[3]&&d<new Date(e.getTime()-60*864e5))d.setFullYear(y+1);
    if(+m[1]>=1&&+m[1]<=12&&+m[2]>=1&&+m[2]<=31)out=(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()}
  return out}
function hMsg(r,cur){var s=r.s;if(s.indexOf('640')<0)return null;
  var m2=s.match(/Contractor People Source\)\s*-\s*([^-]+?)\s*(-|$)/),m=s.match(/640[^()]*?\bUL\s+(.*?)\s*\(([^)]+)\)\s*(.*)$/),name,pos,tail,via;
  var m3=null,sp=s.replace(/^((re|fw|fwd)\s*:\s*|\[[^\]]*\]\s*)+/gi,'').split(/\s+-\s+/);
  if(sp.length>=3&&sp[0].trim()==='640'&&/^[A-Za-z'.]+(\s+[A-Za-z'.]+){1,3}$/.test(sp[2].trim()))m3=[0,sp[1],sp[2].trim(),sp.slice(3).join(' - ')];
  if(m2){name=m2[1];pos='CDL FDC Flatbed';tail='FDC';via='People Source'}
  else if(m&&/^pro\s*-?\s*hub$/i.test(m[2].trim())){var nm=m[3].match(/^\s*-\s*([A-Za-z'.]+(?:\s+[A-Za-z'.]+){1,3})/);if(!nm)return null;name=nm[1];pos='Pro Hub '+m[1];tail='FDC';via='Estes'}
  else if(m&&!/Contractor/.test(m[2])){name=m[2];pos=m[1];tail=m[3];via='Estes'}
  else if(m3&&/pro[\s-]*hub|flatbed|driver|helper|adl|relay|shuttle/i.test(m3[1])){name=m3[2];pos=m3[1].replace(/pro[\s-]*hub/i,'Pro Hub');tail=m3[3].replace(/\s*-\s*THD\b.*$/i,'').replace(/\(re-?hire\)/i,'');via='Estes'}
  else return null;
  name=hTitle(hn(name));var subj=s.replace(/^((re|fw|fwd)\s*:\s*|\[[^\]]*\]\s*)+/gi,'').toLowerCase();
  var c=r.p.match(/Candidate:\s*([A-Za-z'.-]+(?:\s+[A-Za-z'.-]+){1,3}?)\s+(Phone|Email|Manager)\b/i);
  if(c&&hTitle(hn(c[1])).toLowerCase()!==name.toLowerCase())cur[subj]=hTitle(hn(c[1]));
  if(cur[subj])name=cur[subj];
  var st='Applied';for(var i=0;i<HSTAGES.length;i++)if(HSTAGES[i][1].test(r.p)){st=HSTAGES[i][0];break}
  var sd=hStartIn(r.p,r.t);
  return {key:name.toLowerCase(),name:name,pos:hn(pos),tail:hn(tail),via:via,stage:st,sd:sd,ds:/docusign/i.test(r.p)?hDay(r.t):'',t:r.t}}
function hNew(m){var P=m.pos.toUpperCase(),grp=P.indexOf('PRO HUB')>=0?'ProHub':/\bDFS\b/i.test(m.tail)?'DFS':'FDC';
  var hp=P.indexOf('PRO HUB HELPER')>=0?'ProHub Helper':P.indexOf('ADL DRIVER')>=0?'ADL - Driver':P.indexOf('ADL HELPER')>=0?'ADL - Helper':(P.indexOf('RELAY')>=0&&grp==='FDC')?'Relay Driver':'Driver';
  return {key:m.key,name:m.name,epos:m.pos,group:grp,pos:hp,via:m.via,loc:m.tail.replace(/^(FDC|DFS)\s*/i,'').replace(/^[ ()]+|[ ()]+$/g,''),status:m.stage,start:m.sd,last:String(m.t).slice(0,10),ds:m.ds}}
function hFold(h,m){if(hRank(m.stage)<hRank(h.status))h.status=m.stage;if(m.sd)h.start=m.sd;if(m.ds&&!h.ds)h.ds=m.ds;var l=String(m.t).slice(0,10);if(l>h.last)h.last=l;return h}
function hSetKeep(dec,when,day){if(String(dec||'').indexOf('Set to ')!==0)return false;var w=String(when||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!w)return false;
  var wi=w[3]+'-'+('0'+w[1]).slice(-2)+'-'+('0'+w[2]).slice(-2);return String(day||'').slice(0,10)<=wi}
/* ===== Weekly driver scorecard email (Monday 7 AM, sent from Dave's Outlook) =====
   Runs every hour. On Monday between 6 and 11 AM (Central) it:
     1. makes sure last week's THD Driver Level Metrics are on the Driver Metrics tab (reads the newest report from Gmail if not),
     2. builds the email and the Excel file with the same grading the hub uses,
     3. emails both to Dave's work inbox tagged "640 SCORECARD SEND". The "640 Scorecard to managers" Power Automate flow
        picks that up and sends it from Dave's Outlook to the managers, Erik and Dave.
   If last week's numbers still aren't in by 11 AM it sends "640 SCORECARD HOLD" instead, which the flow sends to Dave and Erik only.
   Nothing goes out twice: the week sent is remembered. Run scTest() by hand to send a test to Dave only. */
const SC_FLOW_TO='director@example.com';
const SC_GROUP='640 managers', SC_CC=['sr.manager@example.com','director@example.com'];
const SC_TZ='America/Chicago';
function scSetup(){ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='scWeekly')ScriptApp.deleteTrigger(t)});ScriptApp.newTrigger('scWeekly').timeBased().everyHours(1).create()}
/* a time-driven trigger passes an event object as the first argument: only a string or true means "forced" */
function scWeekly(force){if(force!==true&&typeof force!=='string')force=false;const now=new Date(),dow=+Utilities.formatDate(now,SC_TZ,'u'),hr=+Utilities.formatDate(now,SC_TZ,'H'),p=PropertiesService.getScriptProperties(),today=Utilities.formatDate(now,SC_TZ,'yyyy-MM-dd');
  /* every day around 10-11 AM (after THD's file lands ~9:50): save new metrics and DVIRs to the sheet */
  if(!force&&hr>=10&&p.getProperty('scIngDay')!==today){p.setProperty('scIngDay',today);try{scDaily_()}catch(e){console.warn(e)}}
  if(!force&&(dow!==1||hr<6||hr>11))return;
  const code=scLastWeekCode_();if(!force&&p.getProperty('scSent')===String(code))return;
  scDaily_();
  if(!dmDone(code)){
    if(force||hr>=11){if(p.getProperty('scHold')!==String(code)||force){scSend_('HOLD',scWeekLabel_(code),['director@example.com'],scHoldHtml_(code),null,['sr.manager@example.com']);p.setProperty('scHold',String(code))}}
    return}
  const out=scBuild_(code);scSend_('SEND',scWeekLabel_(code),force==='test'?['director@example.com']:scRecipients_(),out.html,out.xlsx,force==='test'?[]:SC_CC);
  if(force!=='test'){p.setProperty('scSent',String(code));
    /* reviews only from THD's final numbers: a week-to-date file can swing a grade a lot (Gilstrap D 76 -> B 91.1 in FW46) */
    if(dmFinal(code)){try{scIssues_(code,out.R)}catch(e){console.warn('scorecard issues',e)}}else p.setProperty('scIssPend',String(code))}}
function scTest(){scWeekly('test')}
function scLastWeekCode_(){const d=new Date();d.setDate(d.getDate()-7);return fiscalOf(d).code}
function scWeekLabel_(code){const f=fiscalWeek(code),m=d=>Utilities.formatDate(d,SC_TZ,'MMM d');return 'FW'+String(code).slice(-2)+' · '+m(f.start)+' – '+m(f.end)}
/* To: everyone in the "640 managers" email group, plus every manager set in Settings › Managers (FDC / DFS / ProHub or any new group).
   A manager's email is looked up by name in the Settings email groups. Erik and Dave always go on Cc, never To. */
function scRecipients_(){let G=[];try{G=JSON.parse(S.cfg['email groups']||'[]')}catch(e){}
  const all=[].concat(...G.map(g=>g.people||[])),byName=n=>{const k=String(n).trim().toLowerCase(),p=all.find(x=>String(x.n).trim().toLowerCase()===k&&/@/.test(x.e));return p?p.e:''};
  const g=G.find(x=>String(x.name).toLowerCase()===SC_GROUP),names=[].concat(...Object.values(mgGroups()));
  const cc=SC_CC.map(e=>e.toLowerCase()),l=(g?g.people.map(p=>p.e):[]).concat(names.map(byName)).filter(e=>/@/.test(e||'')&&!cc.includes(e.toLowerCase()));
  const seen={};return l.filter(e=>{const k=e.toLowerCase();if(seen[k])return false;seen[k]=1;return true})}
/* --- data from the hub sheet --- */
function scLoad_(){const ss=SpreadsheetApp.openById(HUB_ID),get=(n,r)=>{const sh=ss.getSheetByName(n);return sh&&sh.getLastRow()>1?sh.getRange(r+(sh.getLastRow())).getDisplayValues():[]};
  const cfg={};get('Settings','A2:B').forEach(r=>{if(r[0])cfg[String(r[0]).trim().toLowerCase()]=r[1]});
  S.cfg=cfg;S.people=get('People','A2:E').filter(r=>r[1]).map(r=>({name:r[1],status:r[2],group:r[3],position:r[4]}));
  S.issues=get('Driver Issues','A2:I').map((r,ix)=>({row:ix+2,date:r[0],name:r[1],type:r[3],what:r[4],action:r[5],mgr:r[6],open:r[7],closed:r[8]})).filter(r=>r.name);
  DM.rows=get('Driver Metrics','A2:F').map((r,ix)=>{let d={};try{d=JSON.parse(r[4]||'{}')}catch(e){}return {row:ix+2,wk:String(r[0]||'').trim(),ch:r[1],key:dmKey(r[2]),name:r[3],d}}).filter(r=>r.wk);
  DM.stops=get('Driver Stops','A2:L').filter(r=>r[0]).map(r=>({date:r[0],ord:r[1],ch:r[2],key:dmKey(r[3]),name:r[4],win:r[5],st:r[6],flags:r[7],note:r[8],csat:r[9],db:r[10]}));
  DM.dvir=get('DVIR','A2:F').filter(r=>r[0]).map(r=>({date:r[0],driver:r[1],veh:r[2],type:r[3],start:r[4]}));dmDedupe();Object.keys(DMC).forEach(k=>delete DMC[k])}
/* --- read the newest Driver Level Metrics email from Gmail and add its last-week rows --- */
/* Daily: save every new THD Driver Level Metrics file and Samsara DVIR report to the hub sheet, so Monday's email (and the hub)
   have every day even if nobody opened the hub. Each email is read once (ids kept in script properties). */
var SC_T0=Date.now();const scLate_=()=>Date.now()-SC_T0>270000; /* stop before Apps Script's 6-minute limit; the rest goes next hour */
function scSeen_(k){try{return JSON.parse(PropertiesService.getScriptProperties().getProperty(k)||'[]')}catch(e){return []}}
function scSeenSet_(k,a){PropertiesService.getScriptProperties().setProperty(k,JSON.stringify(a.slice(-300)))}
function scIngestDlm_(){const seen=new Set(scSeen_('dlmSeen')),msgs=[];
  GmailApp.search('subject:"Driver Level Metrics" newer_than:9d',0,30).forEach(t=>t.getMessages().forEach(m=>{if(!seen.has(m.getId())&&/Driver Level Metrics/i.test(m.getSubject()))msgs.push(m)}));
  msgs.sort((a,b)=>a.getDate()-b.getDate());
  const hub=SpreadsheetApp.openById(HUB_ID),now=Utilities.formatDate(new Date(),SC_TZ,'M/d/yyyy');
  msgs.forEach(msg=>{if(scLate_())return;const keep=[],st={html:'',hd:-1,inner:[]};walk_(msg.getRawContent(),keep,st,0);const f=keep.find(x=>/Driver_Level|Driver Level/i.test(x.name)&&/\.xlsx$/i.test(x.name));
    if(!f){seen.add(msg.getId());return}
    const tmp=Drive.Files.create({name:'tmp 640 DLM',mimeType:MimeType.GOOGLE_SHEETS},Utilities.newBlob(Utilities.base64Decode(f.b64),MimeType.MICROSOFT_EXCEL,'dlm.xlsx'));
    try{const ss=SpreadsheetApp.openById(tmp.id),sheets={};ss.getSheets().forEach(sh=>{const n=sh.getName();if(/Agg-(FDC|DFS)|Stop Level Summary-(FDC|DFS)/i.test(n))sheets[n]=sh.getDataRange().getValues()});
      const r=dmParseGrids(sheets,'Dallas');
      const mg=dmMerge(dmTag(r.weeks,dmFileDate(f.name))),dsh=hub.getSheetByName('Driver Metrics');
      if(mg.add.length){const add=mg.add.map(w=>w.concat([now])),at=dbGridAppend_('Driver Metrics',add);dsh.getRange(at,1,add.length,6).setValues(add);mg.add.forEach((w,k)=>{let d={};try{d=JSON.parse(w[4])}catch(e){}DM.rows.push({row:at+k,wk:w[0],ch:w[1],key:dmKey(w[2]),name:w[3],d})})}
      mg.upd.forEach(([row,w])=>{dbGridPut_('Driver Metrics',row,w.concat([now]));dsh.getRange(row,1,1,6).setValues([w.concat([now])]);const x=DM.rows.find(y=>y.row===row);if(x)try{x.d=JSON.parse(w[4])}catch(e){}});
      const haveS={};DM.stops.forEach(x=>haveS[isoOf(x.date)+'|'+x.ord+'|'+x.ch]=1);const ns=r.stops.filter(s=>!haveS[s[0]+'|'+s[1]+'|'+s[2]]);
      if(ns.length){const sh=hub.getSheetByName('Driver Stops'),add=ns.map(s=>[fromIso(s[0])].concat(s.slice(1)).concat([now])),at=dbGridAppend_('Driver Stops',add);sh.getRange(at,1,add.length,12).setValues(add);ns.forEach(s=>DM.stops.push({date:fromIso(s[0]),ord:s[1],ch:s[2]}))}
      seen.add(msg.getId())}
    finally{DriveApp.getFileById(tmp.id).setTrashed(true)}});
  scSeenSet_('dlmSeen',[...seen])}
function scDvK_(date,drv,veh,ty,st){const m=String(st||'').match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/);return [isoOf(date),String(drv||'').trim().toLowerCase(),String(veh||'').trim(),String(ty||'').toUpperCase(),m?[+m[1],+m[2],m[3],+m[4],+m[5]].join('/'):String(st||'')].join('|')}
function scIngestDvir_(){const seen=new Set(scSeen_('dvSeen')),hub=SpreadsheetApp.openById(HUB_ID),sh=hub.getSheetByName('DVIR');
  const have=new Set(DM.dvir.map(d=>scDvK_(d.date,d.driver,d.veh,d.type,d.start))),haveD=new Set(DM.dvir.map(d=>isoOf(d.date)));
  GmailApp.search('subject:"640 DVIR Compliance Report" newer_than:9d',0,50).forEach(t=>t.getMessages().forEach(msg=>{if(seen.has(msg.getId())||scLate_())return;
    const subj=msg.getSubject(),dm=subj.match(/\|\s*(\w{3}) (\d{1,2}) (\d{4})/);if(!/640 DVIR/i.test(subj)||!dm){seen.add(msg.getId());return}
    const day=new Date(dm[1]+' '+dm[2]+' '+dm[3]);if(isNaN(day))return;const ds=fd(day);
    const keep=[],st={html:'',hd:-1,inner:[]};walk_(msg.getRawContent(),keep,st,0);let rows=null;
    const xf=keep.find(x=>/DVIR/i.test(x.name)&&/\.xlsx$/i.test(x.name));
    if(xf){const tmp=Drive.Files.create({name:'tmp 640 DVIR',mimeType:MimeType.GOOGLE_SHEETS},Utilities.newBlob(Utilities.base64Decode(xf.b64),MimeType.MICROSOFT_EXCEL,'dvir.xlsx'));
      try{rows=dvirParseGrid(SpreadsheetApp.openById(tmp.id).getSheets()[0].getDataRange().getDisplayValues())}finally{DriveApp.getFileById(tmp.id).setTrashed(true)}}
    if(!rows&&st.html)rows=dvirParseHtml(Utilities.newBlob(Utilities.base64Decode(st.html)).getDataAsString());
    if(!rows)return;
    const vals=rows.length?rows.filter(x=>!have.has(scDvK_(ds,x.driver,x.veh,x.type,x.start))).map(x=>[ds,x.driver,x.veh,x.type,x.start,'email']):(haveD.has(isoOf(ds))?[]:[[ds,'(none missed)','','','','email']]);
    if(vals.length){const at=dbGridAppend_('DVIR',vals);sh.getRange(at,1,vals.length,6).setValues(vals);vals.forEach(v=>{have.add(scDvK_(v[0],v[1],v[2],v[3],v[4]));DM.dvir.push({date:v[0],driver:v[1],veh:v[2],type:v[3],start:v[4]})})}
    haveD.add(isoOf(ds));seen.add(msg.getId())}));
  scSeenSet_('dvSeen',[...seen])}
function scDaily_(){SC_T0=Date.now();scLoad_();try{scIngestDvir_()}catch(e){console.warn('dvir',e)}try{scIngestDlm_()}catch(e){console.warn('dlm',e)}scLoad_();try{scFinalCheck_()}catch(e){console.warn('final check',e)}}
/* once a week's final numbers are in: make the reviews that were waiting, and re-check open reviews against the final grade */
function scFinalCheck_(){if(String(S.cfg['scorecard issues']||'')!=='yes')return;const p=PropertiesService.getScriptProperties(),pend=p.getProperty('scIssPend');
  if(pend&&dmFinal(pend)){scIssues_(pend,scRows_(pend));p.deleteProperty('scIssPend')}
  const code=scLastWeekCode_();if(dmFinal(code))scRecheck_(code)}
function scRecheck_(code){const fw='FW'+String(code).slice(-2),prev={},now={};scRows_(scPrevCode_(code)).forEach(r=>prev[r.n]=dscGrade(r.s.all));scRows_(code).forEach(r=>now[r.n]=r);
  const sh=SpreadsheetApp.openById(HUB_ID).getSheetByName('Driver Issues'),today=Utilities.formatDate(new Date(),SC_TZ,'M/d/yyyy');let n=0;
  S.issues.filter(i=>i.type===SC_TYPE&&i.open==='Open'&&String(i.what).startsWith(fw+' ')&&!/Final numbers:/.test(i.what)).forEach(i=>{
    const r=now[i.name];if(!r)return;const g=dscGrade(r.s.all),got=`${fw} ${g} ${r.s.all.toFixed(1)}`;if(String(i.what).startsWith(got))return;
    const trip=r.o.rt>=2&&('DF'.includes(g)||(g==='C'&&'CDF'.includes(prev[i.name]||'-')));
    const again=/ · Again /.test(i.what),what=i.what+` · Final numbers: ${got}${trip||again?'':', no review needed'}`;
    const was=i.what;dbIssue_(i,Object.assign({what_happened:what},!trip&&!again?{status:'Closed',closed_date:dbIso_(today)}:{}),was);
    sh.getRange(i.row,5).setValue(what);i.what=what;
    if(!trip&&!again){sh.getRange(i.row,8,1,2).setValues([['Closed',today]]);i.open='Closed'}n++});
  return n}
/* --- the scored rows for a week --- */
function scRows_(code){const codes=[String(code)],prev=[String((d=>{d.setDate(d.getDate()-1);return fiscalOf(d).code})(fiscalWeek(code).start))],names={};
  DM.rows.filter(r=>r.wk===codes[0]).forEach(r=>{const n=dmWho(r.name,r.key);if(n)names[n]=1});
  return Object.keys(names).map(n=>{const p=S.people.find(q=>q.name===n)||{};if(p.status==='Terminated'||p.status==='Never started')return null;
    const o=dscData(n,codes);if(!o)return null;const s=dscScore(o);if(!s||s.all==null)return null;const po=dscData(n,prev),ps=po?dscScore(po):null;
    return {n,g:p.group||'',m:mgrOf(n).list,o,s,d:ps&&ps.all!=null?s.all-ps.all:null,why:dscWhy(o)}}).filter(Boolean).sort((a,b)=>a.s.all-b.s.all)}
/* missed DVIRs in a week, one line per driver: how many pre-trip and post-trip were missed, and on which days */
function scDvir_(f){const by={},rng=[f.start,f.end];
  DM.dvir.filter(d=>d.driver&&!/none missed/i.test(d.driver)&&dscIn(d.date,rng)).forEach(d=>{const n=dmWho(d.driver,'')||'';if(n&&dscAdl(n))return;
    const k=n||String(d.driver).trim(),o=by[k]=by[k]||{n:k,linked:!!n,g:'',m:[],pre:0,post:0,days:[]},post=/POST/i.test(d.type);
    if(post)o.post++;else o.pre++;o.days.push({date:d.date,veh:d.veh,type:post?'Post':'Pre'})});
  return Object.values(by).map(o=>{if(o.linked){const p=S.people.find(q=>q.name===o.n)||{};o.g=p.group||'';o.m=mgrOf(o.n).list}return o}).sort((a,b)=>(b.pre+b.post)-(a.pre+a.post)||a.n.localeCompare(b.n))}
function scBuild_(code){const R=scRows_(code),label=scWeekLabel_(code),f=fiscalWeek(code);const D=scDvir_(f);return {R,html:scHtml_(R,label,f,code,D),xlsx:scXlsx_(R,label,code,D)}}
/* --- the email: Outlook-safe tables and inline colors only --- */
function scHtml_(R,label,f,code,D){D=D||[];const e=x=>String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const col={A:['#EFEDE8','#2B2B2B'],B:['#EFEDE8','#2B2B2B'],C:['#FFF1CF','#7A5300'],D:['#C8102E','#ffffff'],F:['#C8102E','#ffffff']};
  const chip=(x,z)=>{z=z||22;const c=col[x]||col.A;return `<span style="display:inline-block;width:${z}px;height:${z}px;line-height:${z}px;text-align:center;border-radius:5px;background:${c[0]};color:${c[1]};font-weight:bold;font-size:12px">${x||'–'}</span>`};
  const cnt={A:0,B:0,C:0,D:0,F:0};R.forEach(r=>cnt[dscGrade(r.s.all)]++);const mx=Math.max(1,...Object.values(cnt));
  const bars=Object.keys(cnt).map(k=>`<tr><td style="padding:3px 8px 3px 0;width:28px">${chip(k)}</td><td style="padding:3px 0"><table cellpadding="0" cellspacing="0"><tr><td style="background:${'DF'.includes(k)?'#C8102E':k==='C'?'#FFB81C':'#2B2B2B'};width:${Math.max(4,Math.round(240*cnt[k]/mx))}px;height:14px;font-size:1px">&nbsp;</td><td style="padding-left:8px;font-size:13px"><b>${cnt[k]}</b></td></tr></table></td></tr>`).join('');
  const grp={};R.forEach(r=>{if(r.g)(grp[r.g]=grp[r.g]||[]).push(r.s.all)});
  const avgs=Object.keys(grp).sort().map(k=>{const v=grp[k].reduce((a,b)=>a+b,0)/grp[k].length;return `<td style="padding:10px 14px;border:1px solid #E4E1DC;background:#ffffff"><div style="font-size:12px;color:#777">${e(k)} average</div><div style="font-size:22px;font-weight:bold;white-space:nowrap">${v.toFixed(1)} ${chip(dscGrade(v))}</div><div style="font-size:12px;color:#777">${grp[k].length} drivers</div></td>`}).join('');
  const th='style="text-align:left;padding:6px 8px;background:#2B2B2B;color:#ffffff;font-size:12px"',td='style="padding:6px 8px;border-bottom:1px solid #eeeeee"';
  const row=r=>`<tr><td ${td}><b>${e(r.n)}</b></td><td ${td}><span style="color:#555">${e(r.g)} · ${e(r.m.map(x=>x.split(' ')[0]).join(', '))}</span></td><td ${td} nowrap>${chip(dscGrade(r.s.all))} ${r.s.all.toFixed(1)}</td><td ${td}><span style="color:#C8102E;font-weight:bold">${e(r.why)}</span></td></tr>`;
  const drops=R.filter(r=>r.d!=null&&r.d<-0.05).sort((a,b)=>a.d-b.d).slice(0,5),top=R.slice().sort((a,b)=>b.s.all-a.s.all).slice(0,5);
  /* open items by manager */
  const mgrs={};R.forEach(r=>r.m.forEach(m=>mgrs[m]=mgrs[m]||{pe:0,ex:0,dv:0}));
  S.issues.filter(i=>i.open==='Open'&&i.type==='Premium early - review').forEach(i=>mgrOf(i.name).list.forEach(m=>{mgrs[m]=mgrs[m]||{pe:0,ex:0,dv:0};if(i.action==='Excuse pending')mgrs[m].ex++;else mgrs[m].pe++}));
  D.forEach(o=>o.m.forEach(m=>{mgrs[m]=mgrs[m]||{pe:0,ex:0,dv:0};mgrs[m].dv++}));
  const mrows=Object.keys(mgrs).sort().map(m=>`<tr><td ${td}>${e(m)}</td><td ${td}>${mgrs[m].pe?`<b style="color:#C8102E">${mgrs[m].pe}</b>`:0}</td><td ${td}>${mgrs[m].ex}</td><td ${td}>${mgrs[m].dv}</td></tr>`).join('');
  return `<div style="background:#f4f4f4;padding:20px 0;font-family:Arial,sans-serif;color:#2B2B2B">
<table align="center" width="680" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #dddddd">
<tr><td style="background:#2B2B2B;padding:16px 22px;border-bottom:4px solid #FFB81C"><div style="color:#FFB81C;font-size:12px;font-weight:bold">640 DALLAS · DRIVER SCORECARD</div><div style="color:#ffffff;font-size:22px;font-weight:bold;margin-top:4px">${e(label)}</div><div style="color:#cccccc;font-size:12px;margin-top:2px">From THD Driver Level Metrics${dmFinal(code)?'':' (Sunday file, Mon–Sat)'} · ${R.length} drivers · ADL not included</div></td></tr>
<tr><td style="padding:18px 22px">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td width="50%" valign="top"><div style="font-weight:bold;margin-bottom:6px">Grades this week</div><table cellpadding="0" cellspacing="0">${bars}</table></td>
<td width="50%" valign="top"><div style="font-weight:bold;margin-bottom:6px">Group averages</div><table cellpadding="0" cellspacing="6"><tr>${avgs}</tr></table></td></tr></table>
<div style="font-weight:bold;margin:20px 0 6px">Needs attention · bottom 10</div>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr><th ${th}>Driver</th><th ${th}>Group · manager</th><th ${th}>Score</th><th ${th}>Why</th></tr>${R.slice(0,10).map(row).join('')}</table>
<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr><td width="50%" valign="top" style="padding-right:10px"><div style="font-weight:bold;margin-bottom:6px">Biggest drops vs the week before</div>
<table width="100%" style="font-size:13px" cellpadding="0" cellspacing="0">${drops.map(r=>`<tr><td style="padding:4px 0;border-bottom:1px solid #eeeeee">${e(r.n)}</td><td style="padding:4px 0;border-bottom:1px solid #eeeeee;text-align:right;color:#C8102E;font-weight:bold">&#9660;${Math.abs(r.d).toFixed(1)}</td></tr>`).join('')||'<tr><td style="padding:4px 0">No drops.</td></tr>'}</table></td>
<td width="50%" valign="top" style="padding-left:10px"><div style="font-weight:bold;margin-bottom:6px">Top 5 · shout-outs</div>
<table width="100%" style="font-size:13px" cellpadding="0" cellspacing="0">${top.map(r=>`<tr><td style="padding:4px 0;border-bottom:1px solid #eeeeee">${e(r.n)}</td><td style="padding:4px 0;border-bottom:1px solid #eeeeee;text-align:right">${chip(dscGrade(r.s.all),18)} ${r.s.all.toFixed(1)}</td></tr>`).join('')}</table></td></tr></table>
<div style="font-weight:bold;margin:20px 0 6px">Open items by manager</div>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr><th ${th}>Manager</th><th ${th}>Premium earlies to decide</th><th ${th}>Excuses waiting on Dave / Erik</th><th ${th}>Drivers who missed a DVIR</th></tr>${mrows}</table>
<div style="font-weight:bold;margin:20px 0 6px">Missed DVIRs last week · ${D.length} driver${D.length===1?'':'s'}</div>
${D.length?`<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px"><tr><th ${th}>Driver</th><th ${th}>Manager</th><th ${th}>Pre-trip</th><th ${th}>Post-trip</th><th ${th}>Days</th></tr>${D.map(o=>`<tr><td ${td}><b>${e(o.n)}</b>${o.linked?'':' <span style="color:#777">(not on roster)</span>'}</td><td ${td}><span style="color:#555">${e(o.m.map(x=>x.split(' ')[0]).join(', ')||'-')}</span></td><td ${td}>${o.pre?`<b style="color:#C8102E">${o.pre}</b>`:0}</td><td ${td}>${o.post?`<b style="color:#C8102E">${o.post}</b>`:0}</td><td ${td}><span style="color:#555">${e(o.days.map(x=>String(x.date).replace(/\/\d{4}$/,'')+' '+x.type).join(', '))}</span></td></tr>`).join('')}</table>`:'<div style="font-size:13px">No missed DVIRs. Nice work.</div>'}
<div style="margin-top:18px;padding:10px 12px;background:#FFF8E6;border:1px solid #F3DFA6;font-size:12px">Attached: <b>640 Driver Scorecard FW${String(code).slice(-2)}.xlsx</b> · every driver, every metric, a tab per group, a Needs action tab and a Missed DVIRs tab. Full detail in the hub: <a href="https://dmathews371.github.io/640-hub/">Drivers › Scorecards</a>.</div>
</td></tr></table></div>`}
function scHoldHtml_(code){return `<div style="font-family:Arial,sans-serif;color:#2B2B2B;font-size:14px"><p><b>The 640 driver scorecard for ${scWeekLabel_(code)} was not sent.</b></p><p>THD's Driver Level Metrics for that week hadn't come in by 11 AM, so the managers' email is on hold. It goes out by itself as soon as the report arrives and the hub is opened, or run scWeekly from the "640 Hub inbox" script.</p></div>`}
/* --- the Excel file: Overall, a tab per group, Needs action --- */
/* Excel styled like the email: charcoal title band with gold, grade chips colored the same way (A/B grey, C gold, D/F red), banded rows */
function scXlsx_(R,label,code,D){D=D||[];const fw='FW'+String(code).slice(-2),ss=SpreadsheetApp.create('640 Driver Scorecard '+fw);
  try{const CH='#2B2B2B',GOLD='#FFB81C',RED='#C8102E',BAND='#F7F6F3',LINE='#E4E1DC';
    const gc=g=>g==='D'||g==='F'?[RED,'#FFFFFF']:g==='C'?['#FFF1CF','#7A5300']:g?['#EFEDE8',CH]:['#FFFFFF','#999999'];
    const byScore=R.slice().sort((a,b)=>b.s.all-a.s.all),rank={};byScore.forEach((r,i)=>rank[r.n]=i+1);
    const pc=v=>v==null||v===''?'':v;
    const COLS=[['Rank',44,r=>rank[r.n],'0'],['Driver',170,r=>r.n],['Group',64,r=>r.g],['Manager',150,r=>r.m.join(', ')],['Score',56,r=>Math.round(r.s.all*10)/10,'0.0'],['Grade',52,r=>dscGrade(r.s.all),'',1]]
      .concat(DSC.map(x=>[x.t,86,r=>dscGrade(r.s.sec[x.k])||'','',1]))
      .concat([['Why',260,r=>r.why||''],['vs last week',72,r=>r.d==null?'':Math.round(r.d*10)/10,'+0.0;-0.0;0.0'],['Stops',52,r=>r.o.st,'0'],['Routes',56,r=>r.o.rt,'0'],
        ['Premium on time',80,r=>pc(r.o.otp),'0.0%'],['Premium earlies',72,r=>r.o.ep||0,'0'],['Premium lates',66,r=>r.o.pl||0,'0'],['On time to window',84,r=>pc(r.o.otw),'0.0%'],
        ['POD',60,r=>pc(r.o.pod),'0.0%'],['Pre-call',64,r=>pc(r.o.pc),'0.0%'],['Driver back',72,r=>pc(r.o.db),'0.0%'],['Surveys',60,r=>r.o.dbn||0,'0'],
        ['Controllable misses',84,r=>r.o.ccm||0,'0'],['Handheld',66,r=>pc(r.o.hh),'0.0%'],['Check-in',64,r=>pc(r.o.ci),'0.0%']]);
    const title=(sh,t,sub,w)=>{sh.setHiddenGridlines(true);const a=sh.getRange(1,1,1,w),b=sh.getRange(2,1,1,w);
      a.merge().setValue(t).setBackground(CH).setFontColor(GOLD).setFontWeight('bold').setFontSize(14).setFontFamily('Arial').setVerticalAlignment('middle');
      b.merge().setValue(sub).setBackground(CH).setFontColor('#CCCCCC').setFontSize(10).setFontFamily('Arial');
      sh.getRange(3,1,1,w).setBackground(GOLD);sh.setRowHeight(1,30);sh.setRowHeight(2,20);sh.setRowHeight(3,4)};
    const head=(sh,H,widths)=>{const h=sh.getRange(4,1,1,H.length);h.setValues([H]).setBackground(CH).setFontColor('#FFFFFF').setFontWeight('bold').setFontFamily('Arial').setFontSize(10).setWrap(true).setVerticalAlignment('middle');
      sh.setRowHeight(4,34);widths.forEach((w,i)=>sh.setColumnWidth(i+1,w));sh.setFrozenRows(4)};
    const body=(sh,rows,w)=>{if(!rows.length){sh.getRange(5,1).setValue('Nothing here this week.').setFontColor('#777777');return}
      const r=sh.getRange(5,1,rows.length,w);r.setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
      r.setBackgrounds(rows.map((_,i)=>Array(w).fill(i%2?BAND:'#FFFFFF')));r.setBorder(null,null,true,null,null,true,LINE,SpreadsheetApp.BorderStyle.SOLID)};
    const put=(sh,list,sub)=>{const w=COLS.length;title(sh,'640 Dallas · Driver Scorecard · '+label,sub,w);head(sh,COLS.map(c=>c[0]),COLS.map(c=>c[1]));
      const rows=list.map(r=>COLS.map(c=>c[2](r)));body(sh,rows,w);if(!rows.length)return;sh.getRange(5,1,rows.length,w).setValues(rows);
      COLS.forEach((c,i)=>{if(c[3])sh.getRange(5,i+1,rows.length,1).setNumberFormat(c[3])});
      const bg=rows.map((row,k)=>row.map((v,i)=>COLS[i][4]?gc(v)[0]:(k%2?BAND:'#FFFFFF'))),fc=rows.map(row=>row.map((v,i)=>COLS[i][4]?gc(v)[1]:CH));
      const rg=sh.getRange(5,1,rows.length,w);rg.setBackgrounds(bg).setFontColors(fc);
      COLS.forEach((c,i)=>{if(c[4])sh.getRange(5,i+1,rows.length,1).setHorizontalAlignment('center').setFontWeight('bold')});
      sh.getRange(5,2,rows.length,1).setFontWeight('bold');sh.getRange(5,5,rows.length,1).setFontWeight('bold');
      const wi=COLS.findIndex(c=>c[0]==='Why'),vi=COLS.findIndex(c=>c[0]==='vs last week');
      sh.getRange(5,wi+1,rows.length,1).setFontColors(list.map(r=>['DF'.includes(dscGrade(r.s.all))?RED:CH])).setWrap(true);
      sh.getRange(5,vi+1,rows.length,1).setFontColors(list.map(r=>[r.d!=null&&r.d<=-5?RED:CH]));
      };
    const cnt={A:0,B:0,C:0,D:0,F:0};R.forEach(r=>cnt[dscGrade(r.s.all)]++);
    const sub=`${R.length} drivers · A ${cnt.A} · B ${cnt.B} · C ${cnt.C} · D ${cnt.D} · F ${cnt.F} · from THD Driver Level Metrics · ADL not included`;
    const first=ss.getSheets()[0];first.setName('Overall');put(first,byScore,sub);
    [...new Set(R.map(r=>r.g).filter(Boolean))].sort().forEach(g=>{const l=byScore.filter(r=>r.g===g),avg=l.reduce((a,r)=>a+r.s.all,0)/(l.length||1);put(ss.insertSheet(g),l,`${g} · ${l.length} drivers · average ${avg.toFixed(1)} (${dscGrade(avg)})`)});
    put(ss.insertSheet('Needs action'),R.filter(r=>'DF'.includes(dscGrade(r.s.all))),'Drivers who scored D or F this week, lowest first');
    /* missed DVIRs: one row per driver with pre/post counts, then the day-by-day list */
    const dv=ss.insertSheet('Missed DVIRs'),DH=['Driver','Group','Manager','Pre-trip','Post-trip','Days'],DW=[170,64,150,64,64,520];
    title(dv,'640 Dallas · Missed DVIRs · '+label,`${D.length} driver${D.length===1?'':'s'} missed a DVIR · from the daily Samsara DVIR report`,DH.length);head(dv,DH,DW);
    const drows=D.map(o=>[o.n+(o.linked?'':' (not on roster)'),o.g,o.m.join(', '),o.pre,o.post,o.days.map(x=>String(x.date).replace(/\/\d{4}$/,'')+' '+x.type+(x.veh?' ('+x.veh+')':'')).join(', ')]);
    body(dv,drows,DH.length);if(drows.length){dv.getRange(5,1,drows.length,DH.length).setValues(drows);dv.getRange(5,1,drows.length,1).setFontWeight('bold');
      dv.getRange(5,4,drows.length,2).setHorizontalAlignment('center').setFontWeight('bold').setFontColors(drows.map(r=>[r[3]?RED:CH,r[4]?RED:CH]));dv.getRange(5,6,drows.length,1).setWrap(true).setFontColor('#555555')}
    SpreadsheetApp.flush();
    const blob=UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/'+ss.getId()+'/export?format=xlsx',{headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()}}).getBlob();
    return blob.setName('640 Driver Scorecard '+fw+'.xlsx')}
  finally{DriveApp.getFileById(ss.getId()).setTrashed(true)}}
/* --- hand off to the Power Automate flow (body.html first, then the Excel) --- */
/* Gmail subjects max out at 250 characters, so Estes addresses go short: "Mitchell.Finch~" = manager1@example.com.
   The flow turns ~ back into @estes-express.com on To and CC. */
const scShort_=a=>a.map(x=>String(x).trim().replace(/@estes-express\.com$/i,'~')).join(';');
function scSend_(kind,label,to,html,xlsx,cc){const att=[Utilities.newBlob(html,'text/html','body.html')];if(xlsx)att.push(xlsx);
  let subj='640 SCORECARD '+kind+' || '+label+' || '+scShort_(to)+' || '+scShort_(cc||[]);
  if(subj.length>250)subj='640 SCORECARD '+kind+' || '+label+' (too many people for one email: check Settings) || '+scShort_([SC_FLOW_TO])+' || '+scShort_(['sr.manager@example.com']);
  GmailApp.sendEmail(SC_FLOW_TO,subj,'Weekly scorecard for the "640 Scorecard to managers" flow. Do not reply.',{attachments:att,name:'640 Hub'})}
/* --- Driver Issues for low scores (Settings › Managers › "Add scorecard issues every Monday") ---
   D or F, or C two weeks in a row; 2+ routes that week; ADL and terminated already left out of the scores.
   First time = Coaching. Tripped again within the watch window after a closed one = the next step up.
   Still open from last week = the new week is added to that issue (no second issue). */
const SC_TYPE='Scorecard - review',SC_STEPS=['Coaching','Verbal','Written','Final'];
function scPrevCode_(code){const d=fiscalWeek(code).start;d.setDate(d.getDate()-1);return fiscalOf(d).code}
function scIssues_(code,R){if(String(S.cfg['scorecard issues']||'')!=='yes')return 0;
  const weeks=Math.max(1,+S.cfg['scorecard watch weeks']||4),fw='FW'+String(code).slice(-2),prev={};
  scRows_(scPrevCode_(code)).forEach(r=>prev[r.n]=dscGrade(r.s.all));
  const sh=SpreadsheetApp.openById(HUB_ID).getSheetByName('Driver Issues'),today=Utilities.formatDate(new Date(),SC_TZ,'M/d/yyyy'),win=new Date();win.setDate(win.getDate()-weeks*7);
  let n=0;
  R.forEach(r=>{const g=dscGrade(r.s.all);if(!(r.o.rt>=2))return;
    const trip='DF'.includes(g)||(g==='C'&&'CDF'.includes(prev[r.n]||'-'));if(!trip)return;
    const mine=S.issues.filter(i=>i.name===r.n&&i.type===SC_TYPE);if(mine.some(i=>String(i.what).includes(fw+' ')))return;
    const line=`${fw} ${g} ${r.s.all.toFixed(1)}${g==='C'?' (2nd week C)':''} · ${r.why||'see scorecard'}`;
    const open=mine.find(i=>i.open==='Open');
    if(open){const what=open.what+' · Again '+line;dbIssue_(open,{what_happened:what},open.what);sh.getRange(open.row,5).setValue(what);open.what=what;n++;return}
    const last=mine.filter(i=>i.open==='Closed'&&SC_STEPS.includes(i.action)&&pd(i.closed||i.date)&&pd(i.closed||i.date)>=win).sort((a,b)=>pd(b.closed||b.date)-pd(a.closed||a.date))[0];
    const sug=last?SC_STEPS[Math.min(3,SC_STEPS.indexOf(last.action)+1)]:'Coaching';
    const what=`${line} · Suggested: ${sug}${last?` (had ${last.action} ${last.closed||last.date}, tripped again within ${weeks} weeks)`:''}`;
    const nw=[today,r.n,'',SC_TYPE,what,'','','Open',''];dbIssueAdd_(nw);const row=sh.getLastRow()+1;sh.getRange(row,1,1,9).setValues([nw]);S.issues.push({row,date:today,name:r.n,type:SC_TYPE,what,action:'',open:'Open'});n++});
  return n}
/* test: the flow sends the scorecard from Outlook to the hub Gmail, so the attachment can be checked after the round trip */
function scTestGmail(){scLoad_();const code=scLastWeekCode_(),out=scBuild_(code);scSend_('SEND',scWeekLabel_(code),['admin.signin@example.com'],out.html,out.xlsx,[])}
/* pull the newest Driver Level Metrics into the hub now (same as the Monday job does) */
function scPullNow(){scDaily_()}

/* ===== Hiring emails → Incoming tab, every 5 minutes (hireTick). =====
   The "640 Hiring to Gmail" flow sends each 640 hiring email from Dave's Outlook to this Gmail with the subject
   "640 HIRING || <original subject>". This reads them with the same parser as the hub (hub-hireparse.js) and keeps only
   name, position, group, stage and dates on the Incoming tab. It does not send email or change Gmail. Run hireSetup once. */
const HIRE_Q='subject:"640 HIRING" newer_than:5d';
function hireSetup(){ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='hireTick')ScriptApp.deleteTrigger(t)});
  ScriptApp.newTrigger('hireTick').timeBased().everyMinutes(5).create();hireTick()}
function hireTick(){const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return;const P=PropertiesService.getScriptProperties();let n=0,add=0,err='',skip=[];try{skip=JSON.parse(P.getProperty('hireSkip')||'[]')}catch(e){}
  try{const since=+P.getProperty('hireAt')||0;let cur={};try{cur=JSON.parse(P.getProperty('hireCur')||'{}')}catch(e){}
    const msgs=[];GmailApp.search(HIRE_Q,0,100).forEach(t=>t.getMessages().forEach(m=>{const at=m.getDate().getTime();if(at>since&&/^\s*640 HIRING\s*\|\|/i.test(m.getSubject()||'')&&!/AFM REPORT/i.test(m.getSubject()||''))msgs.push(m)}));
    msgs.sort((a,b)=>a.getDate()-b.getDate());
    if(msgs.length){const sh=SpreadsheetApp.openById(HUB_ID).getSheetByName('Incoming'),last=Math.max(sh.getLastRow(),1);
      const V=last>1?sh.getRange(2,1,last-1,16).getDisplayValues():[];const inc=V.map((r,i)=>({row:i+2,key:r[0],name:r[1],status:r[7],start:r[8],last:r[9],dec:r[10],when:r[12],ds:r[13],r}));
      const touch={};let next=last+1,top=since;
      msgs.forEach(m=>{top=Math.max(top,m.getDate().getTime());
        const r={t:m.getDate().toISOString(),s:hn(String(m.getSubject()).replace(/^\s*640 HIRING\s*\|\|\s*/i,'')),p:hn(hireText_(m)).slice(0,6000)};
        const h=hMsg(r,cur);if(!h){skip.push({t:r.t,s:String(r.s).slice(0,120)});return}n++;
        let x=inc.find(y=>y.key===h.key||String(y.name).toLowerCase()===h.key);
        if(!x){const z=hNew(h);x={isNew:true,row:next++,key:z.key,name:z.name,status:z.status,start:z.start,last:z.last,dec:'',when:'',ds:z.ds,r:[z.key,z.name,z.epos,z.group,z.pos,z.via,z.loc,z.status,z.start,z.last,'','','',z.ds,'','']};inc.push(x);add++}
        else{const was=x.status;hFold(x,h);if(hSetKeep(x.dec,x.when,h.t))x.status=was}
        /* marked not coming or removed, then a newer email: back in process */
        const wi=String(x.when).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/),wiso=wi?wi[3]+'-'+wi[1].padStart(2,'0')+'-'+wi[2].padStart(2,'0'):'';
        if((String(x.dec).indexOf('Not coming')===0||(x.dec==='Removed - checked'&&x.status!=='Removed'))&&wiso&&String(h.t).slice(0,10)>wiso){x.dec='Back in process (was '+x.dec+' '+x.when+')';x.when='';x.r[11]=''}
        touch[x.row]=x});
      const save=[];
      Object.keys(touch).forEach(k=>{const x=touch[k],r=x.r.slice();r[7]=x.status;r[8]=x.start;r[9]=x.last;r[10]=x.dec;r[12]=x.when;r[13]=x.ds;
        const old=x.isNew?null:V[x.row-2],set=dbIncSet_(r.slice(0,14),old);if(!old||Object.keys(set).length)save.push({match:{inc_key:r[0]},set:set,add:!old});
        sh.getRange(x.row,1,1,14).setValues([r.slice(0,14)])});
      if(save.length)dbRpc_('hub_s_save',{p_table:'incoming',p_rows:save});   /* the hub reads Incoming from the database */
      P.setProperty('hireAt',String(top));P.setProperty('hireCur',JSON.stringify(cur).slice(0,8000))}
  }catch(e){err=String(e&&e.message||e)}
  /* hiring emails the reader couldn't understand: kept so the hub can list them for Dave and Erik */
  skip=skip.filter(x=>Date.now()-Date.parse(x.t)<14*864e5).slice(-15);try{P.setProperty('hireSkip',JSON.stringify(skip))}catch(e){}
  try{if(typeof afmRead_==='function')afmRead_()}catch(e){err=err||('AFM report: '+e.message)}
  try{cfgSet_('Hiring read',JSON.stringify({at:Date.now(),n:n,add:add,err:err,skip:skip}))}catch(e){}
  lock.releaseLock()}
/* the flow attaches the original as hiring.eml (GmailApp's getAttachments() skips attached emails, so read the raw mail
   with the inbox code's parts_/latin_). Plain text part first, else the HTML with the tags taken out. */
function hireText_(m){let txt='',html='';
  const go=(raw,d)=>parts_(raw,[]).forEach(p=>{if(/\.eml$/i.test(p.name)||p.type==='message/rfc822')go(latin_(p.bytes()),d+1);
    else if(d>0&&p.type==='text/plain'&&!txt)txt=Utilities.newBlob(p.bytes()).getDataAsString();
    else if(d>0&&p.type==='text/html'&&!html)html=Utilities.newBlob(p.bytes()).getDataAsString()});
  try{go(m.getRawContent(),0)}catch(e){}
  if(!txt&&html)txt=html.replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/tr>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
  return txt||m.getPlainBody()}

/* ===== Edits made straight in the Google Sheet (Dave, 12/21/2026) =====
   The hub logs its own changes. This logs changes someone types directly into the 640 – Operations sheet, so they show
   in History and on Dave and Erik's to-do. Run hubEditSetup() once to turn it on. */
const EDIT_SKIP_=/^(Change Log|Settings|Routes|Approvals)$/;
function hubEditSetup(){if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='hubEdit'))ScriptApp.newTrigger('hubEdit').forSpreadsheet(HUB_ID).onEdit().create();return 'on'}
function hubEdit(e){try{if(!e||!e.range)return;const sh=e.range.getSheet(),name=sh.getName();if(EDIT_SKIP_.test(name))return;
  const r=e.range.getRow(),c=e.range.getColumn(),nr=e.range.getNumRows(),nc=e.range.getNumColumns(),hr=name==='Attendance'?2:1;if(r<=hr)return;
  const head=sh.getRange(hr,1,1,sh.getLastColumn()).getDisplayValues()[0],who=(e.user&&e.user.getEmail&&e.user.getEmail())||'';
  const rec=row=>{const v=sh.getRange(row,1,1,2).getDisplayValues()[0];return name==='Attendance'||name==='Attendance Archive'||name==="Driver Issues"?v[1]+' '+v[0]:(v[1]||v[0]||('row '+row))};
  const when=Utilities.formatDate(new Date(),'America/Chicago','M/d/yyyy, h:mm:ss a'),out=[];
  if(nr===1&&nc===1)out.push([when,who||'(in the sheet)',name,rec(r),(head[c-1]||('column '+c))+' (edited in the sheet)',e.oldValue==null?'':String(e.oldValue),e.value==null?String(e.range.getDisplayValue()):String(e.value)]);
  else out.push([when,who||'(in the sheet)',name,nr===1?rec(r):`rows ${r}-${r+nr-1}`,`${nr*nc} cells pasted or cleared (edited in the sheet)`,'',String(e.range.getDisplayValues().map(x=>x.join(' | ')).join(' / ')).slice(0,300)]);
  const log=SpreadsheetApp.openById(HUB_ID).getSheetByName('Change Log');log.getRange(log.getLastRow()+1,1,out.length,7).setValues(out)}catch(err){console.warn(err)}}

/* ===== Applicants from the nightly AFM report → Applicants tab (runs inside hireTick, every 5 minutes) =====
   Allie Butterworth sends "Daily Salesforce Report - AFM REPORT" most weeknights. The "640 Hiring to Gmail" flow sends it here
   as "640 HIRING || ... AFM REPORT". This opens the Excel file, keeps ONLY the 640 rows and ONLY: name, position, group,
   recruiter, the four check statuses (MVR, background, drug test, clearinghouse), which step is pending and since when.
   No other markets, no recruiter comments (only "applicant hasn't started it"), nothing else. The tab is rewritten each night.
   Applicants!A name, B position, C group, D recruiter, E MVR, F background, G drug test, H clearinghouse, I waiting on, J since,
   K first seen, L report time, M what's holding it up. Applicants!O1 = last read (JSON). */
const AFM_Q='subject:"AFM REPORT" newer_than:4d';
const AFM_STEPS=[['MVR',4],['Background',5],['Drug test',6],['Clearinghouse',7]];
const afmDone_=v=>/^(passed|eligible|n\/a|na|clear|cleared)$/i.test(String(v||'').trim());
/* grid = array of rows (arrays of cell text). Returns the 640 rows in our shape. */
function afmParse_(grid){const hi=grid.findIndex(r=>r.some(c=>/^market location$/i.test(String(c||'').trim())));if(hi<0)throw new Error('no Market Location column');
  const H=grid[hi].map(c=>String(c||'').trim().toLowerCase()),col=n=>H.indexOf(n);
  const c={first:col('first name'),last:col('last name'),mkt:col('market location'),mvr:col('mvr'),bg:col('background check'),dt:col('drug test'),ch:col('clearinghouse'),pos:col('position'),com:col('general comments'),seg:col('market segment'),rec:col('driver onboarding recruiter')};
  const g=(r,k)=>c[k]<0?'':String(r[c[k]]==null?'':r[c[k]]).trim();
  return grid.slice(hi+1).filter(r=>/\b640\b/.test(g(r,'mkt'))).map(r=>{
    const name=(g(r,'first')+' '+g(r,'last')).replace(/\s+/g,' ').trim(),st={MVR:g(r,'mvr'),Background:g(r,'bg'),'Drug test':g(r,'dt'),Clearinghouse:g(r,'ch')};
    const wait=Object.keys(st).filter(k=>!afmDone_(st[k])),seg=g(r,'seg');
    const notStarted=/not started by applicant/i.test(g(r,'com'));
    const lc=w=>w==='MVR'?w:w.toLowerCase(),hold=!wait.length?'Ready for DocuSign':notStarted?'Applicant has not started the '+lc(wait[0]):'Waiting on '+wait.map(lc).join(', ');
    return {name,pos:g(r,'pos')||'',group:/dfs/i.test(seg)?'DFS':/pro ?hub/i.test(seg)?'ProHub':'FDC',rec:g(r,'rec'),st,wait:wait[0]||'',hold}}).filter(x=>x.name)}
function afmGrid_(bytes){const files=Utilities.unzip(Utilities.newBlob(bytes,'application/zip')),f=n=>files.find(b=>b.getName()===n);
  const ns=XmlService.getNamespace('http://schemas.openxmlformats.org/spreadsheetml/2006/main');
  const txt=el=>{let s='';const walk=e=>{e.getChildren().forEach(k=>{if(k.getName()==='t')s+=k.getText();else walk(k)})};walk(el);return s};
  const ss=f('xl/sharedStrings.xml')?XmlService.parse(f('xl/sharedStrings.xml').getDataAsString()).getRootElement().getChildren('si',ns).map(txt):[];
  const sheet=f('xl/worksheets/sheet1.xml')||files.find(b=>/^xl\/worksheets\/sheet\d+\.xml$/.test(b.getName()));
  const rows=XmlService.parse(sheet.getDataAsString()).getRootElement().getChild('sheetData',ns).getChildren('row',ns);
  const ci=ref=>{const m=String(ref).match(/^[A-Z]+/)[0];let n=0;for(const ch of m)n=n*26+ch.charCodeAt(0)-64;return n-1};
  return rows.map(r=>{const out=[];r.getChildren('c',ns).forEach(c=>{const t=c.getAttribute('t'),v=c.getChild('v',ns),i=ci(c.getAttribute('r').getValue());
    out[i]=t&&t.getValue()==='s'?ss[+v.getText()]:t&&t.getValue()==='inlineStr'?txt(c):v?v.getText():''});return out})}
function afmXlsx_(m){let found=null;const go=(raw,d)=>parts_(raw,[]).forEach(p=>{if(found)return;if(/\.eml$/i.test(p.name)||p.type==='message/rfc822')go(latin_(p.bytes()),d+1);else if(/\.xlsx$/i.test(p.name))found=p.bytes()});
  go(m.getRawContent(),0);return found}
function afmRead_(){const P=PropertiesService.getScriptProperties(),since=+P.getProperty('afmAt')||0;let m=null;
  GmailApp.search(AFM_Q,0,20).forEach(t=>t.getMessages().forEach(x=>{if(/AFM REPORT/i.test(x.getSubject()||'')&&x.getDate().getTime()>since&&(!m||x.getDate()>m.getDate()))m=x}));
  if(!m)return;const book=SpreadsheetApp.openById(HUB_ID),sh=book.getSheetByName('Applicants');let info={at:Date.now(),report:m.getDate().getTime(),n:0,err:''};
  try{const b=afmXlsx_(m);if(!b)throw new Error('no Excel file in the email');const L=afmParse_(afmGrid_(b)),today=Utilities.formatDate(new Date(),'America/Chicago','M/d/yyyy');
    const last=sh.getLastRow(),old=last>1?sh.getRange(2,1,last-1,13).getDisplayValues():[],byName={};old.forEach(r=>byName[String(r[0]).toLowerCase()]=r);
    const rep=Utilities.formatDate(m.getDate(),'America/Chicago','M/d/yyyy h:mm a');
    const rows=L.map(x=>{const o=byName[x.name.toLowerCase()];return [x.name,x.pos,x.group,x.rec,x.st.MVR,x.st.Background,x.st['Drug test'],x.st.Clearinghouse,x.wait,o&&o[8]===x.wait&&o[9]?o[9]:today,o&&o[10]?o[10]:today,rep,x.hold]});
    if(last>1)sh.getRange(2,1,last-1,13).clearContent();if(rows.length)sh.getRange(2,1,rows.length,13).setNumberFormat('@').setValues(rows);info.n=rows.length;
    /* the hub reads Applicants from the database. An empty report never wipes the list there. */
    if(rows.length){const F=['applicant','position','grp','recruiter','mvr','background','drug_test','clearinghouse','waiting_on','since','first_seen','report','holding_up'];
      dbRpc_('hub_s_applicants',{p_rows:rows.map(r=>{const o={};F.forEach((f,i)=>o[f]=dbTxt_(r[i]));return o}),p_info:null})}}
  catch(e){info.err=String(e.message||e)}
  sh.getRange('O1').setValue(JSON.stringify(info));try{cfgSet_('AFM read',JSON.stringify(info))}catch(e){}P.setProperty('afmAt',String(m.getDate().getTime()))}

/* ===== Database bridge (Dave, 12/22/2026) =====
   The hub reads its own database now, not the sheet. So everything these scripts save goes to the database too:
   Settings (Inbox status, Hiring read, AFM read), Incoming, Applicants, Driver Issues, Driver Metrics, Driver Stops, DVIR.
   The sheet still gets the same write; the 5-minute backup keeps it matched to the database.
   The database password ("dbToken") lives only in this project's Script Properties, never in the hub code on GitHub. */
const DB_URL='https://iedwutgkhwvueqwcadsm.supabase.co';
const DB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImllZHd1dGdraHd2dWVxd2NhZHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MjMzMDksImV4cCI6MjExMzQ5OTMwOX0.YypUqz50SrhAdclR3Rhjk1L63T4eMRTrhG4ugskhprQ';
function dbRpc_(fn,body){const tok=PropertiesService.getScriptProperties().getProperty('dbToken');if(!tok)throw new Error('database token is not set in Script Properties (dbToken)');
  const r=UrlFetchApp.fetch(DB_URL+'/rest/v1/rpc/'+fn,{method:'post',contentType:'application/json',muteHttpExceptions:true,headers:{apikey:DB_KEY,Authorization:'Bearer '+DB_KEY},payload:JSON.stringify(Object.assign({p_token:tok},body||{}))});
  if(r.getResponseCode()>=300)throw new Error('database '+fn+' '+r.getResponseCode()+': '+r.getContentText().slice(0,200));const t=r.getContentText();return t?JSON.parse(t):null}
function dbIso_(v){if(v instanceof Date)return Utilities.formatDate(v,'America/Chicago','yyyy-MM-dd');const s=String(v==null?'':v).trim();
  const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);if(m){const y=m[3].length===2?2000+(+m[3]):+m[3];return y+'-'+('0'+m[1]).slice(-2)+'-'+('0'+m[2]).slice(-2)}
  const i=s.match(/^\d{4}-\d{2}-\d{2}/);return i?i[0]:null}
function dbTxt_(v){const s=String(v==null?'':v).trim();return s===''?null:s}
function dbColL_(n){let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s}
/* grid tabs keep what the sheet shows: dates as M/D/YYYY text, numbers as numbers */
function dbCells_(vals,c0,keepBlank){const c={};(vals||[]).forEach((v,j)=>{if((v===''||v==null)&&!keepBlank)return;c[dbColL_(c0+j)]=v instanceof Date?Utilities.formatDate(v,'America/Chicago','M/d/yyyy'):(v==null?'':v)});return c}
function dbGridAppend_(tab,rows){return dbRpc_('hub_s_grid_append',{p_tab:tab,p_rows:rows.map(r=>dbCells_(r,1,false))})}
function dbGridPut_(tab,row,vals,c0){return dbRpc_('hub_s_grid',{p_tab:tab,p_rows:[{r:row,c:dbCells_(vals,c0||1,true)}]})}
/* Incoming: sheet columns A..N, in order */
const DB_INC=['inc_key','name','email_position','grp','hub_position','hired_through','location','status','start_date:d','last_email','decision','decided_by','decided_at','docusign_sent'];
function dbIncSet_(row,old){const set={};row.forEach((v,i)=>{if(i>=DB_INC.length)return;if(old&&String(old[i]==null?'':old[i])===String(v==null?'':v))return;const [f,k]=DB_INC[i].split(':');set[f]=k==='d'?dbIso_(v):dbTxt_(v)});return set}
/* Driver Issues: match one record by what the scripts know about it */
function dbIssue_(i,set,oldWhat){return dbRpc_('hub_s_save',{p_table:'driver_issues',p_rows:[{match:{issue_date:dbIso_(i.date),name:i.name,issue_type:i.type,what_happened:oldWhat==null?i.what:oldWhat},set:set,add:false}]})}
function dbIssueAdd_(r){return dbRpc_('hub_s_save',{p_table:'driver_issues',p_rows:[{match:{issue_date:dbIso_(r[0]),name:r[1],issue_type:r[3],what_happened:r[4]},set:{grp:dbTxt_(r[2]),action_taken:dbTxt_(r[5]),manager:dbTxt_(r[6]),status:dbTxt_(r[7])||'Open',closed_date:dbIso_(r[8])},add:true}]})}
/* quick check: run by hand to see the database answers */
function dbTest(){const c=dbRpc_('hub_s_cfg_get',{});Logger.log('database OK. Inbox status: '+c['inbox status']+' | Hiring read: '+String(c['hiring read']).slice(0,80))}

