/* ===== Hiring emails: one parser shared by the hub (Settings › Check hiring emails) and the Apps Script that reads them
   from Gmail every 5 minutes (tools/build_sc_gs.py copies these functions). Keeps only name, position, group, stage and dates.
   Rule (Dave, 12/21/2026): once the DocuSign is sent, the hire can start as soon as the next business day. ===== */
var HSTAGES=[['Removed',/\bREMOVED\b|Terminated in THD|removed from the account|found employment elsewhere|does not meet our criteria to be badged/i],['Started',/started today/i],['Start date set',/Start date (entered|added|updated)|Start date \S+ entered|confirmed the start date|Start Date:/i],['Paperwork sent',/Docusign/i],['Safety approved',/Safety is approved/i],['Background',/Background (Eligible|in progress|request|has returned)/i]];
function hn(s){return String(s==null?'':s).replace(/_x000D_/g,' ').replace(/\s+/g,' ').trim()}
function hTitle(s){return s===s.toUpperCase()?s.toLowerCase().replace(/\b\w/g,function(c){return c.toUpperCase()}):s}
/* lower = further along; Applied is last */
function hRank(st){for(var i=0;i<HSTAGES.length;i++)if(HSTAGES[i][0]===st)return i;return HSTAGES.length}
/* the email's day in Dallas, M/D/YYYY */
function hDay(t){var d=new Date(t);if(isNaN(d))return '';return d.toLocaleDateString('en-US',{timeZone:'America/Chicago',year:'numeric',month:'numeric',day:'numeric'})}
/* next Monday–Friday after a M/D/YYYY day */
function hNextBiz(s){var m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!m)return '';var d=new Date(+m[3],+m[1]-1,+m[2]);
  do{d.setDate(d.getDate()+1)}while(d.getDay()===0||d.getDay()===6);return (d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()}
/* one email -> who it is about and what it says. cur remembers "Candidate:" renames per subject. null if not a 640 hiring email. */
function hMsg(r,cur){var s=r.s;if(s.indexOf('640')<0)return null;
  var m2=s.match(/Contractor People Source\)\s*-\s*([^-]+?)\s*(-|$)/),m=s.match(/640[^()]*?\bUL\s+(.*?)\s*\(([^)]+)\)\s*(.*)$/),name,pos,tail,via;
  var m3=null,sp=s.replace(/^((re|fw|fwd)\s*:\s*|\[[^\]]*\]\s*)+/gi,'').split(/\s+-\s+/);
  /* "640 - Estes Application -First Last - Pro Hub - Office Clerk/Dispatcher" (office and dispatch hires) */
  var m4=s.replace(/^((re|fw|fwd)\s*:\s*|\[[^\]]*\]\s*)+/gi,'').match(/^640\s*-\s*Estes Application\s*-\s*([A-Za-z'.]+(?:\s+[A-Za-z'.]+){1,3})\s+-\s+(.+?)\.?$/i);
  /* a name is 2-4 capitalized words and no everyday words ("640 - Prohub - Ran short today" isn't a hire, Dave 12/23) */
  var hJunk=/\b(excel|spreadsheet|report|list|attached|attachment|form|forms|application|applicant|candidate|today|tomorrow|tonight|update|schedule|hiring|request|document|file|roster|unassigned|position|positions|opening|openings)\b/i;
  var hNameOk=function(n){n=String(n||'').trim();return /^[A-Z][A-Za-z'.-]*(\s+[A-Z][A-Za-z'.-]*){1,3}$/.test(n)&&!hJunk.test(n)&&!/\b(short|ran|need|needs|needed|route|routes|call|meeting|help|hire|drivers|staff|out|off|issue|please|fyi|coverage|week|day|shift|load|loads|truck|trucks)\b/i.test(n)};
  if(sp.length>=3&&sp[0].trim()==='640'&&hNameOk(sp[2]))m3=[0,sp[1],sp[2].trim(),sp.slice(3).join(' - ')];
  if(m2){name=m2[1];pos='CDL FDC Flatbed';tail='FDC';via='People Source'}
  else if(m&&/^pro\s*-?\s*hub$/i.test(m[2].trim())){var nm=m[3].match(/^\s*-\s*([A-Za-z'.]+(?:\s+[A-Za-z'.]+){1,3})/);if(!nm)return null;name=nm[1];pos='Pro Hub '+m[1];tail='FDC';via='Estes'}
  else if(m&&!/Contractor/.test(m[2])){name=m[2];pos=m[1];tail=m[3];via='Estes'}
  else if(m3&&/pro[\s-]*hub|flatbed|driver|helper|adl|relay|shuttle/i.test(m3[1])){name=m3[2];pos=m3[1].replace(/pro[\s-]*hub/i,'Pro Hub');tail=m3[3].replace(/\s*-\s*THD\b.*$/i,'').replace(/\(re-?hire\)/i,'');via='Estes'}
  else if(m4){name=m4[1];pos=m4[2].replace(/pro[\s-]*hub/i,'Pro Hub');tail='';via='Estes'}
  else return null;
  name=hTitle(hn(name));if(hJunk.test(name))return null;var subj=s.replace(/^((re|fw|fwd)\s*:\s*|\[[^\]]*\]\s*)+/gi,'').toLowerCase();
  var c=r.p.match(/Candidate:\s*([A-Za-z'.-]+(?:\s+[A-Za-z'.-]+){1,3}?)\s+(Phone|Email|Manager)\b/i);
  if(c&&!hJunk.test(c[1])&&hTitle(hn(c[1])).toLowerCase()!==name.toLowerCase())cur[subj]=hTitle(hn(c[1]));
  if(cur[subj])name=cur[subj];
  var st='Applied';for(var i=0;i<HSTAGES.length;i++)if(HSTAGES[i][1].test(r.p)){st=HSTAGES[i][0];break}
  var sd=hStartIn(r.p,r.t);
  return {key:name.toLowerCase(),name:name,pos:hn(pos),tail:hn(tail),via:via,stage:st,sd:sd,ds:/docusign/i.test(r.p)?hDay(r.t):'',t:r.t}}
