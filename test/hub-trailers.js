/* ===== Trailers: THD's "DRIVER CHECK IN" email (Jamie Del Moral / FDC 5824), forwarded as "640 THD | ... DRIVER CHECK IN M/D".
   The attachment is THD's running workbook (one tab per day). We read only that day's tab and keep, per route and turn:
   date, route ID, driver (matched through tonight's routes, by route ID), THD's label, trailer, spot, bird box, coffin, cancelled.
   Saved to the "Trailers" tab so anyone can answer "who had trailer X". ===== */
const TR={rows:null,busy:false,last:0,err:'',q:'',ver:0};
const RC={rows:[],ver:0}; // 'Route changes' tab: covers and trailer swaps entered by managers on Routing
const TR_COLS=11;
const RC_COLS=13; // A Date, B Route ID, C Route, D Turn, E Routed driver, F Driver who ran it, G Not in People, H THD trailer, I Trailer used, J Why, K Note, L By, M At // A Date, B Route ID, C Driver, D THD label, E Turn, F Trailer, G Spot, H Bird box, I Coffin, J Note, K Gmail id
async function trLoad(force){if(PREVIEW){TR.rows=TR.rows||[];return}if(TR.rows&&!force)return;
  try{const [v,c]=await batchGet(['Trailers!A2:K',"'Route changes'!A2:M"]);RC.rows=(c||[]).map((r,i)=>({row:i+2,date:String(r[0]||''),rid:String(r[1]||''),route:r[2]||'',turn:String(r[3]||'Both'),orig:r[4]||'',driver:r[5]||'',typed:/yes/i.test(r[6]||''),thd:String(r[7]||''),trailer:String(r[8]||''),why:r[9]||'',note:r[10]||'',by:r[11]||'',at:r[12]||''})).filter(x=>x.date&&x.rid);RC.ver++;TR.ver++;TR.rows=(v||[]).map((r,i)=>({row:i+2,date:String(r[0]||''),rid:String(r[1]||''),name:r[2]||'',label:r[3]||'',turn:+r[4]||1,trailer:String(r[5]||''),spot:String(r[6]||''),bird:String(r[7]||''),coffin:String(r[8]||''),note:r[9]||'',mid:String(r[10]||'')})).filter(x=>x.date)}
  catch(e){TR.rows=[];TR.err=e.message}}
/* who drove a route: by route ID in the routes the hub saved, then by the name THD typed */
function trWho(rid,label){for(const h of Object.values(R.hist||{}).concat(R.routes&&R.routes.length?[{routes:R.routes}]:[])){const r=(h.routes||[]).find(x=>String(x.id)===String(rid));if(r){const p=byKey(r.key)||byName(r.name);return p?p.name:r.name}}
  const n=String(label||'').split('_')[0].replace(/\s+/g,' ').trim();if(n&&/[a-z]/i.test(n)&&!/^FLAT|^RELAY/i.test(n)){const p=byName(n);if(p)return p.name}return ''}
const trNum=v=>{const s=String(v??'').trim();return /^\d+(\.0+)?$/.test(s)?String(parseInt(s,10)):s};
/* read one day's tab: left block starts at column A, right block at column U */
function trParse(rows,date,mid){const out=[],hi=rows.findIndex(r=>r.some(c=>String(c).trim()==='Route ID'));if(hi<0)return out;
  rows.slice(hi+1).forEach(r=>{[0,20].forEach(b=>{const rid=trNum(r[b+2]);if(!/^\d{6,}$/.test(rid))return;const label=String(r[b+1]??'').replace(/\s+/g,' ').trim();
    for(let t=0;t<4;t++){const c=b+3+t*4,tr=String(r[c]??'').trim();if(!tr)continue;const canc=/cancel/i.test(tr);
      out.push([date,rid,trWho(rid,label),label,t+1,canc?'':trNum(tr),String(r[c+1]??'').trim(),r[c+2]?'Yes':'',r[c+3]?'Yes':'',canc?'Cancelled':'',mid])}})});
  return out}
/* the workbook keeps a tab per day, and old years can have the same tab name: read every tab for that month/day and keep the newest (highest route IDs) */
/* 1/2/2027: a date with no year (subject "CHECK IN 01/01", a tab named "1/1") gets the latest year that puts it no more
   than 3 days after the email came in (old tabs stay in the past, tomorrow's stays tomorrow). The 1/1/2027 check-in arrived 12/31 and was filed under 1/1/2026, over last year's rows. */
function trYear(mo,d,ts,yr){const at=new Date(ts);
  /* 1/2/2027 QA: a year written in the subject is used as is; a date that doesn't exist (2/30) is refused, not rolled into March */
  const ok=dt=>dt.getMonth()===mo-1&&dt.getDate()===d?dt:null;
  if(yr){const y=+yr<100?2000+ +yr:+yr;return ok(new Date(y,mo-1,d))}
  if(mo<1||mo>12||d<1||d>31)return null;
  /* the day's own email (subject date): the year that puts the date closest to when the email came in (12/31 email for 1/1 → next year; 1/2 email for 12/28 → last year) */
  if(ts!=='tab'){const y=at.getFullYear();let best=null;for(const k of [y-1,y,y+1]){const dt=ok(new Date(k,mo-1,d));if(dt&&(!best||Math.abs(dt-at)<Math.abs(best-at)))best=dt}return best}
  return null}
/* a tab inside THD's workbook (past days): the latest year that puts it no more than 3 days after the email */
function trTabYear(mo,d,ts){const at=new Date(ts),y=at.getFullYear(),lim=at.getTime()+3*864e5;for(const k of [y+1,y,y-1]){const dt=new Date(k,mo-1,d);if(dt.getMonth()!==mo-1)return null;if(dt.getTime()<=lim)return dt}return new Date(y-1,mo-1,d)}
async function trRead(bytes,date,mid){await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes);const d=pd(date);let best=[],bestId=0;
  wb.worksheets.forEach(ws=>{const x=ws.name.match(/(\d{1,2})\s*\.\s*(\d{1,2})/);if(!/check\s*in/i.test(ws.name)||!x||+x[1]!==d.getMonth()+1||+x[2]!==d.getDate())return;
    const rows=[];ws.eachRow({includeEmpty:false},r=>{rows.push(r.values.slice(1).map(cv))});const out=trParse(rows,date,mid),mx=Math.max(0,...out.map(o=>+o[1]));if(mx>bestId){bestId=mx;best=out}});
  return best}
