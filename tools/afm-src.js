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
