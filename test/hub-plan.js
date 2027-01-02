/* ===== Weekly Plan: THD's 4-week FLAT operational plan for Dallas, checked against the resource sheet =====
   Data lives in the "Weekly Plan" tab of the hub sheet (Dallas rows only). Only admins load new plans
   (Gmail or a dropped file); everyone with the page can read it. The resource sheet is only read, never written. */
const PL={rows:null,state:'',busy:'',err:'',plan:'',g:'',wk:'',res:{},resBusy:{},files:null,filesErr:''};
const PLAN_COLS=['plan','got','fw','mon','type','carrier','routes','trucks','sellable','f22','f36','f47','wow','satTrucks','satCut','satStores','domLast','lmFdc','lmExt','lmIntra','drvNoSh','dFdc','dExt','dIntra','shut','drvTot','prod','hrs','slots','sales','avgHrs','empty'];
const PLAN_RANGE="'Weekly Plan'!A2:AF3000";
const plNum=v=>{const n=parseFloat(String(v??'').replace(/[^0-9.\-]/g,''));return isNaN(n)?0:n};
const plStores=s=>String(s||'').split(/[,\s]+/).map(x=>x.trim()).filter(Boolean);
const fwLabel=fw=>'FW'+String(fw).slice(-2);
/* "Last, First" from the resource sheet shown as "First Last" (two drivers can share a last name) */
function plNm(n){const m=String(n||'').match(/^([^,]+),\s*(.+)$/);return m?m[2].trim()+' '+m[1].trim():String(n||'')}
function plMonday(d){const x=new Date(d);x.setHours(0,0,0,0);const dw=x.getDay();x.setDate(x.getDate()-(dw===0?6:dw-1));return x}
function plWeekSpan(mon){const m=pd(mon);if(!m)return '';const s=new Date(m);s.setDate(s.getDate()+5);return mdL(m)+'–'+mdL(s)}
function fwDiff(a,b){a=+a;b=+b;return (Math.floor(a/100)-Math.floor(b/100))*52+(a%100-b%100)}

/* --- load what's saved --- */
async function planLoad(force){
  if(PREVIEW){if(!PL.rows)PL.rows=planSample();PL.state='ok';render();return}
  if(PL.state==='loading'||(PL.rows&&!force))return;PL.state='loading';
  try{const [v]=await batchGet([PLAN_RANGE]);PL.rows=(v||[]).filter(r=>r[0]).map(r=>{const o={};PLAN_COLS.forEach((k,i)=>o[k]=r[i]??'');o.mon=String(o.mon);o.got=String(o.got);return o});PL.state='ok';PL.err=''}
  catch(e){PL.state='err';PL.err=/Unable to parse range/i.test(e.message)?'The Weekly Plan tab is missing from the hub sheet.':e.message;PL.rows=[]}
  render()}
function planList(){return [...new Set((PL.rows||[]).map(r=>r.plan))].sort((a,b)=>plNum(b)-plNum(a))}
function planRows(plan){return (PL.rows||[]).filter(r=>r.plan===plan)}

/* --- read THD's file (SheetJS reads .xlsb) --- */
function loadXLSX(){return window.XLSX?Promise.resolve():new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=ok;sc.onerror=()=>no(new Error('Could not load the Excel reader'));document.head.appendChild(sc)})}
async function planParse(bytes,fileName,got){
  await loadXLSX();const wb=XLSX.read(bytes,{type:'array'});
  const grid=n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});
  const main=wb.SheetNames.find(n=>/^FLAT/i.test(n));if(!main)throw new Error('This is not the FLAT plan file (no FLAT tab).');
  const rows=grid(main),h=rows[0].map(c=>String(c||'').trim().toLowerCase()),col=name=>h.indexOf(name.toLowerCase());
  const C={mkt:col('Market'),type:col('Type'),car:col('Carrier'),fw:col('Fiscal Week'),sell:col('Total Sellable Assets'),trucks:col('Total Trucks'),f22:col("22'_Sellable"),f36:col("36'_Sellable"),f47:col("47'_Sellable"),wow:col('WoW Change'),dom:col('Domicile last week'),sat:col('Saturday Truck Count'),cut:col('Saturday Standard Reduction Count'),sd:col('Saturday Domicile'),rp:col('Routes in RP'),lf:col('LM Truckloads FDC'),le:col('LM Truckloads Extended'),li:col('LM Truckloads Intra'),prod:col('R1 Prod v Plan'),hrs:col('R1 Hours Util'),slot:col('R1 Slot Util'),sales:col('R1 Sales Per Truck'),avg:col('R4 Avg Hours Per Truck'),empty:col('Consistently Has Empty Routes')};
  if(C.mkt<0||C.fw<0)throw new Error('The FLAT tab is missing the Market or Fiscal Week column.');
  const g=(r,i)=>i<0?'':r[i];
  const relay={};const rb=wb.SheetNames.find(n=>/relay/i.test(n));
  if(rb){const rr=grid(rb),rh=rr[0].map(c=>String(c||'').trim().toLowerCase()),rc=n=>rh.indexOf(n.toLowerCase());
    rr.slice(1).forEach(r=>{if(String(r[rc('Market')]).trim().toUpperCase()!=='DALLAS')return;
      relay[[String(r[rc('Type')]).trim(),String(r[rc('Carrier')]).trim(),r[rc('Fiscal Week')]].join('|')]={drvNoSh:r[rc('Total LM Drivers (w/o shuttles)')],dFdc:r[rc('LM Drivers FDC')],dExt:r[rc('LM Drivers Extended')],dIntra:r[rc('LM Drivers Intra')],shut:r[rc('Total Shuttle Drivers')],drvTot:r[rc('Total Drivers (w/ Shuttles)')],lmIntra:r[rc('LM Truckloads Intra')]}})}
  const dal=rows.slice(1).filter(r=>String(g(r,C.mkt)).trim().toUpperCase()==='DALLAS'&&g(r,C.fw));
  if(!dal.length)throw new Error('No Dallas rows in this plan file.');
  const fws=dal.map(r=>+g(r,C.fw)),minFw=Math.min(...fws),m=String(fileName||'').match(/FW\s*(\d{1,2})/i);
  const plan=m?'FW'+m[1].padStart(2,'0'):fwLabel(minFw+1),anchor=plMonday(got||new Date());
  return dal.map(r=>{const type=String(g(r,C.type)).trim(),car=String(g(r,C.car)).trim(),fw=+g(r,C.fw),rl=relay[[type,car,g(r,C.fw)].join('|')]||{};
    const mon=new Date(anchor);mon.setDate(mon.getDate()+7*fwDiff(fw,minFw));
    const pct=v=>v===''||v==null?'':Math.round(+v*1000)/10;
    return {plan,got:fd(got||new Date()),fw,mon:fd(mon),type,carrier:car,routes:g(r,C.rp),trucks:g(r,C.trucks),sellable:g(r,C.sell),f22:g(r,C.f22),f36:g(r,C.f36),f47:g(r,C.f47),wow:String(g(r,C.wow)).trim(),
      satTrucks:g(r,C.sat),satCut:g(r,C.cut),satStores:plStores(g(r,C.sd)).join(', '),domLast:String(g(r,C.dom)||''),lmFdc:g(r,C.lf),lmExt:g(r,C.le),lmIntra:rl.lmIntra??'',
      drvNoSh:rl.drvNoSh??'',dFdc:rl.dFdc??'',dExt:rl.dExt??'',dIntra:rl.dIntra??'',shut:rl.shut??'',drvTot:rl.drvTot??'',
      prod:pct(g(r,C.prod)),hrs:pct(g(r,C.hrs)),slots:pct(g(r,C.slot)),sales:g(r,C.sales),avgHrs:g(r,C.avg)===''?'':Math.round(+g(r,C.avg)*10)/10,empty:String(g(r,C.empty)).toUpperCase()==='TRUE'?'Yes':'No'}})}
