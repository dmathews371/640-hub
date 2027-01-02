/* ===== Settings ===== */
const CLIENT_ID = '159314333465-43hulvifjkdt3qadehqi9842qpisnaia.apps.googleusercontent.com';   // Google sign-in ID goes here during setup
const SHEET_ID  = '1xWDyhwS83kFK9-S_8HWtD_9TRCQEa28SpdE5Q1M6dNA';
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets openid email';
const API = 'https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID;
const PREVIEW = !CLIENT_ID;

/* ===== Attendance codes: what each code MEANS, in one place (audit 12/23: the rules were typed into 8 places).
   Pay (worked day, compliance, training pay, points) comes from the Lists tab, so Dave can change pay without code.
   Everything else reads these kinds through codesOf() / codeIs(). Change a code's kinds here and every page follows.
   ontime   on time, nothing to explain           present  at work that day (incl. Training)
   drives   can be on a truck (not Training)      onroute  on a route that day (Routed, Late)
   late     late                                    out      unplanned absence (T-191 counts these)
   away     planned time off                        off      a normal day off
   gone     terminated                              train    training day
   note     needs a note: SOP, anything but on time / day off (Dave 12/23)   excusable  Excused / Dr note boxes show
   problem  attendance problem on reports           normal   not an exception on the driver file          ===== */
const CODE_KIND={
  'Routed':['ontime','present','drives','onroute','normal'],
  'Available':['ontime','present','drives','normal'],
  'Training':['present','train','normal','note'],
  'Late':['present','drives','onroute','late','note','excusable','problem'],
  'Call Out':['out','note','excusable','problem'],
  'No Call / No Show':['out','note','excusable','problem'],
  'Sick':['out','excusable','note'],
  'Vacation':['away','excusable','note'],
  'Appointment':['away','excusable','note'],
  'Scheduled Off':['away','off','normal'],
  'FMLA':['away','excusable','note'],
  'Other - Pay':['note'],
  'Other - No Pay':['note'],
  'Terminated':['gone']};
const CODES=Object.keys(CODE_KIND);
/* ===== Groups: the list and its order come from the Lists tab (Group column), so a new group is added there.
   What each group does is here (audit 12/23: groups were typed into 9 places):
   checkin   drivers check in at the FDC        thdplan    on THD's weekly plan file        routefile  on the nightly route file ===== */
const GROUP_KIND={FDC:['checkin','thdplan','routefile'],DFS:['thdplan','routefile'],ProHub:['checkin']};
function groupsAll(){const L=((typeof S!=='undefined'&&S.lists&&S.lists.group)||[]).filter(Boolean);return L.length?L:Object.keys(GROUP_KIND)}
function groupsOf(k){return groupsAll().filter(g=>(GROUP_KIND[g]||[]).includes(k))}
const grpIs=(g,k)=>!!(GROUP_KIND[g]||[]).includes(k);
/* ===== "Overdue after" and "Goes to Dave after" (audit 12/23: 3 days was typed in 6 places). Settings › Checks.
   Used by: stuck applicants, stuck hires, premium earlies, scorecard reviews, equipment down, Sitting too long. ===== */
function overN(){const v=parseInt((typeof S!=='undefined'&&S.cfg&&S.cfg['overdue after'])||'',10);return v>0?v:3}
function topN(){const v=parseInt((typeof S!=='undefined'&&S.cfg&&S.cfg['goes to dave after'])||'',10);return v>overN()?v:Math.max(5,overN()+1)}
function codesOf(...k){return CODES.filter(c=>k.some(x=>CODE_KIND[c].includes(x)))}
const codeIs=(c,k)=>!!(CODE_KIND[c]||[]).includes(k);
const TABS = [['home','Home'],['att','Attendance'],['people','People'],['lookup','Driver Lookup'],['issues','Driver Issues'],['claims','Claims'],['points','Points'],['pay','Weekly Pay'],['routes','Routing'],['checkin','Check-in'],['equip','Equipment'],['repairs','Repairs'],['forms','Forms'],['thd','THD FDC Call'],['score','Scorecard'],['dscall','Driver Scorecards'],['plan','Weekly Plan'],['staff','Staff Attendance'],['follow','Follow-through'],['policy','Policies'],['settings','Settings']];

let token = null, me = '', S = {people:[], att:[], issues:[], lists:null}, view = {tab:'home', show:'All', sort:'start', date:todayStr(), q:'', pstat:'current', istat:'Open', who:'', week:thisSat(),off:new Set(),pos:'',rg:'FDC',rpos:'',pg:'',ppos:'',pvia:'',ptab:'pay',left:false};
const LAUNCH='12/13/2026'; // auto rows start on this day; older days stay as transferred

/* ===== Helpers ===== */
/* a person's name for a sign-in or handle (Settings › Manager activity names); anything else comes back as it is */
/* the signed-in person's name for anything others read (Loves tracker): their name from Settings > Access, else the email handle */
function meName(){return whoName(me)||String(me||'').split('@')[0]}
function whoName(v){const s=String(v||'').trim();if(!s)return '';let M={};try{M=JSON.parse((S.cfg&&S.cfg['manager names'])||'{}')}catch(e){}
  const k=s.toLowerCase(),h=k.split('@')[0],key=Object.keys(M).find(x=>x===k||x.split('@')[0]===h);return key?String(M[key]).replace(/\s*\(.*\)$/,''):s.includes('@')?s.split('@')[0]:s}
/* mailto for Outlook: each address list as plain addresses joined by ';' (commas, spaces and "Name <x@y>" break classic Outlook) */
function mailAddrs(v){return String(v||'').split(/[,;]+/).map(x=>{x=x.trim();const m=x.match(/<([^>]+)>/);return (m?m[1]:x).trim()}).filter(x=>/@/.test(x))}
function mailFix(u){u=String(u||'');if(!/^mailto:/i.test(u))return u;const i=u.indexOf('?'),dec=x=>{try{return decodeURIComponent(x)}catch(e){return x}};
  const j=l=>[...new Set(l)].join(';'),to=mailAddrs(dec((i<0?u:u.slice(0,i)).slice(7))),q=(i<0?'':u.slice(i+1)).split('&').filter(Boolean);
  const out=q.map(p=>{const k=p.split('=')[0].toLowerCase();return k==='cc'||k==='bcc'?(l=>l.length?k+'='+j(l):'')(mailAddrs(dec(p.slice(p.indexOf('=')+1)))):p}).filter(Boolean);
  return 'mailto:'+j(to)+(out.length?'?'+out.join('&'):'')}
function mailGo(u){location.href=mailFix(u)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
/* speed (Dave 12/28): a date string's time in ms, worked out once (for sorting and comparing) */
const PDN=new Map();function pdn(s){if(s instanceof Date)return s.getTime();const k=String(s||'');let v=PDN.get(k);if(v===undefined){const d=pd(k);v=d?d.getTime():0;if(PDN.size>20000)PDN.clear();PDN.set(k,v)}return v}
function pd(s){if(s instanceof Date)return s; const m=String(s||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m?new Date(+m[3],m[1]-1,+m[2]):null}
function fd(d){return d?(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear():''}
function todayStr(){return fd(new Date())}
function thisSat(){const d=new Date();d.setDate(d.getDate()+(6-d.getDay()));return fd(d)}
function lastSat(){const d=new Date();d.setDate(d.getDate()-((d.getDay()+1)%7));return fd(d)}
/* any date (12/23/2026, 2026-12-23 or a Date) as 2026-12-23; '' when it isn't one */
function isoOf(s){const m=String(s??'').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;const d=pd(s);return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):''}
function fromIso(v){const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?(+m[2])+'/'+(+m[3])+'/'+m[1]:''}
function mins(t){const m=String(t||'').match(/(\d+):(\d+)\s*(AM|PM)/i);if(!m)return 9999;let h=+m[1]%12;if(m[3].toUpperCase()==='PM')h+=12;return h*60+ +m[2]}
function isNight(p){const m=mins(p&&p.start);return m<180||(m>=1080&&m<9999)}
function shiftLabel(t){return t}
function offByRule(p,d){const w=d.getDay();return isNight(p)?w===6:w===0}
function offByPerson(p,d){const wd=d.toLocaleDateString('en-US',{weekday:'short'}).toLowerCase();return String(p.daysOff||'').toLowerCase().includes(wd)}
function b(v){return v===true||String(v).toUpperCase()==='TRUE'}
/* errors in plain words: Google sends JSON, which reads like code on screen */
function niceErr(e){let m=String((e&&e.message)||e||'');
  if(/failed to fetch|networkerror|load failed/i.test(m))return 'Couldn\'t reach Google. Check the internet connection and try again.';
  const st=+(m.match(/^(\d{3})\b/)||[])[1],j=m.indexOf('{');let g='';if(j>-1){try{g=JSON.parse(m.slice(j)).error.message}catch(x){const k=m.match(/"message":\s*"([^"]+)/);g=k?k[1]:''}}
  if(st===401)return 'Your Google sign-in ran out. Click Refresh, or sign in again.';
  if(st===403&&/insufficient authentication scopes/i.test(g||m)){setTimeout(()=>{try{scopeFix()}catch(x){}},300);return 'Not saved: this sign-in didn\'t give the hub permission to save. Sign in again and leave every box ticked.'}
  if(st===403)return 'Google said no access'+(g?': '+g:'.');
  if(st===429)return 'Google is busy. Wait a minute and try again.';
  if(st>=500)return 'Google had a problem ('+st+'). Try again in a minute.';
  if(j>-1)return (g||'Google returned an error')+(st?' ('+st+')':'');
  return m}
