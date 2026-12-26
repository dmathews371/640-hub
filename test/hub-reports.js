/* ===== Weekly summary (print to PDF) ===== */
function weekSummary(){
  const end=pd(view.week),start=new Date(end);start.setDate(start.getDate()-6);end.setHours(23,59);
  const inWk=d=>{const x=pd(d);return x&&x>=start&&x<=end};
  const G=groupsAll(),att=S.att.filter(a=>inWk(a.date)).map(a=>({...a,p:person(a.name)||{}}));
  const act=S.people.filter(p=>p.status==='Active');
  const cnt=(g,c)=>att.filter(a=>(g==='All'||a.p.group===g)&&a.code===c).length;
  const names=[...new Set(att.map(a=>a.name))],pay=names.map(n=>payFor(n,view.week));
  const payG=g=>pay.filter(r=>r.via==='Estes'&&(g==='All'||r.group===g)).reduce((s,r)=>s+r.total,0);
  const hires=S.people.filter(p=>inWk(p.hire)),terms=S.people.filter(p=>p.status==='Terminated'&&inWk(p.term));
  const cont=S.people.filter(isCont),blank=att.filter(a=>!a.code).length;
  const repeat=names.map(n=>({n,g:(person(n)||{}).group||'',c:att.filter(a=>a.name===n&&codesOf('problem').includes(a.code)&&!a.exc)})).filter(x=>x.c.length>=2).sort((a,b)=>b.c.length-a.c.length);
  const th='background:#FFB81C;color:#2B2B2B;text-align:left;padding:5px 8px;font-size:11px;border-bottom:2px solid #2B2B2B';
  const td='padding:5px 8px;font-size:11.5px;border-bottom:1px solid #E3E0DA';
  const tbl=(h,rows)=>rows.length?`<table><tr>${h.map(x=>`<th style="${th}">${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td style="${td}">${c}</td>`).join('')}</tr>`).join('')}</table>`:'<p class="none">None this week.</p>';
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>640 Weekly Summary ${esc(view.week)}</title><style>
  @page{size:letter;margin:.5in}body{font:12px Calibri,Arial,sans-serif;color:#2B2B2B;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hd{background:#2B2B2B;color:#fff;padding:10px 14px;font-size:20px;font-weight:bold}.sub{background:#FFB81C;padding:5px 14px;font-size:12px}
  h2{font-size:14px;margin:14px 0 6px;border-left:4px solid #C8102E;padding-left:8px}table{border-collapse:collapse;width:100%}
  .k{display:flex;gap:10px;margin-top:10px}.k div{flex:1;border-top:3px solid #FFB81C;padding:6px 8px;background:#F7F5F1}.k b{display:block;font-size:20px}.k span{font-size:10.5px;color:#6B6B6B}
  .k .bad{border-top-color:#C8102E}.none{color:#6B6B6B;font-style:italic;margin:2px 0}.cols{display:flex;gap:16px}.cols>div{flex:1}
  </style></head><body>
  <div class="hd">640 Dallas | Weekly Summary</div><div class="sub">Week of ${fd(start)} to ${esc(view.week)} &nbsp;&bull;&nbsp; Made ${new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</div>
  <div class="k"><div><span>Active headcount</span><b>${act.length}</b></div><div><span>Call outs</span><b>${cnt('All','Call Out')}</b></div><div class="bad"><span>No call / no show</span><b>${cnt('All','No Call / No Show')}</b></div><div><span>Lates</span><b>${cnt('All','Late')}</b></div><div><span>Estes pay</span><b>${money(payG('All'))}</b></div></div>
  ${blank?`<p style="color:#C8102E;font-weight:bold;margin:8px 0 0">${blank} attendance entries this week have no code, so these numbers may be short.</p>`:''}
  <h2>By group</h2>${tbl(['Group','Active','Call outs','NCNS','Lates','Sick','Estes pay'],G.map(g=>[`<b>${g}</b>`,act.filter(p=>p.group===g).length,cnt(g,'Call Out'),cnt(g,'No Call / No Show'),cnt(g,'Late'),cnt(g,'Sick'),money(payG(g))]))}
  <h2>Repeat attendance problems (2 or more unexcused this week)</h2>${tbl(['Name','Group','Days'],repeat.map(x=>[`<b>${esc(x.n)}</b>`,esc(x.g),x.c.map(a=>esc(a.code==='No Call / No Show'?'NCNS':a.code)+' '+esc(String(a.date).replace(/\/\d{4}$/,''))).join(', ')]))}
  <div class="cols"><div><h2>New hires</h2>${tbl(['Name','Group','Position','Start'],hires.map(p=>[`<b>${esc(p.name)}</b>`,esc(p.group),esc(p.position),esc(p.hire)]))}</div>
  <div><h2>Terms</h2>${tbl(['Name','Group','Last day','Reason'],terms.map(p=>[`<b>${esc(p.name)}</b>`,esc(p.group),esc(p.term),esc(p.reason||'')]))}</div></div>
  <h2>Still on contingency</h2>${tbl(['Name','Group','Hire date','Waiting on'],cont.map(p=>[`<b>${esc(p.name)}</b>`,esc(p.group),esc(p.hire),esc(p.cont)+(isDrug(p)?' (train only)':'')]))}
  <p style="margin-top:14px;font-size:10.5px;color:#6B6B6B">Use your browser's Save as PDF in the print window to keep or forward this.</p>
  <script>setTimeout(function(){print()},400)<\/script></body></html>`;
  const w=window.open('','_blank');if(!w){toast('Your browser blocked the summary window. Allow pop-ups for this site and try again.');return}
  w.document.open();w.document.write(html);w.document.close();
}