/* 1/2/2027 QA (ChatGPT test 166 review): the NEWEST email for a day wins. An older email (a late copy, or one already replaced)
   never goes back over a newer one; it used to swap back and forth on every check when THD sent a corrected email.
   The new rows are saved first and the day's old rows cleared after, so a failure part-way can't leave the day empty;
   if a day ever ends up with rows from two emails, the older email's rows are cleared on the next check. */
const TRSEEN=new Set();TR.ts=TR.ts||{};
async function trMeta(id){if(TR.ts[id])return TR.ts[id];
  try{const m=await (await mfetch(`${GM}/messages/${id}?format=metadata&metadataHeaders=Subject`)).json(),subj=((m.payload&&m.payload.headers)||[]).find(h=>/^subject$/i.test(h.name))?.value||'';
    const x={ts:+m.internalDate||0,subj};if(x.ts)TR.ts[id]=x;return x}catch(e){return {ts:0,subj:''}}}
function trDateOf(subj,ts){const dm=String(subj).match(/CHECK\s*IN\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i);if(!dm)return fd(new Date(ts));
  const dt=trYear(+dm[1],+dm[2],ts,dm[3]);if(!dt||Math.abs(dt-new Date(ts))>7*864e5)return '';return fd(dt)}   /* not a real date, or more than a week from the email: left for a person to look at */
async function trNewest(mids){let best=null,tie=false,unk=false;for(const mid of mids){const t=(await trMeta(mid)).ts||0;if(!t)unk=true;if(best&&t===best.ts)tie=true;if(!best||t>best.ts){best={mid,ts:t};tie=false}}return best?{...best,tie,unk}:null}
async function trClear(date,keep){const old=TR.rows.filter(x=>x.date===date&&x.mid!==keep);if(old.length)await write(old.map(x=>({range:`Trailers!A${x.row}:K${x.row}`,values:[Array(TR_COLS).fill('')]})),{log:false});return old.length}
/* 1/2/2027 QA (test 167 review): a newer email replaces the day only if it still has every route and turn the saved one had.
   One that is missing some is held, the saved day is kept, and Dave or Erik can choose to use it (a route THD really took off).
   THD's "Delivery" / "Delivery Expanded" emails are a different report (no check-in workbook) and are never read as a check-in.
   An email whose time can't be read, or two with the same time, are never guessed between: they are held too. */
