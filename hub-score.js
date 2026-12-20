/* ===== THD Scorecard (THD › Scorecard): weekly carrier scorecard, Dallas vs Houston and other Estes markets =====
   Data: 'Scorecard' tab in the hub sheet, one row per fiscal week + channel: A key (FY26-FW45), B received Monday, C channel, D JSON, E loaded.
   New weeks come from the Monday "DFS Combined Reports" email (FDC/DFS FLAT CARRIER SCORECARD files). */
const SC_KEYS={'Overall Score':'os','Ranking':'rk','Delivery Volume':'vol','OT-Premium Window':'otp','On-Time to Window':'otw','Arrive on Time':'aot','Depart on Time':'dot',
  'Early to Premium Window':'early','Carrier Controllable Miss %':'ccm','Overall Miss':'om','Carrier Reschedules':'rs','CSAT':'csat','Driver Back':'db','Pre-Call':'pc','Pre Call':'pc',
  'POD Compliance':'pod','POD':'pod','Check In Compliance':'ci','Miss Notes Compliance':'mn','Trucks Run to Plan':'trp','Planned Trucks':'pt','Actual Trucks':'at','NAH Compliance':'nah',
  'Driver Refused':'dr','Carrier Blank':'cb','Unable to Deliver':'ud','Jobsite Condition':'jc','Equipment':'eq','Vehicle Breakdown':'vb','Damage':'dm','Erroneous Code':'ec','Other':'oth','PDE Failures':'pde'};
const SC_ORDER=['Market Ranking','Run The Business','POD & NAH Compliance','On Time to Window','Misses','Capacity'];
function scMk(s){return String(s||'').toUpperCase().replace(/[^A-Z]/g,'')}
/* sheets: [{name, grid}] (grid = rows of cells). Returns {FDC:{n,mk,rs}, DFS:{...}} */
function scParseGrids(sheets,fileCh){
  const out={},tabOf=n=>String(n).replace(/\s*-\s*FLAT.*$/i,'').trim();
  const ord=s=>{const i=SC_ORDER.indexOf(tabOf(s.name));return i<0?99:i};
  [...sheets].sort((a,b)=>ord(a)-ord(b)).forEach(s=>{const tab=tabOf(s.name),g=s.grid||[];
    if(/Reschedules/i.test(tab)){const hi=g.findIndex(r=>r.some(c=>String(c).trim()==='Customer Order Number'));if(hi<0||!fileCh)return;const h=g[hi].map(c=>String(c).trim()),ix=n=>h.indexOf(n);
      g.slice(hi+1).forEach(r=>{if(!/ESTES/i.test(r[ix('Carrier')]))return;const mk=scMk(r[ix('Market')]);if(!/^(DALLAS|DALLASPROHUB|HOUSTON)$/.test(mk))return;
        const o=(out[fileCh]=out[fileCh]||{n:0,mk:{},rs:[]});let d=r[ix('Last Reschedule Date')];if(typeof d==='number')d=new Date(Math.round((d-25569)*864e5)).toISOString().slice(0,10);else if(d instanceof Date)d=d.toISOString().slice(0,10);
        o.rs.push({mk,ord:String(r[ix('Customer Order Number')]||''),wo:String(r[ix('Work Order')]||''),d:String(d||'').slice(0,10),why:String(r[ix('Last reason note')]||'')})});return}
    const hi=g.findIndex(r=>String(r[0]).trim()==='Timeline');if(hi<0||!SC_ORDER.includes(tab))return;const h=g[hi].map(c=>String(c).trim()),ix=n=>h.indexOf(n);
    g.slice(hi+1).forEach(r=>{const tl=String(r[0]).trim();if(tl!=='LW'&&tl!=='QTD')return;const ch=String(r[ix('Channel Type')]||fileCh||'').trim().toUpperCase();if(ch!=='FDC'&&ch!=='DFS')return;
      const o=(out[ch]=out[ch]||{n:0,mk:{},rs:[]});if(tab==='Market Ranking'&&tl==='LW')o.n++;
      if(!/ESTES/i.test(r[ix('Carrier')]))return;const mk=scMk(r[ix('Market')]);if(!mk)return;const m=((o.mk[mk]=o.mk[mk]||{})[tl]=o.mk[mk][tl]||{});
      h.forEach((k,i)=>{const c=SC_KEYS[k];if(!c||m[c]!=null)return;const v=r[i];if(v===''||v==null||isNaN(+v))return;m[c]=Math.round(+v*1e5)/1e5})})});
  return out}
