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
