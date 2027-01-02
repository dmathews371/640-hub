/* ===== Hub inbox: lets anyone's hub read the dispatch / THD / plan emails the "640 Hub inbox" script fetched from Dave's Gmail.
   mfetch() answers the same Gmail calls the hub already makes, from the inbox sheet, so routes, THD and plan reading stay one copy. ===== */
const IB={meta:null,at:0,busy:null};
const inboxId=()=>(S.cfg&&S.cfg['hub inbox'])||'';
const inboxOn=()=>!!inboxId();
const ibDb=()=>typeof DB_LIVE!=='undefined'&&typeof DBC!=='undefined'&&(DB_LIVE||/[?&]ibdb=1/.test(location.search));   /* 1/2/2027 QA: test.html?ibdb=1 uses the TEST database's saved emails, like live does */ /* database mode: the script saves the emails into the database (Dave 12/22) */
const mailOn=()=>ibDb()||gmailOn()||inboxOn();
function inboxStatus(){try{return JSON.parse((S.cfg&&S.cfg['inbox status'])||'null')}catch(e){return null}}
async function ibMeta(){if(IB.meta&&Date.now()-IB.at<60000)return IB.meta;if(IB.busy)return IB.busy;
  if(ibDb()){IB.busy=(async()=>{const {data,error}=await DBC.from('inbox_mail').select('id,subj,ts,kind,n').gte('ts',Date.now()-31*864e5).order('ts',{ascending:false}).limit(2000);
      if(error)throw new Error('Hub inbox (database): '+error.message);IB.meta=(data||[]).map(x=>({id:x.id,subj:x.subj,ts:+x.ts,kind:x.kind,n:x.n||1}));IB.at=Date.now();return IB.meta})();
    try{return await IB.busy}finally{IB.busy=null}}
  IB.busy=(async()=>{const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${inboxId()}/values/${encodeURIComponent('Inbox!A2:E')}?valueRenderOption=UNFORMATTED_VALUE`);
    if(!r.ok)throw new Error(r.status===403||r.status===404?'This Google account can\'t open the hub inbox sheet yet. It gets shared within a few hours of being added to the hub.':'Hub inbox: '+r.status);
    const v=(await r.json()).values||[];IB.meta=v.map((x,i)=>({row:i+2,id:String(x[0]||''),subj:String(x[1]||''),ts:+x[2]||0,kind:x[3]||'',n:+x[4]||0})).filter(x=>x.id);IB.at=Date.now();return IB.meta})();
  try{return await IB.busy}finally{IB.busy=null}}
const ibRes=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json'}});
const colA1=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
/* Gmail-style subject search over the saved emails (12/23 audit: {a b} groups were ignored, so the half-year plan check took the newest THD email).
   subject:"two words" and subject:word must all match; {subject:a subject:b} needs any one of them. */
function ibQ(q){const term=t=>{const m=t.match(/^subject:(?:"([^"]+)"|(\S+))$/i);if(!m)return null;if(m[1]){const x=m[1].toLowerCase();return s=>s.includes(x)}
    const re=new RegExp('(^|[^a-z0-9])'+m[2].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9])','i');return s=>re.test(s)};
  const all=[];String(q).replace(/\{([^}]*)\}|subject:"[^"]*"|\S+/g,(tok,grp)=>{if(grp!=null){const L=(grp.match(/subject:"[^"]*"|\S+/g)||[]).map(term).filter(Boolean);if(L.length)all.push(s=>L.some(f=>f(s)))}else{const f=term(tok);if(f)all.push(f)}return ''});
  return subj=>{const s=String(subj||'').toLowerCase();return all.every(f=>f(s))}}
/* 1/2/2027 data use: a saved email never changes (a new copy gets a new id), so each one is downloaded once and kept
   in memory and on this device (cleared on sign-out). The same 0.8 MB check-in email was read 146 times in a day. */
/* 1/2/2027 QA: kept in page memory only (not on the device), the 12 newest; two loaders asking for the same email share one download; a failed read is tried again next time */
const IBD=new Map(),IBW=new Map();
async function ibData(id){if(IBD.has(id)){const v=IBD.get(id);IBD.delete(id);IBD.set(id,v);return {data:v}}if(IBW.has(id))return IBW.get(id);
  const g0=typeof DB!=='undefined'?DB.gen:0;
  const p=(async()=>{const {data,error}=await DBC.from('inbox_mail').select('data').eq('id',id).maybeSingle();if(error)return {error:error.message};
    if(typeof DB!=='undefined'&&DB.gen!==g0)return {error:'signed out'};   /* an answer for the last person is thrown away */
    const v=(data&&data.data)||'';if(v){IBD.set(id,v);while(IBD.size>12)IBD.delete(IBD.keys().next().value)}return {data:v}})();
  IBW.set(id,p);try{return await p}finally{IBW.delete(id)}}
async function mfetch(url){if(!ibDb()&&(gmailOn()||!inboxOn()))return gfetch(url);
  try{const u=new URL(url),path=u.pathname.replace(/^.*\/users\/me\//,''),meta=await ibMeta();
    if(path==='messages'){const q=u.searchParams.get('q')||'',nd=q.match(/newer_than:(\d+)d/),max=+u.searchParams.get('maxResults')||100;
      const since=nd?Date.now()-(+nd[1])*864e5:0,ok=ibQ(q),hit=meta.filter(m=>m.ts>=since&&ok(m.subj)).sort((a,b)=>b.ts-a.ts).slice(0,max);
      return ibRes({messages:hit.map(m=>({id:m.id,threadId:m.id}))})}
    let m=path.match(/^messages\/([^/]+)\/attachments\/([^/?]+)$/);
    if(m){const x=meta.find(y=>y.id===m[1]);if(!x||!x.n)return ibRes({error:'not found'},404);
      if(ibDb()){const got=await ibData(x.id);if(got.error)return ibRes({error:got.error},503);return ibRes({data:got.data})}
      const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${inboxId()}/values/${encodeURIComponent(`Inbox!F${x.row}:${colA1(4+x.n)}${x.row}`)}`);
      const row=((await r.json()).values||[[]])[0]||[];return ibRes({data:row.join('')})}
    m=path.match(/^messages\/([^/?]+)$/);
    if(m){const x=meta.find(y=>y.id===m[1]);if(!x)return ibRes({error:'not found'},404);
      return ibRes({id:x.id,internalDate:String(x.ts),payload:{headers:[{name:'Subject',value:x.subj}],parts:[{filename:'original.eml',mimeType:'message/rfc822',body:{attachmentId:'eml'}}]}})}
    return ibRes({error:'unsupported'},400)}
  catch(e){return ibRes({error:e.message},503)}}