function scFw(name){const m=String(name).match(/FW(\d{1,2})/i);return m?+m[1]:0}
function scFileCh(n){n=String(n).toUpperCase();return /DFS\W*&\W*FDC/.test(n)?'':/^FDC/.test(n)?'FDC':/^DFS/.test(n)?'DFS':''}
function scMonday(d){d=new Date(d);d.setHours(0,0,0,0);const w=d.getDay();d.setDate(d.getDate()-((w+6)%7));return d}
function scKey(fw,recv){const s=new Date(recv);s.setDate(s.getDate()-7-(fw-1)*7);const fy=(s.getFullYear()+(s.getMonth()>=6?1:0))%100;return 'FY'+fy+'-FW'+String(fw).padStart(2,'0')}
if(typeof module!=='undefined')module.exports={scParseGrids,scFileCh,scFw,scKey,scMonday,scMk};

const SC={rows:null,busy:false,err:'',ch:'FDC',wk:'',cmp:['HOUSTON'],menu:false,ingAt:0,ingMsg:''};
const SC_NICE={CONNECTICUTHUDSONVALLEY:'Connecticut',ORLANDOTAMPA:'Orlando/Tampa',ORLANDOEAST:'Orlando East',WASHINGTONDC:'Washington DC',PANHANDLEMOBILE:'Panhandle/Mobile',WESTVIRGINIA:'West Virginia',DALLASPROHUB:'Dallas ProHub',NEWJERSEY:'New Jersey'};
function scNice(m){return SC_NICE[m]||m.charAt(0)+m.slice(1).toLowerCase()}
/* [code, label, plain line, goal, 'hi'|'lo'|'vol', format, group] */
const SC_MET=[
 ['otp','On time to premium window','Arrived inside the 6–10 / 10–2 window',.97,'hi','p1','On time'],
 ['otw','On time to any window','All delivery windows, not just premium',.99,'hi','p1','On time'],
 ['aot','Arrived by planned time','Marked arrived before the Route Planner ETA',null,'hi','p1','On time'],
 ['early','Early to premium window','Arrived before the premium window opened',0,'lo','p2','On time'],
 ['ccm','Misses we caused','Carrier-controllable misses',.005,'lo','p2','Misses'],
 ['om','All misses','Every miss, any reason',.04,'lo','p1','Misses'],
 ['rs','Reschedules we caused','Orders we pushed to another day',.005,'lo','p2','Misses'],
 ['csat','Customer survey (CSAT)','Satisfied customers out of 100',76,'hi','n','Customer'],
 ['db','Would want driver back','Customer says send this crew again',.95,'hi','p1','Customer'],
 ['pc','Pre-call','Called the customer before arriving',.95,'hi','p1','Customer'],
 ['pod','Photo proof (POD)','Delivery photos taken right',.99,'hi','p1','Customer'],
 ['ci','Check-in','Driver checked in at the store',1,'hi','p1','Customer'],
 ['mn','Miss notes left','Driver left a note on a miss',null,'hi','p1','Customer'],
 ['trp','Trucks run to plan','Trucks run vs the THD plan',1,'hi','p1','Trucks'],
 ['vol','Deliveries','Work orders for the week',null,'vol','v','Trucks']];
