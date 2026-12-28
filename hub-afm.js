/* ===== Applicants from the nightly AFM report (Dave, 12/21/2026) =====
   The Apps Script (tools/afm-src.js) keeps the 640 rows on the "Applicants" tab: name, position, group, recruiter, the four checks,
   which step is pending, since when, and a short "what's holding it up". Nothing else.
   - Incoming page: Applicants card above the hiring stages.
   - Contingency: a hire on People whose drug test is still pending (People's contingency field, or the AFM report) is train only.
     Coded Routed / Available / Late, or on today's route file = Critical on the to-do (the save is allowed, Dave 12/21).
   - Stuck 3+ days on one step = Medium on Dave / Erik's to-do, with an email (Dave and Erik copied, add who you want).
   - The report not coming in = Routine on Dave / Erik's to-do. */
const AF={rows:null,info:null,busy:false,err:''};
const AF_AUTO=false;   /* stuck after overN() days (Settings › Checks) */ /* the nightly email route is off (encrypted, Dave 12/21); no "not read" warning until a route is set */
async function afLoad(){if(AF.busy)return;if(PREVIEW){AF.rows=AF.rows||[];return}AF.busy=true;
  try{const [v]=await batchGet(["'Applicants'!A1:O"]);const all=v||[];try{AF.info=JSON.parse((S.cfg&&S.cfg['afm read'])||(all[0]||[])[14]||'null')}catch(e){AF.info=null}   /* database: Settings 'AFM read'; old sheet: Applicants!O1 */
    AF.rows=all.slice(1).map(r=>({name:String(r[0]||'').trim(),pos:r[1]||'',group:r[2]||'',rec:r[3]||'',mvr:r[4]||'',bg:r[5]||'',dt:r[6]||'',ch:r[7]||'',wait:r[8]||'',since:String(r[9]||''),first:String(r[10]||''),rep:String(r[11]||''),hold:r[12]||''})).filter(x=>x.name);AF.err=''}
  catch(e){AF.err=String(e.message||e);AF.rows=AF.rows||[]}AF.busy=false}
const afDone=v=>/^(passed|eligible|n\/a|na|clear|cleared)$/i.test(String(v||'').trim());
const afDays=x=>{const d=pd(x.since);return d?Math.floor((pd(todayStr())-d)/864e5):0};
function afFor(p){if(!p||!AF.rows)return null;return AF.rows.find(x=>x.name.toLowerCase()===String(p.name).toLowerCase())||AF.rows.find(x=>typeof nameMatch==='function'&&nameMatch(x.name,p.name))||null}
/* drug test still pending: People's own contingency field, or the AFM report */
function afDrugPending(p){if(!p||p.status==='Terminated')return false;if(typeof isDrug==='function'&&isDrug(p)&&isCont(p))return true;const a=afFor(p);return !!(a&&!afDone(a.dt))}
function afTag(p){if(!p||(typeof isCont==='function'&&isCont(p)))return '';const a=afFor(p);if(!a||afDone(a.dt))return '';
  return `<span class="tag bad" title="The AFM report still shows the drug test as ${esc(a.dt||'not started')}. Can train but cannot drive until it passes.">Drug test pending: train only</span>`}