async function planSave(rows){
  const plan=rows[0].plan,keep=(PL.rows||[]).filter(r=>r.plan!==plan),all=[...rows,...keep];
  const plans=[...new Set(all.map(r=>r.plan))].sort((a,b)=>plNum(b)-plNum(a)).slice(0,26),out=all.filter(r=>plans.includes(r.plan));
  if(!PREVIEW){await api('/values/'+encodeURIComponent(PLAN_RANGE)+':clear',{method:'POST',body:'{}'});
    await write([{range:`'Weekly Plan'!A2:AF${out.length+1}`,values:out.map(r=>PLAN_COLS.map(k=>r[k]??''))}],{log:false});logAdd([['Weekly Plan','Plan '+plan,'Loaded','',rows.length+' rows']])}
  PL.rows=out;PL.plan=plan;PL.wk=''}
/* admin: drop the .xlsb or the email */
async function planFromFile(f){if(!f)return;PL.busy='Reading '+f.name+'…';render();
  try{const buf=new Uint8Array(await f.arrayBuffer());let bytes=buf,name=f.name,got=new Date(f.lastModified||Date.now());
    if(/\.eml$/i.test(f.name)){const e=emlOpen(lat(buf));const x=e.files.find(z=>/FLAT.*\.xlsb$/i.test(z.name))||e.files.find(z=>/\.xlsb$/i.test(z.name));if(!x)throw new Error('No FLAT plan file in that email.');bytes=x.bytes;name=x.name;const d=new Date(e.date);if(!isNaN(d))got=d}
    const rows=await planParse(bytes,name,got);await planSave(rows);toast(rows[0].plan+' plan saved.')}
  catch(e){toast('Not loaded: '+e.message)}
  PL.busy='';render()}
/* admin: pull from the hub Gmail (the Outlook flow forwards THD's email as "640 THD | … Operational Plan …") */
async function planPull(loud){if(PREVIEW||PL.busy||!mailOn())return;PL.busy='Checking Gmail…';render();
  try{const q=encodeURIComponent('subject:"640 THD" subject:"FLAT Operational Plan" newer_than:120d');
    const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${q}&maxResults=20`);if(!r.ok)throw new Error('Gmail said '+r.status);
    const ids=((await r.json()).messages||[]).map(m=>m.id),have=new Set(planList());let added=0;
    for(const id of ids){const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();
      const sj=(((m.payload&&m.payload.headers)||[]).find(x=>/^subject$/i.test(x.name))||{}).value||'';const fw=sj.match(/FW\s*(\d{1,2})\s*FLAT/i);
      if(fw&&have.has('FW'+fw[1].padStart(2,'0')))continue;
      let e=await gmAttach(m),file=e&&(e.files.find(z=>/FLAT.*\.xlsb$/i.test(z.name))||e.files.find(z=>/\.xlsb$/i.test(z.name)));
      if(!file){const parts=[];(function walk(p){if(!p)return;if(p.filename&&/\.xlsb$/i.test(p.filename)&&p.body&&p.body.attachmentId)parts.push(p);(p.parts||[]).forEach(walk)})(m.payload);
        const p=parts.find(x=>/FLAT/i.test(x.filename))||parts[0];if(p){const a=await (await mfetch(`${GM}/messages/${id}/attachments/${p.body.attachmentId}`)).json();file={name:p.filename,bytes:b64u(a.data)}}}
      if(!file)continue;const rv=sj.match(/rcvd (\d{4})-(\d{2})-(\d{2})/),got=rv?new Date(+rv[1],rv[2]-1,+rv[3]):new Date(+m.internalDate);
      const rows=await planParse(file.bytes,file.name,got);if(have.has(rows[0].plan))continue;await planSave(rows);have.add(rows[0].plan);added++}
    try{localStorage.setItem('planChecked',String(Date.now()))}catch(e){}
    if(loud||added)toast(added?`${added} new plan${added>1?'s':''} saved.`:'No new plan in Gmail.')}
  catch(e){toast('Gmail check failed: '+e.message)}
  PL.busy='';render()}

/* --- resource sheet for a week (read only) --- */
async function planResFiles(){if(PL.files)return PL.files;const fid=folderId();if(!fid)throw new Error('No resource folder set in Settings.');
  const q=encodeURIComponent(`'${fid}' in parents and trashed=false and mimeType='application/vnd.google-apps.spreadsheet'`);
  const r=await gfetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`);
  if(r.status===403||r.status===401){const t=await r.text();if(/insufficient|scope|PERMISSION/i.test(t)){PL.filesErr='needDrive';return []}throw new Error('Can\'t open the resource folder.')}
  PL.files=((await r.json()).files||[]).map(f=>({...f,w:weekOf(f.name)})).filter(f=>f.w);return PL.files}