/* ===== Copy for attendance email (Dave 12/26: plan vs working first, then what doesn't match the resource sheet) ===== */
/* THD's planned trucks for a group and day, from the newest Operational Plan saved on Weekly Plan: weekdays = routes in RP (else sellable), Saturday = Saturday trucks */
function thdTrucks(g,d){if(typeof PL==='undefined'||!PL.rows||!PL.rows.length||!/^(FDC|DFS)$/.test(g))return null;const dt=pd(d);if(!dt||dt.getDay()===0)return null;
  const mon=fd(plMonday(dt)),L=PL.rows.filter(r=>fd(pd(r.mon))===mon&&String(r.type).toUpperCase()===g&&/ESTES/i.test(r.carrier));if(!L.length)return null;
  const top=L.sort((x,y)=>(+y.fw||0)-(+x.fw||0)||((pd(y.got)||0)-(pd(x.got)||0)))[0],n=dt.getDay()===6?plNum(top.satTrucks):(plNum(top.routes)||plNum(top.sellable));return n?{n,fw:top.plan||''}:null}
const resTurn2=x=>!!normTime(x.val)&&/\b2\s*-?\s*turns?\b/i.test(x.note||'')&&!/train/i.test(x.note||'');
async function copyEmail(){
  if(!PREVIEW&&!R.res&&R.resState!=='loading'){toast('Getting the resource sheet…');try{await loadRes()}catch(e){}}
  let RS=R.res;if(!RS||!RS.map||!RS.map[view.date]){const db=await resFromDb(view.date);if(db)RS=db}
  if(typeof PL!=='undefined'&&!PL.rows&&typeof planLoad==='function'){try{await planLoad()}catch(e){}}
  const {inGroup}=attRows(), base=inGroup.filter(a=>!view.off.has(String(a.p.start||''))&&fpOk(a.p)&&!(typeof attSetOff==='function'&&attSetOff(a))&&a.code!=='Scheduled Off');
  const nowD=new Date(), now=nowD.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}), isToday=view.date===todayStr(), nowM=nowD.getHours()*60+nowD.getMinutes();
  const HERE=codesOf('onroute'), IN=codesOf('present');
  const isTr=a=>a.code==='Training'||(/trainee/i.test(a.p.position||'')&&codeIs(a.code,'ontime'));
  const multi=view.show==='All', gOrd=groupsAll(), wd=pd(nightDay(view.date)).toLocaleDateString('en-US',{weekday:'short'});
  const dayOf=a=>isNight(a.p)?nightDay(view.date):view.date, resOf=a=>{const day=RS&&RS.map&&RS.map[dayOf(a)];if(!day)return null;return day.find(x=>tabGroup(x.tab)===(a.p.group||'')&&nameMatch(x.name,a.name))||day.find(x=>nameMatch(x.name,a.name))||'none'};
  const stLabel=a=>isNight(a.p)?'Shuttle':(a.p.start||'');
  const F='font:13px Calibri,Arial,sans-serif;color:#2B2B2B;';const td=F+'padding:5px 9px;border-bottom:1px solid #E6E2DB;vertical-align:top;';
  const th=F+'padding:5px 9px;background:#FFB81C;font-weight:bold;text-align:left;border-bottom:2px solid #2B2B2B;';
  const tbl=(h,rows)=>`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 4px">${'<tr>'+h.map(x=>`<th style="${th}">${esc(x)}</th>`).join('')+'</tr>'}${rows.map(r=>'<tr>'+r.map((c,i)=>`<td style="${td}${i===0?'font-weight:bold;':''}">${c}</td>`).join('')+'</tr>').join('')}</table>`;
  const h2=(t,red)=>`<p style="${F}font-size:15px;font-weight:bold;margin:14px 0 6px;${red?'color:#C8102E;':''}">${esc(t)}</p>`;
  let html='',text='',noRes=false,blank=0;
  const groups=multi?[...new Set(base.map(a=>a.p.group||''))].sort((x,y)=>((gOrd.indexOf(x)+9)%9)-((gOrd.indexOf(y)+9)%9)):[view.show];
  groups.forEach(g=>{const G=base.filter(a=>(a.p.group||'')===g);if(!G.length)return;
    const secs={};G.forEach(a=>{const n=isNight(a.p),k=n?'night':String(a.p.start||'');(secs[k]=secs[k]||{n,start:a.p.start||'',rows:[]}).rows.push(a)});
    const list=Object.values(secs).sort((x,y)=>(y.n-x.n)||(mins(x.start)-mins(y.start)));
    const resDay=d=>((RS&&RS.map&&RS.map[d])||[]).filter(x=>tabGroup(x.tab)===g);
    const plan=sc=>{if(!RS)return null;if(!sc.n){const pp=RS.plan&&RS.plan[view.date],v=pp&&pp[g]&&pp[g][normTime(sc.start)];if(v)return v}
      const d=sc.n?nightDay(view.date):view.date,day=resDay(d);if(!day.length)return null;const n=day.filter(x=>{const t=normTime(x.val);if(!t)return false;return sc.n?isNight({start:t}):!isNight({start:t})&&mins(t)===mins(sc.start)}).length;return n||null};
    const sum=[];let overall=[];
    list.forEach(sc=>{const started=sc.n||!isToday||mins(sc.start)<=nowM,lab=sc.n?'Shuttle ('+wd+' night)':sc.start,pl=plan(sc);if(pl==null)noRes=true;
      const work=sc.rows.filter(a=>HERE.includes(a.code)&&!isTr(a)).length,out=sc.rows.filter(a=>a.code&&!IN.includes(a.code)&&!isTr(a)).length,nb=sc.rows.filter(a=>!a.code).length;
      if(started)blank+=nb;
      let vs,col;if(!started){vs='Starts at '+sc.start+(out?' · '+out+' coded out so far':'');col='#5F5B55'}else if(pl==null){vs='No plan on the resource sheet';col='#5F5B55'}
      else{const dlt=work-pl;vs=dlt===0?'OK':dlt>0?dlt+' over':(-dlt)+' short';col=dlt===0?'#1E6B36':dlt>0?'#9A4A00':'#C8102E';if(dlt)overall.push(lab.replace(/ \(.*/,'')+' is '+vs)}
      if(started&&nb)vs+=' · '+nb+' not coded';
      sum.push([esc(lab),pl==null?'–':pl,started?`<b>${work}</b>`:'–',out||0,`<span style="color:${col};font-weight:bold">${esc(vs)}</span>`])});
    /* THD's plan vs the resource sheet for the day (drivers + relays running 2 turns) */
    const dd=resDay(view.date).filter(x=>normTime(x.val)&&!isNight({start:normTime(x.val)})),dbl=dd.filter(resTurn2),thd=thdTrucks(g,view.date);
    let thdLine='';if(thd&&dd.length){const tot=dd.length+dbl.length,df=tot-thd.n;thdLine=`THD plan: <b>${thd.n}</b> trucks · resource sheet: ${dd.length} drivers + ${dbl.length} double routes = <b>${tot}</b> · <b style="color:${df?'#C8102E':'#1E6B36'}">${df===0?'matches THD':df>0?df+' more than THD':(-df)+' short of THD'}</b>`}
    else if(thd)thdLine=`THD plan: <b>${thd.n}</b> trucks`;
    /* doesn't match the resource sheet */
    const mm=[],seenM=new Set();G.forEach(a=>{const r=resOf(a);if(!r)return;const works=HERE.includes(a.code)||a.code==='Available'||isTr(a),att=(a.code||'No code yet')+' '+stLabel(a);
      let say='';if(r==='none'){if(works)say='Not on the sheet'}
      else{const t=normTime(r.val),off=!t,v=String(r.val||'').trim();
        /* Extra on the sheet is meant to fill in; In Training matches a Training code */
        if(off&&works&&!/^extra$/i.test(v)&&!(/train/i.test(v)&&isTr(a)))say=v||'Blank';else if(t&&a.code&&!IN.includes(a.code)&&!isTr(a))say='Working '+(isNight({start:t})?'shuttle':t);
        else if(t&&works&&!isNight(a.p)&&!isNight({start:t})&&mins(t)!==mins(a.p.start))say='Working '+t;
        if(say&&r.note&&/swap|move|switch|chang/i.test(r.note))say+=' · '+String(r.note).slice(0,80);else if(!say&&r.note&&/swap|move|switch/i.test(r.note)&&works)say='Note: '+String(r.note).slice(0,80)}
      if(say&&!seenM.has(a.name)){seenM.add(a.name);mm.push([esc(a.name),esc(say),esc(att+(a.note?' · '+String(a.note).slice(0,70):''))])}});
    const outR=G.filter(a=>a.code&&!IN.includes(a.code)&&!isTr(a)).sort((x,y)=>x.name.localeCompare(y.name)).map(a=>[esc(a.name),esc(stLabel(a)),esc(a.code+(a.exc?' (excused)':'')+(a.doc?' (Dr note)':'')),esc(a.note||'')]);
    const late=G.filter(a=>a.code==='Late').map(a=>[esc(a.name),esc(stLabel(a)),a.min?esc(a.min+' min'):'',esc(a.note||'')]);
    const covR=/\b(for|in place of|instead of|covering|covered)\b/i,cov=G.filter(a=>(HERE.includes(a.code)||a.code==='Available')&&!isTr(a)&&covR.test(a.note||'')).map(a=>[esc(a.name),esc(stLabel(a)),esc(a.note||'')]);
    const tr=G.filter(isTr).map(a=>[esc(a.name),esc(stLabel(a)),esc(a.note||'')]);
    const ex=G.filter(a=>a.code==='Available'&&!isTr(a)&&!seenM.has(a.name)&&!covR.test(a.note||'')).map(a=>[esc(a.name),esc(stLabel(a)),esc(a.note||'')]);
    const gl=multi?g:(g+(view.fp.length?' '+view.fp.map(k=>POSLABEL[k]||k).join('/'):''));
    html+=`<p style="${F}font-size:18px;font-weight:bold;margin:${html?'22px':'4px'} 0 8px">${esc(gl)} · ${esc(pd(view.date).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'}))}</p>`;
    if(thdLine)html+=`<p style="${F}margin:0 0 8px">${thdLine}</p>`;
    html+=tbl(['Start','Plan','Working','Out','Vs plan'],sum);
    const ans=overall.length?overall.join(', ')+'.':'Everything that has started is on plan.';
    html+=`<p style="${F}font-size:14px;background:#FFF4D6;border:1px solid #F0C75E;padding:8px 10px;margin:8px 0"><b>Running the plan: ${esc(ans)}</b>${mm.length?'<br>'+mm.length+' '+(mm.length>1?'people don\'t':'person doesn\'t')+' match the resource sheet (below). Fix the sheet or the attendance.':''}</p>`;
    if(mm.length)html+=h2("Doesn't match the resource sheet",true)+tbl(['Name','Resource sheet says','Attendance says'],mm);
    if(outR.length)html+=h2('Out')+tbl(['Name','Start','Code','Note'],outR);
    if(late.length)html+=h2('Late')+tbl(['Name','Start','Minutes','Note'],late);
    if(cov.length)html+=h2('Covering')+tbl(['Name','Start','Note'],cov);
    if(tr.length)html+=h2('Trainees')+tbl(['Trainee','Start','Trainer · today'],tr);
    if(ex.length)html+=h2('Extras (available)')+tbl(['Name','Start','Note'],ex);
    const T=(t,rows)=>rows.length?'\n'+t+'\n'+rows.map(r=>r.map(c=>String(c).replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join(' | ')).join('\n'):'';
    text+=`\n${gl}${thdLine?'\n'+thdLine.replace(/<[^>]+>/g,''):''}\nRunning the plan: ${ans}`+T('Start | Plan | Working | Out | Vs plan',sum)+T("Doesn't match the resource sheet",mm)+T('Out',outR)+T('Late',late)+T('Covering',cov)+T('Trainees',tr)+T('Extras',ex)+'\n'});
  const top=`${multi?'640':view.show} attendance · copied ${now} ${pd(view.date).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'})}`;
  const src=RS&&RS.title?'Plan from '+RS.title:'';
  html=`<div style="${F}font-size:14px">${html||'<p>No one scheduled yet for this view.</p>'}<p style="${F}font-size:12px;color:#5F5B55;margin:14px 0 0">${esc([src,top].filter(Boolean).join(' · '))}${noRes?' · no resource sheet found for some start times':''}</p></div>`;
  text=top+'\n'+text+(src?'\n'+src:'');
  window.__mail={html,text};
  const warn=[blank?`${blank} ${blank>1?'people still have':'person still has'} no code`:'',noRes?'No resource sheet plan for some start times, so they show no plan':''].filter(Boolean);
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Check the email before copying"><h2>Check before you copy</h2><p class="sub" style="margin:0 0 10px">This is exactly what pastes into Outlook.</p>
  ${warn.length?`<div class="mwarn">${warn.map(w=>'<div>'+esc(w)+'</div>').join('')}</div>`:''}
  <div class="mprev">${html}</div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="doCopyMail">Copy for email</button></div></div></div>`);
}

/* ===== Export (styled Excel) ===== */
function loadExcelJS(){return window.ExcelJS?Promise.resolve():new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';sc.onload=ok;sc.onerror=()=>no(new Error('Could not load the Excel tool'));document.head.appendChild(sc)})}
async function exportWeek(){
  toast('Building the Excel file…');
  try{await loadExcelJS()}catch(e){toast(e.message);return}
  const end=pd(view.week),start=new Date(end);start.setDate(start.getDate()-6);
  const names=[...new Set(S.att.filter(a=>{const d=pd(a.date);return d&&d>=start&&d<=end}).map(a=>a.name))];
  const {days,rows}=weekRows(payFilter(names.map(n=>payFor(n,view.week))).list);
  const C={red:'FFC8102E',gold:'FFFFB81C',ink:'FF2B2B2B',band:'FFF7F5F1',line:'FFE3E0DA',pink:'FFFBE3E6',grn:'FFE3F1E6',tr:'FFE7EEF0',gry:'FFECEAE6'};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}),thin={style:'thin',color:{argb:C.line}};
  const cf={'k-ok':C.grn,'k-tr':C.tr,'k-late':C.gold,'k-bad':C.red,'k-sick':C.pink,'k-off':C.gry};
  const wb=new ExcelJS.Workbook();wb.creator='640 Operations hub';
  const ws=wb.addWorksheet('Week at a glance',{views:[{state:'frozen',xSplit:1,ySplit:4,showGridLines:false}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
  const head=['Name','Group','Position','Hired through',...days.map(d=>pd(d).toLocaleDateString('en-US',{weekday:'short'})+'\n'+d.replace(/\/\d{4}$/,'')),'Days\nworked','Training\ndays','Compliance\nlost','Late','Call\nouts','NCNS','Blank'];
  const N=head.length;[24,9,16,16,10,10,10,10,10,10,10,9,9,11,7,7,7,7].forEach((w,i)=>ws.getColumn(i+1).width=w);
  const flt=fLabel()||'Everyone';
  ws.mergeCells(1,1,1,N);const t=ws.getCell(1,1);t.value='640 Dallas  |  Week at a glance';t.font={size:18,bold:true,color:{argb:'FFFFFFFF'}};t.fill=fill(C.ink);t.alignment={vertical:'middle',indent:1};ws.getRow(1).height=34;
  ws.mergeCells(2,1,2,N);const t2=ws.getCell(2,1);t2.value='Week of '+fd(start)+' to '+view.week+'   •   Showing: '+flt+'   •   Exported '+new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})+(me&&me!=='preview'?'   •   by '+me:'');t2.font={size:10};t2.fill=fill(C.gold);t2.alignment={vertical:'middle',indent:1};ws.getRow(2).height=20;
  const hr=ws.getRow(4);hr.values=head;hr.height=34;
  hr.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'},size:10};c.fill=fill(C.ink);c.alignment={vertical:'middle',horizontal:'center',wrapText:true};c.border={bottom:{style:'medium',color:{argb:C.gold}}}});
  hr.getCell(1).alignment={vertical:'middle',horizontal:'left',indent:1};
  let r=5;rows.forEach((x,bi)=>{const row=ws.getRow(r);
    row.values=[x.name,x.group||'',x.position||'',x.via||'',...x.by.map(a=>a?(WKSHORT[a.code]||a.code||'Blank'):'–'),x.worked,x.train,x.lost,x.late||null,x.co||null,x.nc||null,x.blank||null];row.height=20;
    for(let ci=1;ci<=N;ci++){const c=row.getCell(ci);c.border={bottom:thin};c.alignment={vertical:'middle',horizontal:ci<=4?'left':'center'};if(bi%2)c.fill=fill(C.band)}
    row.getCell(1).font={bold:true};row.getCell(1).alignment={vertical:'middle',indent:1};
    x.by.forEach((a,k)=>{const cell=row.getCell(5+k),k2=wkCls(a);if(cf[k2])cell.fill=fill(cf[k2]);if(k2==='k-bad')cell.font={bold:true,color:{argb:'FFFFFFFF'}};if(k2==='k-blank'){cell.font={bold:true,color:{argb:C.red}};cell.border={top:{style:'dashed',color:{argb:C.red}},bottom:{style:'dashed',color:{argb:C.red}},left:{style:'dashed',color:{argb:C.red}},right:{style:'dashed',color:{argb:C.red}}}}if(k2==='k-none')cell.font={color:{argb:'FFB9B4AC'}}});
    row.getCell(12).font={bold:true};row.getCell(12).border={bottom:thin,left:{style:'medium',color:{argb:C.ink}}};if(x.blank)row.getCell(18).font={bold:true,color:{argb:C.red}};r++});
  const perDay=days.map((d,i)=>rows.filter(x=>x.by[i]&&codesOf('drives').includes(x.by[i].code)).length),sum=k=>rows.reduce((s,x)=>s+(x[k]||0),0);
  const tr=ws.getRow(r);tr.values=['Worked each day','','','',...perDay,sum('worked'),sum('train'),sum('lost'),sum('late'),sum('co'),sum('nc'),sum('blank')];tr.height=24;
  for(let ci=1;ci<=N;ci++){const c=tr.getCell(ci);c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill=fill(C.ink);c.border={top:{style:'medium',color:{argb:C.gold}}};c.alignment={vertical:'middle',horizontal:ci===1?'left':'center',indent:ci===1?1:0}}
  const buf=await wb.xlsx.writeBuffer();
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  a.download='640 Week at a glance WE '+view.week.replace(/\//g,'-')+'.xlsx';document.body.appendChild(a);a.click();a.remove();toast('Exported');
}
async function exportPay(){
  toast('Building the Excel file…');{const ws=pd(view.week);if(ws){ws.setDate(ws.getDate()-6);if(ws<archCut()&&!S.archLoaded)await loadArchive()}}
  try{await loadExcelJS()}catch(e){toast(e.message);return}
  const end=pd(view.week),start=new Date(end);start.setDate(start.getDate()-6);
  const names=[...new Set(S.att.filter(a=>{const d=pd(a.date);return d&&d>=start&&d<=end}).map(a=>a.name))]
    .sort((x,y)=>{const a=person(x)||{},b=person(y)||{};return (a.group||'').localeCompare(b.group||'')||x.localeCompare(y)});
  const days=[];for(let i=0;i<7;i++){const d=new Date(start);d.setDate(d.getDate()+i);days.push(fd(d))}
  const rows=names.map(n=>({n,r:payFor(n,view.week),p:person(n)||{},by:days.map(d=>(S.att.find(a=>a.name===n&&a.date===d)||{}).code||'')}));
  const est=rows.filter(x=>x.r.via==='Estes'), blank=rows.reduce((s,x)=>s+x.r.blank,0);
  const C={red:'FFC8102E',gold:'FFFFB81C',ink:'FF2B2B2B',band:'FFF7F5F1',line:'FFE3E0DA',pink:'FFFBE3E6',grn:'FFDCEFE0',gry:'FFE6E4E0'};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
  const thin={style:'thin',color:{argb:C.line}};
  const wb=new ExcelJS.Workbook();wb.creator='640 Operations hub';
  const ws=wb.addWorksheet('Weekly Pay',{views:[{state:'frozen',xSplit:1,ySplit:6,showGridLines:false}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
  const head=['Name','Emp ID','Position','Group','Hired through',...days.map(d=>pd(d).toLocaleDateString('en-US',{weekday:'short'})+'\n'+d.replace(/\/\d{4}$/,'')),'Days\nworked','Training\ndays','Compliance\nlost','Flat pay','Compliance\npay','Training\npay','Total pay','Blank\ncodes'];
  const N=head.length;
  [24,10,15,9,15,10,10,10,10,10,10,10,9,9,11,12,12,11,13,8].forEach((w,i)=>ws.getColumn(i+1).width=w);
  const draft=!canEditPaid();ws.mergeCells(1,1,1,N);const t=ws.getCell(1,1);t.value='640 Dallas  |  Weekly Pay'+(draft?'  |  DRAFT, NOT FINAL':'');t.font={size:18,bold:true,color:{argb:'FFFFFFFF'}};t.fill=fill(C.ink);t.alignment={vertical:'middle',indent:1};ws.getRow(1).height=34;
  ws.mergeCells(2,1,2,N);const t2=ws.getCell(2,1);t2.value='Week of '+fd(start)+' to '+view.week+'   •   Exported '+new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})+(me&&me!=='preview'?'   •   by '+me:'');t2.font={size:10,color:{argb:'FF2B2B2B'}};t2.fill=fill(C.gold);t2.alignment={indent:1,vertical:'middle'};ws.getRow(2).height=20;
  const sum=[['Estes pay total',est.reduce((s,x)=>s+x.r.total,0),'"$"#,##0.00'],['Paid by Estes',est.length,'0'],['People Source',rows.filter(x=>x.r.via==='People Source').length,'0'],['Blank codes',blank,'0']];
  sum.forEach(([k,v,f],i)=>{const c1=1+i*3;ws.mergeCells(4,c1,4,c1+2);ws.mergeCells(5,c1,5,c1+2);
    const bad=i===3&&blank;
    const a=ws.getCell(4,c1);a.value=k;a.font={size:9,color:{argb:'FF6B6B6B'}};a.border={top:{style:'thick',color:{argb:bad?C.red:C.gold}}};a.alignment={indent:1};
    const b=ws.getCell(5,c1);b.value=v;b.numFmt=f;b.font={size:16,bold:true,color:{argb:bad?C.red:C.ink}};b.alignment={horizontal:'left',indent:1}});
  ws.getRow(4).height=16;ws.getRow(5).height=24;
  const hr=ws.getRow(6);hr.values=head;hr.height=34;
  hr.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'},size:10};c.fill=fill(C.ink);c.alignment={vertical:'middle',horizontal:'center',wrapText:true};c.border={bottom:{style:'medium',color:{argb:C.gold}}}});
  hr.getCell(1).alignment={vertical:'middle',horizontal:'left',indent:1};
  const codeFill={Routed:C.grn,Available:C.grn,Training:C.grn,Late:C.gold,'Call Out':C.red,'No Call / No Show':C.red,Sick:C.pink,'Scheduled Off':C.gry,Vacation:C.gry,Appointment:C.gry,FMLA:C.gry};
  const short={'No Call / No Show':'NCNS','Scheduled Off':'Off'};
  let r=7,grp='',band=0;
  rows.forEach(x=>{
    if(x.r.group!==grp){grp=x.r.group;ws.mergeCells(r,1,r,N);const g=ws.getCell(r,1);g.value=grp||'No group';g.font={bold:true,color:{argb:C.red},size:11};g.border={bottom:{style:'thin',color:{argb:C.red}}};g.alignment={indent:1,vertical:'bottom'};ws.getRow(r).height=24;r++;band=0}
    const es=x.r.via==='Estes';
    const row=ws.getRow(r);row.values=[x.n,x.p.empId||'',x.p.position||'',x.r.group||'',x.r.via||'',...x.by.map(c=>short[c]||c),x.r.worked,x.r.train,x.r.lost,es?x.r.flat:null,es?x.r.comp:null,es?x.r.tr:null,es?x.r.total:null,x.r.blank||null];
    row.height=20;
    for(let ci=1;ci<=N;ci++){const c=row.getCell(ci);c.border={bottom:thin};c.alignment={vertical:'middle',horizontal:ci<=5?'left':'center'};if(band%2)c.fill=fill(C.band)}
    row.getCell(1).font={bold:true};row.getCell(1).alignment={vertical:'middle',indent:1};
    x.by.forEach((c,k)=>{const cell=row.getCell(6+k);if(codeFill[c]){cell.fill=fill(codeFill[c]);if(c==='Call Out'||c==='No Call / No Show')cell.font={bold:true,color:{argb:'FFFFFFFF'}}}else if(!c)cell.fill=fill(C.pink)});
    for(let k=16;k<=19;k++){const c=row.getCell(k);c.numFmt='"$"#,##0.00';c.alignment={vertical:'middle',horizontal:'right'}}
    row.getCell(19).font={bold:true};
    if(!es){ws.mergeCells(r,16,r,19);const c=row.getCell(16);c.value=x.r.via==='People Source'?'Paid by People Source':'Not on Estes pay';c.font={italic:true,color:{argb:'FF6B6B6B'}};c.alignment={horizontal:'center',vertical:'middle'}}
    if(x.r.blank)row.getCell(20).font={bold:true,color:{argb:C.red}};
    r++;band++});
  const tr=ws.getRow(r);tr.values=['Total','','','','','','','','','','','',rows.reduce((s,x)=>s+x.r.worked,0),rows.reduce((s,x)=>s+x.r.train,0),rows.reduce((s,x)=>s+x.r.lost,0),est.reduce((s,x)=>s+x.r.flat,0),est.reduce((s,x)=>s+x.r.comp,0),est.reduce((s,x)=>s+x.r.tr,0),est.reduce((s,x)=>s+x.r.total,0),blank||null];
  tr.height=24;for(let ci=1;ci<=N;ci++){const c=tr.getCell(ci);c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill=fill(C.ink);c.border={top:{style:'medium',color:{argb:C.gold}}};c.alignment={vertical:'middle',horizontal:ci>=16&&ci<=19?'right':(ci===1?'left':'center'),indent:ci===1?1:0};if(ci>=16&&ci<=19)c.numFmt='"$"#,##0.00'}
  tr.getCell(19).font={bold:true,color:{argb:C.gold},size:12};
  r+=2;ws.getCell(r,1).value='Code colors';ws.getCell(r,1).font={bold:true,size:9};ws.getCell(r,1).alignment={indent:1};
  [['Worked',C.grn],['Late',C.gold],['Call out / NCNS',C.red],['Sick',C.pink],['Off / vacation',C.gry],['Blank: needs a code',C.pink]].forEach(([k,c],i)=>{const c1=2+i*3;ws.mergeCells(r,c1,r,c1+1);const cell=ws.getCell(r,c1);cell.value=k;cell.fill=fill(c);cell.font={size:9,bold:c===C.red,color:{argb:c===C.red?'FFFFFFFF':'FF2B2B2B'}};cell.alignment={horizontal:'center'}});
  const buf=await wb.xlsx.writeBuffer();
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  a.download=(draft?'DRAFT ':'')+'640 Weekly Pay WE '+view.week.replace(/\//g,'-')+'.xlsx';document.body.appendChild(a);a.click();a.remove();if(draft)toast('Exported a DRAFT. Only Dave, Erik or D\'Andrea can export the final copy, which marks the week paid.');else{toast('Exported');markPaid(view.week)}
}

