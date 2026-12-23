/* ===== Driver scorecard (Drivers › Driver file › Scorecard) ===== */
/* Goals are THD's. Sections count equally for now: change DSC_W to weight them. */
const DSC_W={prem:1,ot:1,pod:1,cus:1,mis:1,hh:1};
const DSC=[
 {k:'prem',t:'Premiums',m:[['otp','Premium on time','p',.97],['pl','Premium lates','n',0],['ep','Premium earlies','n',0]]},
 {k:'ot',t:'On time',m:[['otw','On time to window','p',.99],['aot','Arrived on plan','p',null],['dep','Left on time','p',null]]},
 {k:'pod',t:'POD & pre-call',m:[['pod','POD compliance','p',.99],['pc','Pre-call','p',.95],['nah','Not-at-home done right','p',null],['n15','Waited 15 min at NAH','p',null]]},
 {k:'cus',t:'Customer',m:[['db','Driver back','p',.95],['csat','CSAT (satisfied)','p',.76]]},
 {k:'mis',t:'Misses',m:[['ccm','Controllable misses','n',0],['mn','Miss comment left','p',1]]},
 {k:'hh',t:'Handheld',m:[['hh','Handheld compliance','p',.95],['seq','Followed sequence','p',null],['am','Arrived within a mile','p',null],['cm','Left within a mile','p',null],['dt','Drive time','p',null],['ci','Check-in (DFS)','p',1]]}];
const DSC_CAP={ep:'Any premium early makes Premiums an F.',ccm:'Any controllable miss makes Misses an F.'};
const DSCV={wk:'',span:1};
function dscGrade(s){return s==null?'':s>=95?'A':s>=90?'B':s>=80?'C':s>=70?'D':'F'}
function dscWkNote(c){if(dmFinal(c))return '';const t=(DM.rows||[]).filter(r=>r.wk===String(c)).map(r=>pd(r.d.thru)).filter(Boolean).sort((a,b)=>b-a)[0];return dmDone(c)?' · through Sat, final Monday':' · so far'+(t?' (thru '+mdShort(t)+')':'')}
function dscWeeks(){const s=new Set((DM.rows||[]).map(r=>r.wk));return [...s].filter(Boolean).sort().reverse()}
function dscRange(codes){let a=null,b=null;codes.forEach(c=>{const f=fiscalWeek(c);if(!a||f.start<a)a=f.start;if(!b||f.end>b)b=f.end});return [a,b]}
function dscIn(d,[a,b]){const x=pd(d);return x&&x>=a&&x<=b}
/* metrics for one driver over the chosen weeks (stop-weighted) */
function dscAdl(name){const p=(S.people||[]).find(x=>x.name===name);return !!p&&/\bADL\b/i.test(String(p.position||''))}
/* premium earlies the hub found on the end-of-day reports (Driver Issues), unless excused. THD's own file often doesn't flag them. */
function dscPeIssues(name,rng){return (S.issues||[]).filter(i=>i.name===name&&dscIn(i.date,rng)&&(i.type==='Premium early - review'||(i.type==='Compliance'&&/premium|10-2/i.test(String(i.what||''))))&&i.action!=='Excused').length}
function dscData(name,codes){if(dscAdl(name))return null;const rows=(DM.rows||[]).filter(r=>codes.includes(r.wk)&&r.d.v!=='VAN'&&dmWho(r.name,r.key)===name);if(!rows.length)return null;
  const rng=dscRange(codes),o={st:0,rt:0},w={},sum={};
  rows.forEach(r=>{const d=r.d,st=d.st||0;o.st+=st;o.rt+=d.rt||0;
    ['ep','ccm','dr','ud','jc','eq','vb','dm','oth','ec','cb','dbn'].forEach(k=>{if(d[k]!=null)o[k]=(o[k]||0)+d[k]});
    ['otp','otw','aot','dep','pod','pc','nah','n15','mn','hh','seq','am','cm','dt','ci'].forEach(k=>{if(d[k]!=null){sum[k]=(sum[k]||0)+d[k]*(st||1);w[k]=(w[k]||0)+(st||1)}});
    if(d.db!=null&&d.dbn){sum.db=(sum.db||0)+d.db*d.dbn;w.db=(w.db||0)+d.dbn}});
  Object.keys(sum).forEach(k=>o[k]=sum[k]/w[k]);
  const stops=(DM.stops||[]).filter(s=>dscIn(s.date,rng)&&dmWho(s.name,s.key)===name);
  o.pl=stops.filter(s=>/premium late/.test(s.flags)).length;o.pei=dscPeIssues(name,rng);o.ep=Math.max(o.ep||0,stops.filter(s=>/premium early/.test(s.flags)).length,o.pei);
  const cs=stops.filter(s=>s.csat!==''&&!isNaN(+s.csat)).map(s=>+s.csat);o.csn=cs.length;
  if(cs.length){const ok=v=>v<=1?v>=1:v<=5?v>=4:v<=10?v>=9:v>=80;o.csat=cs.filter(ok).length/cs.length}
  o.dbn=o.dbn||0;if(!o.dbn)delete o.db;o.pr=o.rt?o.st/o.rt:null;o.stops=stops;o.ch=[...new Set(rows.map(r=>r.ch))].join(' + ');return o}
