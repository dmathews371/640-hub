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