const SC_MISS=[['jc','Jobsite condition'],['dr','Driver refused'],['cb','Left blank'],['ud','Unable to deliver'],['eq','Equipment'],['vb','Breakdown'],['dm','Damage'],['ec','Wrong code'],['oth','Other']];
function scFmt(v,f){return v==null?'–':f==='p1'?(v*100).toFixed(1)+'%':f==='p2'?(v*100).toFixed(2)+'%':f==='v'?Math.round(v).toLocaleString():(+v).toFixed(1)}
function scBad(v,goal,dir){return v!=null&&goal!=null&&(dir==='hi'?v<goal-1e-9:v>goal+1e-9)}
async function scLoad(){if(SC.busy)return;SC.busy=true;SC.err='';
  try{const [v]=await batchGet(['Scorecard!A2:E']);const by={};
    (v||[]).forEach(r=>{if(!r[0]||!r[2])return;let d;try{d=JSON.parse(String(r[3]||'{}'))}catch(e){return}by[r[0]+'|'+r[2]]={key:String(r[0]),recv:String(r[1]||''),ch:String(r[2]),d}});
    SC.rows=Object.values(by)}
  catch(e){SC.rows=[];SC.err=/Unable to parse range|400/.test(e.message)?'The Scorecard tab isn\'t in the hub sheet yet.':e.message}
  SC.busy=false;render();setTimeout(scIngest,500)}
/* pull any new Monday scorecard from the hub inbox (DFS Combined Reports email) */
async function scIngest(force){if(PREVIEW||!SC.rows||(!force&&Date.now()-SC.ingAt<20*60e3))return;SC.ingAt=Date.now();
  try{if(typeof mailOn==='function'&&!mailOn())return;const q=encodeURIComponent('subject:"DFS Combined Reports" newer_than:30d');const rr=await mfetch(`${GM}/messages?q=${q}&maxResults=20`);if(!rr.ok)return;
    const j=await rr.json();let added=0;
    for(const {id} of (j.messages||[])){const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();const e=await gmAttach(m);if(!e)continue;
      const fs=(e.files||[]).filter(f=>/FLAT.*SCORECARD|SCORECARD.*FLAT/i.test(f.name)&&/\.xlsx$/i.test(f.name));if(!fs.length)continue;
      const hd=((m.payload&&m.payload.headers)||[]).find(h=>/^date$/i.test(h.name));const recv=scMonday(e.date||(hd&&hd.value)||Number(m.internalDate)||Date.now());
      await loadXLSX();
      for(const f of fs){const fw=scFw(f.name);if(!fw)continue;const key=scKey(fw,recv),fch=scFileCh(f.name);
        const wb=XLSX.read(f.bytes,{type:'array'});const P=scParseGrids(wb.SheetNames.map(n=>({name:n,grid:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''})})),fch);
        for(const ch of Object.keys(P)){if(SC.rows.some(r=>r.key===key&&r.ch===ch))continue;
          await appendRows("Scorecard!A:E",[[key,fd(recv),ch,JSON.stringify(P[ch]),new Date().toLocaleString('en-US')+' · '+whoName(me)]],{log:false});
          SC.rows.push({key,recv:fd(recv),ch,d:P[ch]});added++}}}
    if(added){SC.ingMsg='New scorecard loaded';toast('New THD scorecard loaded');render()}}
  catch(er){console.warn('scorecard ingest',er)}}
function scWeeks(){return [...new Set((SC.rows||[]).map(r=>r.key))].sort().reverse()}
function scRow(key,ch){return (SC.rows||[]).find(r=>r.key===key&&r.ch===ch)}
function scWeekLabel(key){const r=(SC.rows||[]).find(x=>x.key===key);if(!r||!r.recv)return key.replace('-',' · ');const m=pd(r.recv);if(!m)return key;const a=new Date(m);a.setDate(a.getDate()-7);const b=new Date(m);b.setDate(b.getDate()-1);
  const f=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});return key.replace(/^FY\d+-/,'')+' · '+f(a)+'–'+f(b)}
function scSpark(vals,goal,dir,fmt){const pts=vals.map((v,i)=>[i,v]).filter(p=>p[1]!=null);if(pts.length<2)return '';const all=pts.map(p=>p[1]).concat(goal!=null?[goal]:[]);
  let lo=Math.min(...all),hi=Math.max(...all);if(hi-lo<1e-9){hi+=.01;lo-=.01}const W=96,H=26,x=i=>2+i*(W-4)/(vals.length-1),y=v=>H-3-(v-lo)/(hi-lo)*(H-6);
  const last=pts[pts.length-1];const col=scBad(last[1],goal,dir)?'#C8102E':'#2B2B2B';
  return `<svg class="scsp" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${goal!=null?`<line x1="2" x2="${W-2}" y1="${y(goal)}" y2="${y(goal)}" stroke="#cfc8b8" stroke-dasharray="3 3"/>`:''}<polyline fill="none" stroke="#2B2B2B" stroke-width="1.6" points="${pts.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')}"/><circle cx="${x(last[0])}" cy="${y(last[1])}" r="2.6" fill="${col}"/></svg>`}
