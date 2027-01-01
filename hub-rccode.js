/* ===== Ask at coding time when Attendance and Routing don't line up (Dave 12/28/2026) =====
   When someone codes one person (not a bulk "Mark these Routed") for today, and today's route file is in:
   - coded Routed / Late / Other - Pay but not on the route file  → "What did they run?" (whose route, relay, DFS, training…)
   - on the route file but coded out or Available                → "Who ran their route?"
   It's the same Fix-it pop-up as Home, opened right away. "Skip for now" is allowed: it records who skipped and when,
   and the line stays on Home ("Attendance doesn't line up with Routing") until it's fixed. */
const RCQ={keys:[],t:null,asked:new Set()};
function rcqSkipKey(n){return 'rcskip|'+todayStr()+'|'+n}
function rcqSkipped(n){const r=typeof TVS!=='undefined'&&TVS.rows&&TVS.rows[rcqSkipKey(n)];return r&&r.extra&&r.extra.by?r.extra:null}
async function rcqSkip(n,what){const k=rcqSkipKey(n),by=(typeof whoName==='function'&&whoName(me))||me,at=new Date().toISOString(),extra={by,at,what:what||''};
  if(typeof logAdd==='function')logAdd([['Routing check skipped',n,what||'',todayStr(),by]]);
  if(PREVIEW||typeof DBC==='undefined'||!DBC)return;
  try{const cur=TVS&&TVS.rows&&TVS.rows[k];
    if(cur){const {data,error}=await DBC.from('todo_state').update({extra}).eq('id',cur.id).select();if(!error&&data&&data[0])TVS.rows[k]=data[0]}
    else{const row={id:crypto.randomUUID(),item_key:k,item_label:'Skipped: '+n+' vs Routing',first_seen:at,extra};const {data,error}=await DBC.from('todo_state').insert(row).select();if(error)throw error;if(TVS&&TVS.rows&&data&&data[0])TVS.rows[k]=data[0]}}
  catch(e){console.warn('skip not saved',e);toast('Skip not saved: '+(e.message||e))}}
/* the Home check, worked out fresh for one person */
function rcqItemFor(n){if(typeof hmRc!=='function'||typeof hmToday!=='function')return null;
  try{HM_RC=hmRc(hmToday())}catch(e){return null}
  return ((HM_RC&&HM_RC.list)||[]).find(x=>x.b===n&&x.go&&x.go[0]==='rcfix')||null}
function rcqReady(){if(typeof R==='undefined'||typeof routeCheck!=='function')return false;const t=todayStr();return (R.date===t&&R.routes&&R.routes.length)||!!(R.hist&&R.hist[t]&&R.hist[t].routes&&R.hist[t].routes.length)}
function rcqCheck(){const ks=RCQ.keys.splice(0);if(ks.length!==1||!rcqReady())return;  /* bulk marks: Home catches them */
  const a=typeof attBy==='function'&&attBy(ks[0]);if(!a||a.date!==todayStr()||!a.code)return;
  const p=person(a.name);if(!p||/trainee/i.test(p.position||''))return;
  if(document.querySelector('.dim:not(.keep)'))return;  /* something else is open (a note pop-up): don't stack */
  const it=rcqItemFor(a.name);if(!it)return;const sig=a.name+'|'+a.code;if(RCQ.asked.has(sig))return;RCQ.asked.add(sig);
  rcFix(Object.assign({},it.go[1],{ask:true}))}
{const _s=saveAtt;saveAtt=function(key){const r=_s.apply(this,arguments);try{RCQ.keys.push(String(typeof key==='object'?attKey(key):key));clearTimeout(RCQ.t);RCQ.t=setTimeout(rcqCheck,900)}catch(e){}return r}}
/* rcFix gets a "Skip for now" button (asked at coding time or opened from Home) */
{const _f=rcFix;rcFix=function(o){_f.apply(this,arguments);try{if(!o||!o.n||o.k==='short')return;const act=document.querySelector('.drawer .actions');if(!act||document.getElementById('rcSkip'))return;
  const sk=rcqSkipped(o.n);const b=document.createElement('button');b.type='button';b.className='btn ghost';b.id='rcSkip';b.textContent='Skip for now';act.insertBefore(b,act.firstChild);
  const h=document.querySelector('.drawer h2');if(h&&o.ask){const p=document.createElement('p');p.className='sub';p.style.margin='0 0 8px';p.textContent="Routing doesn't match what you just coded. Answer now, or skip and fix it from Home.";h.after(p)}
  if(sk){const p=document.createElement('p');p.className='sub';p.style.margin='0 0 8px';p.textContent='Skipped earlier by '+sk.by+' at '+new Date(sk.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});(h||act).after(p)}
  b.addEventListener('click',e=>{e.stopPropagation();rcqSkip(o.n,o.k==='off'?'Who ran the route':'What did they run');closeDim();toast('Skipped. It stays on Home until it\'s fixed.')})}catch(e){console.warn(e)}}}
/* Home: show who skipped next to the line */
{const _m=hmRc;hmRc=function(){const r=_m.apply(this,arguments);try{(r&&r.list||[]).forEach(x=>{if(x.go&&x.go[0]==='rcfix'){const sk=rcqSkipped(x.b);if(sk&&!/Skipped by/.test(x.m))x.m+=` (Skipped by ${sk.by} at ${new Date(sk.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})})`}})}catch(e){}return r}}