TR.hold=TR.hold||{};   // date → {id, subj, missing:[...], why}
const trCover=rows=>new Set(rows.map(r=>String(r.rid??r[1])+'|'+String(r.turn??r[4])));
async function trPull(loud,force){if(PREVIEW||TR.busy||!mailOn())return;TR.busy=true;TR.last=Date.now();
  try{await trLoad(true);const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${encodeURIComponent('subject:"DRIVER CHECK IN" newer_than:30d')}&maxResults=40`);if(!r.ok)throw new Error('mail '+r.status);
    const ids=((await r.json()).messages||[]).map(m=>m.id);let added=0,odd=[];
    for(const id of ids.reverse()){if(TRSEEN.has(id)||TR.rows.some(x=>x.mid===id))continue;
      const meta=await trMeta(id);if(!meta.ts){odd.push('an email whose time could not be read');continue}if(/delivery/i.test(meta.subj)){TRSEEN.add(id);continue}
      const date=trDateOf(meta.subj,meta.ts);if(!date){odd.push(meta.subj);TRSEEN.add(id);continue}
      const ok=force&&force.id===id;   /* Dave or Erik chose to use this email */
      const saved=[...new Set(TR.rows.filter(x=>x.date===date&&x.mid).map(x=>x.mid))],nw=saved.length?await trNewest(saved):null;
      if(nw&&nw.unk&&!ok){TR.hold[date]={id,subj:meta.subj,why:"the saved email's time couldn't be read"};TRSEEN.add(id);continue}
      if(nw&&nw.ts===meta.ts&&nw.mid!==id&&!ok){TR.hold[date]={id,subj:meta.subj,why:'it has the same time as the saved one'};TRSEEN.add(id);continue}
      if(nw&&nw.ts>meta.ts&&!ok){TRSEEN.add(id);continue}   /* that day already has a newer email */
      /* only one open page works on a day at a time; every save checks the ticket is still this page's */
      const lock='trailer import '+date,tok=typeof hubClaim==='function'?await hubClaim(lock,30):'nodb';if(!tok)continue;
      try{const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json();
        const e=await gmAttach(m);const f=e&&e.files.find(x=>/\.xlsx$/i.test(x.name));if(!f){TRSEEN.add(id);continue}
        const rows=await trRead(f.bytes,date,id);if(!rows.length){TRSEEN.add(id);continue}
        await trLoad(true);if(TR.rows.some(x=>x.mid===id))continue;
        const cur=TR.rows.filter(x=>x.date===date&&x.mid),s2=[...new Set(cur.map(x=>x.mid))],n2=s2.length?await trNewest(s2):null;
        if(n2&&!ok&&(n2.unk||n2.ts>=meta.ts)){TRSEEN.add(id);continue}
        /* test 168 review: the new email must have every route/turn of ALL emails saved for the day (a leftover partial one can't lower the bar) */
        const had=trCover(cur),got=trCover(rows),miss=[...had].filter(k=>!got.has(k));
        if(miss.length&&!ok){TR.hold[date]={id,subj:meta.subj,missing:miss.map(k=>k.replace('|',' turn ')),why:'it is missing routes the saved one has'};TRSEEN.add(id);continue}
        if(typeof hubHeld==='function'&&!(await hubHeld(lock,tok)))continue;
        await appendRows('Trailers!A:K',rows,{log:false});await trLoad(true);
        /* the new rows are in: clear the older email's rows, only if they did all save and the lock is still ours */
        const saved2=trCover(TR.rows.filter(x=>x.date===date&&x.mid===id));if([...got].every(k=>saved2.has(k))&&(typeof hubHeld!=='function'||await hubHeld(lock,tok)))await trClear(date,id);
        delete TR.hold[date];added++}
      finally{if(typeof hubFree==='function')await hubFree(lock,tok)}}
    /* a day with rows from two emails (a clear that didn't finish): under that day's lock, read again, keep the newest email's rows.
       Times that can't be read or are the same are held for a person, never guessed. */
    const cut=Date.now()-25*864e5,byDay={};TR.rows.forEach(x=>{if(x.mid&&pdn(x.date)>=cut)(byDay[x.date]=byDay[x.date]||new Set()).add(x.mid)});
    for(const d of Object.keys(byDay)){if(byDay[d].size<2)continue;const lock='trailer import '+d,tok=typeof hubClaim==='function'?await hubClaim(lock,30):'nodb';if(!tok)continue;
      try{await trLoad(true);const set=[...new Set(TR.rows.filter(x=>x.date===d&&x.mid).map(x=>x.mid))];if(set.length<2)continue;const nw=await trNewest(set);
        if(!nw||nw.unk||nw.tie){TR.hold[d]={id:'',subj:'',why:'two check-in emails are saved for this day and which is newer can\'t be told'};continue}
        /* test 168 review: the newest must have every route/turn the older emails have (same count isn't enough) */
        const keep=trCover(TR.rows.filter(x=>x.date===d&&x.mid===nw.mid)),old=trCover(TR.rows.filter(x=>x.date===d&&x.mid!==nw.mid)),miss=[...old].filter(k=>!keep.has(k));
        if(miss.length&&!(force&&force.recover===d)){TR.hold[d]={id:nw.mid,recover:true,subj:'',missing:miss.map(k=>k.replace('|',' turn ')),why:'two check-in emails are saved for this day and the newest is missing routes the older one has'};continue}
        if(await hubHeld(lock,tok)&&(await trClear(d,nw.mid))){added++;delete TR.hold[d]}}
      finally{if(typeof hubFree==='function')await hubFree(lock,tok)}}
    if(odd.length)TR.err='Check-in email with a date that looks wrong, not read: '+odd.slice(0,2).join('; ');
    if(added){await trLoad(true);if(loud)toast('Trailer check-in read');render()}else if(loud)toast('No new check-in emails')}
  catch(e){TR.err=e.message;if(loud)toast('Check-in: '+e.message)}TR.busy=false}
/* Dave or Erik: use a held email anyway */
async function trUseHeld(date){const h=TR.hold[date];if(!h||!h.id||!isAdmin())return;if(h.recover){await trPull(true,{recover:date});render();return}TRSEEN.delete(h.id);await trPull(true,{id:h.id});render()}
function trHoldNote(){const H=Object.entries(TR.hold||{}),er=TR.err&&/looks wrong/.test(TR.err)?`<div class="note warn" style="margin:6px 0">${esc(TR.err)}</div>`:'';if(!H.length)return er;
  return H.map(([d,h])=>`<div class="note warn" style="margin:6px 0">Check-in for <b>${esc(d)}</b>: a newer email was not used because ${esc(h.why)}${h.missing&&h.missing.length?` (${esc(h.missing.slice(0,6).join(', '))}${h.missing.length>6?'…':''})`:''}. The saved one is kept.${h.id&&isAdmin()?` <button class="btn ghost sm" data-trhold="${esc(d)}">Use the newer one anyway</button>`:''}</div>`).join('')+er}
document.addEventListener('click',e=>{const b=e.target.closest('[data-trhold]');if(!b)return;e.stopPropagation();trUseHeld(b.dataset.trhold)},true);
/* ---- views ---- */
/* rows saved before that day's routes were in the hub have no driver: try again now */
const trName=x=>x.name||(x._n!==undefined?x._n:(x._n=trWho(x.rid,x.label)));
/* the last change entered for that route, day and turn wins */
function rcIdx(){if(RC.ix&&RC.ixv===RC.ver&&RC.ixn===RC.rows.length&&RC.ixr===RC.rows)return RC.ix;const m=new Map();RC.rows.forEach(c=>{const k=c.date+'|'+c.rid;(m.get(k)||m.set(k,[]).get(k)).push(c)});RC.ix=m;RC.ixv=RC.ver;RC.ixn=RC.rows.length;RC.ixr=RC.rows;return m}
function rcFor(date,rid,turn){let hit=null;(rcIdx().get(date+'|'+rid)||[]).forEach(c=>{if(c.turn==='Both'||+c.turn===+turn)hit=c});return hit}
/* THD's rows plus a change entered on a route THD's sheet doesn't have yet, each with the driver and trailer after changes */
function trKey(){return TR.ver+'|'+(TR.rows?TR.rows.length:0)+'|'+RC.ver+'|'+RC.rows.length+'|'+Object.keys(R.hist||{}).length+'|'+(R.routes?R.routes.length:0)}
function trAll(){const k=trKey();if(TR.allC&&TR.allK===k&&TR.allR===TR.rows&&TR.allRC===RC.rows)return TR.allC;const out=trAll0();const ix=new Map();out.forEach(x=>{const kk=x.date+'|'+x.rid;(ix.get(kk)||ix.set(kk,[]).get(kk)).push(x)});TR.allC=out;TR.allK=k;TR.allR=TR.rows;TR.allRC=RC.rows;TR.allIx=ix;return out}
function trAt(date,rid){trAll();return TR.allIx.get(date+'|'+String(rid))||[]}
function trAll0(){const out=(TR.rows||[]).map(x=>{const c=rcFor(x.date,x.rid,x.turn),thdName=trName(x);
    return {...x,thdName,thdTrailer:x.trailer,name:c&&c.driver||thdName,trailer:c&&c.trailer||x.trailer,chg:c,cover:!!(c&&c.driver&&c.driver!==(c.orig||thdName)),swap:!!(c&&c.trailer&&x.trailer&&c.trailer!==x.trailer)}});
  const have=new Set((TR.rows||[]).map(x=>x.date+'|'+x.rid));
  RC.rows.forEach(c=>{const k=c.date+'|'+c.rid;if(have.has(k)||!c.trailer)return;const turn=c.turn==='Both'?1:+c.turn;
    if(out.some(o=>o.virt&&o.date===c.date&&o.rid===c.rid&&o.turn===turn)){const o=out.find(o=>o.virt&&o.date===c.date&&o.rid===c.rid&&o.turn===turn);Object.assign(o,{name:c.driver,trailer:c.trailer,chg:c});return}
    out.push({virt:true,date:c.date,rid:c.rid,label:c.route,turn,thdName:c.orig,thdTrailer:c.thd,name:c.driver||c.orig,trailer:c.trailer,spot:'',bird:'',coffin:'',note:'',chg:c,cover:!!(c.driver&&c.driver!==c.orig),swap:!!(c.thd&&c.trailer!==c.thd)})});
  return out}
function trFor(name,days){if(!TR.rows)return [];const cut=new Date();cut.setDate(cut.getDate()-(days||99999));return trAll().filter(x=>x.name===name&&pd(x.date)>=cut&&x.trailer).sort((a,b)=>pd(b.date)-pd(a.date)||a.turn-b.turn)}
const rcTag=x=>(x.swap?` <span class="tag warn" title="THD's sheet had ${esc(x.thdTrailer)}">Swapped from ${esc(x.thdTrailer)}${x.chg.why?' · '+esc(x.chg.why):''}</span>`:'')+(x.cover?` <span class="tag warn">Covered for ${esc(x.thdName||x.chg.orig)}</span>`:'');
function lkTabs(name){const n=TR.rows?trFor(name).length:'',m=CI.rows?CI.rows.filter(x=>x.name===name&&(x.moffett||x.tractor||x.box)).length:'',v=view.lkt||'';
  const b=(k,l,c)=>`<button role="tab" class="${v===k?'on':''}" aria-selected="${v===k}" data-lkt="${k}">${l}${c?` <span class="fct">${c}</span>`:''}</button>`;
  return `<div class="subtabs" role="tablist" style="margin:4px 0 12px">${b('','Details','')}${b('sc','Scorecard',(()=>{try{return typeof dscTab==='function'?dscTab(name):''}catch(e){return ''}})())}${b('trl','Trailers',n)}${b('mof','Moffetts &amp; tractors',m)}${b('hist','History','')}</div>`}
function trCard(name){if(!TR.rows){trLoad().then(()=>{if(view.tab==='lookup')render()});return '<div class="empty">Loading trailers…</div>'}
  const rng=TR.rng||30,L=trFor(name,rng==='all'?0:rng),tot=trFor(name).length;
  return `<section class="card blk"><h3>Trailers</h3><p class="sub" style="margin:0 0 8px">From THD's morning check-in sheet. Changes made later in the system (rescues, turn 2s, trailer swaps) may not show here.</p>
  <div class="bar"><div class="seg" role="group" aria-label="Range">${[[30,'Last 30 days'],[90,'Last 90 days'],['all','All']].map(([k,t])=>`<button class="btn ${rng===k?'dark':'ghost'} sm" data-trr="${k}">${t}</button>`).join(' ')}</div><span class="sub" style="margin:0">${L.length} of ${tot}</span></div>
  ${L.length?`<div class="scroll" style="max-height:520px"><table class="t sticky"><thead><tr><th>Date</th><th>Route</th><th>Turn</th><th>Trailer</th><th>Spot</th><th>Bird box</th><th>Coffin</th></tr></thead><tbody>
  ${L.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.label||x.rid)}</td><td>${x.turn}</td><td><b>${esc(x.trailer)}</b>${rcTag(x)}</td><td>${esc(x.spot)}</td><td>${esc(x.bird)}</td><td>${esc(x.coffin)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="sub" style="margin:0">None on THD\'s check-in sheet for this range.</p>'}</section>`}
function trRoutesCard(){if(!TR.rows){trLoad().then(()=>{if(view.tab==='routes')render()});return ''}
  if(mailOn()&&!PREVIEW&&!TR.busy&&Date.now()-TR.last>15*60000)setTimeout(()=>trPull(false),0);
  const q=TR.q.trim(),hits=q?trAll().filter(x=>x.trailer&&x.trailer.includes(q)).sort((a,b)=>pdn(b.date)-pdn(a.date)).slice(0,40):[];
  const d=rDate(),day=trAll().filter(x=>x.date===d),nd=TR.rows.length?TR.rows.map(x=>x.date).sort((a,b)=>pd(b)-pd(a))[0]:'';
  return `<section class="card blk"><h3>Trailers (THD check-in)</h3><p class="sub" style="margin:0 0 8px">From THD's morning check-in sheet. Changes made later in the system (rescues, turn 2s, trailer swaps) may not show here.</p>${trHoldNote()}
  <div class="bar"><input class="in" id="trQ" placeholder="Who had trailer… (type a number)" value="${esc(TR.q)}" style="max-width:260px"><span class="sub" style="margin:0">${TR.rows.length?`Latest check-in sheet: ${esc(nd)}`:'No check-in sheets read yet.'}</span><span class="spacer" style="flex:1"></span>${mailOn()?`<button class="btn ghost sm" data-tr="pull">${TR.busy?'Checking…':'Check now'}</button>`:''}${mailOn()&&isAdmin()?(TR.bf?`<span class="sub" style="margin:0">${esc(TR.bf)}</span>`:`<button class="btn ghost sm" data-tr="bf" title="Only Dave and Erik see this">Fill in past days</button>`):''}</div>
  ${q?(hits.length?`<table class="t"><thead><tr><th>Date</th><th>Driver</th><th>Route</th><th>Turn</th><th>Trailer</th></tr></thead><tbody>${hits.map(x=>`<tr><td>${esc(x.date)}</td><td>${x.name?`<button class="lnk" data-look="${esc(x.name)}"><b>${esc(x.name)}</b></button>`:'<span class="sub" style="margin:0">not matched</span>'}</td><td>${esc(x.label||x.rid)}</td><td>${x.turn}</td><td><b>${esc(x.trailer)}</b>${rcTag(x)}</td></tr>`).join('')}</tbody></table>`:'<p class="sub" style="margin:0">No matches.</p>')
   :day.length?`<details><summary>${esc(d)}: ${day.filter(x=>x.trailer).length} trailers on ${new Set(day.map(x=>x.rid)).size} routes${day.some(x=>x.note)?` · ${day.filter(x=>x.note).length} cancelled`:''}</summary><table class="t"><thead><tr><th>Driver</th><th>Route</th><th>Turn</th><th>Trailer</th><th>Bird box</th><th>Coffin</th><th></th></tr></thead><tbody>
   ${day.sort((a,b)=>String(a.name||a.label).localeCompare(String(b.name||b.label))||a.turn-b.turn).map(x=>`<tr><td>${esc(x.name||'—')}</td><td>${esc(x.label)}</td><td>${x.turn}</td><td><b>${esc(x.trailer)}</b>${rcTag(x)}</td><td>${esc(x.bird)}</td><td>${esc(x.coffin)}</td><td>${x.note?`<span class="tag warn">${esc(x.note)}</span>`:''}</td></tr>`).join('')}</tbody></table></details>`:''}</section>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tr]');if(!b||b.dataset.tr==='bf')return;e.stopPropagation();if(b.dataset.tr==='pull'){trPull(true).then(render);render()}},true);
document.addEventListener('input',e=>{if(e.target.id!=='trQ')return;TR.q=e.target.value;clearTimeout(TR.t);TR.t=setTimeout(()=>{const pos=e.target.selectionStart;render();const i=document.getElementById('trQ');if(i){i.focus();i.setSelectionRange(pos,pos)}},250)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-lkt],[data-trr]');if(!b)return;e.stopPropagation();
  if(b.dataset.trr!==undefined){const v=b.dataset.trr;TR.rng=v==='all'?'all':+v}else view.lkt=b.dataset.lkt;render()},true);
/* ---- one-time fill of past days: THD's workbook keeps a tab per day going back months (and last year's tabs too).
   Route IDs climb about 8,300 a day, so a tab is kept only if its route IDs fit that day of this year. Days already saved are skipped. ---- */
async function trBackfill(){if(PREVIEW||TR.busy||!mailOn())return;TR.busy=true;TR.bf='Reading THD\'s workbook…';render();
  try{await trLoad(true);const r=await mfetch(`${GM}/messages?includeSpamTrash=true&q=${encodeURIComponent('subject:"DRIVER CHECK IN" newer_than:30d')}&maxResults=5`);if(!r.ok)throw new Error('mail '+r.status);
    const id=(((await r.json()).messages)||[])[0]?.id;if(!id)throw new Error('no check-in email in the last 30 days');
    const m=await (await mfetch(`${GM}/messages/${id}?format=full`)).json(),e=await gmAttach(m),f=e&&e.files.find(x=>/\.xlsx$/i.test(x.name));if(!f)throw new Error('no workbook attached');
    await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(f.bytes);
    const tabs=[];wb.worksheets.forEach(ws=>{const x=ws.name.match(/(\d{1,2})\s*\.\s*(\d{1,2})/);if(!/check\s*in/i.test(ws.name)||!x)return;
      const rows=[];ws.eachRow({includeEmpty:false},rr=>{rows.push(rr.values.slice(1).map(cv))});const out=trParse(rows,'',id);if(!out.length)return;
      const ids=out.map(o=>+o[1]).sort((a,b)=>a-b);tabs.push({mo:+x[1],d:+x[2],med:ids[ids.length>>1],out})});
    const today=new Date(+m.internalDate||Date.now());today.setHours(0,0,0,0);
    const ref=tabs.filter(t=>t.mo===today.getMonth()+1&&t.d===today.getDate()).sort((a,b)=>b.med-a.med)[0]||tabs.sort((a,b)=>b.med-a.med)[0];
    const best={};tabs.forEach(t=>{let dt=trTabYear(t.mo,t.d,+m.internalDate||Date.now());if(!dt)return;dt.setHours(0,0,0,0);
      const back=(today-dt)/864e5,exp=ref.med-back*8300;if(Math.abs(t.med-exp)>Math.max(150000,back*8300*0.35))return;
      const k=fd(dt);if(!best[k]||t.med>best[k].med)best[k]={...t,date:k}});
    const have=new Set(TR.rows.map(x=>x.date)),days=Object.values(best).filter(t=>!have.has(t.date)).sort((a,b)=>pdn(a.date)-pdn(b.date));
    let rows=[];days.forEach(t=>t.out.forEach(o=>{o[0]=t.date;o[2]=trWho(o[1],o[3]);rows.push(o)}));
    for(let i=0;i<rows.length;i+=1500){TR.bf=`Saving ${Math.min(i+1500,rows.length)} of ${rows.length} rows…`;render();await appendRows('Trailers!A:K',rows.slice(i,i+1500),{log:false})}
    await trLoad(true);TR.bf='';toast(days.length?`Filled in ${days.length} past days`:'Past days were already filled in')}
  catch(e){TR.bf='';toast('Fill in past days: '+e.message)}TR.busy=false;render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tr="bf"]');if(!b)return;e.stopPropagation();trBackfill()},true);
/* trailer(s) and changes for one route on one day, shown on the Routing list */
function trOn(date,rid){if(!TR.rows||!rid)return '';const L=trAt(date,rid).slice().sort((a,b)=>a.turn-b.turn);
  const lone=!L.length?rcFor(date,rid,1):null;
  const tip=c=>c?` rtip" tabindex="0" data-tip="${esc([c.why,c.by+' '+c.at,c.note?'"'+c.note+'"':''].filter(Boolean).join('\n'))}`:'';
  if(!L.length)return lone&&(lone.driver!==lone.orig||lone.note)?` <span class="tag warn${tip(lone)}">${lone.driver!==lone.orig?'Covered by '+esc(lone.driver):'Note'}</span>`:'';
  const two=L.length>1,last=L.map(x=>x.chg).filter(Boolean).pop();
  return L.map(x=>x.note?' <span class="tag warn">Cancelled</span>':x.swap?` <span class="tag warn" title="THD's sheet had ${esc(x.thdTrailer)}">${two?'T'+x.turn+' ':''}Swapped ${esc(x.thdTrailer)} → ${esc(x.trailer)}</span>`:` <span class="tag" title="From THD's check-in sheet">${two?'T'+x.turn+' ':''}Trailer ${esc(x.trailer)}</span>`).join('')
    +[...new Set(L.filter(x=>x.cover).map(x=>(two&&x.chg.turn!=='Both'?'T'+x.turn+' ':'')+'Covered by '+x.name))].map(t=>` <span class="tag warn${tip(last)}">${esc(t)}</span>`).join('')
    +(last&&!L.some(x=>x.cover)?` <span class="tag${tip(last)}">Changed</span>`:'')}
/* ---- Change box (any manager): who ran the route, and the trailer actually used ---- */
const RC_OUT=codesOf('out');
const RC_WHY=['Flat tire','Lights','Brakes','Air leak','PM due','Damage','Other'];
function rcCovered(date,rid){const L=trAt(date,rid).filter(x=>!x.note);if(L.length)return L.every(x=>x.cover);const c=rcFor(date,rid,1);return !!(c&&c.driver&&c.driver!==c.orig)}
/* Routing "Check" column: called out and nobody entered as covering */
/* who is on what tonight, after covers: name -> [{rid,label,turn,cover}] for R.date */
function rcLoadMap(){const mk=trKey()+'|'+R.date+'|'+(S.att?S.att.length:0);if(RC.lm&&RC.lmk===mk&&RC.lmt===RT_GEN&&RC.lmr===RC.rows)return RC.lm;const M=rcLoadMap0();RC.lm=M;RC.lmk=mk;RC.lmt=RT_GEN;RC.lmr=RC.rows;return M}
function rcLoadMap0(){const date=R.date,M={};if(!R.routes||!R.routes.length)return M;let ck;try{ck=routeCheck()}catch(e){return M}
  ck.drivers.forEach(x=>x.routes.forEach(r=>{if(!r.id)return;const rid=String(r.id),L=trAt(date,rid).filter(y=>!y.note),tn=+((String(r.truck||'').match(/T(\d)\s*$/i)||[])[1]||1),turns=L.length?[...new Set(L.map(y=>y.turn))]:[tn];
    turns.forEach(t=>{const c=rcFor(date,rid,t),who=c&&c.driver||x.name;(M[who]=M[who]||[]).push({rid,label:shortRoute(r.truck)||rid,turn:t,cover:who!==x.name})})}));
  return M}
/* double routed: a cover puts someone on two routes in the same turn. Doubles dispatch made itself (relay T1/T2) aren't flagged */
function rcDouble(name,M){M=M||rcLoadMap();const L=M[name]||[];if(!L.some(x=>x.cover))return null;
  const bad=L.filter(a=>L.some(b=>b!==a&&b.rid!==a.rid&&b.turn===a.turn&&(a.cover||b.cover)));if(!bad.length)return null;return [...new Set(bad.map(x=>x.label))]}
function rcDoubleTag(name,M){const d=rcDouble(name,M);return d?` <span class="tag bad" title="Use Change on one of these routes to fix who ran it">Double routed: ${esc(d.join(' + '))}</span>`:''}
/* Routing "Check" column: called out and nobody entered as covering; or double routed by a cover */
function ciTag(x){if(!CI.rows){if(!CI.ld&&!PREVIEW){CI.ld=1;ciLoad().then(()=>{if(view.tab==='routes')render()})}return ''}if(!CI_GROUPS.includes((person(x.name)||{}).group))return '';const k=R.date+'|'+CI.rows.length+'|'+RT_GEN;if(CI.mk!==k){CI.mk=k;CI.miss=new Set(ciMissing(R.date).map(y=>y.name))}return CI.miss.has(x.name)?' <span class="tag bad" title="Routed but nobody checked this driver in">No check-in</span>':''}
function rcCheck(x){let h=rcDoubleTag(x.name)+ciTag(x);if(!RC_OUT.includes(x.att))return h;const ids=x.routes.map(r=>r.id).filter(Boolean);if(!ids.length)return h;
  return h+(ids.every(id=>rcCovered(R.date,id))?' <span class="tag ok">Covered</span>':' <span class="tag bad">Called out, no cover entered</span>')}
/* Not routed list: someone with no route of their own who is covering one */
function rcNotRoutedTag(name){const L=(rcLoadMap()[name]||[]).filter(x=>x.cover);return L.length?` <span class="tag ok">Covering ${esc([...new Set(L.map(x=>x.label))].join(' + '))}</span>`+rcDoubleTag(name):''}
function rcPeople(q){const ck=routeCheck(),nr=ck.notRouted,taken=new Set(nr.map(x=>x.p.name));q=String(q||'').toLowerCase().trim();
  const okq=n=>!q||n.toLowerCase().includes(q),out=x=>x.att&&!WORKC.includes(x.att);
  const avail=nr.filter(x=>!out(x)&&!(pd(R.date)&&(offByRule(x.p,pd(R.date))||offByPerson(x.p,pd(R.date))))&&okq(x.p.name)).sort((a,b)=>(/Floater/i.test(b.p.position))-(/Floater/i.test(a.p.position))||a.p.name.localeCompare(b.p.name));
  const rest=nr.filter(x=>!avail.includes(x)&&okq(x.p.name));
  const all=S.people.filter(p=>p.status==='Active'&&!taken.has(p.name)&&okq(p.name)).sort((a,b)=>a.name.localeCompare(b.name));
  return {avail,rest,all}}
function rcOnNote(name){const L=((RC.map||{})[name]||[]).filter(x=>!RC.f||x.rid!==RC.f.rid);return L.length?' · already on '+[...new Set(L.map(x=>x.label))].join(' + '):''}
function rcList(){const box=document.getElementById('rcList'),inp=document.getElementById('rcD');if(!box||!inp)return;const q=inp.value,{avail,rest,all}=rcPeople(q);
  const opt=(n,m)=>`<button type="button" class="rcopt" data-rcpick="${esc(n)}"><b>${esc(n)}</b> <span class="sub" style="margin:0">${esc(m)}</span></button>`;
  const exact=S.people.some(p=>p.name.toLowerCase()===q.trim().toLowerCase());
  box.innerHTML=(avail.length?`<div class="rcg">Available now</div>${avail.slice(0,12).map(x=>opt(x.p.name,`· ${x.p.position} · not routed${x.att?' · '+x.att:''}${rcOnNote(x.p.name)}`)).join('')}`:'')
    +(rest.length?`<div class="rcg">Not routed today</div>${rest.slice(0,12).map(x=>opt(x.p.name,`· ${x.p.position}${x.att?' · '+x.att:' · day off'}`)).join('')}`:'')
    +(RC.all||q?`<div class="rcg">Everyone else</div>${all.slice(0,RC.all?200:8).map(p=>opt(p.name,'· '+[p.group,p.position].join(' · ')+rcOnNote(p.name))).join('')}`:`<button type="button" class="rcopt sub" data-rcall="1">Show all drivers…</button>`)
    +(q.trim()&&!exact?`<button type="button" class="rcopt rctyped" data-rcpick="${esc(q.trim())}">Use typed name: <b>${esc(q.trim())}</b> <span class="sub" style="margin:0">(not in People)</span></button>`:'');
  const pw=document.getElementById('rcDbl'),on=q.trim()&&q.trim()!==RC.f.orig?rcOnNote((person(q.trim())||{}).name||q.trim()):'';if(pw)pw.textContent=on?`${q.trim()} is${on.replace(' · already',' already')}. Saving will flag a double route unless this is a turn 2 they can run after their own.`:'';
  const p=person(q.trim()),cb=document.getElementById('rcAttW');if(cb)cb.style.display=p&&p.name!==RC.f.orig?'':'none'}
function rcForm(rid){if(!TR.rows){trLoad().then(()=>rcForm(rid));return}
  const r=R.routes.find(x=>String(x.id)===String(rid));if(!r)return toast('Route not found');const ck=routeCheck(),drv=ck.drivers.find(x=>x.routes.includes(r));
  const orig=drv?drv.name:r.name,date=R.date,L=trAt(date,rid).slice().sort((a,b)=>a.turn-b.turn),two=L.length>1;
  const cur=rcFor(date,rid,1),label=shortRoute(r.truck)||rid;
  RC.f={rid:String(rid),date,orig,label:r.truck||label,two,L};RC.all=false;RC.map=rcLoadMap();
  const thdTxt=L.length?L.map(x=>(two?'T'+x.turn+' ':'')+(x.note?'cancelled':'Trailer '+x.thdTrailer)).join(', '):'no check-in sheet yet';
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal" data-stop role="dialog" aria-label="Change route" style="max-width:460px;border-top:4px solid var(--gold)">
  <h2>Change ${esc(label)} for ${esc(date)}</h2><p class="sub" style="margin:0 0 10px">Routed: ${esc(orig)} · THD's sheet: ${esc(thdTxt)}</p>${cur&&(cur.driver!==orig||cur.note)?`<p class="sub" style="margin:-4px 0 10px;color:var(--ink)"><b>Already changed:</b> ${cur.driver!==orig?esc(cur.driver)+' ran it':esc(orig)+' ran it'}${cur.note?' · "'+esc(cur.note)+'"':''}${cur.by?' · '+esc(cur.by)+(cur.at?' '+esc(cur.at):''):''}. ${cur.driver!==orig?`To put ${esc(orig)} back, type ${esc(orig)} and save.`:''}</p>`:''}
  <div class="form" style="grid-template-columns:1fr">
  <label>Driver who ran it<input class="in" id="rcD" autocomplete="off" value="${esc(cur&&cur.driver&&cur.driver!==orig?cur.driver:'')}" placeholder="Leave blank if ${esc(orig)} ran it"><span style="font-weight:400;font-size:12px;color:var(--mute)">Pick from the list or type any name.</span></label>
  <div id="rcList" class="rclist"></div><div id="rcDbl" class="sub" style="margin:0;color:var(--red);font-weight:600"></div>
  ${two?`<label>Turn<select class="in" id="rcT"><option>Both</option><option value="1">Turn 1</option><option value="2">Turn 2</option></select></label>`:''}
  <label>Trailer actually used<input class="in" id="rcTr" inputmode="numeric" value="${esc(two?'':(L[0]&&L[0].trailer)||'')}" ${two?'placeholder="Pick turn 1 or 2 to change a trailer" disabled':'placeholder="Trailer number"'}></label>
  <label>Why the trailer changed (only if it did)<select class="in" id="rcW"><option value="">—</option>${RC_WHY.map(w=>`<option>${w}</option>`).join('')}</select></label>
  <label>Note<input class="in" id="rcN" placeholder="Called out at 3:50 AM"></label>
  <label class="cb" id="rcAttW" style="display:none"><input type="checkbox" id="rcAtt" checked> Mark as Routed on Attendance for ${esc(date)}</label>
  </div><div class="err" id="rcErr"></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-rcsave="1">Save change</button></div></div></div>`);
  rcList()}
/* 12/23 review: route changes and attendance notes stay in step. Adds or takes out a note line on a driver's attendance for that day
   (skipped on a closed day: that needs an approval and the route change itself is what counts). */
async function rcAttNote(name,date,add,drop){const a=S.att.find(x=>x.name===name&&x.date===date);if(!a||(typeof attLocked==='function'&&attLocked(date)))return;
  let n=String(a.note||'');if(drop)n=n.split(' · ').filter(x=>x.trim()&&!x.includes(drop)).join(' · ');if(add&&!n.includes(add))n=[n.trim(),add].filter(Boolean).join(' · ');
  if(n===String(a.note||''))return;a.note=n;try{if(!PREVIEW)await write([{range:`${attSheet(a)}!I${a.row}`,values:[[n]]}])}catch(e){toast(`${a.name}'s attendance note not saved: `+e.message)}}
/* a cover saved from Home writes the same Route changes row the Routing form does */
/* routeCheck for any day with a route file loaded, not just the one on screen (test 159) */
function rcCheckOn(date){if(typeof R==='undefined')return null;if(R.date===date&&R.routes&&R.routes.length)return routeCheck();
  const h=R.hist&&R.hist[date];if(!h||!h.routes||!h.routes.length)return null;const keep={routes:R.routes,date:R.date,files:R.files,at:R.at,by:R.by};
  try{R.routes=h.routes;R.date=h.date||date;R.files=h.files||[];R.at=h.at||0;R.by=h.by||'';return routeCheck()}finally{Object.assign(R,keep)}}
async function rcAddCover(date,orig,driver,note,from){let ck;try{ck=rcCheckOn(date)}catch(e){return -1}if(!ck)return -1;   /* -1: no route file / not on it; -2: someone else in Routing (test 161) */
  const d=ck.drivers.find(x=>x.name===orig);if(!d){const g=(person(orig)||{}).group;return g&&ck.drivers.some(x=>x.p&&x.p.group===g)?-1:0}   /* a group the file doesn't carry: nothing to update */const at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}),by=String(me||'').split('@')[0]||'preview',p=person(driver);let n=0;const left=[];
  for(const r of d.routes){if(!r.id)continue;const rid=String(r.id),label=r.truck||shortRoute(r.truck)||rid;let L=[];try{L=trAt(date,rid)}catch(e){}
    const c1=rcFor(date,rid,1),c2=rcFor(date,rid,2),split=L.some(x=>+x.turn===2)||(rcIdx().get(date+'|'+rid)||[]).some(c=>c.turn!=='Both');   /* a per-turn record in Routing is enough (test 159) */
    for(const t of split?[1,2]:['Both']){const c=t==='Both'?c1:rcFor(date,rid,t),cur=c&&c.driver||orig;if(cur===driver)continue;
      if(cur!==orig&&!(Array.isArray(from)?from.includes(cur):cur===from)){left.push(label+': '+cur);continue}   /* someone else put there in Routing: leave it (test 157) */
      const row=[date,rid,label,String(t),orig,driver,p?'':'Yes',c&&c.thd||'',c&&c.trailer||'',c&&c.why||'',note||'From Home',by,at];   /* keeps the trailer change (test 157) */
      if(!PREVIEW)await appendRows("'Route changes'!A:M",[row]);
      RC.rows.push({row:0,date,rid,route:label,turn:row[3],orig,driver,typed:!p,thd:row[7],trailer:row[8],why:row[9],note:row[10],by,at});n++}}
  if(n)RC.ver++;if(left.length){toast('Routing has someone else on '+left.join(', ')+'. Left as is; check the load board.');return -2}return n}