/* a start date written in the email: "Start Date: 1/5/2027", "Start date 1/3/27 entered in Salesforce", "start date change to 1/5",
   "start on 12/14". The last one written wins. No year: the email's year, or next year if that's more than 60 days back. */
function hStartIn(p,t){var re=/(?:Start date(?: entered in Salesforce| change to| changed to| of [A-Za-z]+day| was| for(?: [A-Za-z]+)?)?:?|start (?:him |her )?on|starting)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/ig,m,out='',e=new Date(t);if(isNaN(e))e=new Date();
  while((m=re.exec(p))){var y=m[3]?+m[3]:e.getFullYear();if(y<100)y+=2000;var d=new Date(y,+m[1]-1,+m[2]);if(!m[3]&&d<new Date(e.getTime()-60*864e5))d.setFullYear(y+1);
    if(+m[1]>=1&&+m[1]<=12&&+m[2]>=1&&+m[2]<=31)out=(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()}
  return out}
/* a new person from their first email */
function hNew(m){var P=m.pos.toUpperCase(),grp=P.indexOf('PRO HUB')>=0?'ProHub':/\bDFS\b/i.test(m.tail)?'DFS':'FDC';
  var hp=P.indexOf('PRO HUB HELPER')>=0?'ProHub Helper':P.indexOf('ADL DRIVER')>=0?'ADL - Driver':P.indexOf('ADL HELPER')>=0?'ADL - Helper':(P.indexOf('RELAY')>=0&&grp==='FDC')?'Relay Driver':/CLERK|DISPATCH/.test(P)?'FDC Clerk':'Driver';
  return {key:m.key,name:m.name,epos:m.pos,group:grp,pos:hp,via:m.via,loc:m.tail.replace(/^(FDC|DFS)\s*/i,'').replace(/^[ ()]+|[ ()]+$/g,''),status:m.stage,start:m.sd,last:String(m.t).slice(0,10),ds:m.ds}}
/* add a later email to what we know: the furthest stage wins, the latest written start date wins, the first DocuSign day stays */
function hFold(h,m){if(hRank(m.stage)<hRank(h.status))h.status=m.stage;if(m.sd)h.start=m.sd;if(m.ds&&!h.ds)h.ds=m.ds;var l=String(m.t).slice(0,10);if(l>h.last)h.last=l;return h}
/* a status Dave or Erik set by hand ("Set to …" in Decision) holds until an email newer than the day it was set */
function hSetKeep(dec,when,day){if(String(dec||'').indexOf('Set to ')!==0)return false;var w=String(when||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!w)return false;
  var wi=w[3]+'-'+('0'+w[1]).slice(-2)+'-'+('0'+w[2]).slice(-2);return String(day||'').slice(0,10)<=wi}
function hiresFromRows(rows){rows.sort(function(a,b){return String(a.t).localeCompare(String(b.t))});var th={},cur={},out=[];
  rows.forEach(function(r){var m=hMsg(r,cur);if(!m)return;if(th[m.key])hFold(th[m.key],m);else{th[m.key]=hNew(m);out.push(th[m.key])}});return out}