/* ask the script to run now (Dave and Erik). It checks every 5 minutes. */
async function inboxRunNow(){const v=String(Date.now());await setCfg('Inbox run now',v);toast('Asked the inbox to fetch. It runs within 5 minutes.');
  const t0=Date.now(),was=(inboxStatus()||{}).at||0;
  const poll=async()=>{if(Date.now()-t0>7*60000)return;try{const [x]=await batchGet(['Settings!A2:B']);(x||[]).forEach(r=>{if(r[0])S.cfg[String(r[0]).trim().toLowerCase()]=String(r[1]||'').trim()})}catch(e){}
    const st=inboxStatus()||{};if(st.at>was){IB.meta=null;toast(st.err?'Inbox fetch failed: '+st.err:`Inbox fetched ${st.n} new email${st.n===1?'':'s'}.`);gmLast=0;if(canTab('routes'))pullGmail(false);render();return}setTimeout(poll,20000)};setTimeout(poll,20000)}
/* write one Settings row by name (A:B) */
/* 12/23 audit: in database mode one call finds the row by name (or the next free one) inside the database, so two new settings saved
   at the same time can't land on the same row. Settings changes are logged to History by the database. */
async function setCfg(key,val){if(PREVIEW){S.cfg[key.toLowerCase()]=val;return}
  if(typeof DBC!=='undefined'&&typeof DB_LIVE!=='undefined'){const {error}=await DBC.rpc('hub_cfg_set',{p_key:key,p_val:String(val??'')});if(error)throw new Error(error.message);
    if(typeof DB!=='undefined'&&DB.grid)delete DB.grid.Settings;S.cfg[key.toLowerCase()]=String(val??'');return}
  const [rows]=await batchGet(['Settings!A2:B']);
  let ix=(rows||[]).findIndex(r=>String(r[0]||'').trim().toLowerCase()===key.toLowerCase());if(ix<0){ix=(rows||[]).findIndex(r=>!String(r[0]||'').trim());if(ix<0)ix=(rows||[]).length;}
  await write([{range:`Settings!A${ix+2}:B${ix+2}`,values:[[key,val]]}],{log:false});S.cfg[key.toLowerCase()]=val}