function afStepChip(l,v){const c=afDone(v)?'ok':/^$/.test(String(v).trim())?'':'warn';return `<span class="tag ${c}" title="${esc(l)}: ${esc(v||'not started')}">${esc(l)} ${esc(v||'—')}</span>`}
function afCard(){if(!AF.rows){if(!AF.busy)afLoad().then(()=>{if(view.pstat==='incoming')render()});return ''}
  /* 12/23 audit: the AFM report comes encrypted and has never been read. Say so plainly instead of an empty list that looks finished. */
  if(!AF.rows.length&&!(AF.info&&AF.info.report))return isAdmin()?`<div class="card spad" style="margin-bottom:14px"><h2 class="sh" style="margin:0 0 4px">Applicants</h2><p class="sub" style="margin:0">Not connected. The nightly AFM report comes as encrypted mail, so the hub can't open it, and no report has ever been read. Hiring stages below come from the recruiters' emails. A drug test pending on someone's People record (contingency) still makes them train only.</p></div>`:'';
  const L=AF.rows.slice().sort((a,b)=>afDays(b)-afDays(a)),inf=AF.info,rep=inf&&inf.report?new Date(inf.report).toLocaleString('en-US',{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  return `<div class="card spad" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h2 class="sh" style="margin:0">Applicants <span class="tag">${L.length}</span></h2><span class="sub" style="margin:0">From the nightly AFM report${rep?' · '+esc(rep):' · none read yet'}${inf&&inf.err?' · <b style="color:var(--red)">'+esc(inf.err)+'</b>':''}</span></div>
  ${L.length?`<div class="scroll"><table class="t"><thead><tr><th>Applicant</th><th>Checks</th><th>What's holding it up</th><th>Recruiter</th></tr></thead><tbody>${L.map(x=>{const d=afDays(x),stuck=x.wait&&d>=overN();
    return `<tr><td><b>${esc(x.name)}</b><div style="font-size:12px;color:var(--mute)">${esc(x.pos)} · ${esc(x.group)}</div></td><td style="white-space:normal">${afStepChip('MVR',x.mvr)} ${afStepChip('Background',x.bg)} ${afStepChip('Drug test',x.dt)} ${afStepChip('Clearinghouse',x.ch)}</td>
    <td>${esc(x.hold)}${x.wait?`<div style="font-size:12px;color:${stuck?'var(--red)':'var(--mute)'}">${d} day${d===1?'':'s'} on this step${stuck?' · stuck':''}</div>`:''}${!x.wait?' <span class="tag ok">Ready</span>':afDone(x.mvr)&&afDone(x.bg)&&afDone(x.ch)&&!afDone(x.dt)?' <span class="tag warn">Can start: train only</span>':''}</td><td>${esc(x.rec)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="sub" style="margin:8px 0 0">No 640 applicants in the last report.</p>'}
  <p class="sub" style="margin:8px 0 0">Kept: name, position, group and which check is pending. A drug test still pending means train only, no driving. Background pending can do everything.</p></div>`}
/* to-do sections */
function afSections(){const L=[];if(!AF.rows){if(!AF.busy&&!PREVIEW)afLoad().then(()=>{if(document.getElementById('tdBox'))tdRedraw()});return L}
  const A=isAdmin(),mine=n=>A||mgIsMine(n),t=todayStr(),h=(R&&R.hist||{})[t],onFile=new Set(((h&&h.routes)||[]).map(r=>{const p=byKey(r.key)||byName(r.name);return p?p.name:''}).filter(Boolean));
  const bad=S.people.filter(p=>p.status!=='Terminated'&&afDrugPending(p)&&mine(p.name)).map(p=>{const td=isNight(p)&&typeof nightDay==='function'?nightDay(t):t,a=S.att.find(x=>!x.arch&&x.date===td&&x.name===p.name),c=a&&a.code||'';  /* shuttles: last night's row */
    return c!=='Training'&&(/^(Routed|Available|Late)$/.test(c)||onFile.has(p.name))?{p,c,file:onFile.has(p.name)}:null}).filter(Boolean);
  if(bad.length)L.push({k:'afmdrive',t:'Driving before the drug test passed',n:bad.length,bad:true,go:['tab','att','Open Attendance'],note:'Drug test still pending: train only. Tap a name to change today\'s code to Training; that clears it. Take them off the route in Route Planner too.',
    items:bad.map(x=>({b:x.p.name,m:[x.c&&'coded '+x.c,x.file&&'on today\'s route file'].filter(Boolean).join(' and ')+' · drug test pending · tap to code Training',go:['afmtrain',x.p.name]}))});
  if(A){const st=AF.rows.filter(x=>x.wait&&afDays(x)>=overN());
    if(st.length)L.push({k:'afmstuck',t:'Applicants stuck '+overN()+'+ days',n:st.length,bad:true,go:['afm','','Open Applicants'],toggle:'<button class="btn ghost sm" data-afm="mail">Email about these</button>',
      items:st.map(x=>({b:x.name,m:`${x.hold} · ${afDays(x)} days · ${x.rec||'recruiter'}`,go:['afm','']}))});
    const inf=AF.info,now=new Date(),dow=now.getDay(),age=inf&&inf.report?(Date.now()-inf.report)/36e5:1e9;
    if(AF_AUTO&&((dow>=2&&dow<=6&&now.getHours()>=8&&age>36)||(inf&&inf.err)))L.push({k:'afmmiss',t:'AFM applicant report not read',n:1,bad:false,go:['afm','','Open Applicants'],items:[{b:inf&&inf.err?'Could not read it':'Not in since '+(inf&&inf.report?new Date(inf.report).toLocaleDateString('en-US'):'it started'),m:inf&&inf.err?inf.err:'Allie sends it weeknights. Check the 640 Hiring to Gmail flow.',go:['afm','']}]})}
  return L}
function afMail(){const st=(AF.rows||[]).filter(x=>x.wait&&afDays(x)>=overN());if(!st.length)return toast('Nothing stuck right now');
  const td='padding:6px 10px;border:1px solid #D9D5CE;font:14px Calibri,Arial,sans-serif;';
  const html=`<p style="font:14px Calibri,Arial,sans-serif">These 640 applicants have been on the same step for ${overN()}+ days. Can you get them moving and let us know where they stand?</p><table style="border-collapse:collapse"><tr>${['Applicant','Position','Waiting on','Days'].map(h=>`<th style="${td}background:#2B2B2B;color:#fff;text-align:left">${h}</th>`).join('')}</tr>${st.map(x=>`<tr><td style="${td}">${esc(x.name)}</td><td style="${td}">${esc(x.pos)}</td><td style="${td}">${esc(x.hold)}</td><td style="${td}">${afDays(x)}</td></tr>`).join('')}</table>`;
  const text=['These 640 applicants have been on the same step for '+overN()+'+ days. Can you get them moving and let us know where they stand?','',...st.map(x=>`${x.name} (${x.pos}): ${x.hold}, ${afDays(x)} days`)].join('\n');
  copyHtml(html,text).then(()=>{mailGo(mailtoBoss('mailto:?subject='+encodeURIComponent('640 applicants stuck '+overN()+'+ days')));toast('Email ready in Outlook. Add who you want, click in the body and press Ctrl+V.',8000)})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-afm]');if(!b)return;e.stopPropagation();if(b.dataset.afm==='mail')afMail()},true);