async function rcSave(){const f=RC.f,err=document.getElementById('rcErr');if(!f)return;const v=id=>(document.getElementById(id)||{}).value||'';
  const driver=v('rcD').trim()||f.orig,turn=f.two?(v('rcT')||'Both'):'Both',tsel=turn==='Both'?f.L[0]:f.L.find(x=>x.turn===+turn),thd=tsel?tsel.thdTrailer:'';
  let trailer=trNum(v('rcTr').trim());if(f.two&&turn==='Both')trailer='';
    const p=person(driver)||byName(driver),name=p?p.name:driver,why=v('rcW');
  if(trailer&&thd&&trailer!==thd&&!why)return err.textContent='Pick why the trailer changed.';
  const now0=rcFor(f.date,f.rid,turn==='Both'?1:+turn),curD=now0&&now0.driver||f.orig,note=v('rcN').trim();
  if(name===curD&&(!trailer||trailer===(tsel&&tsel.trailer))&&(!note||note===(now0&&now0.note||''))&&!(trailer&&why))
    return err.textContent=name===f.orig?`${f.orig} is already the routed driver. Type the name of who ran it, or add a note.`:`${name} is already on this route. Type a different name, or add a note.`;
  const at=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}),by=String(me||'').split('@')[0]||'preview';
  const row=[f.date,f.rid,f.label,turn,f.orig,name,p?'':'Yes',thd,trailer||'',trailer&&trailer!==thd?why:'',v('rcN'),by,at];
  try{if(!PREVIEW)await appendRows("'Route changes'!A:M",[row]);RC.ver++;RC.rows.push({row:0,date:f.date,rid:f.rid,route:f.label,turn,orig:f.orig,driver:name,typed:!p,thd,trailer:row[8],why:row[9],note:row[10],by,at});
    /* notes on both drivers' attendance; undoing a cover takes the old cover note back out */
    const prev=now0&&now0.driver&&now0.driver!==f.orig?now0.driver:'',lb=shortRoute(f.label)||f.label;
    if(prev&&prev!==name){await rcAttNote(prev,f.date,'',`Covered ${f.label} for ${f.orig}`);await rcAttNote(f.orig,f.date,'',`${lb} run by ${prev}`)}
    if(name!==f.orig)await rcAttNote(f.orig,f.date,`${lb} run by ${name}`,'');
    const mark=document.getElementById('rcAtt');
    if(p&&p.name!==f.orig&&mark&&mark.checked){const a=S.att.find(x=>x.name===p.name&&x.date===f.date),to={code:'Routed',min:'',exc:false,doc:false,note:`Covered ${f.label} for ${f.orig}`};
      if(!(a&&a.code==='Routed')){if(attLocked(f.date))await askAppr('att',f.date+'|'+p.name,{code:a?a.code:''},to);else await applyAtt(p.name,f.date,to,me)}}
    closeDim();toast('Change saved');render()}
  catch(e){err.textContent='Not saved: '+e.message}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rc],[data-rcpick],[data-rcall],[data-rcsave]');if(!b)return;e.stopPropagation();
  if(b.dataset.rc){rcForm(b.dataset.rc);return}
  if(b.dataset.rcall){RC.all=true;rcList();return}
  if(b.dataset.rcsave){rcSave();return}
  const i=document.getElementById('rcD');if(i){i.value=b.dataset.rcpick;rcList()}},true);
document.addEventListener('input',e=>{if(e.target.id==='rcD')rcList()});
document.addEventListener('change',e=>{if(e.target.id!=='rcT')return;const f=RC.f,t=e.target.value,i=document.getElementById('rcTr');if(!i)return;
  if(t==='Both'){i.value='';i.disabled=true;i.placeholder='Pick turn 1 or 2 to change a trailer'}else{const x=f.L.find(y=>y.turn===+t);i.disabled=false;i.placeholder='Trailer number';i.value=x?x.trailer:''}});
/* to-do popup (Dave and Erik): trailers swapped off in the last 7 days; red when the same trailer came off twice */
function rcSwaps(){const cut=new Date();cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-7);
  const L=RC.rows.filter(c=>c.thd&&c.trailer&&c.trailer!==c.thd&&pd(c.date)>=cut).sort((a,b)=>pdn(b.date)-pdn(a.date)),n={};L.forEach(c=>n[c.thd]=(n[c.thd]||0)+1);return {L,n}}