function inboxCard(){const st=inboxStatus(),ago=t=>{if(!t)return 'never';const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'};
  const stale=st&&Date.now()-(st.ok||0)>2*3600e3;
  return `<section class="card blk"><h3>Email fetch</h3><p class="sub" style="margin:0 0 8px">A script running as Dave checks his Gmail every 5 minutes for dispatch, THD and plan emails, and saves the data parts so anyone's hub can read them. Files are kept 30 days.</p>
  ${!inboxOn()?'<p class="sub">Not set up yet.</p>':`<div class="kv"><div><span>Last run</span><b>${esc(ago(st&&st.at))}</b></div><div><span>New emails that run</span><b>${st?esc(st.n):'—'}</b></div><div><span>Last good run</span><b class="${stale?'bad':''}">${esc(ago(st&&st.ok))}</b></div></div>
  ${st&&st.err?`<div class="mwarn bad">Last error: ${esc(st.err)}</div>`:''}
  <div class="lkadm" style="margin:10px 0 0"><span class="sub" style="margin:0">Runs on its own. Use this if something just came in and you don't want to wait.</span><span class="spacer"></span><button class="btn red sm" data-ib="run">Run now</button></div>`}</section>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ib]');if(!b||!isAdmin())return;e.stopPropagation();if(b.dataset.ib==='run'){b.disabled=true;inboxRunNow().catch(er=>{toast('Not sent: '+er.message);b.disabled=false})}},true);

/* ===== New-email watcher (Dave 12/23): pages read the database once and kept it, so a report saved later didn't show
   until "Check Gmail now". Every 2 minutes, look for the newest saved email; when one is new, each page re-reads what it needs. ===== */
const MW={ts:0,busy:false};
async function mwCheck(){if(PREVIEW||MW.busy||!ibDb()||document.hidden||(typeof hubIdle==='function'&&hubIdle())||!me)return;MW.busy=true;
  try{const {data,error}=await DBC.from('inbox_mail').select('id,subj,ts').order('ts',{ascending:false}).limit(10);if(error||!data||!data.length)return;
    const top=Math.max(...data.map(x=>+x.ts));if(!MW.ts){MW.ts=top;return}if(top<=MW.ts)return;
    const fresh=data.filter(x=>+x.ts>MW.ts).map(x=>String(x.subj||''));MW.ts=top;IB.meta=null;mwApply(fresh)}
  catch(e){}finally{MW.busy=false}}
function mwApply(fresh){const has=re=>fresh.some(s=>re.test(s)),run=(f,...a)=>{try{const p=f(...a);if(p&&p.catch)p.catch(()=>{})}catch(e){}};
  const redraw=()=>{try{render();if(typeof tdRedraw==='function')tdRedraw()}catch(e){}};
  if(typeof thdPull==='function'&&typeof T!=='undefined'&&T.pulledAt&&has(/640 THD/i))run(()=>thdPull(false));                     /* THD FDC call: Irma, DFS Combined, end of day, Driver Level Metrics */
  if(typeof eqLoad==='function'&&typeof EQ!=='undefined'&&EQ.fleet&&has(/Vehicle Report/i))run(()=>eqLoad(true).then(redraw));        /* Equipment */
  if(typeof EQPM!=='undefined'&&has(/Service Reminders/i)){EQPM.tried=0;EQPM.rows=null;if(typeof pmLoad==='function')run(()=>pmLoad().then(redraw))}
  if(typeof trPull==='function'&&has(/DRIVER CHECK IN/i))run(()=>trPull(false).then(redraw));                                       /* THD check-in sheet */
  if(typeof scIngest==='function'&&typeof SC!=='undefined'&&SC.rows&&has(/DFS Combined/i))run(()=>scIngest(true));                   /* Monday scorecard */
  if(typeof dmIngest==='function'&&has(/Driver Level Metrics|DVIR/i))run(()=>dmIngest(true));                                        /* driver scorecard */
  if(typeof peScan==='function'&&has(/End Of Day/i))run(()=>peScan(true));                                                           /* premium misses */
  if(typeof isAdmin==='function'&&isAdmin()){if(typeof planPull==='function'&&has(/Operational Plan/i))run(()=>planPull(false));if(typeof h1Pull==='function'&&has(/1H|2H/i)&&has(/Plans/i))run(()=>h1Pull(false))}
  if(has(/640 ROUTES/i)&&typeof pullGmail==='function'&&typeof canTab==='function'&&canTab('routes')){try{gmLast=0}catch(e){}run(()=>pullGmail(false))}
  setTimeout(redraw,1500)}
setInterval(mwCheck,120000);setTimeout(mwCheck,15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mwCheck()});
/* 12/23 audit: "Check for new emails" on Routing, THD FDC Call and Weekly Plan re-reads what's saved right away AND asks the
   inbox script to fetch from Gmail now (it looks every 5 minutes for the request). The new-email watcher shows it when it lands. */
let IB_ASK=0;
document.addEventListener('click',e=>{const b=e.target.closest('[data-pl="pull"],[data-h1="pull"],[data-thd="pull"],[data-act="gmailPull"]');
  if(!b||!isAdmin()||PREVIEW||!(typeof ibDb==='function'&&ibDb()))return;if(Date.now()-IB_ASK<120000)return;IB_ASK=Date.now();
  setCfg('Inbox run now',String(Date.now())).then(()=>setTimeout(()=>toast('Also asked Gmail for anything new. It shows up here within 5 minutes on its own.'),1500)).catch(()=>{})},true);