/* background checks fail quietly; only a button press shows the error */
function bgErr(what,e,loud){console.warn(what+':',e);if(loud)toast(what+': '+niceErr(e),5000)}
function toast(msg,ms){msg=String(msg);if(/\{\s*"error"/.test(msg))msg=msg.replace(/(\d{3}\s*)?\{[\s\S]*$/,m=>niceErr(new Error(m)));const t=document.createElement("div");t.className="toast";t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),ms||2400)}
function banner(msg,err){document.getElementById('banner').innerHTML=msg?'<div class="banner'+(err?' err':'')+'">'+esc(msg)+'</div>':''}
function person(name){return S.people.find(p=>p.name===name)}

/* ===== Google ===== */
let tokenClient,tokenAt=0,tokenWait=null;
// get a fresh token quietly (after sleep or expiry), then retry
function freshToken(){if(tokenWait)return tokenWait;tokenWait=new Promise(ok=>{window.__tokOk=ok;let h='';try{h=localStorage.getItem('hubWho')||''}catch(e){}tokenClient.requestAccessToken(h?{prompt:'',login_hint:h}:{prompt:''})});setTimeout(()=>{if(window.__tokOk){window.__tokOk();window.__tokOk=null}tokenWait=null},20000);return tokenWait}
/* busy pill: shows "Saving…" for any write, and "Working…" for reads started right after a click (background polling stays quiet) */
const BUSY={n:0,w:0,click:0,t:null};
document.addEventListener('click',()=>{BUSY.click=Date.now()},true);
function busyShow(){let el=document.getElementById('busyPill');if(BUSY.n<=0){clearTimeout(BUSY.t);BUSY.t=null;if(el)el.remove();return}
  if(BUSY.t||el){if(el)el.lastChild.textContent=BUSY.w?' Saving…':' Working…';return}
  BUSY.t=setTimeout(()=>{BUSY.t=null;if(BUSY.n<=0||document.getElementById('busyPill'))return;const d=document.createElement('div');d.id='busyPill';d.className='busy';d.setAttribute('role','status');
    d.innerHTML='<i class="spin" aria-hidden="true"></i><span></span>';d.lastChild.textContent=BUSY.w?' Saving…':' Working…';document.body.appendChild(d)},250)}
async function gfetch(url,opt={}){const write=!!opt.method&&opt.method!=='GET',track=write||Date.now()-BUSY.click<3000;
  if(track){BUSY.n++;if(write)BUSY.w++;busyShow()}
  try{const go=()=>fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+token}});let r=await go();if(r.status===401&&tokenClient){await freshToken();r=await go()}return r}
  finally{if(track){BUSY.n--;if(write)BUSY.w--;busyShow()}}}
let lastVc=0;
/* version tag, top right: everyone can read out which version they're on. Red when a newer one is out. */
function verDraw(old){const el=document.getElementById('verTag');if(!el)return;const m=VERSION.match(/(\d{4})-(\d{2})-(\d{2})-(\d+)$/);
  el.textContent=old?'Old version · click to update':'Version '+(m?m[4]:VERSION);el.title=old?'A newer version is out. Click to load it.':'Hub version '+VERSION.replace(/^v/,'');
  el.classList.toggle('old',!!old);el.onclick=old?()=>location.replace(location.pathname+'?v='+Date.now()):null}
document.addEventListener('DOMContentLoaded',()=>verDraw(false));setTimeout(()=>verDraw(!!document.getElementById('upd')),0);
/* back on the same page after an automatic update */
try{const r=JSON.parse(sessionStorage.getItem('hubResume')||'null');sessionStorage.removeItem('hubResume');if(r&&Date.now()-r.at<120000){['tab','date','show','who'].forEach(k=>{if(r[k]!=null&&r[k]!=='')view[k]=r[k]})}}catch(e){}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
function checkVersion(){
  if(PREVIEW||location.protocol==='file:'||Date.now()-lastVc<3*60*1000)return;lastVc=Date.now();
  fetch(location.pathname+'?vc='+Date.now(),{cache:'no-store'}).then(r=>r.text()).then(t=>{
    if(!t.includes("'"+VERSION+"'")&&!document.getElementById('upd')){
      document.body.insertAdjacentHTML('afterbegin','<div id="upd" class="upd">A newer version of the hub is ready. It loads by itself as soon as nothing is being typed or saved. <button class="btn" onclick="verReload()">Reload now</button></div>')}
    verDraw(!t.includes("'"+VERSION+"'"));verAuto()}).catch(()=>{});
}
/* new version out (Dave 12/22): reload by itself once nobody is typing, no pop-up is open and nothing is saving. Same page comes back. */
function verReload(){try{sessionStorage.setItem('hubResume',JSON.stringify({tab:view.tab,date:view.date,show:view.show,who:view.who,at:Date.now()}))}catch(e){}location.replace(location.pathname+'?v='+Date.now())}
function verIdle(){const f=document.activeElement;return !document.querySelector('.dim')&&!(f&&/INPUT|TEXTAREA|SELECT/.test(f.tagName)&&f.value)&&!(typeof BUSY!=='undefined'&&BUSY.w>0)&&!(typeof SP_BUSY!=='undefined'&&SP_BUSY)}
let VER_T=null;function verAuto(){if(VER_T||!document.getElementById('upd'))return;VER_T=setInterval(()=>{if(verIdle())verReload()},15000)}
setInterval(()=>{if(!document.hidden)checkVersion()},5*60*1000);
setInterval(()=>{if(token&&!document.hidden&&!(typeof hubIdle==='function'&&hubIdle()))try{peScan();dmIngest()}catch(e){}},31*60*1000);
/* Pages left open: roll to the new day after midnight, and switch shuttles to tonight at 9 PM */
let _dayKey=todayStr()+'|'+(new Date().getHours()>=21);
setInterval(()=>{const k=todayStr()+'|'+(new Date().getHours()>=21);if(k===_dayKey)return;const was=_dayKey.split('|')[0];_dayKey=k;
  if(view.date===was)view.date=todayStr();const f=document.activeElement;if(f&&/INPUT|SELECT|TEXTAREA/.test(f.tagName))return;if(typeof render==='function'&&S.lists)render()},60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkVersion();if(token&&S.lists&&Date.now()-(S._loadedAt||0)>10*60*1000){const f=document.activeElement;if(!(f&&/INPUT|SELECT|TEXTAREA/.test(f.tagName)))loadAll()}if(token&&tokenClient&&Date.now()-tokenAt>45*60*1000)freshToken()}});