function rScore(){
  if(!SC.rows&&!SC.busy)setTimeout(scLoad,0);
  const head='<h1>THD Scorecard</h1>';
  if(!SC.rows)return head+'<p class="sub">Loading the scorecard…</p>';
  const wks=scWeeks();if(!wks.length)return head+`<p class="sub">${esc(SC.err||'No scorecards loaded yet. They come in with Monday\'s DFS Combined email.')}</p>`;
  if(!SC.wk||!wks.includes(SC.wk))SC.wk=wks[0];
  const CH=SC.ch,dch=CH==='PRO'?'DFS':CH,H=CH==='PRO'?'DALLASPROHUB':'DALLAS',R=scRow(SC.wk,dch);
  const wi=wks.indexOf(SC.wk),prev=wks[wi+1],trendK=wks.slice(wi,wi+12).reverse();
  const val=(key,mk,tl,c)=>{const r=scRow(key,dch);return r&&r.d.mk&&r.d.mk[mk]&&r.d.mk[mk][tl]?r.d.mk[mk][tl][c]:undefined};
  const tabs=`<div class="sctabs">${[['FDC','FDC'],['DFS','DFS'],['PRO','ProHub']].map(([k,l])=>`<button type="button" data-sc="ch" data-v="${k}" class="${CH===k?'on':''}">${l}</button>`).join('')}</div>`;
  const wsel=`<select class="in" data-scwk>${wks.map(k=>`<option value="${k}" ${k===SC.wk?'selected':''}>${esc(scWeekLabel(k))}${k===wks[0]?' · latest':''}</option>`).join('')}</select>`;
  if(!R)return head+`<div class="scbar">${tabs}${wsel}</div><p class="sub">No ${dch} scorecard for this week.</p>`;
  const ms=Object.keys(R.d.mk||{}).filter(m=>R.d.mk[m].LW),others=SC.cmp.filter(m=>ms.includes(m)&&m!==H);
  const est=ms.filter(m=>m!=='DALLASPROHUB'&&val(SC.wk,m,'LW','os')!=null).map(m=>[m,val(SC.wk,m,'LW','os')]).sort((a,b)=>b[1]-a[1]);
  const pos=m=>est.findIndex(x=>x[0]===m)+1;
  const Rv=others[0];let won=0,lost=0;
  SC_MET.forEach(r=>{if(r[4]==='vol'||!Rv)return;const a=val(SC.wk,H,'LW',r[0]),b=val(SC.wk,Rv,'LW',r[0]);if(a==null||b==null||Math.abs(a-b)<1e-9)return;((r[4]==='hi')===(a>b))?won++:lost++});
  const sa=val(SC.wk,H,'LW','os'),sb=Rv?val(SC.wk,Rv,'LW','os'):null;
  const rk=m=>{const t=val(SC.wk,m,'LW','rk');return (m==='DALLASPROHUB'?'ProHub is scored as its own DFS market':(pos(m)?pos(m)+' of '+est.length+' Estes '+dch+' markets':''))+(t!=null?' · THD rank #'+Math.round(t)+(R.d.n?' of '+R.d.n:''):'')};
  const big=(m,s,other,right)=>`<div class="scside${right?' r':''}"><div class="scmk">${esc(scNice(m).toUpperCase())}${m==='HOUSTON'&&CH==='PRO'?' DFS':''}</div><div class="scbig">${right&&s!=null&&other!=null&&s>other?'<span class="scahead l">Ahead</span>':''}${s==null?'–':(s*100).toFixed(1)}${!right&&s!=null&&other!=null&&s>other?'<span class="scahead">Ahead</span>':''}</div><div class="scrank">${esc(rk(m))}</div></div>`;
  const vs=`<div class="scvs">${big(H,sa,sb,false)}<div class="scmid">${Rv?`<small>Head to head</small><div class="scscore">${won} – ${lost}</div><small>${won===lost?'Even':(won>lost?scNice(H):scNice(Rv))+' won more lines'}</small>`:'<small>Tick a market to compare</small>'}</div>${Rv?big(Rv,sb,sa,true):'<div class="scside r"><div class="scmk">NO COMPARISON</div><div class="scrank" style="margin-top:12px">Use Compare to add a market</div></div>'}</div>`;
  // table
  const cols=[H,...others];let grp='',tb='';
  SC_MET.forEach(r=>{const vals=cols.map(c=>val(SC.wk,c,'LW',r[0]));if(vals.every(v=>v==null))return;
    if(r[6]!==grp){grp=r[6];tb+=`<tr class="scsec"><td colspan="${cols.length+4}">${esc(grp)}</td></tr>`}
    let best=null;if(r[4]!=='vol'){const f=vals.filter(v=>v!=null);if(f.length>1){best=r[4]==='hi'?Math.max(...f):Math.min(...f);if(f.every(v=>Math.abs(v-best)<1e-9))best=null}}
    const cur=vals[0],pv=prev?val(prev,H,'LW',r[0]):null;let arrow='';
    if(cur!=null&&pv!=null&&r[4]!=='vol'&&Math.abs(cur-pv)>1e-9){const up=cur>pv,good=(r[4]==='hi')===up,d=r[5]==='n'?(cur-pv).toFixed(1):((cur-pv)*100).toFixed(r[5]==='p2'?2:1);
      arrow=`<span class="scarr ${good?'':'bad'}" title="vs last week">${up?'▲':'▼'} ${up?'+':''}${d}</span>`}
    tb+=`<tr><td><b>${esc(r[1])}</b><span class="scwhat">${esc(r[2])}</span></td><td class="scgoal">${r[3]==null?'–':scFmt(r[3],r[5])}</td>${vals.map((v,i)=>`<td class="${i===0?'scus ':''}${scBad(v,r[3],r[4])?'scmiss':''}">${scFmt(v,r[5])}${best!=null&&v!=null&&Math.abs(v-best)<1e-9?'<span class="sccrown">★</span>':''}${i===0?arrow:''}</td>`).join('')}<td class="scqtd">${scFmt(val(SC.wk,H,'QTD',r[0]),r[5])}</td><td class="sctr">${r[4]==='vol'?'':scSpark(trendK.map(k=>val(k,H,'LW',r[0])),r[3],r[4])}</td></tr>`});
  const table=`<table class="t sctab"><thead><tr><th>Metric</th><th>Goal</th>${cols.map((c,i)=>`<th class="${i===0?'scus':''}">${esc(scNice(c))}</th>`).join('')}<th>${esc(scNice(H))} QTD</th><th>Last ${trendK.length} weeks</th></tr></thead><tbody>${tb}</tbody></table>`;
  // lost points
  const lostL=SC_MET.filter(r=>r[3]!=null&&scBad(val(SC.wk,H,'LW',r[0]),r[3],r[4])).map(r=>{const v=val(SC.wk,H,'LW',r[0]),o=Rv?val(SC.wk,Rv,'LW',r[0]):null;
    return `<div><b class="scmiss">${esc(r[1])}: ${scFmt(v,r[5])}</b><span>Goal ${scFmt(r[3],r[5])}. ${esc(r[2])}.${o!=null?' '+esc(scNice(Rv))+': '+scFmt(o,r[5])+'.':''}</span></div>`}).join('')||'<div><b>Every goal met</b><span>Nothing under goal this week.</span></div>';
  // why we missed (carrier-controllable buckets) + reschedules
  const vol=val(SC.wk,H,'LW','vol')||0;const why=SC_MISS.map(([c,l])=>[l,val(SC.wk,H,'LW',c)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const whyH=why.length?why.map(([l,p])=>`<div class="scrow"><span>${esc(l)}</span><span>${(p*100).toFixed(2)}%${vol?' · about '+Math.max(1,Math.round(p*vol)):''}</span></div>`).join(''):'<div class="scrow"><span>No carrier-caused misses</span><span></span></div>';
  const rsAll=(R.d.rs||[]).filter(x=>x.mk===H),wr=(()=>{const m=pd(R.recv);if(!m)return null;const a=new Date(m);a.setDate(a.getDate()-7);const b=new Date(m);b.setDate(b.getDate()-1);const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return [iso(a),iso(b)]})(),rs=wr?rsAll.filter(x=>x.d>=wr[0]&&x.d<=wr[1]):rsAll;
  const rsH=rs.length?rs.map(x=>`<div class="scrow"><span><b>${esc(x.ord)}</b> · WO ${esc(x.wo)}<br><span class="scwhat">${esc(x.why)}</span></span><span>${esc(x.d)}</span></div>`).join(''):'<div class="scrow"><span>None this week</span><span></span></div>';
  const board=est.map(([m,s],i)=>`<div class="scrow${m===H?' me':''}${others.includes(m)?' cmp':''}"><span>${i+1}. ${esc(scNice(m))}</span><span>${(s*100).toFixed(1)}</span></div>`).join('')||'<div class="scrow"><span>No overall scores this week</span><span></span></div>';
  const menu=SC.menu?`<div class="scmenu"><div class="scmh">Compare ${esc(scNice(H))} with (Estes markets)</div>${ms.filter(m=>m!==H).sort((a,b)=>scNice(a).localeCompare(scNice(b))).map(m=>`<label><input type="checkbox" data-sccmp="${m}" ${SC.cmp.includes(m)?'checked':''}> ${esc(scNice(m))}${m==='HOUSTON'?' · default':''}</label>`).join('')}</div>`:'';
  return `${head}<p class="sub">From the Monday DFS Combined email. Last week (LW) against THD's goal, with quarter to date (QTD) and the trend beside it.</p>
  <div class="scbar">${tabs}${wsel}<div class="sccmpw"><button type="button" class="btn ghost" data-sc="menu">Compare: ${esc(others.length?others.map(scNice).join(', '):'none')} ▾</button>${menu}</div>${isAdmin()?'<button type="button" class="btn ghost" data-sc="pull" title="Look for a new scorecard email now">Check for new</button>':''}</div>
  ${vs}<div class="scgrid"><div class="card"><h2 class="sch">${esc(scNice(H))}${others.length?' vs '+esc(others.map(scNice).join(', ')):''} · every metric THD scores</h2>${table}
  <div class="scnote">Red = under goal. ★ = who won that line. ▲▼ = change from the week before. Dashed line on the trend = goal.</div></div>
  <div><div class="card"><h2 class="sch">Where ${esc(scNice(H))} lost points</h2><div class="sclist">${lostL}</div></div>
  <div class="card"><h2 class="sch">Misses we caused, by reason</h2>${whyH}</div>
  <div class="card"><h2 class="sch">Reschedules we caused · this week</h2>${rsH}${rsAll.length>rs.length?`<div class="scnote">${rsAll.length} on THD's list this quarter.</div>`:''}</div>
  <div class="card"><h2 class="sch">Estes ${esc(dch)} markets, overall score</h2>${board}<div class="scnote">THD's overall score: premium on time, carrier misses, trucks to plan, driver back and reschedules, 20% each.</div></div></div></div>`}
if(typeof document!=="undefined")document.addEventListener('click',e=>{const b=e.target.closest('[data-sc]');if(!b){if(SC.menu&&!e.target.closest('.sccmpw')){SC.menu=false;render()}return}e.stopPropagation();
  const a=b.dataset.sc;if(a==='ch'){SC.ch=b.dataset.v;SC.menu=false}else if(a==='menu')SC.menu=!SC.menu;else if(a==='pull'){toast('Checking for a new scorecard…');scIngest(true)}render()},true);
if(typeof document!=="undefined")document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.sccmp){const v=t.dataset.sccmp;SC.cmp=t.checked?[...SC.cmp.filter(x=>x!==v),v]:SC.cmp.filter(x=>x!==v);SC.cmp.sort((a,b)=>a==='HOUSTON'?-1:b==='HOUSTON'?1:0);render()}
  else if(t.matches&&t.matches('[data-scwk]')){SC.wk=t.value;render()}});
