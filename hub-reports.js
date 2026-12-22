/* ===== Weekly summary (print to PDF) ===== */
function weekSummary(){
  const end=pd(view.week),start=new Date(end);start.setDate(start.getDate()-6);end.setHours(23,59);
  const inWk=d=>{const x=pd(d);return x&&x>=start&&x<=end};
  const G=['FDC','ProHub','DFS'],att=S.att.filter(a=>inWk(a.date)).map(a=>({...a,p:person(a.name)||{}}));
  const act=S.people.filter(p=>p.status==='Active');
  const cnt=(g,c)=>att.filter(a=>(g==='All'||a.p.group===g)&&a.code===c).length;
  const names=[...new Set(att.map(a=>a.name))],pay=names.map(n=>payFor(n,view.week));
  const payG=g=>pay.filter(r=>r.via==='Estes'&&(g==='All'||r.group===g)).reduce((s,r)=>s+r.total,0);
  const hires=S.people.filter(p=>inWk(p.hire)),terms=S.people.filter(p=>p.status==='Terminated'&&inWk(p.term));
  const cont=S.people.filter(isCont),blank=att.filter(a=>!a.code).length;
  const repeat=names.map(n=>({n,g:(person(n)||{}).group||'',c:att.filter(a=>a.name===n&&['Call Out','No Call / No Show','Late'].includes(a.code)&&!a.exc)})).filter(x=>x.c.length>=2).sort((a,b)=>b.c.length-a.c.length);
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

/* ===== Copy for attendance email ===== */
async function copyEmail(){
  if(!PREVIEW&&!R.res&&R.resState!=='loading'){toast('Getting the resource sheet…');try{await loadRes()}catch(e){}}
  const {inGroup}=attRows(), base=inGroup.filter(a=>!view.off.has(String(a.p.start||''))&&fpOk(a.p)&&!(typeof attSetOff==='function'&&attSetOff(a))&&a.code!=='Scheduled Off');
  const nowD=new Date(), now=nowD.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const isToday=view.date===todayStr(), nowM=nowD.getHours()*60+nowD.getMinutes();
  const HERE=['Routed','Late'], IN=['Routed','Available','Training'];
  const isTr=a=>a.code==='Training'||(/trainee/i.test(a.p.position||'')&&['Routed','Available'].includes(a.code));
  const plan=sc=>{if(!sc.n){const pp=R.res&&R.res.plan&&R.res.plan[view.date],v=pp&&pp[sc.g]&&pp[sc.g][normTime(sc.start)];if(v)return v}
    const d=sc.n?nightDay(view.date):view.date,day=R.res&&R.res.map[d];if(!day)return null;const n=day.filter(x=>tabGroup(x.tab)===sc.g&&(()=>{const t=normTime(x.val);if(!t)return false;return sc.n?isNight({start:t}):mins(t)===mins(sc.start)})()).length;return n||null};let noRes=false;
  const multi=view.show==='All', gOrd=['FDC','DFS','ProHub'];
  const secs={};base.forEach(a=>{const n=isNight(a.p),k=(multi?(a.p.group||''):'')+'|'+(n?'night':String(a.p.start||''));
    (secs[k]=secs[k]||{g:a.p.group||'',n,start:a.p.start||'',rows:[]}).rows.push(a)});
  const list=Object.values(secs).sort((x,y)=>(multi?((gOrd.indexOf(x.g)+9)%9)-((gOrd.indexOf(y.g)+9)%9):0)||(y.n-x.n)||(mins(x.start)-mins(y.start)));
  const wd=pd(nightDay(view.date)).toLocaleDateString('en-US',{weekday:'short'});
  const td='padding:5px 10px;border:1px solid #D5D1CA;font:13px Calibri,Arial,sans-serif;';
  const th=td+'background:#FFB81C;color:#2B2B2B;font-weight:bold;border-bottom:2px solid #2B2B2B;text-align:left;';
  const thg=td+'background:#DCEFE0;color:#2B2B2B;font-weight:bold;border-bottom:2px solid #2B2B2B;text-align:left;';
  const col={Late:'#FFB81C','Call Out':'#C8102E','No Call / No Show':'#C8102E',Sick:'#F6C9CF'};
  const grpName=g=>multi?g:(view.show+(view.fp.length?' '+view.fp.map(k=>POSLABEL[k]||k).join('/'):''));
  let html='',text='',tot={in:0,of:0,out:0};
  list.forEach(sc=>{
    const started=sc.n||!isToday||mins(sc.start)<=nowM, coded=sc.rows.filter(a=>a.code);
    if(!started&&!coded.length)return;
    const rows=started?sc.rows:coded;
    const here=sc.rows.filter(a=>HERE.includes(a.code)&&!isTr(a)).length, av=sc.rows.filter(a=>a.code==='Available'||isTr(a)), nTr=av.filter(isTr).length;
    const out=rows.filter(a=>!IN.includes(a.code)&&!isTr(a)).sort((x,y)=>x.name.localeCompare(y.name));
    tot.out+=out.length;tot.blank=(tot.blank||0)+out.filter(a=>!a.code).length;
    const pl=plan(sc);if(pl==null)noRes=true;const need=pl==null?sc.rows.filter(a=>a.code!=='Available'&&!isTr(a)).length:pl;
    const head=`${grpName(sc.g)} ${here} of ${need} @ ${sc.n?'Shuttle ('+wd+' night)':sc.start}${av.length?' – '+av.length+' available'+(nTr?' ('+nTr+' trainee'+(nTr>1?'s':'')+')':''):''}`;
    html+=`<p style="font-size:15px;margin:14px 0 6px"><b>${esc(head)}</b></p>`+(started?'':'<p style="font-size:12px;color:#6B6B6B;margin:0 0 6px">Start time not here yet. Showing only what is already coded.</p>');
    html+=out.length?`<table style="border-collapse:collapse"><tr><th style="${th}">Position</th><th style="${th}">Name</th><th style="${th}">Code</th><th style="${th}">Excused</th><th style="${th}">Note</th></tr>${out.map((a,i)=>{const c=a.code||'No code yet',bg=col[a.code]||(a.code?'#E6E4E0':'#FBE3E6'),fg=(a.code==='Call Out'||a.code==='No Call / No Show')?'#fff':'#2B2B2B',note=[a.code==='Late'&&a.min?a.min+' min late':'',a.note].filter(Boolean).join(' - ');
      return `<tr style="background:${i%2?'#F7F5F1':'#fff'}"><td style="${td}">${esc(POSLABEL[posKey(a.p)]||posKey(a.p))}</td><td style="${td}"><b>${esc(a.name)}</b></td><td style="${td}background:${bg};color:${fg};font-weight:bold;">${esc(c)}</td><td style="${td}">${a.exc?'Yes':a.code?'No':''}${a.doc?' (Dr note)':''}</td><td style="${td}">${esc(note)}</td></tr>`}).join('')}</table>`
      :(started?'<p style="color:#1E6B33;margin:0 0 4px">Everyone is in.</p>':'');
    if(av.length)html+=`<p style="font-size:13px;margin:8px 0 4px"><b>Available</b></p><table style="border-collapse:collapse"><tr><th style="${thg}">Position</th><th style="${thg}">Name</th><th style="${thg}">Note</th></tr>${av.sort((x,y)=>x.name.localeCompare(y.name)).map((a,i)=>`<tr style="background:${i%2?'#F7F5F1':'#fff'}"><td style="${td}">${esc(POSLABEL[posKey(a.p)]||posKey(a.p))}</td><td style="${td}"><b>${esc(a.name)}</b></td><td style="${td}">${esc([isTr(a)?'Trainee':'',a.note].filter(Boolean).join(' - '))}</td></tr>`).join('')}</table>`;
    text+='\n'+head+'\n'+out.map(a=>`${POSLABEL[posKey(a.p)]||posKey(a.p)}\t${a.name}\t${a.code||'No code yet'}\t${a.exc?'Excused':''}\t${a.note||''}`).join('\n')+(av.length?'\nAvailable\n'+av.map(a=>`${POSLABEL[posKey(a.p)]||posKey(a.p)}\t${a.name}\t${[isTr(a)?'Trainee':'',a.note].filter(Boolean).join(' - ')}`).join('\n'):'')+'\n';
  });
  const top=`${multi?'640':view.show} attendance · copied ${now} ${pd(view.date).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'})}`;
  html=`<div style="font:14px Calibri,Arial,sans-serif;color:#2B2B2B"><p style="font-size:13px;color:#6B6B6B;margin:0 0 4px">${esc(top)}${noRes?' · resource sheet not found, counts are from attendance':''}</p>${html||'<p>No one scheduled yet for this view.</p>'}</div>`;
  text=top+'\n'+text;
  window.__mail={html,text};
  const warn=[tot.blank?`${tot.blank} ${tot.blank>1?'people still have':'person still has'} no code`:'',noRes?'Resource sheet not found, so the "of" numbers are from attendance':''].filter(Boolean);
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
  const perDay=days.map((d,i)=>rows.filter(x=>x.by[i]&&['Routed','Available','Late'].includes(x.by[i].code)).length),sum=k=>rows.reduce((s,x)=>s+(x[k]||0),0);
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