setInterval(()=>{if(token&&tokenClient&&!document.hidden&&Date.now()-tokenAt>45*60*1000)freshToken()},5*60*1000);
/* routes: pull new dispatch emails every 15 min for whoever has the hub open (not only on the Routing page) */
setInterval(()=>{const f=document.activeElement;if(PREVIEW||!token||document.hidden||(typeof hubIdle==='function'&&hubIdle())||!S.lists||!canTab('routes')||typeof mailOn!=='function'||!mailOn()||R.pin||gmPulling||Date.now()-gmLast<15*60000||(f&&/INPUT|TEXTAREA|SELECT/.test(f.tagName)))return;gmLast=Date.now();pullGmail(false);if(typeof trPull==='function'&&Date.now()-TR.last>15*60000)trPull(false)},60*1000);
function initAuth(){
  if(PREVIEW){me='preview';loadPreview();return}
  const wait=()=>{ if(!window.google||!google.accounts){return setTimeout(wait,100)}
    tokenClient=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPES,callback:async r=>{
      if(r.error){banner('Sign-in failed: '+r.error,true);return}
      token=r.access_token;tokenAt=Date.now();
      /* Google's sign-in lets people untick boxes. Without "edit your spreadsheets" the hub can read but every save fails
         (Mitchell, 12/21, on his phone). Catch it here and ask them to sign in again with the box ticked. */
      try{if(!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/spreadsheets'))setTimeout(scopeFix,300)}catch(e){}
      if(window.__tokOk){const k=window.__tokOk;window.__tokOk=null;tokenWait=null;k();return}
      try{const u=await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+token}})).json();me=u.email||'';try{if(me)localStorage.setItem('hubWho',me)}catch(e){}}catch(e){}
      renderWho(); loadAll();
    }});
    renderWho();
  }; wait();
}
/* sign in again asking for every permission, with Google's consent screen shown so nothing is left unticked */
let SCOPE_ASKED=0;
function scopeFix(){if(Date.now()-SCOPE_ASKED<60000||document.getElementById('scopeFix'))return;SCOPE_ASKED=Date.now();
  openDim(`<div class="dim pop" id="scopeFix"><div class="drawer" style="max-width:460px"><h2>Sign in again to save</h2>
  <p>Google signed you in, but the box that lets the hub <b>save to the 640 – Operations sheet</b> wasn't ticked. You can look at everything, but nothing you change will save.</p>
  <p class="sub">On the Google screen, tick <b>every</b> box (or press "Select all"), then Continue.</p>
  <div class="actions"><button class="btn red" data-act="scopeGo">Sign in again</button><button class="btn ghost" data-act="closeDim">Not now</button></div></div></div>`)}
document.addEventListener('click',e=>{if(!e.target.closest('[data-act="scopeGo"]'))return;e.stopPropagation();closeDim();let h='';try{h=localStorage.getItem('hubWho')||''}catch(x){}
  tokenClient&&tokenClient.requestAccessToken(h?{prompt:'consent',login_hint:h}:{prompt:'consent'})},true);
function signIn(){let h='';try{h=localStorage.getItem('hubWho')||''}catch(e){}tokenClient&&tokenClient.requestAccessToken(h?{prompt:'',login_hint:h}:{prompt:'select_account'})}
async function api(path,opt={}){
  const r=await gfetch(API+path,{...opt,headers:{'Content-Type':'application/json'}});
  if(!r.ok){const t=await r.text();throw new Error(niceErr(new Error(r.status+' '+t.slice(0,400))))}
  return r.json();
}
async function batchGet(ranges){
  const q=ranges.map(r=>'ranges='+encodeURIComponent(r)).join('&');
  return (await api('/values:batchGet?'+q+'&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING')).valueRanges.map(v=>v.values||[]);
}
const LOGSKIP=/^'?(Routes|Change Log|Incoming|Approvals)'?!/;
/* Row guard: the sheet can be re-sorted while a page is open, so every save checks the row still holds the same record before writing */
const RG={Attendance:{key:'A',to:'B',list:()=>S.att.filter(x=>!x.arch),id:x=>[x.date,x.name],col:"Attendance!A3:B",start:3},'Attendance Archive':{key:'A',to:'B',list:()=>S.att.filter(x=>x.arch),id:x=>[x.date,x.name],col:"'Attendance Archive'!A3:B",start:3},'Driver Issues':{key:'A',to:'B',list:()=>S.issues,id:x=>[x.date,x.name],col:"'Driver Issues'!A2:B",start:2},People:{key:'B',to:'B',list:()=>S.people,id:x=>[x.name],col:'People!B2:B',start:2},
  /* every tab the hub edits by row number is checked the same way (Dave 12/21): the row must still hold that record, or it is found again */
  Incoming:{key:'A',to:'A',list:()=>S.inc||[],id:x=>[x.key],col:'Incoming!A2:A',start:2},
  Approvals:{key:'A',to:'A',list:()=>S.appr||[],id:x=>[x.id],col:'Approvals!A2:A',start:2},
  'Check-ins':{key:'A',to:'A',list:()=>(typeof CI!=='undefined'&&CI.rows)||[],id:x=>[x.id],col:"'Check-ins'!A2:A",start:2},
  Trailers:{key:'A',to:'B',list:()=>(typeof TR!=='undefined'&&TR.rows)||[],id:x=>[x.date,x.rid],col:'Trailers!A2:B',start:2}};
const normK=v=>String(v??'').trim().toLowerCase();
async function guardRows(data){
  const items=data.map(d=>({d,...parseRange(d.range)})).filter(x=>RG[x.sheet]);if(!items.length)return data;
  const chk=[];items.forEach(x=>{const rec=RG[x.sheet].list().find(y=>y.row===x.r);if(rec&&!chk.some(c=>c.sheet===x.sheet&&c.r===x.r))chk.push({sheet:x.sheet,r:x.r,rec})});
  if(!chk.length)return data;
  const g=RG,got=await batchGet(chk.map(c=>`'${c.sheet}'!${g[c.sheet].key}${c.r}:${g[c.sheet].to}${c.r}`));
  const bad=chk.filter((c,i)=>{const have=(got[i]||[])[0]||[],want=g[c.sheet].id(c.rec);if(!have.some(v=>normK(v)))return !c.rec._new; /* a row that should hold a record is never blank: if it is, the row number is wrong, so find it again (brand-new rows are marked _new) */return want.some((w,k)=>normK(have[k])!==normK(w))});
  if(!bad.length)return data;
  const moved={};
  for(const sh of [...new Set(bad.map(b=>b.sheet))]){const [col]=await batchGet([g[sh].col]);
    bad.filter(b=>b.sheet===sh).forEach(b=>{const want=g[sh].id(b.rec).map(normK),hits=[];col.forEach((row,i)=>{if(want.every((w,k)=>normK(row[k])===w))hits.push(i+g[sh].start)});
      if(hits.length!==1){S._stale=true;throw new Error(`The sheet was re-sorted, so ${b.rec.name||'that row'} couldn't be saved safely. The page is reloading. Enter it again.`)}
      moved[sh+'|'+b.r]=hits[0];b.rec.row=hits[0]})}
  S._stale=true;
  return data.map(d=>{const x=parseRange(d.range),nr=moved[x.sheet+'|'+x.r];if(!nr)return d;return {...d,range:d.range.replace(/(\d+)(:[A-Z]+)(\d+)$/,(m,a,b,c)=>nr+b+nr).replace(/^(.*![A-Z]+)(\d+)$/,(m,a)=>a+nr)}});
}
const safeV=v=>typeof v==='string'&&/^[=+\-@]/.test(v)&&!/^[-+]?\d+(\.\d+)?$/.test(v)?"'"+v:v;
/* add rows at the end: Google picks the row, so two people saving at once never land on the same row */
/* the same rows sent to the same tab twice within a few seconds (a double click, a retry) are added once */
const APP_RECENT={};
async function appendRows(range,rows,opt={}){rows=rows.map(r=>r.map(safeV));if(PREVIEW)return 0;
  const ak=range+'|'+JSON.stringify(rows);if(APP_RECENT[ak]&&Date.now()-APP_RECENT[ak].t<10000)return APP_RECENT[ak].r0;
  /* one attendance row per person per day */
  if(/^'?Attendance'?!/.test(range)&&S.att){const dup=rows.find(r=>r[0]&&r[1]&&S.att.some(a=>normK(a.date)===normK(r[0])&&normK(a.name)===normK(r[1])));if(dup)throw new Error(`${dup[1]} already has an attendance row for ${dup[0]}.`)}
  const j=await api('/values/'+encodeURIComponent(range)+':append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE',{method:'POST',body:JSON.stringify({values:rows})});
  const m=String(j.updates&&j.updates.updatedRange||'').match(/!([A-Z]+)(\d+)/);if(!m)throw new Error('Google did not say where the new row went');const r0=+m[2];APP_RECENT[ak]={t:Date.now(),r0};
  if(opt.log!==false&&!LOGSKIP.test(range)){try{const sp=range.match(/^(.*)!/)[1],sheet=sp.replace(/^'|'$/g,''),hr=HEADROW[sheet]||1,[hd]=await batchGet([`${sp}!${hr}:${hr}`]);
    await logChanges(rows.map((v,i)=>({range:`${sp}!${m[1]}${r0+i}`,values:[v]})),{vals:[],heads:{[sheet]:(hd||[])[0]||[]}})}catch(e){}}
  return r0}