function dscMetricScore(code,kind,goal,v){if(v==null||goal==null)return null;if(kind==='n')return v<=0?100:v===1?50:0;return Math.min(1,goal?v/goal:1)*100}
function dscScore(o){if(!o)return null;const sec={};let tw=0,ts=0;
  DSC.forEach(S0=>{const sc=S0.m.map(([c,,f,g])=>dscMetricScore(c,f,g,o[c])).filter(x=>x!=null);if(!sc.length){sec[S0.k]=null;return}
    let v=sc.reduce((a,b)=>a+b,0)/sc.length;if(S0.k==='prem'&&o.ep>0)v=Math.min(v,60);if(S0.k==='mis'&&o.ccm>0)v=Math.min(v,60);sec[S0.k]=v;tw+=DSC_W[S0.k];ts+=v*DSC_W[S0.k]});
  return {sec,all:tw?ts/tw:null}}
const DSCC={};
function dscAll(codes){const k=codes.join(',')+'|'+(DM.rows||[]).length;if(DSCC[k])return DSCC[k];const names=new Set();(DM.rows||[]).filter(r=>codes.includes(r.wk)).forEach(r=>{const n=dmWho(r.name,r.key);if(n)names.add(n)});
  const out=[...names].map(n=>({n,s:dscScore(dscData(n,codes))})).filter(x=>x.s&&x.s.all!=null).sort((a,b)=>b.s.all-a.s.all);return DSCC[k]=out}
