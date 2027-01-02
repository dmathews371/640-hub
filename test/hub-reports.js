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
/* Dave 12/26: the pop-up opens on buttons (All / FDC / DFS / ProHub) so the right attendance goes out whatever the page is filtered to.
   More buttons can be listed in Settings › "Attendance email buttons" (e.g. ["All","FDC","DFS","ProHub"]). */
function aeBtns(){try{const j=JSON.parse((S.cfg&&S.cfg['attendance email buttons'])||'null');if(Array.isArray(j)&&j.length)return j.map(String)}catch(e){}return ['All','FDC','DFS','ProHub']}
function aeBar(cur){return `<div role="group" aria-label="Which attendance" style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px">${aeBtns().map(g=>`<button class="btn ${g===cur?'red':'ghost'}" data-aeg="${esc(g)}" aria-pressed="${g===cur}" style="min-width:88px">${esc(g)}</button>`).join('')}</div>`}
function aePick(){closeDim();openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Which attendance to copy"><h2>Which attendance?</h2><p class="sub" style="margin:0 0 12px">Pick the one to copy for the email.</p>${aeBar('')}<div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button></div></div></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-aeg],[data-aeall]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.aeg)copyEmail({g:b.dataset.aeg,all:false});else copyEmail({g:b.dataset.g,all:true})},true);
async function copyEmail(opt){
  if(!opt)return aePick();
  if(!PREVIEW&&!R.res&&R.resState!=='loading'){toast('Getting the resource sheet…');try{await loadRes()}catch(e){}}
  let RS=R.res;if(!RS||!RS.map||!RS.map[view.date]){const db=await resFromDb(view.date);if(db)RS=db}
  if(typeof PL!=='undefined'&&!PL.rows&&typeof planLoad==='function'){try{await planLoad()}catch(e){}}
  /* the button decides the group; the page's shift/start/position filters still apply unless "Use everyone" (positions only when the group matches the page) */
  const SV={show:view.show,off:view.off,fp:view.fp,fdcOff:view.fdcOff};
  view.show=opt.g;if(opt.all||opt.g!==SV.show)view.fp=[];if(opt.all){view.off=new Set();view.fdcOff=new Set()}
  const fNote=[view.off.size?'start times hidden: '+[...view.off].join(', '):'',view.fp.length?'positions: '+view.fp.map(k=>POSLABEL[k]||k).join(', '):'',(opt.g==='All'||opt.g==='FDC')&&view.fdcOff&&view.fdcOff.size?'FDC shifts hidden: '+[...view.fdcOff].map(k=>({shuttle:'Shuttle',430:'4:30',530:'5:30',relay:'Relay',other:'Other'})[k]||k).join(', '):''].filter(Boolean).join(' · ');
  try{
  const {inGroup}=attRows(), base=inGroup.filter(a=>!view.off.has(String(a.p.start||''))&&fpOk(a.p)&&!(typeof attSetOff==='function'&&a.p.group==='FDC'&&attSetOff(a))&&a.code!=='Scheduled Off'); /* email keeps the FDC-only shift rule (1/1: the page's buttons now filter everyone) */
  const nowD=new Date(), now=nowD.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}), isToday=view.date===todayStr(), nowM=nowD.getHours()*60+nowD.getMinutes();
  const HERE=codesOf('onroute'), IN=codesOf('present');
  /* position decides (Dave 12/28): a Trainee who is here counts as training, never as a route, whatever the code (a late trainee stays Late for points) */
  const isTr=a=>a.code==='Training'||(/trainee/i.test(a.p.position||'')&&!!a.code&&(IN.includes(a.code)||HERE.includes(a.code)||a.code==='Available'));
  const multi=view.show==='All', gOrd=groupsAll(), wd=pd(nightDay(view.date)).toLocaleDateString('en-US',{weekday:'short'});
  const dayOf=a=>isNight(a.p)?nightDay(view.date):view.date, resOf=a=>{const day=RS&&RS.map&&RS.map[dayOf(a)];if(!day)return null;return day.find(x=>tabGroup(x.tab)===(a.p.group||'')&&nameMatch(x.name,a.name))||day.find(x=>nameMatch(x.name,a.name))||'none'};
  const stLabel=a=>isNight(a.p)?'Shuttle':(a.p.start||'');
  const F='font:13px Calibri,Arial,sans-serif;color:#2B2B2B;';const td=F+'padding:5px 9px;border-bottom:1px solid #E6E2DB;vertical-align:top;';
  const th=F+'padding:5px 9px;background:#FFB81C;font-weight:bold;text-align:left;border-bottom:2px solid #2B2B2B;';
  const tbl=(h,rows)=>`<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 4px">${'<tr>'+h.map(x=>`<th style="${th}">${esc(x)}</th>`).join('')+'</tr>'}${rows.map(r=>'<tr>'+r.map((c,i)=>`<td style="${td}${i===0?'font-weight:bold;':''}">${c}</td>`).join('')+'</tr>').join('')}</table>`;
  const h3=(t,red)=>`<p style="${F}font-size:13px;font-weight:bold;margin:8px 0 4px;${red?'color:#C8102E;':''}">${esc(t)}</p>`;
  const h2=(t,red)=>`<p style="${F}font-size:15px;font-weight:bold;margin:14px 0 6px;${red?'color:#C8102E;':''}">${esc(t)}</p>`;
  let html='',text='',noRes=false,blank=0;
  const groups=multi?[...new Set(base.map(a=>a.p.group||''))].sort((x,y)=>((gOrd.indexOf(x)+9)%9)-((gOrd.indexOf(y)+9)%9)):[view.show];
  /* sections: FDC by shift (Shuttle, 4:30, 5:30, Relay, Other — the same as the shift chips), other groups by start time (Dave 12/26: each shift its own block) */
  const ATTL={shuttle:'Shuttle',430:'4:30 AM',530:'5:30 AM',relay:'Relay',other:'Other',adl:'ADL'},ATTO=['shuttle','430','530','relay','other','adl'];
  const filtered=view.off.size>0||view.fp.length>0||(view.fdcOff&&['430','530','relay','other'].some(k=>view.fdcOff.has(k)));
  const T=(t,rows)=>rows.length?'\n'+t+'\n'+rows.map(r=>r.map(c=>String(c).replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join(' | ')).join('\n'):'';
  /* table view (Dave 12/28): one summary (plan, routed, vs plan, working, not on a route, out), then detail tables with a shift column.
     Routed = working minus anyone not on a route (from the Routing check); Vs plan is routed against the plan. */
  let RCL=[];if(isToday&&typeof hmRc==='function'&&typeof hmToday==='function'){try{RCL=(hmRc(hmToday())||{}).list||[]}catch(e){RCL=[]}}
  const NF=new Set(RCL.filter(x=>x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='nf').map(x=>x.b)),OFF=RCL.filter(x=>x.go&&x.go[0]==='rcfix'&&x.go[1]&&x.go[1].k==='off');
  const SUMR=[],OVR=[],LN={notrun:[],noroute:[],cov:[],out:[],mm:[],ex:[]},GLINE=[];
  const sm=(t,c,b)=>`<span style="color:${c};${b?'font-weight:bold':''}">${esc(String(t))}</span>`;
  /* a cover counts where the route is (Dave 12/28): "Covering Austin White" (a DFS driver) or "Covering Roanoke Store" (a DFS store) */
  /* one group's paste also gets other groups' people who covered a route in it (an FDC driver covering a DFS route shows on DFS) */
  {const have=new Set(base.map(a=>a.name));S.att.filter(a=>a.date===view.date&&!have.has(a.name)&&(HERE.includes(a.code)||a.code==='Late')&&/\bcover/i.test(a.note||'')).forEach(a=>{const p=person(a.name);if(p&&!isNight(p)&&!preStart(a,p)&&!have.has(a.name)){have.add(a.name);base.push({...a,p,_other:1})}})}
  /* 1/1 (ChatGPT review): a cover written on the OUT driver ("FDC 44 run by Antoinette Moore") counts here the same as on Home and Routing */
  {const have=new Set(base.map(a=>a.name));if(typeof runByWho==='function')runByWho(view.date).forEach((out,nm)=>{if(have.has(nm))return;const a=S.att.find(b=>b.date===view.date&&b.name===nm&&b.code)||S.att.find(b=>b.date===view.date&&b.name===nm),p=person(nm);if(a&&p&&!isNight(p)&&raWorked(a.code)&&!preStart(a,p)){have.add(nm);base.push({...a,p,_other:1})}})}
  {const have=new Set(base.map(a=>a.name)),nd=nightDay(view.date);if(typeof covOf==='function')S.att.forEach(a=>{const p=person(a.name);if(!p||have.has(a.name)||!raWorked(a.code))return;if(a.date!==(isNight(p)?nd:view.date))return;const cf=covOf(a);if(!cf||!cf.g||cf.u)return;
    if(p.group===cf.g||preStart(a,p))return;if(isNight(p)&&cf.n&&!isNight(person(cf.n)||{}))return;  /* a shuttle driver counts for another group's shuttle; a day route needs its own designation (not built yet) */if(!multi&&cf.g!==view.show)return;have.add(a.name);base.push({...a,p,_other:1})})}   /* two-tap answers (test 154) */
  /* one row per person per day (ChatGPT review 1/1): someone entered twice counts once, the coded row wins; the preview says how many to fix on Attendance */
  let DUPN=0;{const seen=new Map();base.forEach(a=>{const k=a.name+'|'+a.date,o=seen.get(k);if(!o||(!o.code&&a.code))seen.set(k,a)});const keep=new Set(seen.values());DUPN=new Set(base.filter(a=>!keep.has(a)).map(a=>a.name)).size;for(let i=base.length-1;i>=0;i--)if(!keep.has(base[i]))base.splice(i,1)}
  base.forEach(a=>{a._cov=typeof coverFor==='function'?coverFor(a):coverOf(a);a._rb=a._cov&&a._cov.rb||'';a._cf=a._cov&&a._cov.conflict||'';a._cn=a._cov&&a._cov.conf&&typeof covLine==='function'?covLine(a):''});  /* shared rule: hub-runas.js (same answer as Home and Routing) */
  const grpOf=a=>a._cov?a._cov.group:(a.p.group||'');
  /* who is covered today (Dave 12/28): an out driver whose route someone covered is already in Out and Covering, so "Doesn't match the resource sheet" leaves them off */
  const COVD=new Set([...coveredNames(view.date),...coveredNames(nightDay(view.date))]);
  /* a cover pulled in from outside the filters shows only if the route it covered passes them (the filter that hid the driver doesn't hide the route) */
  const covIn=a=>{const t=a._cov;if(!t)return false;if(!multi&&t.group!==view.show)return false;if(view.off.has(String(t.start||'')))return false;if(t.group==='FDC'&&view.fdcOff&&view.fdcOff.has(attSet(t)))return false;return true};
  if(multi){groups.length=0;[...new Set(base.map(grpOf))].sort((x,y)=>((gOrd.indexOf(x)+9)%9)-((gOrd.indexOf(y)+9)%9)).forEach(g=>groups.push(g))}
  groups.forEach(g=>{const G=base.filter(a=>grpOf(a)===g&&!(a._other&&(!a._cov||!covIn(a)))).map(a=>a._cov?Object.assign({},a,{p:Object.assign({},a.p,{group:a._cov.group,start:a._cov.start||a.p.start,position:a._cov.position||a.p.position})}):a);if(!G.length)return;
    const resDay=d=>((RS&&RS.map&&RS.map[d])||[]).filter(x=>tabGroup(x.tab)===g&&!resIsStaff(x));
    const planAt=(st,n)=>{if(!RS)return null;if(!n){const pp=RS.plan&&RS.plan[view.date],v=pp&&pp[g]&&pp[g][normTime(st)];if(v)return v}
      const cnt=d=>{const day=resDay(d);return day.filter(x=>{const t=normTime(x.val);if(!t)return false;return n?isNight({start:t}):!isNight({start:t})&&mins(t)===mins(st)}).length};if(n){const c1=cnt(nightDay(view.date))||cnt(view.date);return c1||null}const d=view.date,day=resDay(d);if(!day.length)return null;const c=day.filter(x=>{const t=normTime(x.val);if(!t)return false;return n?isNight({start:t}):!isNight({start:t})&&mins(t)===mins(st)}).length;return c||null};
    /* FDC "Other" people who start with a shift (e.g. a floater at 6:00 with the relays) go in that shift's block, so each start time is counted once against the plan */
    const setStart={};G.forEach(a=>{if(/^ADL/i.test(posKey(a.p)))return;const k=attSet(a.p);if(k!=='other'&&k!=='shuttle'&&!setStart[String(a.p.start||'')])setStart[String(a.p.start||'')]=k});
    /* who ran another shift today counts there, not at their home start (Dave 12/28): a note like "running Granbury relay", or the resource sheet putting them on another day shift */
    const ranAt=a=>{if(a._cov&&a._cov.conf)return null;  /* the two-tap answer already set their shift */
      if(isNight(a.p)||!(HERE.includes(a.code)||a.code==='Late')||isTr(a))return null;if(/\b(run|runs|running|ran|routed|cover|covers|covered|covering)\b[^.;]{0,40}relay\b/i.test(a.note||''))return 'relay';
      const r=resOf(a);if(!r||r==='none')return null;const t=normTime(r.val);if(!t||isNight({start:t})||mins(t)===mins(a.p.start))return null;let k=attSet({start:t});if(k==='other'&&setStart[t])k=setStart[t];return k};
    const secs={};G.forEach(a=>{const n=isNight(a.p);const isAdl=/^ADL/i.test(posKey(a.p));let k=isAdl?'adl':g==='FDC'?attSet(a.p):/helper/i.test(posKey(a.p))?'helpers':(n?'night':String(a.p.start||''));if(g==='FDC'&&k==='other'&&setStart[String(a.p.start||'')]&&(HERE.includes(a.code)||a.code==='Late'))k=setStart[String(a.p.start||'')];a._ranAt=null;if(g==='FDC'&&!isAdl){const m=ranAt(a);if(m&&m!==k){a._ranAt=m;k=m}}(secs[k]=secs[k]||{k,n,rows:[]}).rows.push(a)});
    const list=Object.values(secs).sort((x,y)=>g==='FDC'?ATTO.indexOf(x.k)-ATTO.indexOf(y.k):((x.k==='helpers'||x.k==='adl')-(y.k==='helpers'||y.k==='adl'))||(y.n-x.n)||(mins(x.rows[0].p.start)-mins(y.rows[0].p.start)));
    const sum=[],overall=[];
    list.forEach(sc=>{const R0=sc.rows,starts=[...new Set((R0.some(a=>!a._ranAt)?R0.filter(a=>!a._ranAt):R0).map(a=>isNight(a.p)?'night':String(a.p.start||'')))];
      const lab=sc.k==='shuttle'||sc.k==='night'?'Shuttle ('+wd+' night)':g==='FDC'?(sc.k==='relay'&&starts.length===1&&starts[0]?'Relay ('+starts[0]+')':ATTL[sc.k]):sc.k==='helpers'?'Helpers':sc.k==='adl'?'ADL':(R0[0].p.start||'No start time');
      const started=starts.some(st=>st==='night'?(typeof nightDueNow!=='function'||nightDueNow(view.date)):(!isToday||mins(st)<=nowM));
      let pl=null;const shr=g==='FDC'&&sc.k==='other'&&starts.length>0&&starts.every(st=>setStart[String(st)]);  /* Other people at a set's start time (6:00 = Relay): their slots are already in that set's plan, so no second count (Dave 12/28) */
       const adl=sc.k==='adl'||shr;if(adl){}  /* ADL: attendance only, not part of THD's plan or the resource sheet count (Dave 12/26) */
      else if(sc.k==='helpers'){const sl=typeof hmSlots==='function'&&(hmSlots()||{})[g];const hk=sl&&Object.keys(sl).find(x=>/helper/i.test(x));if(hk)pl=+sl[hk]||null}  /* helpers aren't timed on the resource sheet: Route slots in Settings */
      else starts.forEach(st=>{const v=planAt(st==='night'?'':st,st==='night');if(v!=null)pl=(pl||0)+v});if(pl==null&&!adl)noRes=true;
      const W0=R0.filter(a=>(HERE.includes(a.code)||(sc.k==='helpers'&&a.code==='Available'))&&!isTr(a)),  /* a helper who is here is coded Available */
        notOn=W0.filter(a=>NF.has(a.name)),routed=W0.length-notOn.length;
      const work=W0.length,outN=R0.filter(a=>a.code&&!IN.includes(a.code)&&!isTr(a)).length,nb=R0.filter(a=>!a.code).length;
      if(started)blank+=nb;
      let vs,col;if(adl){vs=nb?nb+' not coded yet':shr?'Not on a route (plan is in '+ATTL[setStart[String(starts[0])]]+')':'Attendance only';col=nb?'#C8102E':'#5F5B55'}else if(!started){vs='Starts at '+starts.join(', ')+(outN?' · '+outN+' coded out so far':'');col='#5F5B55'}else if(pl==null){vs='No plan on the resource sheet';col='#5F5B55'}
      else if(nb&&routed<pl){vs=nb+' not coded yet';col='#C8102E';overall.push(lab.replace(/ \(.*/,'')+(sc.k==='helpers'?' have ':' has ')+nb+' not coded yet')}  /* not "short" until everyone is coded */
      else{const dlt=routed-pl;vs=dlt===0?'OK':dlt>0?dlt+' over':(-dlt)+' short';col=dlt===0?'#1E6B36':dlt>0?'#9A4A00':'#C8102E';if(dlt)overall.push(lab.replace(/ \(.*/,'')+' is '+vs);if(started&&nb)vs+=' · '+nb+' not coded'}
      sum.push({lab,pl,routed:started?routed:null,vs,col,work:started?work:null,notOn:started?notOn.length:null,outN:outN||0,adl});
      /* this shift's own lists */
      const mm=[],seenM=new Set();R0.forEach(a=>{if(adl)return;if(a.code&&!IN.includes(a.code)&&!isTr(a)&&COVD.has(a.name))return;const r=resOf(a);if(!r)return;const works=HERE.includes(a.code)||a.code==='Available'||isTr(a),att=(a.code||'No code yet');
        let say='';if(r==='none'){if(works)say='Not on the sheet'}
        else{const t=normTime(r.val),off=!t,v=String(r.val||'').trim();
          if(off&&works&&!/^extra$/i.test(v)&&!(/train/i.test(v)&&isTr(a)))say=v||'Blank';else if(t&&a.code&&!IN.includes(a.code)&&!isTr(a))say='Working '+(isNight({start:t})?'shuttle':t);
          else if(t&&works&&!isNight(a.p)&&!isNight({start:t})&&mins(t)!==mins(a.p.start))say='Working '+t;
          if(say&&r.note&&/swap|move|switch|chang/i.test(r.note))say+=' · '+String(r.note).slice(0,80);else if(!say&&r.note&&/swap|move|switch/i.test(r.note)&&works)say='Note: '+String(r.note).slice(0,80)}
        if(!say&&a._ranAt)say='Ran '+(ATTL[a._ranAt]||a._ranAt)+' today (normally '+stLabel(a)+')';
        if(say&&!seenM.has(a.name)){seenM.add(a.name);mm.push([esc(a.name),esc(say),esc(att+(a.note?' · '+String(a.note).slice(0,70):''))])}});
      const covR=/\b(for|in place of|instead of|covering|covered)\b/i;
      const outR=R0.filter(a=>a.code&&!IN.includes(a.code)&&!isTr(a)).sort((x,y)=>x.name.localeCompare(y.name)).map(a=>[esc(a.name),esc(a.code+(a.exc?' (excused)':'')+(a.doc?' (Dr note)':'')),esc(a.note||'')]);
      const late=R0.filter(a=>a.code==='Late').map(a=>[esc(a.name),a.min?esc(a.min+' min'):'',esc(a.note||'')]);
      const cov=R0.filter(a=>(HERE.includes(a.code)||a.code==='Available')&&!isTr(a)&&covR.test(a.note||'')).map(a=>[esc(a.name),esc(a.code),esc(a.note||'')]);
      const tr=R0.filter(isTr).map(a=>[esc(a.name),esc(a.note||'')]);
      const ex=R0.filter(a=>a.code==='Available'&&!isTr(a)&&!seenM.has(a.name)&&!covR.test(a.note||'')).map(a=>[esc(a.name),esc(a.note||'')]);
      const sh=esc(multi?g+' '+lab:lab);
      mm.forEach(r=>LN.mm.push([sh,...r]));
      notOn.forEach(a=>{const sk=typeof rcqSkipped==='function'&&rcqSkipped(a.name);LN.noroute.push([sh,esc(a.name),esc(a.code+(a.code==='Late'&&a.min?' '+a.min+' min':'')),esc([a.note||'',sk?'Skipped the Routing question ('+sk.by+' '+new Date(sk.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+')':'Not on Routing'].filter(Boolean).join(' · '))])});
      OFF.filter(x=>R0.some(a=>a.name===x.b)).forEach(x=>{const a=R0.find(y=>y.name===x.b);LN.notrun.push([sh,esc(x.go[1].r||''),esc(x.b),esc((a&&a.code?a.code:'No code')+(a&&a.note?' · '+String(a.note).slice(0,70):''))])});
      if(started&&pl!=null&&routed<pl&&!nb&&sc.k!=='helpers'){const named=OFF.filter(x=>R0.some(a=>a.name===x.b)).length,left=pl-routed-named;if(left>0)LN.notrun.push([sh,'–','–',esc(left+' route'+(left>1?'s':'')+' short'+(sc.n||sc.k==='shuttle'?'':R0[0]&&R0[0].p.group==='FDC'?', no name on the route file':''))])}
      R0.filter(a=>(HERE.includes(a.code)||a.code==='Available')&&!isTr(a)&&(covR.test(a.note||'')||a._ranAt||a._rb||a._cn||/\bran .+'s route|run by/i.test(a.note||''))).forEach(a=>LN.cov.push([sh,esc(a.name),esc(a.code),esc([a._cn||'',a._ranAt&&!a.note&&!a._rb&&!a._cn?'Ran '+(ATTL[a._ranAt]||a._ranAt)+' (normally '+stLabel(a)+')':a.note||'',a._rb&&!covR.test(a.note||'')?'Ran '+a._rb+"'s route (noted on "+a._rb+"'s row)":'',a._cf?'⚠ Notes disagree: '+a._cf:''].filter(Boolean).join(' · '))]));
      R0.filter(a=>a.code&&!IN.includes(a.code)&&!isTr(a)).sort((x,y)=>x.name.localeCompare(y.name)).forEach(a=>LN.out.push([sh,esc(a.name),sm(a.code+(a.exc?' (excused)':'')+(a.doc?' (Dr note)':''),/No Call/i.test(a.code)?'#C8102E':'#2B2B2B',/No Call/i.test(a.code)),esc(a.note||'')]));
      R0.filter(a=>a.code==='Late'&&!isTr(a)).forEach(a=>LN.out.push([sh,esc(a.name),esc('Late'+(a.min?' '+a.min+' min':'')),esc(a.note||'')]));
      R0.filter(isTr).forEach(a=>LN.out.push([sh,esc(a.name),esc((a.code==='Training'?'Training':a.code+(a.code==='Late'&&a.min?' '+a.min+' min':''))+' · trainee'),esc(a.note||'')]));
      R0.filter(a=>a.code==='Available'&&!isTr(a)&&!seenM.has(a.name)&&!covR.test(a.note||'')&&!LN.cov.some(r=>r[1]===esc(a.name))).forEach(a=>LN.ex.push([sh,esc(a.name),esc(a.note||'')]));
      if(started&&nb)LN.out.push([sh,'–',sm(nb+' not coded yet','#C8102E',true),'']);});
    /* THD's plan vs the resource sheet: day totals only, so only when no shift is filtered out */
    const dd=resDay(view.date).filter(x=>normTime(x.val)&&!isNight({start:normTime(x.val)})),dbl=dd.filter(resTurn2),thd=filtered?null:thdTrucks(g,view.date);
    let thdLine='';if(thd&&dd.length){const tot=dd.length+dbl.length,df=tot-thd.n;thdLine=`THD plan: <b>${thd.n}</b> trucks · resource sheet: ${dd.length} drivers + ${dbl.length} double routes = <b>${tot}</b> · <b style="color:${df?'#C8102E':'#1E6B36'}">${df===0?'matches THD':df>0?df+' more than THD':(-df)+' short of THD'}</b>`}
    else if(thd)thdLine=`THD plan: <b>${thd.n}</b> trucks`;
    /* ProHub has no THD line: its route slots from Settings (Flat, Box, PRR, BOPIS, Helper) vs who is working each (Dave 12/26) */
    if(!thdLine&&typeof hmSlots==='function'){const sl=(hmSlots()||{})[g];if(sl&&Object.keys(sl).length){const ks=Object.keys(sl).filter(k=>!view.fp.length||view.fp.includes(k));
      const parts=ks.map(k=>{const n=+sl[k]||0,w=G.filter(a=>posKey(a.p)===k&&HERE.includes(a.code)&&!isTr(a)).length,c=w===n?'#1E6B36':w>n?'#9A4A00':'#C8102E';return `${esc(POSLABEL[k]||k)} <b style="color:${c}">${w} of ${n}</b>`});
      if(parts.length)thdLine='Route slots (Settings): '+parts.join(' · ')}}
    const gl=multi?g:(g+(view.fp.length?' '+view.fp.map(k=>POSLABEL[k]||k).join('/'):'')+(g==='FDC'&&view.fdcOff&&view.fdcOff.size?' · '+ATTO.filter(k=>!view.fdcOff.has(k)).map(k=>ATTL[k].replace(' AM','')).join(', '):''));
    /* group row = the sum of its shifts (plan only when every shift has one) */
    const S0=sum.filter(r=>!r.adl&&r.routed!=null),tot=k=>S0.reduce((n,r)=>n+(r[k]||0),0),allPl=S0.length&&S0.every(r=>r.pl!=null);
    const gR=S0.length?tot('routed'):null,gP=allPl?tot('pl'):null,gd=gP==null||gR==null?null:gR-gP;
    SUMR.push({grp:true,lab:gl,pl:gP,routed:gR,vs:gd==null?(S0.length?'':'Not started'):gd===0?'OK':gd>0?gd+' over':(-gd)+' short',col:gd==null?'#5F5B55':gd===0?'#1E6B36':gd>0?'#9A4A00':'#C8102E',work:S0.length?tot('work'):null,notOn:S0.length?tot('notOn'):null,outN:sum.reduce((n,r)=>n+(r.outN||0),0)});
    if(sum.length>1||sum[0].lab!==gl)sum.forEach(r=>SUMR.push(r));
    overall.forEach(o=>OVR.push(g+' '+o));if(thdLine)GLINE.push(g+': '+thdLine);});

  {const N=v=>v==null?'–':v;
    const sumRows=SUMR.map(r=>[r.grp?`<b>${esc(r.lab)}</b>`:'&nbsp;&nbsp;'+esc(r.lab),N(r.pl),r.routed==null?'–':`<b>${r.routed}</b>`,`<span style="color:${r.col};font-weight:bold">${esc(r.vs)}</span>`,N(r.work),r.notOn?`<span style="color:#9A4A00;font-weight:bold">${r.notOn}</span>`:N(r.notOn),N(r.outN)]);
    const bl=OVR.length?OVR.join(' · ')+'.':'Everything that has started is on plan.';
    html+=`<p style="${F}font-size:18px;font-weight:bold;margin:4px 0 8px;padding-bottom:4px;border-bottom:3px solid #FFB81C">${esc(multi?'640':view.show)} · ${esc(pd(view.date).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'}))}</p>`;
    html+=`<p style="${F}font-size:14px;background:#FFF4D6;border:1px solid #F0C75E;padding:8px 10px;margin:4px 0 8px"><b>Bottom line: ${esc(bl)}</b>${fNote?`<br><span style="font-size:12px;color:#5F5B55">Filtered: ${esc(fNote)}</span>`:''}</p>`;
    html+=tbl(['Shift','Plan','Routed','Vs plan','Working','Not on a route','Out'],sumRows);
    html+=`<p style="${F}font-size:12px;color:#5F5B55;margin:2px 0 6px">Routed = routes actually run. Working = people here today, covers included, trainees not counted.</p>`;
    GLINE.forEach(l=>{html+=`<p style="${F}font-size:12px;margin:0 0 4px">${l}</p>`});
    const sec=(t,h,rows,red)=>{if(!rows.length)return;html+=h3(t+' ('+rows.filter(r=>r[1]!=='–').length+')',red)+tbl(h,rows);text+=T(t,rows)};
    text+=`\nBottom line: ${bl}`+T('Shift | Plan | Routed | Vs plan | Working | Not on a route | Out',sumRows);
    sec('Routes not run',['Shift','Route','Whose it was','Why'],LN.notrun,true);
    sec('Working, not on a route',['Shift','Name','Code','Note'],LN.noroute,true);
    sec("Doesn't match the resource sheet",['Shift','Name','Resource sheet says','Attendance says'],LN.mm,true);
    sec('Covering',['Shift','Name','Code','Note'],LN.cov);
    sec('Out, late and trainees',['Shift','Name','Code','Note'],LN.out);
    sec('Extras (available)',['Shift','Name','Note'],LN.ex);}
  const top=`${multi?'640':view.show} attendance · copied ${now} ${pd(view.date).toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'})}`;
  const src=RS&&RS.title?'Plan from '+RS.title:'';
  html=`<div style="${F}font-size:14px">${html||'<p>No one scheduled yet for this view.</p>'}<p style="${F}font-size:12px;color:#5F5B55;margin:14px 0 0">${esc([src,top].filter(Boolean).join(' · '))}${noRes?' · no resource sheet found for some start times':''}</p></div>`;
  text=top+'\n'+text+(src?'\n'+src:'');
  window.__mail={html,text};
  const bar=aeBar(opt.g)+(fNote?`<div class="mwarn" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span>Using the page filters (${esc(fNote)}).</span><button class="btn ghost" data-aeall="1" data-g="${esc(opt.g)}">Use everyone</button></div>`:'');
  const warn=[DUPN?`${DUPN} ${DUPN>1?'people are':'person is'} entered twice. They count once here. Fix it on Attendance (Entered twice).`:'',blank?`${blank} ${blank>1?'people still have':'person still has'} no code`:'',noRes?'No resource sheet plan for some start times, so they show no plan':''].filter(Boolean);
  closeDim();openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Check the email before copying"><h2>Check before you copy</h2><p class="sub" style="margin:0 0 10px">This is exactly what pastes into Outlook.</p>
  ${bar}${warn.length?`<div class="mwarn">${warn.map(w=>'<div>'+esc(w)+'</div>').join('')}</div>`:''}
  <div class="mprev">${html}</div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="doCopyMail">Copy for email</button></div></div></div>`);
  }finally{Object.assign(view,SV)}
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

