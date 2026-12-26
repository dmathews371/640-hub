/* ===== Driver metrics: THD Driver Level Metrics (weekly per driver + flagged stops) and Samsara missed DVIRs ===== */
/* Sheets: 'Driver Metrics' A Week(THD code) B Channel C Key D Name E Data(JSON) F Loaded
           'Driver Stops'   A Date B Order C Channel D Key E Name F Window G Status H Flags I Note J CSAT K DriverBack L Loaded
           'DVIR'           A Date B Driver C Vehicle D Type E Start F Source */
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
/* sheets: {name: array of row arrays (header first)} ; returns {weeks:[[wk,ch,key,name,json]], stops:[[date,order,ch,key,name,win,status,flags,note,csat,db]]} */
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
/* Samsara "640 DVIR Compliance Report": rows of the Missing DVIR table */
function dvirParseText(txt){const t=String(txt||'').replace(/\u200a/g,'').replace(/\s*\n\s*/g,' ');const i=t.lastIndexOf('Missing DVIR Report');const b=i>=0?t.slice(i):t;
  const RX=/(\d{4,8})\s*([^\d][^\d]*?)\s*(\d{1,2}\/\d{1,2}\/\d{4}),\s*(\d{1,2}:\d{2})\s*(\d{1,2}\/\d{1,2}\/\d{4}),\s*(\d{1,2}:\d{2})\s*(PRE-TRIP|POST-TRIP)/g;const out=[];let m;
  while((m=RX.exec(b)))out.push({veh:m[1],driver:m[2].trim(),start:m[3]+' '+m[4],type:m[7]});return out}
function dvirParseHtml(html){const rows=[];const re=/<tr[^>]*>([\s\S]*?)<\/tr>/gi;let m;
  while((m=re.exec(String(html||'')))){const c=[...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>x[1].replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/\u200a/g,'').trim());
    if(c.length>=5&&/TRIP/i.test(c[4]))rows.push({veh:c[0],driver:c[1],start:c[2].replace(',',''),type:c[4].toUpperCase()})}return rows}
function dvirParseGrid(g){if(!g||!g.length)return null;const h=g[0].map(x=>String(x||'').trim().toLowerCase());if(h[0]!=='vehicle')return null;
  return g.slice(1).filter(r=>r&&r[1]).map(r=>({veh:String(r[0]||''),driver:String(r[1]||'').trim(),start:String(r[2]||'').replace(',',''),type:String(r[4]||'').toUpperCase()}))}
if(typeof module!=='undefined')module.exports={dmParseGrids,dvirParseGrid,dvirParseText,dvirParseHtml,dmNum,dmIso};
/* ---------- browser: load, match names, ingest new emails ---------- */
var DM={rows:null,stops:null,dvir:null,busy:false,err:'',last:0};
var dmKey=k=>String(k||'').trim().toUpperCase().replace(/^0+/,'');
async function dmLoad(force){if(DM.rows&&!force)return;if(PREVIEW){DM.rows=DM.rows||[];DM.stops=DM.stops||[];DM.dvir=DM.dvir||[];return}
  try{const [a,b,c]=await batchGet(["'Driver Metrics'!A2:F","'Driver Stops'!A2:L","DVIR!A2:F"]);
    DM.rows=(a||[]).map((r,ix)=>{let d={};try{d=JSON.parse(r[4]||'{}')}catch(e){}return {row:ix+2,wk:String(r[0]||'').trim(),ch:r[1]||'',key:dmKey(r[2]),name:r[3]||'',d}}).filter(r=>r.wk);
    DM.stops=(b||[]).filter(r=>r[0]).map(r=>({date:r[0],ord:r[1]||'',ch:r[2]||'',key:dmKey(r[3]),name:r[4]||'',win:r[5]||'',st:r[6]||'',flags:r[7]||'',note:r[8]||'',csat:r[9]||'',db:r[10]||''}));
    DM.dvir=(c||[]).filter(r=>r[0]).map(r=>({date:r[0],driver:r[1]||'',veh:String(r[2]||''),type:r[3]||'',start:r[4]||'',src:r[5]||''}));dmDedupe()}
  catch(e){DM.err=e.message;DM.rows=DM.rows||[];DM.stops=DM.stops||[];DM.dvir=DM.dvir||[]}}
/* Week rows come from LW (final) and WTD (week so far). The file that lands Sunday has the whole week through Saturday in WTD,
   so a week is usable from Sunday; Monday's LW replaces it. WTD rows carry thru = the file's data date. */