async function write(data,opt={}){
  if(PREVIEW)return;
  data=data.map(d=>({...d,values:d.values.map(r=>r.map(safeV))}));
  try{data=await guardRows(data)}catch(e){if(typeof dbFull==='function')dbFull();setTimeout(()=>loadAll(),300);throw e}
  if(typeof gdConflict==='function'&&!opt.force)await gdConflict(data);
  if(S._stale){S._stale=false;if(typeof dbFull==='function')dbFull();setTimeout(()=>{toast('The sheet was re-sorted. Refreshing so every row lines up.');loadAll()},1500)}
  const rs=opt.log===false?[]:data.filter(d=>!LOGSKIP.test(d.range));
  let before=null;
  if(rs.length){try{const sh=[...new Set(rs.map(d=>parseRange(d.range).sheet))];
    const got=await batchGet([...rs.map(d=>d.range),...sh.map(x=>`'${x}'!${HEADROW[x]||1}:${HEADROW[x]||1}`)]);
    before={vals:got.slice(0,rs.length),heads:Object.fromEntries(sh.map((x,i)=>[x,(got[rs.length+i]||[])[0]||[]]))}}catch(e){before=null}}
  const send=()=>api('/values:batchUpdate',{method:'POST',body:JSON.stringify({valueInputOption:'USER_ENTERED',data})});
  /* a tab that has run out of rows gets 500 more, then the save goes again */
  try{await send()}catch(e){const m=String(e.message).match(/Range \('?(.+?)'?!\w+\d*\) exceeds grid limits/);if(!m)throw e;await growSheet(m[1]);await send()}
  if(before)logChanges(rs,before).catch(()=>{});
  if(typeof gdAfter==='function')await gdAfter(data).catch(()=>{});
}
async function growSheet(title,n){const j=await api('?fields=sheets.properties(sheetId,title)');const sh=(j.sheets||[]).find(x=>x.properties.title===title);if(!sh)throw new Error('No tab named '+title);
  await api(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[{appendDimension:{sheetId:sh.properties.sheetId,dimension:'ROWS',length:n||500}}]})})}
/* ===== Approvals: past days and name changes ===== */
const jp=v=>{try{return JSON.parse(v||'{}')}catch(e){return {}}};
const snap=a=>({code:a.code||'',min:a.code==='Late'?String(a.min??''):'',exc:!!a.exc,doc:!!a.doc,note:a.note||''});
const attSheet=a=>a&&a.arch?"'Attendance Archive'":'Attendance';
function canSkipAppr(){return isAdmin()||canEditPaid()}
function attDue(date){const d=pd(date);if(!d)return 0;const x=new Date(d);x.setDate(x.getDate()+1);x.setHours((S.lists&&S.lists.due)||10,0,0,0);return +x}
function attLocked(date){return !canSkipAppr()&&Date.now()>attDue(date)}
function pendFor(type,key){return (S.appr||[]).find(x=>x.status==='Pending'&&x.type===type&&x.key===key)}
async function askAppr(type,key,from,to){const mine=(S.appr||[]).find(x=>x.status==='Pending'&&x.type===type&&x.key===key&&x.by===me),when=new Date().toLocaleString('en-US');
  const apTxt=v=>v&&typeof v==='object'?[v.code,v.note,v.name,v.start,v.date,(v.steps||[]).join(', ')].filter(Boolean).join(' · '):String(v||''),apRec=String(key).includes('|')?String(key).split('|').slice(1).join('|')+' ('+String(key).split('|')[0]+')':String(key);
  if(mine){mine.to=to;mine.at=when;if(!PREVIEW)await write([{range:`Approvals!E${mine.row}:G${mine.row}`,values:[[JSON.stringify(to),me,when]]}],{log:false});logAdd([['Approvals',apRec,'Asked for approval again ('+type+')',apTxt(from),apTxt(to)]]);return mine}
  const x={id:'A-'+Date.now().toString(36),type,key,from,to,by:me,at:when,status:'Pending',dby:'',dat:''};
  logAdd([['Approvals',apRec,'Asked for approval ('+type+')',apTxt(from),apTxt(to)]]);
  x.row=PREVIEW?Math.max(1,...(S.appr||[]).map(y=>y.row))+1:await appendRows('Approvals!A:J',[[x.id,type,key,JSON.stringify(from),JSON.stringify(to),me,when,'Pending','','']],{log:false});
  (S.appr=S.appr||[]).push(x);return x}
async function applyAtt(name,date,to,by){let a=S.att.find(x=>x.name===name&&x.date===date);if(!a&&!S.archLoaded&&pd(date)<archCut()){await loadArchive();a=S.att.find(x=>x.name===name&&x.date===date)}
  if(!a){const r=PREVIEW?Math.max(2,...S.att.map(x=>x.row))+1:await appendRows('Attendance!A3:B',[[date,name]]);a={row:r,date,name,code:'',min:'',exc:false,doc:false,note:'',by:''};S.att.push(a)}
  const was=a.code;Object.assign(a,{code:to.code,min:to.code==='Late'?to.min:'',exc:!!to.exc,doc:!!to.doc,note:to.note||'',by});
  await write([{range:`${attSheet(a)}!E${a.row}:J${a.row}`,values:[[a.code,a.min,a.exc,a.doc,a.note,by]]}]);a._o=snap(a);
  if(to.why){const ir=PREVIEW?Math.max(1,...S.issues.map(x=>x.row))+1:await appendRows("'Driver Issues'!A:B",[[date,name]]),wtxt=`${to.why}: ${to.what} (lost: 1 day) - taken by ${by}`;
    await write([{range:`'Driver Issues'!D${ir}:I${ir}`,values:[['Compliance',wtxt,'','','Closed',date]]}]);S.issues.push({row:ir,date,name,type:'Compliance',what:wtxt,action:'',mgr:'',open:'Closed',closed:date})}
  if(a.code==='Terminated'&&was!=='Terminated')await termFromAtt(a,true);if(typeof discSync==='function')discSync(a.name);return a}
/* rename a person everywhere their name is stored */
/* Database: every record carries the person's ID, and a name change on People updates the name on all of them in the same save
   (attendance, issues, check-ins, misses, defects, trailers, route changes, tasks, nightly check, incoming, approvals, to-do history, Settings lists).
   So the hub saves the People name once and reloads (12/23, audit 2 #2). The old cell-by-cell rename below is only for the sheet hub. */
async function renameEverywhere(from,to){if(!PREVIEW&&typeof DBC!=='undefined'){const p=person(from);if(!p)throw new Error(from+' is not on People');
    const n=S.att.filter(a=>a.name===from).length+S.issues.filter(i=>i.name===from).length+((typeof CI!=='undefined'&&CI.rows)||[]).filter(x=>x.name===from).length;
    await write([{range:`People!B${p.row}`,values:[[to]]}]);renameLocal(from,to);setTimeout(()=>{if(typeof loadAll==='function')loadAll()},2500);return n}
  if(PREVIEW){S.att.forEach(a=>{if(a.name===from)a.name=to});S.issues.forEach(i=>{if(i.name===from)i.name=to});const p=person(from);if(p)p.name=to;return 0}
  const [pc,ac,arc,ic,nc,oc,cic,rce,rcf,cmc,dfj,tkh]=await batchGet(['People!B2:B','Attendance!B3:B',"'Attendance Archive'!B3:B","'Driver Issues'!B2:B",'Incoming!B2:B','Settings!H2:H300',
    "'Check-ins'!F2:F","'Route changes'!E2:E","'Route changes'!F2:F","'Check-in misses'!C2:C",'Defects!J2:J','Tasks!H2:H']);
  const data=[],hit=(col,start,sh,c)=>(col||[]).forEach((r,i)=>{if(String(r[0]||'')===from)data.push({range:`${sh}!${c}${i+start}`,values:[[to]]})});
  hit(pc,2,'People','B');hit(ac,3,'Attendance','B');hit(arc,3,"'Attendance Archive'",'B');hit(ic,2,"'Driver Issues'",'B');hit(nc,2,'Incoming','B');hit(oc,2,'Settings','H');
  hit(cic,2,"'Check-ins'",'F');hit(rce,2,"'Route changes'",'E');hit(rcf,2,"'Route changes'",'F');hit(cmc,2,"'Check-in misses'",'C');hit(dfj,2,'Defects','J');hit(tkh,2,'Tasks','H');
  if(data.length)await api('/values:batchUpdate',{method:'POST',body:JSON.stringify({valueInputOption:'RAW',data})});
  const when=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  try{await api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:[[when,me||'','People',to,'Name (changed everywhere: '+data.length+' cells)',from,to]]})})}catch(e){}
  renameLocal(from,to);return data.length}