function dscFmt(f,v){return v==null?'–':f==='p'?(v*100).toFixed(v>=.995&&v<1?1:0)+'%':String(Math.round(v*10)/10)}
function dscBad(f,g,v){return v!=null&&g!=null&&(f==='n'?v>g:v<g-1e-9)}
function dscTab(name){if(!DM.rows)return '';const wk=dscWeeks().find(dmDone)||dscWeeks()[0];if(!wk)return '';const s=dscScore(dscData(name,[wk]));return s&&s.all!=null?dscGrade(s.all):''}
function dscCard(name){if(!DM.rows){dmLoad().then(()=>{if(view.tab==='lookup')render()});return '<div class="empty">Loading scorecard…</div>'}
  const W=dscWeeks();if(!W.length)return '<div class="empty">No Driver Level Metrics saved yet.</div>';
  if(!DSCV.wk||!W.includes(DSCV.wk))DSCV.wk=W.find(dmDone)||W[0];const i0=W.indexOf(DSCV.wk),codes=W.slice(i0,i0+DSCV.span),prev=W.slice(i0+DSCV.span,i0+2*DSCV.span);
  const o=dscData(name,codes),sc=dscScore(o),po=prev.length===codes.length?dscData(name,prev):null,lab=c=>'FW'+String(c).slice(-2);
  const wkTxt=DSCV.span>1?lab(codes[codes.length-1])+'–'+lab(codes[0]):lab(codes[0]),[a,b]=dscRange(codes);
  const bar=`<div class="bar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px"><div class="seg"><button class="btn ${DSCV.span===1?'dark':'ghost'} sm" data-dsc="span" data-v="1">One week</button><button class="btn ${DSCV.span===4?'dark':'ghost'} sm" data-dsc="span" data-v="4">4 weeks</button></div>
    <select class="in" data-dscwk style="height:32px">${W.map(c=>{const f=fiscalWeek(c);return `<option value="${c}" ${c===DSCV.wk?'selected':''}>${lab(c)} · ${mdShort(f.start)}–${mdShort(f.end)}${dscWkNote(c)}</option>`}).join('')}</select>
    <span style="flex:1"></span><span class="sub" style="margin:0">THD Driver Level Metrics${DM.busy?' · checking for new…':''}${isAdmin()?` <button class="btn ghost sm" data-dsc="pull">Check for new</button>`:''}</span></div>`;
  if(!o)return (DSA.back?`<div style="margin:0 0 10px"><button class="btn ghost sm" data-dsa="back">← Back to all scorecards</button></div>`:'')+bar+dscLink(name)+`<div class="empty">No THD numbers for ${esc(name)} in ${esc(wkTxt)}.</div>`;
  const all=dscAll(codes),rk=all.findIndex(x=>x.n===name),grp=((S.people||[]).find(p=>p.name===name)||{}).group||'',ga=all.filter(x=>(((S.people||[]).find(p=>p.name===x.n)||{}).group||'')===grp),gr=ga.findIndex(x=>x.n===name);
  const trend=W.slice(i0,i0+12).reverse().map(c=>{const s=dscScore(dscData(name,[c]));return s?s.all:null});
  const g=dscGrade(sc.all),cls=x=>({A:'',B:'',C:'c',D:'d',F:'f'})[x]||'';
  const tiles=DSC.map(S0=>{const v=sc.sec[S0.k],gg=dscGrade(v);return `<div class="dsct"><span class="scg ${cls(gg)}">${gg||'–'}</span><b>${esc(S0.t)}</b></div>`}).join('');
  const spark=(()=>{const p=trend.map((v,i)=>[i,v]).filter(x=>x[1]!=null);if(p.length<2)return '';const W0=220,H=50,x=i=>4+i*(W0-8)/Math.max(1,trend.length-1),y=v=>H-6-(Math.max(50,Math.min(100,v))-50)/50*(H-12);
    return `<svg width="${W0}" height="${H+12}" aria-hidden="true"><line x1="0" x2="${W0}" y1="${y(90)}" y2="${y(90)}" stroke="#FFB81C" stroke-dasharray="4 3"/><polyline fill="none" stroke="#2B2B2B" stroke-width="2" points="${p.map(q=>x(q[0])+','+y(q[1])).join(' ')}"/><text x="0" y="${H+10}" font-size="10" fill="#888">${lab(W[Math.min(W.length-1,i0+11)])}</text><text x="${W0-28}" y="${H+10}" font-size="10" fill="#888">${lab(W[i0])}</text></svg>`})();
  const head=`<section class="card dschead"><span class="scg big ${cls(g)}">${g||'–'}</span><div><div class="sub" style="margin:0">Overall · ${esc(wkTxt)}</div><div style="font-size:26px;font-weight:700">${sc.all==null?'–':sc.all.toFixed(1)}</div><div class="sub" style="margin:0">#${rk+1} of ${all.length} drivers${grp&&gr>=0?` · #${gr+1} of ${ga.length} ${esc(grp)}`:''}</div></div><div>${spark}</div><div class="dsctiles">${tiles}</div></section>`;
  const cards=DSC.map(S0=>{const gg=dscGrade(sc.sec[S0.k]),rows=S0.m.filter(([c])=>!(c==='ci'&&o.ci==null)).map(([c,l,f,gl])=>{const v=o[c],pv=po?po[c]:null;let d='–';
      if(v!=null&&pv!=null&&Math.abs(v-pv)>1e-9){const up=v>pv,good=f==='n'?!up:up;d=`<span class="${good?'':'bad'}">${up?'▲':'▼'}${f==='p'?Math.round(Math.abs(v-pv)*100):Math.abs(v-pv)}</span>`}
      const extra=c==='db'?` <span class="sub" style="margin:0">(${o.dbn||0} survey${o.dbn===1?'':'s'})</span>`:c==='csat'?` <span class="sub" style="margin:0">(${o.csn||0})</span>`:'';
      return `<tr><td>${esc(l)}${extra}</td><td class="n ${dscBad(f,gl,v)?'bad':''}">${dscFmt(f,v)}</td><td class="n">${gl==null?'<span class="sub" style="margin:0">no goal</span>':dscFmt(f,gl)}</td><td class="n">${d}</td></tr>`}).join('');
    const note=S0.k==='cus'&&(!o.dbn||!o.csn)?`<div class="dscnote">${!o.dbn&&!o.csn?'No customer surveys':!o.dbn?'No driver-back surveys':'No CSAT surveys'} this ${DSCV.span>1?'stretch':'week'}. The driver needs to sell the survey at every stop.</div>`:'';
    const cap=S0.k==='prem'&&o.ep>0?`<div class="dscnote">${DSC_CAP.ep}</div>`:S0.k==='mis'&&o.ccm>0?`<div class="dscnote">${DSC_CAP.ccm}</div>`:'';
    return `<section class="card blk"><div class="dsch"><h3 style="margin:0">${esc(S0.t)}</h3><span class="scg ${cls(gg)}">${gg||'–'}</span></div><table class="sct"><tr><th>Metric</th><th class="n">Driver</th><th class="n">THD goal</th><th class="n">vs before</th></tr>${rows}</table>${note}${cap}</section>`}).join('');
  /* orders that cost points + issues + DVIR */
  const pe=(S.issues||[]).filter(i=>i.name===name&&(i.type===PE_TYPE||/premium/i.test(i.what))&&dscIn(i.date,[a,b]));
  const peSt=ord=>{const i=pe.find(x=>String(x.what).includes(ord));if(!i)return '';return i.open==='Open'?(i.action===PE_PEND?'<span class="tag warn">Excuse waiting</span>':`<span class="tag warn">${esc(peWho(i).map(w=>w.split(' ')[0]).join(' / ')||'Dave / Erik')} to decide</span>`):`<span class="tag">${esc(i.action||i.type)}</span>`};
  const bad=o.stops.filter(s=>/premium|late|miss \(ours\)|POD failed|no pre-call|NAH under/.test(s.flags)).sort((x,y)=>pd(y.date)-pd(x.date));
  const dv=(DM.dvir||[]).filter(d=>dscIn(d.date,[a,b])&&d.driver&&!/none missed/i.test(d.driver)&&dmWho(d.driver,'')===name);
  const ord=`<section class="card blk"><h3>Orders that cost points</h3>${bad.length?`<table class="sct"><tr><th>Date</th><th>Order</th><th>What</th><th>THD's note</th><th>Status</th></tr>${bad.map(s=>{const m=String(s.ord).match(/\d{6,}/);return `<tr><td>${esc(String(s.date).replace(/\/\d{4}$/,''))}</td><td>${esc(s.ord)}</td><td class="bad">${esc(s.flags.split('; ').filter(f=>!/csat|driver back/.test(f)).join(', '))}</td><td style="max-width:420px">${esc(s.note.slice(0,220))}</td><td>${/premium early/.test(s.flags)&&m?peSt(m[0]):''}</td></tr>`}).join('')}</table>`:'<p class="sub" style="margin:0">None.</p>'}
    ${dv.length?`<h3 style="margin-top:14px">Missed DVIRs <span class="sub" style="font-weight:400">(Samsara, not graded yet)</span></h3><table class="sct"><tr><th>Date</th><th>Truck</th><th>Type</th><th>Trip started</th></tr>${dv.map(d=>`<tr><td>${esc(String(d.date).replace(/\/\d{4}$/,''))}</td><td>${esc(d.veh)}</td><td class="bad">${esc(d.type)}</td><td>${esc(d.start)}</td></tr>`).join('')}</table>`:''}</section>`;
  const att=(S.att||[]).filter(x=>x.name===name&&dscIn(x.date,[a,b])),co=att.filter(x=>/Call Out|Sick/.test(x.code)).length,ns=att.filter(x=>/No Call/.test(x.code)).length;
  const lastStep=(S.issues||[]).filter(i=>i.name===name&&['Coaching','Verbal','Written','Final'].includes(i.action)).sort((x,y)=>pd(y.date)-pd(x.date))[0];
  const openN=(S.issues||[]).filter(i=>i.name===name&&i.open==='Open').length;
  const hub=`<section class="card blk"><h3>From the hub <span class="sub" style="font-weight:400">(not graded)</span></h3><dl>
    <div class="fr"><dt>Volume</dt><dd>${o.st} stops · ${o.rt} routes${o.pr?' · '+o.pr.toFixed(1)+' per route':''} · ${esc(o.ch)}</dd></div>
    <div class="fr"><dt>Attendance</dt><dd>${co} call-out${co===1?'':'s'}, ${ns} no-show${ns===1?'':'s'}</dd></div>
    <div class="fr"><dt>Discipline step</dt><dd>${lastStep?esc(lastStep.action+' ('+lastStep.date+')'):'None on file'}</dd></div>
    <div class="fr"><dt>Open issues</dt><dd class="${openN?'bad':''}">${openN}</dd></div>
    <div class="fr"><dt>Missed DVIRs</dt><dd class="${dv.length?'bad':''}">${dv.length}</dd></div></dl></section>`;
  const back=DSA.back?`<div style="margin:0 0 10px"><button class="btn ghost sm" data-dsa="back">← Back to all scorecards</button></div>`:'';
  return back+bar+head+`<div class="grid3">${cards}</div><div class="dscbot">${ord}${hub}</div><p class="sub">Grades: A 95+, B 90+, C 80+, D 70+, F under 70. Each metric scores its share of THD's goal; counts score 100 at zero, 50 at one, 0 at two or more. Sections count equally. Metrics with no THD goal are shown but not graded. Weekly percents are THD's weekly numbers; the orders list comes from THD's daily stop detail, so the two can differ a little.</p>`}
/* link a THD name to this driver when the hub can't match it */
function dscLink(name){if(!isAdmin())return '';const used=new Set(),opts=[];(DM.rows||[]).forEach(r=>{const k=r.key;if(used.has(k))return;used.add(k);if(!dmWho(r.name,r.key))opts.push([k,r.name,r.ch])});
  if(!opts.length)return '';return `<div class="mwarn" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">THD spells some names differently. If one of these is ${esc(name)}, link it: <select class="in" id="dscLk"><option value="">THD name…</option>${opts.sort((x,y)=>x[1].localeCompare(y[1])).map(([k,n,c])=>`<option value="${esc(k)}">${esc(n)} (${esc(c)})</option>`).join('')}</select><button class="btn ghost sm" data-dsc="link" data-n="${esc(name)}">Link</button></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dsc]');if(!b)return;e.stopPropagation();const a=b.dataset.dsc;
  if(a==='span'){DSCV.span=+b.dataset.v;render()}
  else if(a==='pull'){toast('Checking email for new reports…');const r=await dmIngest(true);toast(r?`Added ${r.addW} driver-weeks, ${r.addS} stops, ${r.addD} missed DVIRs`:'Nothing new');render()}
  else if(a==='link'){const k=document.getElementById('dscLk').value;if(!k){toast('Pick a THD name');return}const L=dmLinks();L[k]=b.dataset.n;const v=JSON.stringify(L);
    try{await setCfg('Driver name links',v);S.cfg['driver name links']=v;Object.keys(DMC).forEach(x=>delete DMC[x]);Object.keys(DSCC).forEach(x=>delete DSCC[x]);toast('Linked');render()}catch(er){toast('Not saved: '+er.message)}}},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-dscwk]');if(!s)return;DSCV.wk=s.value;render()});
/* ===== Drivers › Scorecards: every driver in one list ===== */
const DSA={grp:'',mgr:'',mine:false,sort:'all',dir:1};
/* per person first (Settings › People & access), then the default on the Managers tab */
function dscOwnOnly(){if(isAdmin())return false;const r=typeof stfMe==='function'?stfMe():null;if(r&&r.ownOnly!=null)return !!r.ownOnly;return String((S.cfg&&S.cfg['scorecards own drivers only'])||'')==='yes'}
function dscWhy(o){const w=[];if(o.ep>0)w.push([0,o.ep+' premium earl'+(o.ep>1?'ies':'y')]);if(o.pl>0)w.push([1,o.pl+' premium late'+(o.pl>1?'s':'')]);if(o.ccm>0)w.push([2,o.ccm+' controllable miss'+(o.ccm>1?'es':'')]);
  [['pod','POD',.99],['pc','Pre-call',.95],['otp','Premium on time',.97],['otw','On time',.99],['hh','Handheld',.95],['db','Driver back',.95]].forEach(([k,l,g])=>{if(o[k]!=null&&o[k]<g-1e-9)w.push([3+(g-o[k]),l+' '+Math.round(o[k]*100)+'%'])});
  return w.sort((a,b)=>a[0]<3&&b[0]<3?a[0]-b[0]:a[0]<3?-1:b[0]<3?1:b[0]-a[0]).slice(0,2).map(x=>x[1]).join(' · ')}
/* under this many routes a week the numbers are too thin to grade fairly (a floater covering one route). ProHub is left out: THD's data shows most ProHub drivers as 1 route a week */
const DSC_LOW=3;
function rDscAll(){if(!DM.rows){dmLoad().then(()=>{if(view.tab==='dscall')render()});return '<div class="empty">Loading scorecards…</div>'}
  const W=dscWeeks();if(!W.length)return '<div class="empty">No Driver Level Metrics saved yet.</div>';
  if(!DSCV.wk||!W.includes(DSCV.wk))DSCV.wk=W.find(dmDone)||W[0];const i0=W.indexOf(DSCV.wk),codes=W.slice(i0,i0+DSCV.span),prev=W.slice(i0+DSCV.span,i0+2*DSCV.span),lab=c=>'FW'+String(c).slice(-2);
  const own=dscOwnOnly(),mineOnly=own||DSA.mine;
  let rows=dscAll(codes).map(x=>{const p=(S.people||[]).find(q=>q.name===x.n)||{},o=dscData(x.n,codes),po=prev.length===codes.length?dscData(x.n,prev):null,ps=po?dscScore(po):null;
    return {n:x.n,grp:p.group||'',st:p.status||'',m:mgrOf(x.n).list,s:x.s,o,low:!!o&&p.group!=='ProHub'&&(o.rt||0)<DSC_LOW*codes.length,d:ps&&ps.all!=null?x.s.all-ps.all:null,why:dscWhy(o)}}).filter(r=>r.st!=='Terminated'||DSA.term);
  const allRows=rows;
  if(mineOnly)rows=rows.filter(r=>mgIsMine(r.n));if(DSA.grp)rows=rows.filter(r=>r.grp===DSA.grp);if(DSA.mgr)rows=rows.filter(r=>r.m.includes(DSA.mgr));
  const key={all:r=>r.s.all,name:r=>r.n,grp:r=>r.grp,d:r=>r.d==null?-999:r.d,pe:r=>-(r.o&&r.o.ep||0)};DSC.forEach(S0=>key[S0.k]=r=>r.s.sec[S0.k]==null?999:r.s.sec[S0.k]);
  const kf=key[DSA.sort]||key.all;rows.sort((a,b)=>{if(a.low!==b.low)return a.low?1:-1;const x=kf(a),y=kf(b);return (typeof x==='string'?x.localeCompare(y):x-y)*DSA.dir});
  const cls=x=>({C:'c',D:'d',F:'f'})[x]||'',cnt={A:0,B:0,C:0,D:0,F:0};rows.forEach(r=>{if(!r.low)cnt[dscGrade(r.s.all)]++});
  const grps=[...new Set(allRows.map(r=>r.grp).filter(Boolean))].sort(),avg=g=>{const l=allRows.filter(r=>r.grp===g&&!r.low);return l.length?l.reduce((a,r)=>a+r.s.all,0)/l.length:null};
  const mgrs=[...new Set(allRows.flatMap(r=>r.m))].sort();
  const th=(k,l,c)=>`<th class="${c||''}"><button class="dsasort ${DSA.sort===k?'on':''}" data-dsa="sort" data-k="${k}">${l}${DSA.sort===k?(DSA.dir>0?' ▲':' ▼'):''}</button></th>`;
  const unm=new Set();(DM.rows||[]).filter(r=>codes.includes(r.wk)&&r.d.v!=='VAN'&&!dmWho(r.name,r.key)).forEach(r=>unm.add(r.name));
  return `<div class="bar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px">
    <div class="seg"><button class="btn ${DSCV.span===1?'dark':'ghost'} sm" data-dsc="span" data-v="1">One week</button><button class="btn ${DSCV.span===4?'dark':'ghost'} sm" data-dsc="span" data-v="4">4 weeks</button></div>
    <select class="in" data-dscwk style="height:32px">${W.map(c=>{const f=fiscalWeek(c);return `<option value="${c}" ${c===DSCV.wk?'selected':''}>${lab(c)} · ${mdShort(f.start)}–${mdShort(f.end)}${dscWkNote(c)}</option>`}).join('')}</select>
    <select class="in" data-dsaf="grp" style="height:32px"><option value="">All groups</option>${grps.map(g=>`<option ${g===DSA.grp?'selected':''}>${esc(g)}</option>`).join('')}</select>
    ${own?'':`<select class="in" data-dsaf="mgr" style="height:32px"><option value="">All managers</option>${mgrs.map(g=>`<option ${g===DSA.mgr?'selected':''}>${esc(g)}</option>`).join('')}</select>
    <button class="btn ${DSA.mine?'dark':'ghost'} sm" data-dsa="mine">My drivers</button>`}
    <span style="flex:1"></span><span class="sub" style="margin:0">${rows.length} driver${rows.length===1?'':'s'}${(n=>n?` · ${n} low volume (under ${DSC_LOW} routes a week, not graded)`:'')(rows.filter(r=>r.low).length)}${own?' · your drivers only':''}</span></div>
  <div class="dsasum"><div class="card dsagr">${['A','B','C','D','F'].map(g=>`<div><span class="scg ${cls(g)}">${g}</span><b>${cnt[g]}</b></div>`).join('')}</div>
    <div class="card dsagr">${grps.map(g=>{const v=avg(g);return `<div><span class="sub" style="margin:0">${esc(g)} average</span><b>${v==null?'–':v.toFixed(1)}</b> <span class="scg ${cls(dscGrade(v))}" style="width:24px;height:24px;font-size:12px">${dscGrade(v)}</span></div>`}).join('')}</div></div>
  <div class="card" style="padding:0;overflow:auto"><table class="sct dsat"><thead><tr>${th('name','Driver')}${th('grp','Group')}<th>Manager</th>${th('all','Overall','n')}${DSC.map(S0=>th(S0.k,S0.t,'c')).join('')}${th('pe','Premium earlies','n')}${th('d','vs before','n')}<th>Why</th></tr></thead><tbody>
  ${rows.map(r=>{const g=dscGrade(r.s.all);return `<tr class="dsarow" data-dsa="open" data-n="${esc(r.n)}" tabindex="0"><td><b>${esc(r.n)}</b>${r.st&&r.st!=='Active'?` <span class="tag">${esc(r.st)}</span>`:''}</td><td>${esc(r.grp)}</td><td>${esc(r.m.map(x=>x.split(' ')[0]).join(', '))}</td>
    <td class="n">${r.low?`<span class="dsalow" title="Fewer than ${DSC_LOW} routes a week: not graded">Low volume</span> <span class="sub" style="margin:0">${r.s.all.toFixed(1)}</span>`:`<span class="scg ${cls(g)}" style="width:26px;height:26px;font-size:13px">${g}</span> ${r.s.all.toFixed(1)}`}</td>${DSC.map(S0=>{const v=r.s.sec[S0.k],gg=dscGrade(v);return `<td class="c">${gg?`<span class="scg ${cls(gg)}" style="width:24px;height:24px;font-size:12px">${gg}</span>`:'–'}</td>`}).join('')}
    <td class="n">${r.o&&r.o.ep?`<b class="bad">${r.o.ep}</b>`:'0'}</td><td class="n">${r.d==null||Math.abs(r.d)<0.05?'–':`<span class="${r.d<0?'bad':''}">${r.d>=0?'▲':'▼'}${Math.abs(r.d).toFixed(1)}</span>`}</td><td class="${r.low?'':'bad'}" style="font-weight:500">${r.low?`${r.o.rt} route${r.o.rt===1?'':'s'} · ${r.o.st} stops`+(r.why?' · '+esc(r.why):''):esc(r.why)}</td></tr>`}).join('')||'<tr><td colspan="13" class="empty">No drivers match.</td></tr>'}
  </tbody></table></div>
  ${isAdmin()&&unm.size?`<p class="sub">${unm.size} THD name${unm.size>1?'s':''} this week aren't matched to People (${esc([...unm].slice(0,6).join(', '))}${unm.size>6?'…':''}). Link them from the driver's Scorecard tab.</p>`:''}
  <p class="sub">Click a driver to open their scorecard. Grades: A 95+, B 90+, C 80+, D 70+, F under 70.</p>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-dsa]');if(!b)return;e.stopPropagation();const a=b.dataset.dsa;
  if(a==='sort'){const k=b.dataset.k;if(DSA.sort===k)DSA.dir=-DSA.dir;else{DSA.sort=k;DSA.dir=k==='name'||k==='grp'?1:1}render()}
  else if(a==='mine'){DSA.mine=!DSA.mine;render()}
  else if(a==='open'){view.who=b.dataset.n;view.lkt='sc';DSA.back=true;view.tab='lookup';render();window.scrollTo(0,0)}
  else if(a==='back'){DSA.back=false;view.tab='dscall';render()}},true);
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const r=e.target.closest&&e.target.closest('tr[data-dsa="open"]');if(!r)return;e.preventDefault();r.click()});
document.addEventListener('change',e=>{const s=e.target.closest('[data-dsaf]');if(!s)return;DSA[s.dataset.dsaf]=s.value;render()});
