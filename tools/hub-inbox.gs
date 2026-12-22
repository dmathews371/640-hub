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
    /* the database is where the hub reads these now (Dave 12/22). Same Gmail id is never saved twice; a newer copy of the same report on the same day replaces the older one. */
    inboxDbSeed_(sh);const inDb=new Set(dbRpc_('hub_s_inbox_ids',{p_since:Date.now()-5*864e5})||[]);
    const label=GmailApp.getUserLabelByName(LABEL)||GmailApp.createLabel(LABEL);
    GmailApp.search(QUERY,0,100).forEach(t=>{let any=false;
      t.getMessages().forEach(m=>{const subj=m.getSubject()||'';if(!/640 (ROUTES|THD)/i.test(subj))return;any=true;
        const id=m.getId();if(have.has(id)&&inDb.has(id))return;
        const b64=Utilities.base64Encode(slimEml_(m));const chunks=[];for(let i=0;i<b64.length;i+=CHUNK)chunks.push(b64.slice(i,i+CHUNK));
        if(!inDb.has(id)){dbRpc_('hub_s_inbox_put',{p_rows:[{id:id,subj:subj,ts:m.getDate().getTime(),kind:kind_(subj),n:chunks.length,data:b64}]});inDb.add(id)}
        if(!have.has(id)){const need=5+chunks.length;if(sh.getMaxColumns()<need)sh.insertColumnsAfter(sh.getMaxColumns(),need-sh.getMaxColumns());
          sh.appendRow([id,subj,m.getDate().getTime(),kind_(subj),chunks.length].concat(chunks));have.add(id)}n++});
      if(any)t.addLabel(label)});
    cleanup_(sh);try{dbRpc_('hub_s_inbox_clean',{p_days:KEEP_DAYS})}catch(e){}
    if(Date.now()-(+p.getProperty('shared')||0)>6*3600e3){shareSync_();p.setProperty('shared',String(Date.now()))}
    p.setProperty('last',String(Date.now()));
  }catch(e){err=String(e&&e.message||e)}
  try{cfgSet_('Inbox status',JSON.stringify({at:Date.now(),n:n,err:err,ok:err?(+p.getProperty('okAt')||0):Date.now()}));if(!err)p.setProperty('okAt',String(Date.now()))}catch(e){}
  lock.releaseLock();
}
/* first run: copy what the inbox sheet already holds into the database (oldest first, so the newest copy of each report wins) */
function inboxDbSeed_(sh){const p=PropertiesService.getScriptProperties();if(p.getProperty('dbSeeded2'))return;const n=sh.getLastRow()-1;
  const t0=Date.now();if(n>0){const cols=sh.getLastColumn(),v=sh.getRange(2,1,n,cols).getValues().filter(r=>r[0]).sort((a,b)=>(+a[2])-(+b[2]));
    const got=new Set(dbRpc_('hub_s_inbox_ids',{p_since:0})||[]);
    v.forEach(r=>{if(got.has(String(r[0]))||Date.now()-t0>240000)return;const k=+r[4]||0;dbRpc_('hub_s_inbox_put',{p_rows:[{id:String(r[0]),subj:String(r[1]),ts:+r[2],kind:String(r[3]||''),n:k,data:r.slice(5,5+k).join('')}]})})}
  if(Date.now()-t0<=240000)p.setProperty('dbSeeded2',String(Date.now()))}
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
/* Settings live in the database (the hub's source). The Google Sheet is only the backup. */
function cfg_(){const o={};dbRead_('settings').forEach(r=>{if(r[0])o[String(r[0]).trim().toLowerCase()]=String(r[1]||'').trim()});return o}
/* Settings saves go to the database (the hub reads them there); the sheet gets them from the backup */
function cfgSet_(k,val){dbRpc_('hub_s_cfg_set',{p_key:String(k),p_val:String(val)})}