/* the names on this page follow at once (the database or the sheet has already been changed) */
function renameLocal(from,to){S.att.forEach(a=>{if(a.name===from)a.name=to});S.issues.forEach(i=>{if(i.name===from)i.name=to});S.inc&&S.inc.forEach(i=>{if(i.name===from)i.name=to});const p=person(from);if(p)p.name=to;
  if(typeof CI!=='undefined'&&CI.rows)CI.rows.forEach(x=>{if(x.name===from)x.name=to});if(typeof RC!=='undefined'){RC.rows.forEach(x=>{if(x.orig===from)x.orig=to;if(x.driver===from)x.driver=to});RC.ver++}
  if(typeof CM!=='undefined'&&CM.rows)CM.rows.forEach(x=>{if(x.name===from)x.name=to});if(typeof CI!=='undefined'&&CI.defs)CI.defs.forEach(x=>{if(x.name===from)x.name=to});
  const lo=from.toLowerCase();if(S.overrides&&S.overrides[lo]){S.overrides[to.toLowerCase()]={...S.overrides[lo],name:to};delete S.overrides[lo]}if(view.who===from)view.who=to}
async function decideAppr(id,ok){const x=(S.appr||[]).find(y=>y.id===id);if(!x||x.status!=='Pending'||!(typeof isApprover==='function'?isApprover():isAdmin()))return;if(!isAdmin()&&String(x.by||'').toLowerCase()===String(me||'').toLowerCase()){toast('Someone else has to approve your own request');return}const by=(x.by||'').split('@')[0];
  try{if(ok){if(x.type==='att'){const [d,...n]=x.key.split('|'),ch=apprStale(x);if(ch)throw new Error(`${n.join('|')}'s ${d} changed since this was asked (now ${ch}). Reject it, and have them ask again if it still needs changing.`);await applyAtt(n.join('|'),d,x.to,by+' (ok by '+String(me).split('@')[0]+')')}
      else if(x.type==='cov'&&typeof covApplyAppr==='function')await covApplyAppr(x);
      else if(x.type==='nostart'){const t=x.to||{},p=person(t.name);if(!p)throw new Error(t.name+' is not on People');await scGone(p,t.note||'',by)}
      else if(x.type==='step'){const t=x.to||{},s=stepState(t.name);if(s.last&&pd(t.date)<pd(s.last.date))throw new Error('a later step is already on record for '+t.name);for(const st of (t.steps||[]))await addStep('drv',t.name,t.date,st,t.what,t.mgr,'Entered after the fact by '+by+', approved by '+String(me).split('@')[0])}
      else if(/^ci(step|ours)$/.test(x.type)&&typeof cmApprove==='function')await cmApprove(x);
      else if(x.type==='rename'){if(S.people.some(p=>p.name.toLowerCase()===String(x.to.name).toLowerCase()))throw new Error(x.to.name+' is already on People');await renameEverywhere(x.from.name,x.to.name)}}
    const when=new Date().toLocaleString('en-US');x.status=ok?'Approved':'Rejected';x.dby=me;x.dat=when;
    if(!PREVIEW)await write([{range:`Approvals!H${x.row}:J${x.row}`,values:[[x.status,me,when]]}],{log:false});if(/^ci(step|ours)$/.test(x.type)&&typeof cmSetStatus==='function')await cmSetStatus(x.id,ok?'Done':'Rejected');logAdd([['Approvals',String(x.key).split('|').slice(1).join('|')||x.key,x.status+' ('+x.type+')','Asked by '+by,x.status]]);toast(ok?'Approved and saved':'Rejected');render()}
  catch(e){toast('Not done: '+e.message)}}
/* 12/23 review: what the day says now, if it isn't what it said when the change was asked for */
function apprStale(x){if(x.type!=='att')return '';const [d,...n]=x.key.split('|'),a=S.att.find(y=>y.name===n.join('|')&&y.date===d),f=x.from||{},now=a?((a._o?a._o.code:a.code)||''):'';/* last saved code, not an unsaved edit on screen */
  return now!==(f.code||'')?(now||'blank'):''}
function apprText(x){if(x.type==='cov'&&typeof covApprText==='function')return covApprText(x);if(/^ci(step|ours)$/.test(x.type)&&typeof cmApprText==='function')return cmApprText(x);if(x.type==='nostart'){const t=x.to||{};return `Not coming: <b>${esc(t.name)}</b> (start date ${esc(t.start||'')}) · by ${esc(String(x.by).split('@')[0])}${t.note?`<br><span class="sub" style="margin:0">${esc(t.note)}</span>`:''}`}
  if(x.type==='step'){const t=x.to||{};return `Step already done: <b>${esc(t.name)}</b> · <b>${esc((t.steps||[]).join(' + '))}</b> on ${esc(t.date)} by ${esc(t.mgr)}<br><span class="sub" style="margin:0">${esc(t.what||'')}</span>`}
  if(x.type==='rename')return `Change name <b>${esc(x.from.name)}</b> → <b>${esc(x.to.name)}</b>`;
  const [d,...n]=x.key.split('|'),f=x.from||{},t=x.to||{},c=o=>(o.code||'blank')+(o.code==='Late'&&o.min?` (${o.min} min)`:'')+(o.exc?', excused':'')+(o.doc?', Dr note':'');
  const st=apprStale(x);
  return `${st?`<span class="tag bad">Changed since asked: now ${esc(st)}</span> `:''}<b>${esc(n.join('|'))}</b> · ${esc(d)}: ${esc(c(f))} → <b>${esc(c(t))}</b>${(t.note||'')!==(f.note||'')?`<br><span class="sub" style="margin:0">Note: ${esc(t.note||'(blank)')}</span>`:''}${t.why?`<br><span class="sub" style="margin:0">Take compliance: ${esc(t.why)}, ${esc(t.what)}</span>`:''}`}