function dmFileDate(name){const m=String(name||'').match(/(\d{4})-(\d{2})-(\d{2})/);return m?(+m[2])+'/'+(+m[3])+'/'+m[1]:''}
function dmTag(weeks,thru){return weeks.map(w=>{let o={};try{o=JSON.parse(w[4])}catch(e){}if(!o.wtd)return w;o.thru=thru;return [w[0],w[1],w[2],w[3],JSON.stringify(o)]})}
function dmMerge(weeks){const by={},add=[],upd=[];(DM.rows||[]).forEach(r=>by[r.wk+'|'+r.ch+'|'+r.key]=r);
  weeks.forEach(w=>{const k=w[0]+'|'+w[1]+'|'+dmKey(w[2]),old=by[k];let o={};try{o=JSON.parse(w[4])}catch(e){}
    if(!old){add.push(w);by[k]={wk:w[0],ch:w[1],key:dmKey(w[2]),name:w[3],d:o,row:0};return}
    if(!(old.d&&old.d.wtd))return;
    const newer=!o.wtd||(pd(o.thru)&&(!pd(old.d.thru)||pd(o.thru)>pd(old.d.thru)));if(!newer)return;
    if(old.row)upd.push([old.row,w]);else{const i=add.findIndex(a=>a[0]+'|'+a[1]+'|'+dmKey(a[2])===k);if(i>=0)add[i]=w}old.d=o});
  return {add,upd}}
/* the hub and the Apps Script both save to these tabs; if a row ever lands twice, count it once */
function dmDedupe(){const W={};(DM.rows||[]).forEach(r=>{const k=r.wk+'|'+r.ch+'|'+r.key,o=W[k];if(!o||(o.d.wtd&&(!r.d.wtd||(pd(r.d.thru)&&(!pd(o.d.thru)||pd(r.d.thru)>=pd(o.d.thru))))))W[k]=r});DM.rows=(DM.rows||[]).filter(r=>W[r.wk+'|'+r.ch+'|'+r.key]===r);
  const s=new Set();DM.stops=(DM.stops||[]).filter(x=>{const k=isoOf(x.date)+'|'+x.ord+'|'+x.ch;if(s.has(k))return false;s.add(k);return true});
  const v=new Set();DM.dvir=(DM.dvir||[]).filter(x=>{const m=String(x.start||'').match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/),k=[isoOf(x.date),String(x.driver||'').trim().toLowerCase(),String(x.veh||'').trim(),String(x.type||'').toUpperCase(),m?[+m[1],+m[2],m[3],+m[4],+m[5]].join('/'):String(x.start||'')].join('|');if(v.has(k))return false;v.add(k);return true})}
/* a week is ready for the scorecard once it has LW rows, or WTD rows through its Saturday */
function dmDone(code){code=String(code);const rows=(DM.rows||[]).filter(r=>r.wk===code);if(!rows.length)return false;if(rows.some(r=>!r.d.wtd))return true;
  const sat=fiscalWeek(code).start;sat.setDate(sat.getDate()+5);sat.setHours(0,0,0,0);return rows.some(r=>pd(r.d.thru)&&pd(r.d.thru)>=sat)}