function resTab(rows){const o={fc:[],act:[],under:[],note:'',drivers:[]};let hi=-1,sec='';
  rows.forEach((r,i)=>{const a=String(r[0]||'').trim();
    if(/forcast|forecast/i.test(a)){o.fc=[4,5,6,7,8,9].map(j=>plNum(r[j]));o.note=String(r[13]||'')}
    else if(/^actual counts/i.test(a))o.act=[4,5,6,7,8,9].map(j=>plNum(r[j]));
    else if(/^under\/over/i.test(a))o.under=[4,5,6,7,8,9].map(j=>plNum(r[j]));
    else if(a==='Driver Name')hi=i;
    else if(hi>=0&&i>hi){if(a&&!a.includes(',')&&r.slice(1).every(c=>!String(c||'').trim()))sec=a.toUpperCase();
      else if(a.includes(','))o.drivers.push({name:a,dom:String(r[2]||'').trim(),cov:(String(r[12]||'').match(/covering\s+store\s*#?\s*(\d+)/i)||[])[1]||'',type:String(r[3]||'').trim(),sec,days:[4,5,6,7,8,9].map(j=>String(r[j]??'').trim())})}});
  return o}
async function planResLoad(mon){if(PL.res[mon]!==undefined||PL.resBusy[mon])return;
  if(PREVIEW){PL.res[mon]=planSampleRes(mon);return}
  PL.resBusy[mon]=true;
  try{const files=await planResFiles(),d=pd(mon);d.setHours(12);const f=files.find(x=>d>=x.w.from&&d<=new Date(x.w.to.getTime()+86399000));
    if(!f){PL.res[mon]=null}
    else{const q=["'640 FDC'!A1:N200","'640 DFS'!A1:N200"].map(x=>'ranges='+encodeURIComponent(x)).join('&');
      const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${f.id}/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE`);
      if(!r.ok)throw new Error(r.status===403||r.status===404?'Your Google account can\'t open '+f.name:'Google said '+r.status);
      const vr=(await r.json()).valueRanges||[];PL.res[mon]={title:f.name,id:f.id,changed:f.modifiedTime,fdc:resTab(vr[0]&&vr[0].values||[]),dfs:resTab(vr[1]&&vr[1].values||[])}}}
  catch(e){PL.res[mon]={err:e.message}}
  PL.resAt=PL.resAt||{};PL.resAt[mon]=Date.now();PL.resBusy[mon]=false;render()}

function planResRefresh(){PL.res={};PL.resBusy={};PL.files=null;PL.filesErr='';render()}
function planResStale(){return view.tab==='plan'&&PL.wk&&PL.resAt&&PL.resAt[PL.wk]&&Date.now()-PL.resAt[PL.wk]>120e3&&!Object.values(PL.resBusy).some(Boolean)}
setInterval(()=>{if(planResStale()&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle()))planResRefresh()},30e3);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&planResStale())planResRefresh()});
/* --- what the plan says, per group (Estes only) --- */
function planWeeks(plan){const rs=planRows(plan).filter(r=>/ESTES/i.test(r.carrier));const fws=[...new Set(rs.map(r=>+r.fw))].sort((a,b)=>a-b);
  return fws.map(fw=>({fw,mon:(rs.find(r=>+r.fw===fw)||{}).mon,FDC:rs.find(r=>+r.fw===fw&&r.type==='FDC'),DFS:rs.find(r=>+r.fw===fw&&r.type==='DFS')}))}
const fdcNeed=r=>r?plNum(r.dFdc)+plNum(r.dExt)+plNum(r.dIntra):0;
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat'];
function planChanges(W){const out=[];
  for(let i=1;i<W.length;i++){const a=W[i-1],b=W[i],wk=`<b>${fwLabel(b.fw)}</b> (wk of ${mdL(pd(b.mon))})`;
    groupsOf('thdplan').forEach(g=>{const x=a[g],y=b[g];if(!x||!y)return;
      const t0=plNum(x.trucks),t1=plNum(y.trucks),s0=plNum(x.satTrucks),s1=plNum(y.satTrucks);
      if(t0!==t1)out.push({g,bad:t1<t0,h:`<b>${g}</b> goes from ${t0} to <b>${t1} trucks</b> in ${wk}.${s0!==s1?` Saturday ${s0} → ${s1}.`:''}${y.domLast?'':(t1<t0?' <span class="sub">The file doesn\'t say which store.</span>':'')}`});
      else if(s0!==s1)out.push({g,bad:s1<s0,h:`<b>${g} Saturday</b> goes from ${s0} to <b>${s1}</b> in ${wk}.`});
      const A=plStores(x.satStores),B=plStores(y.satStores),off=A.filter(s=>!B.includes(s)),on=B.filter(s=>!A.includes(s));
      if(off.length)out.push({g,h:`<b>${g} Saturday</b>: ${off.map(s=>`<span class="pst gone">${esc(s)}</span>`).join(' ')} come${off.length>1?'':'s'} off the Saturday cut list in ${wk}.`});
      if(on.length)out.push({g,bad:true,h:`<b>${g} Saturday</b>: ${on.map(s=>`<span class="pst">${esc(s)}</span>`).join(' ')} added to the Saturday cut list in ${wk}.`})})}
  if(!out.length&&W.length)out.push({h:`No truck or Saturday changes in ${fwLabel(W[0].fw)}–${fwLabel(W[W.length-1].fw)}. FDC ${plNum((W[0].FDC||{}).routes)||'—'} routes, DFS ${plNum((W[0].DFS||{}).trucks)||'—'} trucks.`});
  return out}
function planChecks(w,R,later){const L=[],add=(g,st,what,plan,sheet,todo)=>L.push({g,st,what,plan,sheet,todo});
  if(!R||R.err)return L;const F=w.FDC,D=w.DFS,f=R.fdc,d=R.dfs;
  const act=x=>x.drivers.filter(r=>!/TERMINAT|INJUR/.test(r.sec));
  /* "Extra" (and Off, SDO, Training…) days have no start time: a driver only counts as running a truck on days with a start time */
  const works=r=>r.days.some(v=>normTime(v)),core=x=>act(x).filter(works);
  const wkFc=fc=>{const v=fc.slice(0,5).filter(Boolean);return v.length?Math.max(...v):0};
  if(F){const need=fdcNeed(F),sat=need-plNum(F.satCut),fc=wkFc(f.fc),odd=f.fc.slice(0,5).map((v,i)=>v&&v!==need?DAYS[i]+' '+v:'').filter(Boolean);
    add('FDC',fc===need&&!odd.length?'ok':'bad','FDC weekday forecast',`${need} drivers (${plNum(F.dFdc)} FDC + ${plNum(F.dExt)} extended + ${plNum(F.dIntra)} intra)`,odd.length?odd.join(', '):String(fc),fc===need&&!odd.length?'':`Forecast should be ${need}.`);
    if(f.fc[5])add('FDC',f.fc[5]===sat?'ok':'bad','FDC Saturday forecast',`${need} − ${plNum(F.satCut)} cut = ${sat}`,String(f.fc[5]),f.fc[5]===sat?'':`Saturday should be ${sat}.`);
    const nm=f.note.match(/(\d+)\s*\/\s*(\d+)/);if(nm){const ok=+nm[1]===plNum(F.dFdc)&&+nm[2]===plNum(F.dExt)+plNum(F.dIntra);add('FDC',ok?'ok':'bad','FDC split note',`${plNum(F.dFdc)} FDC / ${plNum(F.dExt)+plNum(F.dIntra)} relay`,`"${esc(f.note.split('(')[0].trim())}"`,ok?'':`Note should start ${plNum(F.dFdc)} / ${plNum(F.dExt)+plNum(F.dIntra)}.`)}
    const day=core(f).filter(r=>!/SHUTTLE|ADL/.test(r.sec)&&!r.days.every(x=>/training/i.test(x)));
    [['47',F.f47],['22',F.f22]].forEach(([ft,pl])=>{const has=day.filter(r=>r.type.startsWith(ft));if(!has.length&&!plNum(pl))return;const ok=has.length===plNum(pl);
      add('FDC',ok?'ok':'bad',`FDC ${ft}' trucks`,String(plNum(pl)),`${has.length}${has.length?' ('+has.map(r=>plNm(r.name)).join(', ')+')':''}`,ok?'':(has.length>plNum(pl)?`${has.length-plNum(pl)} should be 36ft, or THD's plan is short a ${ft}'.`:`Plan has ${plNum(pl)}; sheet shows ${has.length}.`))});
    const sh=act(f).filter(r=>/SHUTTLE/.test(r.sec)),pend=sh.filter(r=>r.days.some(x=>/pending/i.test(x))).length;
    if(F.shut!=='')add('FDC','ok','Shuttles',`${plNum(F.shut)} shuttle trailers`,`${sh.length-pend} shuttle drivers${pend?' + '+pend+' pending':''}`,'Some run 2 turns, so fewer drivers is fine.')}
  if(D){const t=plNum(D.trucks),s=plNum(D.satTrucks),fc=wkFc(d.fc),odd=d.fc.slice(0,5).map((v,i)=>v&&v!==t?DAYS[i]+' '+v:'').filter(Boolean);
    add('DFS',fc===t&&!odd.length?'ok':'bad','DFS weekday forecast',String(t),odd.length?odd.join(', '):String(fc),fc===t&&!odd.length?'':`Forecast should be ${t}.`);
    if(d.fc[5])add('DFS',d.fc[5]===s?'ok':'bad','DFS Saturday forecast',String(s),String(d.fc[5]),d.fc[5]===s?'':`Saturday should be ${s}.`);
    const dr=core(d),c22=dr.filter(r=>r.type.startsWith('22'));if(c22.length||plNum(D.f22))add('DFS',c22.length===plNum(D.f22)?'ok':'bad',"DFS 22' trucks",String(plNum(D.f22)),`${c22.length}${c22.length?' ('+c22.map(r=>plNm(r.name)+(r.dom?', '+r.dom:'')).join('; ')+')':''}`,c22.length===plNum(D.f22)?'':'Match the truck type to the plan.');
    /* every DFS row with a store, even Off all week: these checks are about store numbers, not who runs */
    const allD=act(d),ss=plStores(D.satStores),base=x=>String(x).split('-')[0].trim(),hit=allD.filter(r=>ss.includes(base(r.dom)));
    if(ss.length){const satBlank=allD.every(r=>!r.days[5]),wrong=hit.filter(r=>!/off|sdo/i.test(r.days[5]));
      add('DFS',satBlank?'wait':wrong.length?'bad':'ok','Saturday stores off',ss.join(', '),satBlank?'Saturday not filled in yet':wrong.length?wrong.map(r=>`${plNm(r.name)} (${r.dom}) is ${r.days[5]}`).join('; '):'All off',
        satBlank||wrong.length?hit.map(r=>`${plNm(r.name)} (${r.dom})`).join(', ')+' should be Off or SDO Saturday.':'');
      const missing=ss.filter(s=>!allD.some(r=>base(r.dom)===s));if(missing.length)add('DFS','bad','Saturday stores with no driver',ss.join(', '),`No driver on ${missing.join(', ')}`,'Check the store numbers on the DFS tab.')}
    const nod=dr.filter(r=>!r.dom&&!r.cov);if(nod.length)add('DFS','bad','DFS drivers with no store','Every driver with a start time has a store',`${nod.length} blank: ${nod.map(r=>plNm(r.name)+' ('+r.days.map((v,i)=>normTime(v)?DAYS[i]:'').filter(Boolean).join(', ')+')').join('; ')}`,'Add their store for the days they run, or mark those days Extra. Extras don\'t need a store.')}
  if(F&&D){const two=core(f).filter(a=>core(d).some(b=>nameMatch(a.name,b.name)));if(two.length)add('','bad','On two tabs','—',`${two.map(r=>plNm(r.name)).join(', ')} on both 640 FDC and 640 DFS`,'Keep each driver on one tab.')}
  [['FDC',f],['DFS',d]].forEach(([g,x])=>{if(!(g==='FDC'?F:D))return;const live=x.fc.map((v,i)=>v?i:-1).filter(i=>i>=0);if(!live.length)return;
    const filled=live.filter(i=>x.act[i]),short=live.filter(i=>x.act[i]&&x.under[i]<0);
    if(!filled.length)add(g,'wait',`${g} daily start times`,`${live.map(i=>x.fc[i]).join(' / ')} a day`,'Not filled in yet','Re-checks every time the page opens.');
    else add(g,short.length?'bad':'ok',`${g} daily start times`,'Every day at forecast',short.length?short.map(i=>`${DAYS[i]} ${-x.under[i]} short`).join(', '):'All days at forecast',short.length?'Fill the open seats or fix the forecast.':'');
    const off=[0,1,2,3,4].filter(i=>!x.fc[i]);if(off.length)add(g,'info',`${g} days with no forecast`,'Plan doesn\'t show holidays',off.map(i=>DAYS[i]).join(', ')+': no forecast','Expected on holidays. Not counted against the plan.')});
  (later||[]).forEach(n=>{const pw=n.prev||w;groupsOf('thdplan').forEach(g=>{const a=pw[g],b=n.w[g];if(!a||!b)return;const ta=g==='FDC'?fdcNeed(a):plNum(a.trucks),tb=g==='FDC'?fdcNeed(b):plNum(b.trucks),sa=g==='FDC'?ta-plNum(a.satCut):plNum(a.satTrucks),sb=g==='FDC'?tb-plNum(b.satCut):plNum(b.satTrucks);
    if(ta!==tb||sa!==sb)add(g,'bad',`Next sheet (${fwLabel(n.w.fw)})`,`${g} ${tb} weekday / ${sb} Saturday`,n.has?'Sheet exists':'Sheet not made yet',`When the ${fwLabel(n.w.fw)} sheet is built, the ${g} forecast must be ${tb} / ${sb}.`)})});
  return L}
function planPeople(){const act=S.people.filter(p=>p.status==='Active'),c=(g,re)=>act.filter(p=>p.group===g&&re.test(p.position||'')).length;
  return {route:c('FDC',/^(Driver|ADL - Driver)$/),relay:c('FDC',/^Relay Driver$/),shut:c('FDC',/^Shuttle Driver$/),cover:c('FDC',/^(Floater|Trainee)$/),dfs:c('DFS',/^Driver$/),dfsCover:c('DFS',/^(Floater|Trainee)$/)}}

/* --- page --- */
function rPlan(){const tabs=`<div class="pstrip" role="tablist"><button role="tab" class="${view.plt!=='h1'?'on':''}" data-plt="">Weekly plan</button><button role="tab" class="${view.plt==='h1'?'on':''}" data-plt="h1">Half-year plan${(h1Data()||{}).label?' · '+esc(h1Data().label):''}</button></div>`;
  if(view.plt==='h1')return `<h1>Weekly Plan · Dallas 640</h1>`+tabs+rH1();
  return rPlanWeekly().replace('</h1>','</h1>'+tabs)}
function rPlanWeekly(){
  if(PL.state!=='ok'&&PL.state!=='err'){if(PL.state!=='loading')setTimeout(planLoad,0);return '<h1>Weekly Plan · Dallas 640</h1><p class="sub">Loading the plan…</p>'}
  if(isAdmin()&&!PREVIEW&&mailOn()&&!PL.busy&&!PL.tried){PL.tried=true;let last=0;try{last=+localStorage.getItem('planChecked')||0}catch(e){}if(Date.now()-last>6*3600e3)setTimeout(()=>planPull(false),300)}
  const plans=planList();if(!PL.plan||!plans.includes(PL.plan))PL.plan=plans[0]||'';
  const unseen=isAdmin()&&plans[0]&&mySeen()!==plans[0]?mySeen():null;if(isAdmin()&&plans[0]&&PL.plan===plans[0])setTimeout(()=>planMarkSeen(plans[0]),1500);
  const admin=isAdmin()?`${mailOn()?`<button class="btn ghost sm" data-pl="pull" ${PL.busy?'disabled':''}>${PL.busy?esc(PL.busy):'Check for new emails'}</button>`:''}<label class="btn ghost sm" style="cursor:pointer">Load plan file<input type="file" accept=".xlsb,.eml" data-pl="file" hidden></label>`:'';
  if(!PL.plan)return `<h1>Weekly Plan · Dallas 640</h1><p class="sub">THD's truck plan for the next 4 weeks.</p><div class="bar">${admin}</div><div class="card empty" style="padding:24px">${PL.err?esc(PL.err):'No plan saved yet. It shows up here after THD\'s Tuesday plan email comes in.'}</div>`;
  const W=planWeeks(PL.plan),r0=planRows(PL.plan)[0]||{},g=PL.g,show=x=>!g||!x||x===g;
  const cur=W.find(w=>pd(w.mon)<=new Date()&&new Date()<new Date(pd(w.mon).getTime()+7*864e5));
  const wkList=W;if(PL.wkAuto||!PL.wk||!W.some(w=>w.mon===PL.wk)){PL.wkAuto=true;const nx=W[W.indexOf(cur)+1]||W[1]||W[0];/* next week only once dispatch has built its sheet, else this week */PL.wk=(PL.res[nx.mon]||!cur)?nx.mon:cur.mon}
  W.forEach(w=>planResLoad(w.mon));
  const w=W.find(x=>x.mon===PL.wk),R=PL.res[PL.wk],later=W.filter(x=>pd(x.mon)>pd(PL.wk)&&PL.res[x.mon]===null).map(x=>({w:x,has:false,prev:W[W.indexOf(x)-1]}));
  const chk=planChecks(w,R,later).filter(c=>show(c.g)),bad=chk.filter(c=>c.st==='bad'),okc=chk.filter(c=>c.st==='ok'||c.st==='info'),rest=chk.filter(c=>c.st==='bad'||c.st==='wait');
  const ch=planChanges(W).filter(c=>show(c.g));
  if(unseen&&planList().includes(unseen)&&PL.plan===plans[0]){const df=planDiff(unseen,PL.plan).filter(c=>show(c.g));ch.unshift({bad:df.some(x=>x.bad),h:df.length?`<b>Since you last looked (${esc(unseen)} plan):</b> ${df.map(x=>esc(x.t)).join(' · ')}`:`<b>Since you last looked (${esc(unseen)} plan):</b> no truck, route or Saturday changes.`})}
  if(R&&!R.err&&bad.length)ch.push({bad:true,h:`<b>Resource sheet</b>: ${bad.length} thing${bad.length>1?'s':''} to fix for ${fwLabel(w.fw)} (below).`});
  const head=`<h1>Weekly Plan · Dallas 640</h1><p class="sub">THD's truck plan for the next 4 weeks, from the ${esc(PL.plan)} FLAT plan${r0.got?' received '+esc(r0.got):''}.</p>
  <div class="bar">${plans.slice(0,6).map((p,i)=>`<button class="chip ${p===PL.plan?'on':''}" data-plp="${esc(p)}">${esc(p)} plan${i===0?' · latest':''}</button>`).join('')}<span class="sp"></span>
    ${[['','FDC + DFS'],['FDC','FDC'],['DFS','DFS']].map(([k,l])=>`<button class="chip ${g===k?'on':''}" data-plg="${k}">${l}</button>`).join('')}
    <button class="btn dark sm" data-pl="copy">Copy for email</button>${admin}</div>`;
  const changes=`<div class="card plchg"><h2>What changes</h2><ul>${ch.map(c=>`<li${c.bad?' class="bad"':''}>${c.h}</li>`).join('')}</ul></div>`;
  const icon={ok:'<span class="plok">✓</span>',bad:'<span class="plbad">✗</span>',wait:'<span class="plwait">…</span>',info:'<span class="plinfo">i</span>'};
  const ago=PL.resAt&&PL.resAt[PL.wk]?Math.round((Date.now()-PL.resAt[PL.wk])/60e3):null;
  const resHead=R&&!R.err?`<a href="https://docs.google.com/spreadsheets/d/${R.id}/edit" target="_blank" rel="noopener">${esc(R.title)}</a>${R.changed?' · last changed '+esc(new Date(R.changed).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})):''} · read ${ago?ago+' min ago':'just now'}`:'';
  const wkChips=`<div class="plwk">${wkList.map(x=>`<button class="chip ${x.mon===PL.wk?'on':''}" data-plw="${esc(x.mon)}">${fwLabel(x.fw)} · ${plWeekSpan(x.mon)}${PL.res[x.mon]===null?' · no sheet yet':''}</button>`).join('')}</div>`;
  let resBody;
  if(PL.filesErr==='needDrive')resBody=`<div class="card" style="padding:14px">The hub needs permission to see the file names in the resource folder. <button class="btn ghost sm" data-act="driveGrant">Allow folder access</button></div>`;
  else if(R===undefined||PL.resBusy[PL.wk])resBody='<div class="card empty" style="padding:16px">Reading the resource sheet…</div>';
  else if(R===null)resBody=`<div class="card empty" style="padding:16px">No resource sheet for ${plWeekSpan(PL.wk)} in the folder yet. The checks run once dispatch builds it.</div>`;
  else if(R.err)resBody=`<div class="card empty" style="padding:16px">Can't read the resource sheet: ${esc(R.err)}</div>`;
  else resBody=`${rest.length?`<div class="card scroll"><table class="t plchk"><thead><tr><th></th><th>Check</th><th>Plan says</th><th>Resource sheet says</th><th>What to do</th></tr></thead><tbody>
      ${rest.map(c=>`<tr><td>${icon[c.st]}</td><td><b>${esc(c.what)}</b></td><td>${esc(c.plan)}</td><td>${c.sheet}</td><td class="${c.st==='bad'?'':'sub'}">${esc(c.todo)}</td></tr>`).join('')}</tbody></table></div>`:''}
    ${okc.length?`<details class="plmatch"><summary>${icon.ok} ${okc.length} check${okc.length>1?'s':''} OK: ${okc.map(c=>esc(c.what)).join(', ')} <span style="text-decoration:underline">show</span></summary><div class="card scroll"><table class="t plchk"><tbody>${okc.map(c=>`<tr><td>${icon[c.st]}</td><td><b>${esc(c.what)}</b></td><td>${esc(c.plan)}</td><td>${c.sheet}</td><td class="sub">${esc(c.todo)}</td></tr>`).join('')}</tbody></table></div></details>`:''}`;
  const res=`<h2 class="plh">Resource sheet vs plan <span class="sub">${resHead}</span> <button class="btn ghost sm" data-pl="resref" ${Object.values(PL.resBusy).some(Boolean)?'disabled':''}>Refresh resource sheet</button></h2>${wkChips}${resBody}
    <p class="sub plnote">Read straight from the resource folder in Drive. It re-reads on its own every 2 minutes while this page is open, and when you come back to it. The hub only reads it; nothing is written to the resource sheet.</p>`;
  const P=planPeople(),cell=(v,b)=>`<td class="n">${b?'<b>'+v+'</b>':v}</td>`,diff=(a,b)=>{const d=a-b;return `<span class="${d<0?'plbad':'plok'}">${d>0?'+':''}${d}</span>`};
  const nowTag=x=>cur&&x.mon===cur.mon?' <span class="tag off">this week</span>':'';
  const prevOf=(x,k)=>{const i=W.indexOf(x);return i>0?W[i-1][k]:null};
  const others=t=>planRows(PL.plan).filter(r=>r.type===t&&!/ESTES/i.test(r.carrier)&&+r.fw===W[0].fw).map(r=>`${esc(r.carrier.replace(/ (INC|LLC|TRANSPORTATION|LAST MILE INC)\.?$/i,'').replace(/\b\w+/g,s=>s[0]+s.slice(1).toLowerCase()))} ${plNum(r.trucks)}`).join(', ');
  const score=x=>x?`<p class="sub plnote">THD scores: productivity vs plan ${x.prod>0?'+':''}${esc(x.prod)}% · hours used ${esc(x.hrs)}% · slots used ${esc(x.slots)}% · $${plNum(x.sales).toLocaleString()} per truck · ${esc(x.avgHrs)} hrs per truck · empty routes ${esc(x.empty)}. THD cuts trucks where hours and slots used run low.</p>`:'';
  let fdc='',dfs='';
  if(show('FDC')&&W.some(x=>x.FDC)){const f1=(w||W[0]).FDC||{};
    fdc=`<h2 class="plh">FDC · next 4 weeks </h2>
    <div class="card scroll"><table class="t"><thead><tr><th>Week</th><th class="n">Routes</th><th class="n">Trucks</th><th class="n">Saturday</th><th class="n">FDC drivers</th><th class="n">Extended</th><th class="n">Intra</th><th class="n">Shuttles</th><th>vs week before</th></tr></thead><tbody>
    ${W.filter(x=>x.FDC).map(x=>{const r=x.FDC,p=prevOf(x,'FDC'),dr=p?plNum(r.routes)-plNum(p.routes):0;
      return `<tr class="${cur&&x.mon===cur.mon?'plnow':''}"><td><b>${fwLabel(x.fw)}</b> · wk of ${mdL(pd(x.mon))}${nowTag(x)}</td>${cell(plNum(r.routes))}${cell(plNum(r.trucks))}${cell(plNum(r.satTrucks))}${cell(plNum(r.dFdc))}${cell(plNum(r.dExt))}${cell(plNum(r.dIntra))}${cell(plNum(r.shut))}
      <td>${!p?'<span class="sub">—</span>':dr?`<span class="tag ${dr<0?'bad':'ok'}">${dr>0?'+':''}${dr} route${Math.abs(dr)>1?'s':''}</span>`:'<span class="sub">No change</span>'}</td></tr>`}).join('')}</tbody></table></div>
    ${(()=>{const rt=plNum(f1.routes),tk=plNum(f1.trucks),thd=rt!=null&&tk>rt?tk-rt:null,P2=typeof hmSlots==='function'?(hmSlots().ProHub||{}):{},fl=(+P2['ProHub Flat']||0)+(+P2['PRR']||0),bx=(+P2['ProHub Box']||0)+(+P2['BOPIS']||0);
      return thd!=null?`<p class="sub plnote">Trucks includes ProHub flat: THD's sheet has <b>${thd}</b> ProHub flat trucks this week; our Route slots have ${fl} flat (flat + PRR)${thd!==fl?' <span class="tag bad">doesn\'t match</span>':''}. Our ${bx} box trucks (box + BOPIS) aren't on THD's sheet.</p>`:''})()}
    <div class="plppl"><b>Our people today:</b> route drivers ${P.route} vs ${plNum(f1.dFdc)} planned (${diff(P.route,plNum(f1.dFdc))}) · relay ${P.relay} vs ${plNum(f1.dExt)+plNum(f1.dIntra)} (${diff(P.relay,plNum(f1.dExt)+plNum(f1.dIntra))}) · shuttles ${P.shut} for ${plNum(f1.shut)} trailers · cover ${P.cover} (floaters and trainees)</div>${score(f1.prod!==undefined?f1:null)}`}
  if(show('DFS')&&W.some(x=>x.DFS)){const d1=(w||W[0]).DFS||{};
    dfs=`<h2 class="plh">DFS · next 4 weeks </h2>
    <div class="card scroll"><table class="t"><thead><tr><th>Week</th><th class="n">Trucks</th><th class="n">36' / 22'</th><th class="n">Saturday</th><th>Stores cut on Saturday</th><th>vs week before</th></tr></thead><tbody>
    ${W.filter(x=>x.DFS).map(x=>{const r=x.DFS,p=prevOf(x,'DFS'),dt=p?plNum(r.trucks)-plNum(p.trucks):0,ps=p?plStores(p.satStores):[],cs=plStores(r.satStores),gone=ps.filter(s=>!cs.includes(s));
      return `<tr class="${cur&&x.mon===cur.mon?'plnow':''}"><td><b>${fwLabel(x.fw)}</b> · wk of ${mdL(pd(x.mon))}${nowTag(x)}</td>${cell(plNum(r.trucks),dt<0)}${cell(plNum(r.f36)+' / '+plNum(r.f22))}${cell(plNum(r.satTrucks))}
      <td>${cs.map(s=>`<span class="pst">${esc(s)}</span>`).join('')}${gone.map(s=>`<span class="pst gone">${esc(s)}</span>`).join('')}</td>
      <td>${!p?(r.domLast?`<span class="sub">Last week's change: store ${esc(r.domLast)}</span>`:'<span class="sub">—</span>'):dt?`<span class="tag ${dt<0?'bad':'ok'}">${dt>0?'+':''}${dt} truck${Math.abs(dt)>1?'s':''}</span>`:gone.length?`<span class="sub">${gone.join(', ')} off the Saturday list</span>`:'<span class="sub">No change</span>'}</td></tr>`}).join('')}</tbody></table></div>
    <div class="plppl"><b>Our people today:</b> DFS drivers ${P.dfs} vs ${plNum(d1.trucks)} trucks (${diff(P.dfs,plNum(d1.trucks))}) · Saturday needs ${plNum(d1.satTrucks)} · cover ${P.dfsCover} (floaters)</div>${score(d1.prod!==undefined?d1:null)}`}
  return head+changes+res+fdc+dfs}

/* --- Outlook-safe copy (same look as the attendance email) --- */
function planEmail(){const W=planWeeks(PL.plan),g=PL.g,show=x=>!g||!x||x===g,F='font-family:Calibri,Arial,sans-serif;';
  const td=F+'font-size:13px;padding:5px 10px;border:1px solid #D5D1CA;color:#2B2B2B;',th=td+'background:#FFB81C;font-weight:bold;border-bottom:2px solid #2B2B2B;text-align:left;';
  const tab=(hd,rows)=>`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 10px"><tr>${hd.map(h=>`<th style="${th}">${h}</th>`).join('')}</tr>${rows.map((r,i)=>`<tr style="background:${i%2?'#F7F5F1':'#fff'}">${r.map(c=>`<td style="${td}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
  const strip=h=>h.replace(/<span class="pst gone">([^<]*)<\/span>/g,'<s>$1</s>').replace(/<span[^>]*>|<\/span>/g,'');
  const w=W.find(x=>x.mon===PL.wk),R=PL.res[PL.wk],later=W.filter(x=>pd(x.mon)>pd(PL.wk)&&PL.res[x.mon]===null).map(x=>({w:x,has:false,prev:W[W.indexOf(x)-1]}));
  const ch=planChanges(W).filter(c=>show(c.g)),bad=planChecks(w,R,later).filter(c=>show(c.g)&&(c.st==='bad'||c.st==='wait'));
  let h=`<p style="${F}font-size:20px;font-weight:bold;color:#2B2B2B;margin:0 0 2px">Weekly Plan · Dallas 640</p><p style="${F}font-size:12px;color:#6B6B6B;margin:0 0 10px">THD ${esc(PL.plan)} FLAT plan.</p>`;
  const sec=t=>`<p style="${F}font-size:16px;font-weight:bold;color:#2B2B2B;margin:14px 0 4px;border-bottom:2px solid #FFB81C;padding-bottom:2px">${t}</p>`;
  h+=sec('What changes')+`<ul style="${F}font-size:14px;margin:0 0 6px">${ch.map(c=>`<li style="${F}margin:2px 0;${c.bad?'color:#C8102E':''}">${strip(c.h)}</li>`).join('')}</ul>`;
  if(R&&!R.err&&bad.length)h+=sec(`Resource sheet fixes · ${esc(R.title)}`)+tab(['Check','Plan says','Resource sheet says','What to do'],bad.map(c=>[`<b>${esc(c.what)}</b>`,esc(c.plan),c.sheet,esc(c.todo)]));
  if(show('FDC'))h+=sec('FDC · next 4 weeks')+tab(['Week','Routes','Trucks','Saturday','FDC drivers','Extended','Intra','Shuttles'],W.filter(x=>x.FDC).map(x=>{const r=x.FDC;return [`<b>${fwLabel(x.fw)}</b> · wk of ${mdL(pd(x.mon))}`,plNum(r.routes),plNum(r.trucks),plNum(r.satTrucks),plNum(r.dFdc),plNum(r.dExt),plNum(r.dIntra),plNum(r.shut)]}));
  if(show('DFS'))h+=sec('DFS · next 4 weeks')+tab(['Week','Trucks','36\' / 22\'','Saturday','Stores cut on Saturday'],W.filter(x=>x.DFS).map(x=>{const r=x.DFS;return [`<b>${fwLabel(x.fw)}</b> · wk of ${mdL(pd(x.mon))}`,plNum(r.trucks),plNum(r.f36)+' / '+plNum(r.f22),plNum(r.satTrucks),esc(r.satStores)]}));
  const html=`<div style="${F}font-size:14px;color:#2B2B2B">${h}</div>`;
  const text='Weekly Plan · Dallas 640 ('+PL.plan+')\n'+ch.map(c=>'- '+c.h.replace(/<[^>]+>/g,'')).join('\n');
  return {html,text}}

document.addEventListener('click',e=>{const t=e.target.closest('[data-pl],[data-plp],[data-plg],[data-plw]');if(!t||t.tagName==='INPUT')return;
  if(t.dataset.plp!==undefined){PL.plan=t.dataset.plp;PL.wk='';render();return}
  if(t.dataset.plg!==undefined){PL.g=t.dataset.plg;render();return}
  if(t.dataset.plw!==undefined){PL.wk=t.dataset.plw;PL.wkAuto=false;render();return}
  const a=t.dataset.pl;
  if(a==='pull')planPull(true);
  else if(a==='resref')planResRefresh();
  else if(a==='copy'){const m=planEmail();copyHtml(m.html,m.text).then(()=>toast('Copied. Paste into your email.'))}});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.pl==='file'){planFromFile(t.files&&t.files[0]);t.value=''}});

/* --- preview data (FW47 numbers, no names) --- */
function planSample(){const mon=plMonday(new Date()),wk=i=>{const d=new Date(mon);d.setDate(d.getDate()+7*i);return fd(d)};
  const base={plan:'FW47',got:fd(new Date()),prod:9.2,hrs:72.5,slots:85.5,sales:55563,avgHrs:9.4,empty:'No'};
  const out=[];[0,1,2,3].forEach(i=>{const fw=202646+i;
    out.push({...base,fw,mon:wk(i),type:'FDC',carrier:'ESTES EXPRESS LINES',routes:35,trucks:43,sellable:35,f22:0,f36:33,f47:2,wow:i?'No Change':'',satTrucks:27,satCut:8,satStores:'',domLast:'',lmFdc:19,lmExt:4,lmIntra:12,drvNoSh:28-2*i,dFdc:19,dExt:4,dIntra:7,shut:11,drvTot:39-2*i});
    out.push({...base,fw,mon:wk(i),type:'FDC',carrier:'MAVERICK TRANSPORTATION',routes:14,trucks:14,satTrucks:11,satCut:3,dFdc:23,dExt:0,dIntra:0,shut:0,drvTot:23});
    out.push({...base,prod:2.9,hrs:78,slots:76.6,sales:31685,avgHrs:7.6,fw,mon:wk(i),type:'DFS',carrier:'ESTES EXPRESS LINES',routes:'',trucks:i>=2?25:26,sellable:i>=2?25:26,f22:1,f36:i>=2?24:25,f47:0,wow:i===2?'Change':i?'No Change':'',satTrucks:i>=2?19:20,satCut:6,satStores:i===3?'529, 539, 518, 6814, 6840':'529, 539, 518, 6814, 6840, 528',domLast:i?'':'6502'})});
  return out}
function planSampleRes(mon){const m=pd(mon),now=plMonday(new Date());if(m-now>8*864e5)return null;
  const drv=(name,dom,type,sec,days)=>({name,dom,type,sec,days:days||['6:00 AM','6:00 AM','6:00 AM','6:00 AM','Off','6:00 AM']});
  const fdc={fc:[30,30,30,30,0,22],act:[0,0,0,0,0,0],under:[-30,-30,-30,-30,0,-22],note:'21 / 11 / 11(8 Flat / 3 Box)',drivers:[drv('Driver, Sample A','5824','47ft','FDC/RELAY INCLUDED'),drv('Driver, Sample B','5824','47ft','FDC/RELAY INCLUDED'),drv('Driver, Sample C','5824','47ft','FDC/RELAY INCLUDED'),drv('Both, Sample X','5824','36ft','FDC/RELAY INCLUDED'),drv('Shuttle, Sample S','5824','36ft','SHUTTLE')]};
  const dfs={fc:[26,26,26,26,0,20],act:[0,0,0,0,0,0],under:[-26,-26,-26,-26,0,-20],note:'',drivers:[drv('Store, Sample 529','529','36ft',''),drv('Store, Sample 542','542','22ft',''),drv('Blank, Sample N','','36ft',''),drv('Both, Sample X','6502','36ft',''),drv('Extra, Sample E','','36ft','',['Extra','Extra','Extra','Extra','Extra','Extra'])]};
  return {title:'RESOURCES (sample)',id:'',changed:new Date().toISOString(),fdc,dfs}}
/* --- "since you looked": which plan Dave and Erik each last opened, kept in Settings so it follows them across devices --- */
function planSeen(){try{return JSON.parse((S.cfg&&S.cfg['plan reviewed'])||'{}')}catch(e){return {}}}
const mySeen=()=>planSeen()[String(me||'').toLowerCase()]||'';
async function planMarkSeen(plan){if(PREVIEW||!isAdmin()||!plan||mySeen()===plan||PL.marking)return;PL.marking=1;
  try{const [rows]=await batchGet(['Settings!A2:B']);const cur=(rows||[]).find(r=>String(r[0]||'').trim().toLowerCase()==='plan reviewed');
    let o={};try{o=JSON.parse(cur?(cur[1]||'{}'):'{}')}catch(e){}o[String(me).toLowerCase()]=plan;const v=JSON.stringify(o);
    await setCfg('Plan reviewed',v);
    const c=document.getElementById('tdCt');if(c)c.textContent=tdCount()||''}catch(e){}PL.marking=0}
/* what changed between the plan you last opened and the latest one, week by week */
function planDiff(oldP,newP){const A=planWeeks(oldP),B=planWeeks(newP),out=[];
  B.forEach(b=>{const a=A.find(x=>x.fw===b.fw);if(!a)return;groupsOf('thdplan').forEach(g=>{const x=a[g],y=b[g];if(!x||!y)return;
    [['trucks','trucks'],['routes','routes'],['satTrucks','Saturday trucks']].forEach(([k,l])=>{const p=plNum(x[k]),q=plNum(y[k]);if(p!==q)out.push({g,bad:q<p||k==='satTrucks'&&q>p,t:`${fwLabel(b.fw)} ${g} ${l}: ${p} → ${q}`})});
    const s0=plStores(x.satStores),s1=plStores(y.satStores),on=s1.filter(s=>!s0.includes(s)),off=s0.filter(s=>!s1.includes(s));
    if(on.length)out.push({g,bad:true,t:`${fwLabel(b.fw)} ${g} Saturday stores added: ${on.join(', ')}`});if(off.length)out.push({g,t:`${fwLabel(b.fw)} ${g} Saturday stores dropped: ${off.join(', ')}`})})});
  B.filter(b=>!A.some(x=>x.fw===b.fw)).forEach(b=>out.push({t:`${fwLabel(b.fw)} is new in this plan: FDC ${plNum((b.FDC||{}).trucks)||'—'} trucks, DFS ${plNum((b.DFS||{}).trucks)||'—'} trucks`}));
  return out}

/* ===== 1H / 2H plan: THD's half-year FLAT + FDC truck and driver plan for Dallas =====
   Comes as "1H 2027 THD FLAT + FDC Plans" (name varies) with an .xlsx. THD can resend it; the newest one shows and the one
   before it is kept so changes can be shown. Saved on Settings row "1H plan" (Dallas rows only). */
const H1={busy:'',tried:false};
function h1Data(){try{return JSON.parse((S.cfg&&S.cfg['1h plan'])||'null')}catch(e){return null}}
async function h1Parse(bytes,label){await loadXLSX();const wb=XLSX.read(bytes,{type:'array'});
  const grid=n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});
  const take=(sheet,want)=>{if(!sheet)return {};const g=grid(sheet),hi=g.findIndex(r=>r.some(c=>/FSCL_YR_WK/i.test(String(c))));if(hi<0)return {};
    const h=g[hi].map(c=>String(c).trim().toLowerCase().replace(/\s+/g,' ')),ci=x=>h.findIndex(c=>c===x.toLowerCase()),mk=h.findIndex(c=>c==='market'||c==='contract_mkt'),ca=ci('carrier'),fw=ci('fscl_yr_wk');
    const out={};g.slice(hi+1).forEach(r=>{if(!/^dallas$/i.test(String(r[mk]).trim())||!/estes/i.test(String(r[ca])))return;const o={};Object.entries(want).forEach(([k,n])=>{const i=ci(n);o[k]=i<0?'':+r[i]||0});out[+r[fw]]=o});return out};
  const fl=take(wb.SheetNames.find(n=>/flat/i.test(n)),{tot:'total trucks for carrier',t22:'22',t36:'36',t47:'47'});
  const fd=take(wb.SheetNames.find(n=>/fdc/i.test(n)),{assets:'total sellable assets',trucks:'total trucks',s22:"22'_sellable",s36:"36'_sellable",s47:"47'_sellable",routes:'routes in rp',
    tlF:'lm truckloads fdc',tlE:'lm truckloads extended',tlI:'lm truckloads intra',lm:'total lm drivers (w/o shuttles)',dF:'lm drivers fdc',dE:'lm drivers extended',dI:'lm drivers intra',shut:'total shuttle drivers',drv:'total drivers (w/ shuttles)'});
  const fws=[...new Set([...Object.keys(fl),...Object.keys(fd)].map(Number))].sort((a,b)=>a-b);
  if(!fws.length)throw new Error('No Dallas / Estes rows in that file.');
  return {label,weeks:fws.map(fw=>({fw,flat:fl[fw]||null,fdc:fd[fw]||null}))}}
/* 12/23 audit: THD sends one side at a time (the 12/22 "FDC Truck Change" had no FLAT sheet). A file only replaces the side it has;
   the other side, and weeks it doesn't cover, stay as they were. */
function h1Merge(old,d){if(!old||!old.weeks)return d.weeks;const by={};old.weeks.forEach(w=>by[w.fw]={fw:w.fw,flat:w.flat,fdc:w.fdc});
  const hasF=d.weeks.some(w=>w.flat),hasD=d.weeks.some(w=>w.fdc);
  d.weeks.forEach(w=>{const o=by[w.fw]||{fw:w.fw,flat:null,fdc:null};by[w.fw]={fw:w.fw,flat:hasF?w.flat:o.flat,fdc:hasD?w.fdc:o.fdc}});
  return Object.values(by).sort((a,b)=>a.fw-b.fw)}
async function h1Save(d,got,from){const old=h1Data();const hasF=d.weeks.some(w=>w.flat),hasD=d.weeks.some(w=>w.fdc);
  const rec={label:d.label,got,from,weeks:h1Merge(old,d),only:hasF&&hasD?'':hasF?'FLAT':'FDC',prev:old&&old.weeks?{label:old.label,got:old.got,weeks:old.weeks}:null};
  if(old&&old.got===got)rec.prev=old.prev||null;await setCfg('1H plan',JSON.stringify(rec));logAdd([['Weekly Plan',d.label+' plan','Loaded',old?old.got:'',got]])}
const h1Label=s=>{const m=String(s||'').match(/([12])\s*H\s*(\d{4})/i);return m?m[1]+'H '+m[2]:'Half-year'};
async function h1Pull(loud){if(PREVIEW||H1.busy||!mailOn())return;H1.busy='Checking Gmail…';render();
  try{const q=encodeURIComponent('subject:"640 THD" {subject:1H subject:2H} {subject:plan subject:plans subject:change} newer_than:200d');
    const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${q}&maxResults=5`);if(!r.ok)throw new Error('Gmail said '+r.status);
    const id=(((await r.json()).messages)||[])[0]?.id,old=h1Data();if(!id){if(loud)toast('No half-year plan in Gmail yet.');return}
    const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),got=new Date(+m.internalDate).toISOString();
    if(old&&old.got>=got){if(loud)toast('You have the newest '+old.label+' plan.');return}
    const sj=(((m.payload&&m.payload.headers)||[]).find(x=>/^subject$/i.test(x.name))||{}).value||'';
    const e=await gmAttach(m),f=e&&(e.files||[]).find(z=>/\.xlsx$/i.test(z.name));if(!f)throw new Error('no Excel file on the plan email');
    await h1Save(await h1Parse(f.bytes,h1Label(sj+' '+f.name)),got,f.name);toast(h1Label(sj+' '+f.name)+' plan saved.')}
  catch(e){bgErr('Half-year plan',e,loud)}finally{H1.busy='';try{localStorage.setItem('h1Checked',String(Date.now()))}catch(e){}render()}}
async function h1FromFile(f){if(!f)return;H1.busy='Reading '+f.name+'…';render();
  try{let bytes=new Uint8Array(await f.arrayBuffer()),name=f.name,got=new Date(f.lastModified||Date.now()),sj='';
    if(/\.eml$/i.test(f.name)){const e=emlOpen(lat(bytes)),x=e.files.find(z=>/\.xlsx$/i.test(z.name));if(!x)throw new Error('No Excel file in that email.');bytes=x.bytes;name=x.name;sj=e.subject||'';const d=new Date(e.date);if(!isNaN(d))got=d}
    await h1Save(await h1Parse(bytes,h1Label(sj+' '+name)),got.toISOString(),name);toast('Half-year plan saved.')}
  catch(e){toast('Not loaded: '+e.message)}H1.busy='';render()}
function rH1(){const D=h1Data();
  if(isAdmin()&&!PREVIEW&&mailOn()&&!H1.busy&&!H1.tried){H1.tried=true;let last=0;try{last=+localStorage.getItem('h1Checked')||0}catch(e){}if(Date.now()-last>6*3600e3)setTimeout(()=>h1Pull(false),300)}
  const admin=isAdmin()?`${mailOn()?`<button class="btn ghost sm" data-h1="pull" ${H1.busy?'disabled':''}>${H1.busy?esc(H1.busy):'Check for new emails'}</button>`:''}<label class="btn ghost sm" style="cursor:pointer">Load plan file<input type="file" accept=".xlsx,.eml" data-h1="file" hidden></label>`:'';
  if(!D)return `<p class="sub">THD's half-year plan: how many trucks and drivers they expect from Dallas each fiscal week.</p><div class="bar">${admin}</div><div class="card empty" style="padding:24px">No half-year plan saved yet. It shows up here when THD's "1H … FLAT + FDC Plans" email comes in.</div>`;
  const now=fiscalOf().code,P=D.prev?Object.fromEntries(D.prev.weeks.map(w=>[w.fw,w])):null;
  const cell=(w,i,grp,k,bold)=>{const v=w[grp]?w[grp][k]:'',pw=i?D.weeks[i-1]:null,pv=pw&&pw[grp]?pw[grp][k]:null,was=P&&P[w.fw]&&P[w.fw][grp]?P[w.fw][grp][k]:null;
    const step=pv!=null&&v!==''&&v!==pv?`<span class="h1d ${v>pv?'up':'dn'}">${v>pv?'▲':'▼'}${Math.abs(v-pv)}</span>`:'';
    const chg=was!=null&&v!==''&&was!==v?`<div class="h1was">was ${was}</div>`:'';
    return `<td class="${bold?'h1b':''}${chg?' h1chg':''}">${v===''?'·':v}${step}${chg}</td>`};
  const first=D.weeks[0],last=D.weeks[D.weeks.length-1],peak=Math.max(...D.weeks.map(w=>w.fdc?w.fdc.drv:0)),peakF=Math.max(...D.weeks.map(w=>w.flat?w.flat.tot:0));
  const nChg=P?D.weeks.filter(w=>{const p=P[w.fw];return p&&JSON.stringify(p)!==JSON.stringify(w)}).length:0;
  let q=0;const rows=D.weeks.map((w,i)=>{const f=fiscalWeek(w.fw),qq=Math.min(4,Math.ceil(f.fw/13));const qh=qq!==q?(q=qq,`<tr class="h1q"><td colspan="11">${fyTag(f.fy)} Q${qq}</td></tr>`):'';
    return qh+`<tr class="${w.fw===now?'h1now':''}"><td><b>FW${f.fw}</b> <span class="sub">${mdShort(f.start)}–${mdShort(f.end)}</span>${w.fw===now?' <span class="tag warn">this week</span>':''}</td>
      ${cell(w,i,'flat','tot',1)}${cell(w,i,'flat','t22')}${cell(w,i,'flat','t36')}${cell(w,i,'flat','t47')}
      ${cell(w,i,'fdc','routes',1)}${cell(w,i,'fdc','dF')}${cell(w,i,'fdc','dE')}${cell(w,i,'fdc','dI')}${cell(w,i,'fdc','shut')}${cell(w,i,'fdc','drv',1)}</tr>`}).join('');
  return `<p class="sub">THD's <b>${esc(D.label)}</b> plan for Dallas: trucks and drivers they expect from us each fiscal week, FW${fiscalWeek(first.fw).fw} to FW${fiscalWeek(last.fw).fw} (${mdShort(fiscalWeek(first.fw).start)}/${String(fiscalWeek(first.fw).start.getFullYear()).slice(-2)} to ${mdShort(fiscalWeek(last.fw).end)}/${String(fiscalWeek(last.fw).end.getFullYear()).slice(-2)}). Received ${esc(new Date(D.got).toLocaleDateString())}. THD can resend it; the newest one shows here.</p>
  <div class="bar">${admin}</div>
  <div class="h1kpi"><div><span>DFS flat trucks</span><b>${first.flat?first.flat.tot:'–'} → ${peakF}</b><em>start → peak</em></div><div><span>FDC drivers (with shuttles)</span><b>${first.fdc?first.fdc.drv:'–'} → ${peak}</b><em>start → peak</em></div><div><span>FDC routes in RP</span><b>${first.fdc?first.fdc.routes:'–'} → ${last.fdc?last.fdc.routes:'–'}</b><em>first → last week</em></div>${P?`<div class="${nChg?'warn':''}"><span>Changed since the ${esc(new Date(D.prev.got).toLocaleDateString())} version</span><b>${nChg} week${nChg===1?'':'s'}</b><em>marked "was"</em></div>`:''}</div>
  <div class="card" style="padding:0;overflow:auto"><table class="t h1t"><thead><tr><th rowspan="2">Fiscal week</th><th colspan="4" class="h1g">DFS (FLAT) trucks</th><th colspan="6" class="h1g">FDC</th></tr>
  <tr><th>Total</th><th>22'</th><th>36'</th><th>47'</th><th>Routes in RP</th><th>FDC drivers</th><th>Extended</th><th>Intra</th><th>Shuttles</th><th>Total drivers</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="sub" style="margin-top:8px">▲▼ = change from the week before. "was" = what the earlier version of this plan said.</p>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-h1],[data-plt]');if(!t||t.tagName==='INPUT')return;
  if(t.dataset.plt!==undefined){view.plt=t.dataset.plt;render();return}if(t.dataset.h1==='pull')h1Pull(true)});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.h1==='file'){h1FromFile(t.files&&t.files[0]);t.value=''}});