function apprCard(){const L=(S.appr||[]).filter(x=>x.status==='Pending'&&(isAdmin()||String(x.by||'').toLowerCase()!==String(me||'').toLowerCase()));if(!(typeof isApprover==='function'?isApprover():isAdmin()))return '';if(!L.length)return view.tab==='settings'?'<div class="card spad"><h2 class="sh">Approvals</h2><p class="sub" style="margin:0">Nothing waiting on you or Erik.</p></div>':'';
  return `<div class="card spad" style="border-left:5px solid var(--gold)"><h2 class="sh">Waiting for your approval <span class="pill">${L.length}</span></h2><p class="sub" style="margin:0 0 8px">Changes to closed days and name changes. Nothing changes until you approve.</p>
  <div class="scroll"><table class="t"><thead><tr><th>Change</th><th>Asked by</th><th>When</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td>${apprText(x)}</td><td>${esc(String(x.by).split('@')[0])}</td><td style="white-space:nowrap">${esc(x.at)}</td><td style="white-space:nowrap;text-align:right"><button class="btn red sm" data-appr="${esc(x.id)}" data-ok="1">Approve</button> <button class="btn ghost sm" data-appr="${esc(x.id)}" data-ok="0">Reject</button></td></tr>`).join('')}</tbody></table></div></div>`}
/* ===== Attendance archive: older than 90 days lives on its own tab ===== */
const ARCH_DAYS=90;
function archCut(){const d=pd(todayStr());d.setDate(d.getDate()-ARCH_DAYS);return d}
async function loadArchive(){if(S.archLoaded||S.archBusy)return;S.archBusy=true;
  try{if(!PREVIEW){const [v]=await batchGet(["'Attendance Archive'!A3:N"]);S.att=S.att.filter(a=>!a.arch);(v||[]).forEach((r,ix)=>{if(!r[1])return;const a={row:ix+3,arch:true,date:String(r[0]||''),name:r[1]||'',code:r[4]||'',min:r[5]??'',exc:b(r[6]),doc:b(r[7]),note:r[8]||'',by:r[9]||'',cover:r[13]||''};a._o=snap(a);S.att.push(a)})}
    S.archLoaded=true}catch(e){S.archErr=e.message}finally{S.archBusy=false}
  if(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;render()}
async function archiveNow(){if(!isAdmin()||PREVIEW)return;const cut=archCut();
  const [rows]=await batchGet(['Attendance!A3:N']);const old=[];(rows||[]).forEach((r,i)=>{const d=pd(String(r[0]||''));if(r[1]&&d&&d<cut)old.push({r:i+3,v:r})});
  if(!old.length){toast('Nothing older than '+ARCH_DAYS+' days to archive.');return}
  if(!confirm(`Move ${old.length} attendance rows older than ${fd(cut)} to the Attendance Archive tab? They stay in pay, points and Driver Lookup.`))return;
  const r0=await appendRows("'Attendance Archive'!A3:B",old.map(x=>[x.v[0],x.v[1]]),{log:false});
  const ef=old.map((x,i)=>({range:`'Attendance Archive'!E${r0+i}:J${r0+i}`,values:[[x.v[4]??'',x.v[5]??'',b(x.v[6]),b(x.v[7]),x.v[8]??'',x.v[9]??'']]})).concat(old.map((x,i)=>x.v[13]?{range:`'Attendance Archive'!N${r0+i}:N${r0+i}`,values:[[x.v[13]]]}:null).filter(Boolean));
  for(let i=0;i<ef.length;i+=500)await api('/values:batchUpdate',{method:'POST',body:JSON.stringify({valueInputOption:'USER_ENTERED',data:ef.slice(i,i+500).map(d=>({...d,values:d.values.map(r=>r.map(safeV))}))})});
  const ss=await api('?fields=sheets(properties(sheetId,title))'),sid=ss.sheets.find(x=>x.properties.title==='Attendance').properties.sheetId;
  const rs=old.map(x=>x.r).sort((a,b)=>b-a),grp=[];rs.forEach(r=>{const g=grp[grp.length-1];if(g&&g.s===r+1)g.s=r;else grp.push({s:r,e:r})});
  await api(':batchUpdate',{method:'POST',body:JSON.stringify({requests:grp.map(g=>({deleteDimension:{range:{sheetId:sid,dimension:'ROWS',startIndex:g.s-1,endIndex:g.e}}}))})});
  if(typeof dvBump==='function')dvBump(`Archived ${old.length} attendance rows`);
  try{await api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:[[new Date().toLocaleString('en-US'),me,'Attendance','Archive','Moved rows older than '+fd(cut),String(old.length)+' rows','Attendance Archive']]})})}catch(e){}
  toast(old.length+' rows archived');if(typeof dbFull==='function')dbFull();loadAll()}
/* ===== Change history ===== */
const HEADROW={Attendance:2,'Attendance Archive':2};
function colNum(c){return c.split('').reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)}
function parseRange(r){const m=String(r).match(/^(.*)!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);return {sheet:m[1].replace(/^'|'$/g,''),c:colNum(m[2]),r:+m[3]}}
function normV(v){let x=v===true?'TRUE':v===false?'FALSE':String(v??'');x=x.replace(/^'/,'').trim();if(/^(true|false)$/i.test(x))x=x.toUpperCase();
  /* "$150.00" and "150" are the same number: don't log a change */if(/^-?\$?[\d,]+(\.\d+)?$/.test(x)&&/\d/.test(x))x=String(+x.replace(/[$,]/g,''));return x}
function recordOf(sheet,row,cells){
  if(sheet==='People'){const p=S.people.find(x=>x.row===row);return p?p.name:(cells[2]||'')}
  if(sheet==='Attendance'||sheet==='Attendance Archive'){const ar=sheet!=='Attendance',a=S.att.find(x=>x.row===row&&!!x.arch===ar);return a?`${a.name} (${a.date})`:[cells[2],cells[1]?'('+cells[1]+')':''].join(' ').trim()}
  if(sheet==='Driver Issues'){const i=S.issues.find(x=>x.row===row);return i?`${i.name} (${i.date})`:[cells[2],cells[1]?'('+cells[1]+')':''].join(' ').trim()}
  return sheet+' row '+row}
async function logChanges(rs,before){
  const when=new Date().toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),who=me||'';
  const out=[];
  rs.forEach((d,i)=>{const {sheet,c,r}=parseRange(d.range),old=before.vals[i]||[],head=before.heads[sheet]||[];
    d.values.forEach((row,ri)=>{const cells={};row.forEach((v,ci)=>cells[c+ci]=normV(v));
      const rec=recordOf(sheet,r+ri,cells)||(sheet==='Settings'||sheet==='Lists'?(normV((old[ri]||[])[0])||cells[c]||''):'');
      row.forEach((v,ci)=>{const nv=normV(v),ov=normV((old[ri]||[])[ci]);if(nv===ov||(['','FALSE'].includes(nv)&&['','FALSE'].includes(ov)))return;
        const col=c+ci;if(sheet==='People'&&col===28)return; // internal key
        out.push([when,who,sheet,rec,String(head[col-1]||'Column '+col),ov,nv])})})});
  if(!out.length)return;
  await api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:out})});
  if(S.log)S.log.push(...out.map(x=>({when:x[0],who:x[1],sheet:x[2],rec:x[3],field:x[4],was:x[5],now:x[6]})));
}
async function loadLog(){if(PREVIEW){S.log=S.log||[];return}
  const [v]=await batchGet(["'Change Log'!A2:G"]);S.log=(v||[]).map(x=>({when:String(x[0]||''),who:x[1]||'',sheet:x[2]||'',rec:x[3]||'',field:x[4]||'',was:String(x[5]??''),now:String(x[6]??'')}))}
function logTable(list,showRec){return `<div class="scroll"><table class="t"><thead><tr><th>When</th><th>Changed by</th>${showRec?'<th>Record</th>':''}<th>What</th><th>Was</th><th>Now</th></tr></thead><tbody>
  ${list.map(x=>`<tr><td style="white-space:nowrap">${esc(x.when)}</td><td>${esc(String(x.who).split('@')[0])}</td>${showRec?`<td>${esc(x.rec)}</td>`:''}<td>${esc(x.sheet==='People'?x.field:x.sheet+': '+x.field)}</td><td class="nt" style="color:var(--mute)">${esc(x.was)||'<i>blank</i>'}</td><td class="nt"><b>${esc(x.now)||'<i>blank</i>'}</b></td></tr>`).join('')||`<tr><td colspan="${showRec?6:5}" class="empty">No changes recorded yet. Changes are recorded from Dec 14, 2026 on.</td></tr>`}</tbody></table></div>`}

/* ===== Load ===== */
/* waits between start-up jobs kept Google Sheets under its request limit; the database doesn't need them */
const ldGap=ms=>typeof DBC!=='undefined'?30:ms;
async function loadAll(){
  banner('Loading…');
  try{
    const [p,a,i,l,x,pr,ov,rt,inc,ap]=await batchGet(['People!A2:AN','Attendance!A3:N',"'Driver Issues'!A2:M",'Lists!A1:V30','Settings!A2:B','Settings!D2:F60','Settings!H2:K300','Routes!A1:A400','Incoming!A2:P500','Approvals!A2:K3000']);
    S.appr=(ap||[]).map((r,ix)=>({row:ix+2,id:r[0]||'',type:r[1]||'',key:r[2]||'',from:jp(r[3]),to:jp(r[4]),by:r[5]||'',at:String(r[6]||''),status:r[7]||'',dby:r[8]||'',dat:String(r[9]||''),note:r[10]||''})).filter(x=>x.id);S.archLoaded=false;S.archBusy=false;
    S.inc=(inc||[]).map((r,ix)=>({_raw:r,row:ix+2,key:r[0]||'',name:r[1]||'',epos:r[2]||'',group:r[3]||'',pos:r[4]||'',via:r[5]||'',loc:r[6]||'',status:r[7]||'',start:String(r[8]||''),last:String(r[9]||''),dec:r[10]||'',by:r[11]||'',when:String(r[12]||''),ds:String(r[13]||''),conf:String(r[14]||''),hs:String(r[15]||'')})).filter(x=>x.name);
    takeSharedRoutes(rt);
    S.cfg={};(x||[]).forEach(r=>{if(r[0])S.cfg[String(r[0]).trim().toLowerCase()]=String(r[1]||'').trim()});
    S.rates={};(pr||[]).forEach(r=>{if(r[0])S.rates[String(r[0]).trim().toLowerCase()]={label:String(r[0]).trim(),base:num(r[1]),comp:num(r[2])}});
    S.overrides={};(ov||[]).forEach(r=>{if(r[0])S.overrides[String(r[0]).trim().toLowerCase()]={name:String(r[0]).trim(),base:num(r[1]),comp:num(r[2]),note:r[3]||''}});
    S.people=p.map((r,ix)=>[r,ix+2]).filter(x=>x[0][1]).map(([r,row])=>Object.assign(rowToPerson(r,row),{_raw:r})); /* keep the real sheet row: blank rows in the middle must not shift anyone */
    S._loadedAt=Date.now();S.att=a.map((r,ix)=>({row:ix+3,date:String(r[0]||''),name:r[1]||'',code:r[4]||'',min:r[5]??'',exc:b(r[6]),doc:b(r[7]),note:r[8]||'',by:r[9]||'',cover:r[13]||''})).filter(x=>x.name);S.att.forEach(a=>a._o=snap(a));setTimeout(()=>{if(ROSTER_PG.some(canTab))loadArchive()},ldGap(1500));
    S.issues=i.map((r,ix)=>({_raw:r,row:ix+2,date:String(r[0]||''),name:r[1]||'',type:r[3]||'',what:r[4]||'',action:r[5]||'',mgr:r[6]||'',open:r[7]||'',closed:String(r[8]||''),note:String(r[10]||''),reason:String(r[11]||''),signed:String(r[12]||'')})).filter(x=>x.name);
    S.lists=parseLists(l);S.lists.raw=l;
    if(view.tab==='settings'&&!isAdmin())view.tab='att';
    banner('');
    if(ROSTER_PG.some(canTab))await ensureToday();
    render();renderWho();tdAuto();if(typeof taLoad==='function')taLoad();if(typeof afLoad==='function')afLoad();if(typeof cmLoad==='function')cmLoad().then(()=>{if(document.getElementById('tdBox'))tdRedraw()});if(typeof dsDaily==='function')dsDaily();setTimeout(()=>{try{schedApply()}catch(e){}},ldGap(1500));setTimeout(()=>{try{peScan()}catch(e){}},ldGap(4000));setTimeout(()=>{try{dmIngest()}catch(e){}},ldGap(9000));
  }catch(e){banner('Could not load the sheet: '+e.message,true)}
}
function rowToPerson(r,row){
  const g=k=>r[k]??'';
  return {row,id:g(0),name:g(1),status:g(2),group:g(3),position:g(4),start:String(g(5)),via:g(6),empId:String(g(7)),login:g(8),hire:String(g(9)),term:String(g(10)),reason:g(11),rehire:b(g(12)),cdl:String(g(13)),dot:String(g(14)),daysOff:g(15),phone:g(16),email:g(17),ec:g(18),ecPhone:g(19),uniform:g(20),fuel:String(g(21)),samsara:b(g(22)),rp:b(g(23)),notes:g(25),review:g(26),key:g(27),work:g(28),keep:String(g(29)),cont:String(g(30)),offb:String(g(31)),scheck:String(g(32)),home:String(g(34)),cover:String(g(35)),tfrom:String(g(36)),tto:String(g(37)),onb:String(g(38)),leave:String(g(39))};
}
function parseLists(l){
  const col=c=>l.slice(1).map(r=>r[c]).filter(v=>v!==undefined&&v!=='');
  const codes={};l.slice(1).forEach(r=>{if(r[6])codes[r[6]]={worked:r[7]==='Yes',comp:r[8]==='Yes',train:r[9]==='Yes',pts:+r[10]||0}});
  const set={};l.slice(1).forEach(r=>{if(r[16])set[r[16]]=r[17]});
  const levels=l.slice(1).filter(r=>r[19]!==undefined&&r[19]!=='').map(r=>({from:+r[19],level:r[20],todo:r[21]}));
  return {status:col(0),group:col(1),position:col(2),start:col(3),via:col(4),reason:col(5),itype:col(11),action:col(12),oc:col(13),managers:col(14),codes,
    flat:+set['Daily flat pay']||1000/6,comp:+set['Daily compliance pay']||500/6,train:+set['Daily training pay']||150,flatCap:+set['Flat pay weekly cap']||1000,compCap:+set['Compliance pay weekly cap']||500,lookback:+set['Points look back (days)']||365,due:+set['Attendance due by (hour, 24h)']||10,levels,hol:String(set['Holidays']||''),holWork:String(set['Holiday: who works']??'Shuttle')};
}

/* Daily rows: every Active person gets a row for each day from the launch date (last 7 days at most).
   Day shift is off on Sunday; shuttles / night shift are off on Saturday (their row is the night that starts on that date). */
function dayList(){const out=[],t=pd(todayStr()),l=pd(LAUNCH);for(let i=6;i>=0;i--){const d=new Date(t);d.setDate(d.getDate()-i);if(d>=l)out.push(d)}return out}
const WORKC=codesOf('present');
function isOffDay(name,date){const p=person(name),d=pd(date);return !!(p&&d&&(offByRule(p,d)||offByPerson(p,d)))}
function shiftStart(name,date){const p=person(name)||{},d=pd(date);if(!d)return null;const m=mins(p.start);if(!(m<9999))return null;const x=new Date(d);if(m<180)x.setDate(x.getDate()+1);x.setMinutes(m);return x}
function notStarted(a){const s=shiftStart(a.name,a.date);return !!s&&Date.now()<s.getTime()-3600e3}
function offOk(a,code){
  /* training before the hire paperwork is done: a reminder only (Dave 12/24) */
  if(code==='Training'&&typeof onbPaperOpen==='function'){const p=person(a.name);if(p&&onbPaperOpen(p)){const c=onbCount(p);if(!confirm(`${a.name}'s hire paperwork isn't finished (${c.paperLeft} step${c.paperLeft===1?'':'s'} left: ${c.paperNames.slice(0,3).join(', ')}). Make sure it's all done before they train in a truck.\n\nMark Training anyway?`))return false}}
  if(WORKC.includes(code)&&notStarted(a)&&!confirm(`${a.name}'s shift (${isNight(person(a.name)||{})?pd(a.date).toLocaleDateString('en-US',{weekday:'short'})+' night':a.date}) hasn't started yet. Mark ${code} anyway?`))return false;if(!WORKC.includes(code)||!isOffDay(a.name,a.date))return true;return confirm(`${a.name} is scheduled off on ${pd(a.date).toLocaleDateString('en-US',{weekday:'long'})} ${a.date}. Mark ${code} anyway?`)}