function dmFinal(code){return (DM.rows||[]).some(r=>r.wk===String(code)&&!r.d.wtd)}
/* THD / Samsara name -> People name. Settings 'driver name links' {RAW NAME or KEY: People name} wins. */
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
/* ingest: Driver Level Metrics (forwarded "640 THD" emails) and the Samsara 640 DVIR report */
async function dmIngest(force){if(PREVIEW||DM.busy||!isAdmin()||!mailOn()||typeof thdOwner!=='function'||!thdOwner())return;
  let last=0;try{last=+localStorage.getItem('dmLast')||0}catch(e){}if(!force&&Date.now()-last<60*60e3)return;
  DM.busy=true;let addW=0,addS=0,addD=0;
  try{await dmLoad(true);let seen=[];try{seen=JSON.parse(localStorage.getItem('dmSeen')||'[]')}catch(e){}const S2=new Set(seen);
    const haveW=new Set(DM.rows.map(r=>r.wk+'|'+r.ch+'|'+r.key)),haveS=new Set(DM.stops.map(s=>isoOf(s.date)+'|'+s.ord+'|'+s.ch)),haveD=new Set(DM.dvir.map(d=>isoOf(d.date))),dvK=(d,drv,veh,ty,st)=>[isoOf(d),String(drv||'').trim().toLowerCase(),String(veh||'').trim(),String(ty||'').toUpperCase(),(m=>m?[+m[1],+m[2],m[3],+m[4],m[5]].join('-'):String(st||''))(String(st||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})/))].join('|'),haveR=new Set(DM.dvir.map(d=>dvK(d.date,d.driver,d.veh,d.type,d.start)));
    const list=async (q,n)=>{const r=await mfetch(`${GM}/messages?q=${encodeURIComponent(q)}&maxResults=${n||40}`);if(!r.ok)return [];return ((await r.json()).messages||[]).map(m=>m.id)};
    const nowS=todayStr();
    for(const id of await list('subject:"Driver Level Metrics" newer_than:12d')){if(S2.has(id))continue;
      const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();const e=await gmAttach(m);if(!e||!e.files||!e.files.length)continue;
      const f=e.files.find(x=>/Driver_Level|Driver Level/i.test(x.name))||e.files[0];const sh=await sheetsOf(f.bytes);const r=dmParseGrids(sh,'Dallas');
      const mg=dmMerge(dmTag(r.weeks,dmFileDate(f.name))),nw=mg.add;const ns=r.stops.filter((s,i,A)=>!haveS.has(s[0]+'|'+s[1]+'|'+s[2])&&A.findIndex(t=>JSON.stringify(t)===JSON.stringify(s))===i);   /* 12/26 audit: the same line twice in one file goes in once */
      if(nw.length){await appendRows("'Driver Metrics'!A:F",nw.map(w=>[w[0],w[1],w[2],w[3],w[4],nowS]),{log:false});nw.forEach(w=>{haveW.add(w[0]+'|'+w[1]+'|'+dmKey(w[2]));let d={};try{d=JSON.parse(w[4])}catch(e){}DM.rows.push({row:0,wk:w[0],ch:w[1],key:dmKey(w[2]),name:w[3],d})});addW+=nw.length}
      if(mg.upd.length){await write(mg.upd.map(([row,w])=>({range:`'Driver Metrics'!A${row}:F${row}`,values:[[w[0],w[1],w[2],w[3],w[4],nowS]]})));mg.upd.forEach(([row,w])=>{const x=DM.rows.find(y=>y.row===row);if(x)try{x.d=JSON.parse(w[4])}catch(e){}});addW+=mg.upd.length}
      if(ns.length){await appendRows("'Driver Stops'!A:L",ns.map(s=>[fromIso(s[0]),...s.slice(1),nowS]),{log:false});ns.forEach(s=>haveS.add(s[0]+'|'+s[1]+'|'+s[2]));addS+=ns.length}
      S2.add(id)}
    for(const id of await list('subject:"640 DVIR Compliance Report" newer_than:12d',200)){if(S2.has(id))continue;
      const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();const sj=((m.payload&&m.payload.headers)||[]).find(h=>/^subject$/i.test(h.name)),subj=sj?sj.value:'';
      if(!/640 DVIR/i.test(subj)){S2.add(id);continue}const dm=subj.match(/\|\s*(\w{3}) (\d{1,2}) (\d{4})/);if(!dm)continue;
      const day=new Date(dm[1]+' '+dm[2]+' '+dm[3]);if(isNaN(day))continue;const iso=isoOf(fd(day));
      const e=await gmAttach(m).catch(()=>null);if(!e)continue; /* body not saved yet */
      let rows=null;const xf=(e.files||[]).find(x=>/DVIR/i.test(x.name)&&/\.xlsx$/i.test(x.name));
      if(xf){const sh=await sheetsOf(xf.bytes),g=Object.values(sh)[0]||[];rows=dvirParseGrid(g)}
      if(!rows&&e.html)rows=dvirParseHtml(e.html);if(!rows)continue;
      const vals=rows.length?rows.filter(x=>!haveR.has(dvK(fd(day),x.driver,x.veh,x.type,x.start))).map(x=>[fd(day),x.driver,x.veh,x.type,x.start,'email']):(haveD.has(iso)?[]:[[fd(day),'(none missed)','','','','email']]);
      for(let i=vals.length-1;i>=0;i--)if(vals.findIndex(v=>dvK(v[0],v[1],v[2],v[3],v[4])===dvK(vals[i][0],vals[i][1],vals[i][2],vals[i][3],vals[i][4]))!==i)vals.splice(i,1);
      if(vals.length){await appendRows('DVIR!A:F',vals,{log:false});vals.forEach(v=>haveR.add(dvK(v[0],v[1],v[2],v[3],v[4])));addD+=vals.filter(v=>v[2]).length}haveD.add(iso);S2.add(id)}
    try{localStorage.setItem('dmLast',String(Date.now()));localStorage.setItem('dmSeen',JSON.stringify([...S2].slice(-400)))}catch(e){}
    if(addW||addS||addD){await dmLoad(true);if(view.tab==='lookup')render()}DM.err=''}
  catch(e){DM.err=e.message;console.warn('driver metrics',e)}DM.busy=false;return {addW,addS,addD}}
