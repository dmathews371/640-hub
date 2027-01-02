/* ===== Checks and balances (Dave, 12/21/2026) =====
   - One click = one action: a second click on the same button within a second is ignored (double clicks made duplicates). */
let GD_LAST={el:null,t:0};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,.btn,[role="button"]');if(!b)return;
  if(!(b.closest('.drawer,.actions,.hrBtns,.nca,.hstList')||/save|add|log|mark|keep|send|remove|delete|clear|approve|deny|take|excuse|check in|done|yes|not coming|started|other - /i.test(b.textContent||'')))return;
  const now=Date.now();if(GD_LAST.el===b&&now-GD_LAST.t<1000){e.stopImmediatePropagation();e.preventDefault();return}GD_LAST={el:b,t:now}},true);

/* - Changed since you opened it (People, Driver Issues, Incoming): each record keeps the row as it was loaded (_raw).
     Before a save, the cells being written are read again. If someone else changed one of them since this page loaded,
     and this save would write something different over it, nothing is saved: the page reloads to show their change. */
const GD_TABS={People:()=>S.people,'Driver Issues':()=>S.issues,Incoming:()=>S.inc||[]};
const GD_HEAD={};
async function gdHeads(sh){if(GD_HEAD[sh])return GD_HEAD[sh];try{const [h]=await batchGet([`'${sh}'!1:1`]);GD_HEAD[sh]=(h||[])[0]||[]}catch(e){GD_HEAD[sh]=[]}return GD_HEAD[sh]}
function gdItems(data){return data.map(d=>{const m=String(d.range).match(/^'?(.+?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);if(!m||!GD_TABS[m[1]])return null;
  const row=+m[3];if(m[5]&&+m[5]!==row)return null;const rec=GD_TABS[m[1]]().find(x=>x.row===row);if(!rec||!rec._raw)return null;return {d,sheet:m[1],row,c0:colNum(m[2])-1,rec}}).filter(Boolean)}
async function gdConflict(data){const it=gdItems(data);if(!it.length)return;
  const got=await batchGet(it.map(x=>`'${x.sheet}'!A${x.row}:AG${x.row}`)),hits=[],nc=x=>x.sheet==='Incoming'?0:1;
  it.forEach((x,i)=>{const cur=((got[i]||[])[0])||[],mine=x.d.values[0]||[];
    if(normK(cur[nc(x)])!==normK(x.rec._raw[nc(x)]))return; /* not the same row any more: the row check already handled it */
    mine.forEach((v,j)=>{const col=x.c0+j,was=normV(x.rec._raw[col]),now=normV(cur[col]),me=normV(v);
    if(now!==was&&me!==now)hits.push({x,col,was,now})})});
  if(!hits.length)return;
  const x=hits[0].x,h=await gdHeads(x.sheet),fields=[...new Set(hits.map(k=>h[k.col]||('column '+(k.col+1))))];
  if(typeof dbFull==='function')dbFull();setTimeout(()=>loadAll(),600);
  throw new Error(`${x.rec.name||'This row'} was changed by someone else since you opened it (${fields.join(', ')}). The page is reloading to show what's saved now. Make your change again.`)}
/* after a save, remember what the row holds now */
async function gdAfter(data){const it=gdItems(data);if(!it.length)return;
  const got=await batchGet(it.map(x=>`'${x.sheet}'!A${x.row}:AG${x.row}`));it.forEach((x,i)=>{const r=((got[i]||[])[0])||null;if(r)x.rec._raw=r})}

/* - Data version: anything that moves or deletes rows (archive, deleting a Driver Issue, a cleanup) bumps "Data version"
     in Settings. Every open page checks it each minute and reloads its data when it changed, so nobody keeps working
     from rows that moved. If someone is typing or has a form open, it waits and shows a Refresh note instead. */
function dvNow(){try{return JSON.parse((S.cfg&&S.cfg['data version'])||'{}')}catch(e){return {}}}
let DV_SEEN=null,DV_WAIT=false;
async function dvBump(why){if(PREVIEW)return;try{const v={n:(+dvNow().n||0)+1,at:new Date().toLocaleString('en-US'),by:String(me||'').split('@')[0],why:why||''};
  const s=JSON.stringify(v);await setCfg('Data version',s);S.cfg['data version']=s;DV_SEEN=v.n}catch(e){}}
async function dvCheck(){if(PREVIEW||!token||document.hidden||(typeof hubIdle==='function'&&hubIdle())||!S.cfg)return;if(DV_SEEN===null){DV_SEEN=+dvNow().n||0;return}
  try{const [rows]=await batchGet(['Settings!A2:B']);const r=(rows||[]).find(x=>String(x[0]||'').trim().toLowerCase()==='data version');if(!r)return;
    hmCheck(rows);
    let v={};try{v=JSON.parse(r[1]||'{}')}catch(e){}if(!(+v.n>DV_SEEN))return;
    const busy=document.querySelector('.dim')||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if(busy){if(!DV_WAIT){DV_WAIT=true;toast(`Rows were moved on the sheet${v.by?' by '+v.by:''}${v.why?' ('+v.why+')':''}. Finish what you're doing, then the page refreshes.`,9000)}return}
    DV_SEEN=+v.n;DV_WAIT=false;if(typeof dbFull==='function')dbFull();await loadAll();toast(`Refreshed: rows were moved on the sheet${v.why?' ('+v.why+')':''}.`,6000)}catch(e){}}
setInterval(dvCheck,60*1000);
/* move to the database (Dave 12/22): Settings "Hub moved" = "updating" pauses saving on sheet pages for a few minutes;
   "done" tells any page still saving to the sheet to reload onto the new hub. Pages already on the database ignore it. */
function hmCheck(rows){if(typeof DBC!=='undefined')return;const r=(rows||[]).find(x=>String(x[0]||'').trim().toLowerCase()==='hub moved');const v=String(r&&r[1]||'').trim().toLowerCase();
  let o=document.getElementById('hmOver');if(!v){if(o)o.remove();return}
  if(!o){o=document.createElement('div');o.id='hmOver';o.style.cssText='position:fixed;inset:0;background:rgba(43,43,43,.88);z-index:10000;display:flex;align-items:center;justify-content:center';document.body.appendChild(o)}
  o.innerHTML=`<div style="background:#fff;border-radius:10px;padding:24px 26px;max-width:400px;text-align:center;font:15px system-ui"><h2 style="margin:0 0 8px;font-size:20px">${v==='done'?'The hub has moved':'Hub is updating'}</h2>
   <p style="margin:0 0 16px;color:#555">${v==='done'?'Reload to keep working. You\'ll sign in once with Google.':'Hold saves for a few minutes. Nothing you already saved is lost. This page updates by itself.'}</p>
   ${v==='done'?'<button onclick="location.reload()" style="background:#C8102E;color:#fff;border:0;border-radius:6px;padding:10px 18px;font-size:15px;cursor:pointer">Reload</button>':''}</div>`}