/* Holidays (Dave 12/24): Settings › Rules lists the dates. Everyone is Scheduled Off that day except positions named in
   "who works" (Shuttle by default: shuttles come in the night before and run the relay). Feeds due that day aren't late. */
function holList(){return String((S.lists&&S.lists.hol)||'').split(/[;\n]+/).map(s=>{const m=s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(.*)$/);return m?{d:`${+m[1]}/${+m[2]}/${m[3]}`,n:m[4].trim()||'Holiday'}:null}).filter(Boolean)}
function holOn(d){if(!d)return null;const ds=typeof d==='string'?d.replace(/\b0(\d)/g,'$1'):fd(d);return holList().find(h=>h.d===ds)||null}
function holWorks(p){const w=String((S.lists&&S.lists.holWork)||'').split(',').map(s=>s.trim()).filter(Boolean);return !!p&&w.some(x=>String(p.position||'').toLowerCase().includes(x.toLowerCase()))}
/* a night shift (shuttle) serves the next day: its holiday is the night before the holiday (Dave 12/27/2026) */
function holOff(p,d){let x=d;if(p&&typeof isNight==='function'&&isNight(p)&&d){x=typeof d==='string'?pd(d):new Date(d);if(x){x=new Date(x);x.setDate(x.getDate()+1)}}const h=holOn(x);return h&&!holWorks(p)?h:null}
function rowFor(p,d){const off=offByRule(p,d)||offByPerson(p,d),lv=typeof lvCur==='function'?lvCur(p):null,leave=p.status==='On leave'&&(!lv||lvCovers(lv,d));
  /* on leave (Dave 12/24): filled FMLA / T-191, excused, with the leave's note, until the return date */
  const code=off?'Scheduled Off':(leave?'FMLA':'');if(!code){const h=holOff(p,d);if(h)return {code:'Scheduled Off',note:'Holiday: '+h.n,by:'Schedule',exc:false}}
  return {code,note:leave&&!off?((lv&&lv.note)||'On leave'):'',by:code?(leave&&!off&&lv?'Leave':'Schedule'):'',exc:!!(leave&&!off)}}
async function ensureToday(){
  const days=dayList(); if(!days.length)return;
  // Rows already there but still blank on someone's day off: mark them off too
  const dset=new Set(days.map(fd)), fix=S.att.filter(a=>dset.has(a.date)&&!a.code&&!a.by&&person(a.name)&&(offByRule(person(a.name),pd(a.date))||offByPerson(person(a.name),pd(a.date))));
  S.att.filter(a=>dset.has(a.date)&&!a.code&&!a.by&&person(a.name)&&!fix.includes(a)&&!(person(a.name).status==='On leave')&&holOff(person(a.name),pd(a.date))).forEach(a=>{const h=holOff(person(a.name),pd(a.date));a.note=a.note||('Holiday: '+(h?h.n:'holiday'));fix.push(a)});
  if(fix.length){fix.forEach(a=>{a.code='Scheduled Off';a.by='Schedule'});
    if(!PREVIEW)await write(fix.map(a=>({range:`Attendance!E${a.row}:J${a.row}`,values:[['Scheduled Off','',a.exc,a.doc,a.note,'Schedule']]})),{log:false});}
  /* blank rows on a leave day: fill them like a new row would be (Dave 12/24) */
  if(typeof lvCur==='function'){const lf=S.att.filter(a=>dset.has(a.date)&&!a.code&&!a.by&&person(a.name)&&lvCovers(lvCur(person(a.name)),pd(a.date))&&!isOffDay(a.name,a.date));
    if(lf.length){lf.forEach(a=>{const c=lvCur(person(a.name));a.code='FMLA';a.exc=true;a.note=c.note||'On leave';a.by='Leave'});
      if(!PREVIEW)await write(lf.map(a=>({range:`Attendance!E${a.row}:J${a.row}`,values:[['FMLA','',true,a.doc,a.note,'Leave']]})),{log:false});}}
  const act=S.people.filter(p=>p.status==='Active'||p.status==='On leave');
  /* no rows for days before someone's hire date (Dave 12/22: new hires were getting rows for the days before they started) */
  const before=(p,d)=>{const h=pd(p.hire);return !!h&&d<h};
  const missing=have=>{const add=[];days.forEach(d=>{const ds=fd(d);act.forEach(p=>{if(!before(p,d)&&!have.has(ds+'|'+p.name))add.push([d,p])})});return add};
  if(PREVIEW){let r=Math.max(2,...S.att.map(a=>a.row));missing(new Set(S.att.map(a=>a.date+'|'+a.name))).forEach(([d,p])=>{const x=rowFor(p,d);S.att.push({row:++r,date:fd(d),name:p.name,code:x.code,min:'',exc:!!x.exc,doc:false,note:x.note,by:x.by})});return}
  if(!missing(new Set(S.att.map(a=>a.date+'|'+a.name))).length)return;
  const [fresh]=await batchGet(['Attendance!A3:B']); // re-read right before adding, in case someone else just did it
  const add=missing(new Set(fresh.map(r=>String(r[0])+'|'+r[1]))); if(!add.length)return loadAll();
  const r0=await appendRows('Attendance!A3:B',add.map(([d,p])=>[fd(d),p.name]),{log:false});
  const data=[];
  add.forEach(([d,p],i)=>{const r=r0+i,x=rowFor(p,d),ds=fd(d);
    data.push({range:`Attendance!E${r}:J${r}`,values:[[x.code,'',!!x.exc,false,x.note,x.by]]});
    S.att.push({row:r,date:ds,name:p.name,code:x.code,min:'',exc:!!x.exc,doc:false,note:x.note,by:x.by})});
  await write(data,{log:false});
  /* two people opening the hub at the same moment can both add the same day: keep the first copy, clear the rest */
  try{const [chk]=await batchGet(['Attendance!A3:B']);const seen=new Set(),dup=[];chk.forEach((rw,i)=>{if(!rw[1])return;const k=String(rw[0])+'|'+rw[1];if(seen.has(k)){if(i+3>=r0)dup.push(i+3)}else seen.add(k)});
    if(dup.length){await write(dup.flatMap(r=>[{range:`Attendance!A${r}:B${r}`,values:[['','']]},{range:`Attendance!E${r}:J${r}`,values:[['','','','','','']]}]),{log:false});S.att=S.att.filter(a=>!dup.includes(a.row))}}catch(e){}
  toast(add.length+' rows added');
}

/* ===== Calculations ===== */
function pointsFor(name,asOf=new Date()){
  const L=S.lists, from=new Date(asOf); from.setDate(from.getDate()-L.lookback);
  return attOccRows(name,from,asOf).reduce((s,x)=>s+x.pts,0);
}
/* HR 5.00: Call Outs on back-to-back work days (up to 3, days off in between don't break it) all with the Dr note box ticked count as ONE occurrence.
   No note = each day counts. Returns the counted rows: {a, pts} (pts 0 for the 2nd/3rd day of a noted run). */
function attOccRows(name,from,asOf=new Date()){const L=S.lists,out=[];let run=null;
  S.att.filter(a=>a.name===name&&!a.exc&&((L.codes[a.code]||{}).pts||0)>0).map(a=>({a,d:pd(a.date)})).filter(x=>x.d&&x.d>=from&&x.d<=asOf).sort((x,y)=>x.d-y.d).forEach(({a,d})=>{
    const p=(L.codes[a.code]||{}).pts||0;
    if(a.code==='Call Out'&&a.doc){if(run&&run.n<3&&attNextDay(name,run.d,d)){run.n++;run.d=d;out.push({a,pts:0,grouped:true});return}run={n:1,d};out.push({a,pts:p});return}
    run=null;out.push({a,pts:p})});
  return out}
/* true when nothing but days off sit between two dates (so they're back-to-back work days) */
function attNextDay(name,d1,d2){const x=new Date(d1);x.setDate(x.getDate()+1);let guard=0;
  while(x<d2&&guard++<7){const ds=fd(x),r=S.att.find(a=>a.name===name&&a.date===ds);if(!(isOffDay(name,ds)||(r&&r.code==='Scheduled Off')))return false;x.setDate(x.getDate()+1)}
  return fd(x)===fd(d2)}
function levelFor(p){let r=S.lists.levels[0]||{level:'OK',todo:''};S.lists.levels.forEach(l=>{if(p>=l.from)r=l});return r}
/* compliance days a Compliance issue takes: "(lost: 3 days)" = 3, "(lost: All Week)" = the whole week, no tag = 1 day, an "Add …" note = none */
function compDaysLost(i){const t=String(i.what||''),m=t.match(/\(lost:\s*([^)]*)\)/i);if(!m)return /^\s*add\b/i.test(t)?0:1;if(/all\s*week/i.test(m[1]))return 6;const n=m[1].match(/(\d+)/);return n?Math.max(1,+n[1]):1}
function payFor(name,weekEnd){
  const L=S.lists,end=pd(weekEnd),start=new Date(end);start.setDate(start.getDate()-6);
  const rows=S.att.filter(a=>{const d=pd(a.date);return a.name===name&&d&&d>=start&&d<=end});
  const c=k=>rows.filter(a=>(L.codes[a.code]||{})[k]).length;
  const worked=c('worked'),train=c('train'),compDays=c('comp');
  const lost=S.issues.filter(i=>{const pw=String(i.what||'').match(/taken from pay week ending (\d{1,2}\/\d{1,2}\/\d{4})/),d=pw?pd(pw[1]):pd(i.date);return i.name===name&&i.type==='Compliance'&&d&&d>=start&&d<=end}).reduce((a,i)=>a+compDaysLost(i),0);
  const p=person(name)||{},estes=p.via==='Estes';
  /* position decides (Dave 12/28): a trainee gets no compliance pay, whatever the code */
  const trn=/trainee/i.test(p.position||'');
  const rt=rateFor(p);
  const flat=estes?Math.min(rt.base,worked*rt.base/6):0, comp=estes&&!trn?Math.min(rt.comp,Math.max(0,compDays-lost)*rt.comp/6):0, tr=estes?train*L.train:0;
  return {name,group:p.group,position:p.position||'',via:p.via,worked,train,compDays,lost,flat,comp,tr,total:flat+comp+tr,blank:rows.filter(a=>!a.code&&!notStarted(a)&&!(typeof preStart==='function'&&preStart(a,p))).length};
}
const num=v=>+String(v??'').replace(/[$,\s]/g,'')||0;
function rateFor(p){const o=(S.overrides||{})[String(p.name||'').trim().toLowerCase()];if(o)return o;const R=S.rates||{},k=String(p.position||'').trim().toLowerCase(),L=S.lists;return R[k]||R['default']||{base:L.flatCap,comp:L.compCap}}
const money=v=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

