/* ===== Dismiss (Dave 12/30/2026): only Dave sees it =====
   Dave can take some to-do items off for good: DVIRs, scorecard reviews, clean-up lines and the like, never pay, legal, safety or access.
   A note is required. A dismissed item never comes back; a new one (new day, new week, new issue) still shows up.
   Items more than 3 days old when dismissed count against the manager on the Monday roll-up; 3 days or less is a free pass.
   An item with no single manager (no group manager set) counts against no one.
   Saved on the item's to-do row (todo_state): later_status 'dismissed', later_why = the note, extra.dismiss = what was dismissed. */
const DS_KINDS={dvirmiss:'Missed DVIRs',sci:'Scorecard reviews',ci:'Check-ins missed',iss:'Driver Issues open 14+ days',plan:'Weekly Plan not looked at',peov:'Premium earlies overdue (past 24 hours)',
  afmstuck:'Applicants stuck',hstuck:'Stuck in hiring',start:'Did they start?',hireskip:'Hiring email to check by hand',hscan:'Check hiring emails',
  names:'Names that don\'t match People',unl:'Records not linked to a person',dc:'Data check',dupph:'Same phone on two drivers',pmis:'People and attendance don\'t match',taover:'Tasks you assigned: past due',feeds:'Automatic feeds late'};
const DSM={open:false,sel:new Set(),exp:{},note:'',busy:false,msg:''};
const dsOk=x=>!!DS_KINDS[x.k]&&(x.k!=='plan'||/not looked at/i.test(x.t||''));
const dsDave=()=>typeof TV_TOP!=='undefined'&&mgK(whoName(me)||'')===TV_TOP&&!(typeof TV!=='undefined'&&TV.as);
/* the same miss: its text without the day counts that change every day */
/* the same miss: who, plus the first two parts of its text (the parts after that differ between Dave's view and a manager's), without the day counts that change every day */
const dsSig=i=>String(i.b||'')+'|'+String(i.m||'').split(' · ').slice(0,2).map(x=>x.replace(/\(\s*\d+\s+days?\s*\)/gi,'').replace(/\b\d+\s+days?(\s+open|\s+old)?\b/gi,'').replace(/\s+/g,' ').trim()).filter(Boolean).join(' · ');
const dsRow=(x,i)=>typeof tvRow==='function'?tvRow(tvKey(x,i)):null;
const dsGone=(x,i)=>{const r=dsRow(x,i);return !!(r&&r.later_status==='dismissed'&&r.extra&&r.extra.dismiss&&r.extra.dismiss.sig===dsSig(i))};
/* who it counts against: the driver's manager; a group with more than one manager is "<group> team"; no manager = no one */
function dsMgrs(i){const p=typeof person==='function'&&person(i.b);if(!p)return [];const m=mgrOf(p.name);if(m.list.length===1||m.exc)return m.list.slice(0,1);return m.list.length>1?[(m.group||'Shared')+' team']:[]}
const dsAge=(x,i)=>{const k=tvKey(x,i);return typeof tvAgeFor==='function'?tvAgeFor(k,dsMgrs(i)):(typeof tvAge==='function'?tvAge(k):0)};

/* every list the hub builds leaves out what Dave dismissed */
{const _ds=tdSections;tdSections=function(){const L=_ds.apply(this,arguments);try{if(typeof TVS==='undefined')return L;if(!TVS.rows){if(typeof tvDb==='function'&&tvDb()&&!TVS.busy)tvsLoad().then(()=>{if(typeof tdRedraw==='function')tdRedraw()});return L}
  return L.map(x=>{if(!dsOk(x)||!x.items||!x.items.length)return x;const keep=x.items.filter(i=>!dsGone(x,i));if(keep.length===x.items.length)return x;const cut=x.items.length-keep.length;
    return keep.length?{...x,items:keep,n:Math.max(keep.length,(+x.n||x.items.length)-cut)}:null}).filter(Boolean)}catch(e){console.warn('dismiss filter',e);return L}}}

/* the panel, shown in place of the to-do list */
function dsPanel(){const L=tdSections().filter(x=>dsOk(x)&&x.items&&x.items.length);const all=[];L.forEach(x=>x.items.forEach(i=>all.push({x,i,key:tvKey(x,i)})));
  const valid=new Set(all.map(e=>e.key));[...DSM.sel].forEach(k=>{if(!valid.has(k))DSM.sel.delete(k)});
  const picked=all.filter(e=>DSM.sel.has(e.key)),old=picked.filter(e=>dsAge(e.x,e.i)>3),by={};old.forEach(e=>{const m=dsMgrs(e.i);(m.length?m:['no one']).forEach(n=>by[n]=(by[n]||0)+1)});
  const lines=L.map(x=>{const es=all.filter(e=>e.x===x),o=es.filter(e=>dsAge(e.x,e.i)>3).length,on=es.every(e=>DSM.sel.has(e.key)),k=x.k;
    return `<div class="dsln"><div class="dsh"><input type="checkbox" data-dz="all" data-k="${esc(k)}"${on?' checked':''} aria-label="All of ${esc(x.t)}"><button type="button" class="dstog" data-dz="exp" data-k="${esc(k)}"><b>${esc(x.t)}</b><span>${es.length} item${es.length===1?'':'s'}</span>${o?`<em>${o} over 3 days</em>`:''}<span>${DSM.exp[k]?'▾':'▸'}</span></button></div>
      ${DSM.exp[k]?`<div class="dsrows">${es.map(e=>{const a=dsAge(e.x,e.i),m=dsMgrs(e.i);return `<label class="dsrow"><input type="checkbox" data-dz="one" data-key="${esc(e.key)}"${DSM.sel.has(e.key)?' checked':''}><span><b>${esc(e.i.b)}</b> · ${esc(typeof tvTidy==='function'?tvTidy(e.i.m):e.i.m)}</span><span class="${a>3?'dsold':''}">${a} day${a===1?'':'s'} old${a>3?' · counts':''}</span><span class="sub">${esc(m.join(', ')||'no one')}</span></label>`}).join('')}</div>`:''}</div>`}).join('');
  return `<div class="tvtop"><div><h2>Dismiss items</h2><p class="sub">Only you see this. Only these lines can be dismissed. Dismissed is gone for good; new ones still show up.</p></div><div class="tvhead"><button class="btn ghost sm" data-dz="close">Back to the to-do</button></div></div>
  <div class="tvpad">${lines||'<p class="sub">Nothing on the list that can be dismissed.</p>'}
  <p class="sub" style="margin-top:10px">Never here: drug test, T-191s, terminations and offboarding, access, fuel card deactivation, People Source payroll email, premium earlies before payroll, approvals, write-up steps, claims, routes with no driver, new hire setup, CDL and People lines.</p>
  ${picked.length?`<div class="dssum${old.length?'':' g'}">${picked.length} picked. ${old.length?`<b>${old.length} over 3 days old count against:</b> ${esc(Object.entries(by).map(([n,c])=>n+' ('+c+')').join(', '))}.`:'None are over 3 days old, so nothing counts against anyone.'}</div>`:''}
  <label for="dsNote" style="display:block;margin-top:10px;font-weight:600">Note (required)</label><textarea class="in" id="dsNote" rows="2" style="width:100%;margin-top:4px" placeholder="Why, like: Year-end reset. Drivers already coached at the safety meeting.">${esc(DSM.note)}</textarea>
  <div class="clacts"><button class="btn red" data-dz="go"${picked.length&&!DSM.busy?'':' disabled'}>${DSM.busy?'Dismissing…':'Dismiss '+(picked.length||'')+' item'+(picked.length===1?'':'s')}</button>${DSM.msg?`<span class="sub">${esc(DSM.msg)}</span>`:''}</div></div>`}
{const _tb=tvBody;tvBody=function(){if(DSM.open&&dsDave())return dsPanel();const h=_tb.apply(this,arguments);if(!dsDave())return h;
  return h.replace('<div class="tvhead">','<div class="tvhead"><button class="btn ghost sm" data-dz="open" title="Only you see this">Dismiss…</button>')}}
/* redraw after the click finishes, so the to-do's own click handlers still see the button inside the box (redrawing first made them close it) */
const dsDraw=()=>{const t=document.getElementById('dsNote');if(t)DSM.note=t.value;setTimeout(()=>{if(typeof tdRedraw==='function')tdRedraw(true)},0)};
async function dsGo(){const note=DSM.note.trim();if(note.length<3){toast('Put in a note first.');return}if(!dsDave())return;
  const L=tdSections().filter(dsOk),es=[];L.forEach(x=>(x.items||[]).forEach(i=>{const k=tvKey(x,i);if(DSM.sel.has(k))es.push({x,i,k})}));if(!es.length)return;
  DSM.busy=true;DSM.msg='';dsDraw();const now=new Date().toISOString(),by=whoName(me)||me;let n=0,bad=0;
  try{await tvsLoad(true);
    const add=es.filter(e=>!tvRow(e.k)).map(e=>({item_key:e.k,item_label:(e.i.b+': '+e.x.t).slice(0,200),first_seen:now}));
    if(add.length){const {data,error}=await DBC.from('todo_state').insert(add).select();if(error)throw error;(data||[]).forEach(d=>TVS.rows[d.item_key]=d)}
    for(const e of es){const age=dsAge(e.x,e.i),mgrs=dsMgrs(e.i);
      try{await tvsSave(e.k,{cleared_at:now,later_status:'dismissed',later_why:note,later_by:by,later_at:now,later_until:null,ok_by:null,ok_at:null,assigned_to:null,assigned_by:null,assigned_at:null,
        extra:{dismiss:{sig:dsSig(e.i),age,mgrs,counts:age>3&&mgrs.length>0,line:e.x.t,b:e.i.b,m:String(e.i.m||'').slice(0,200)}}});n++}catch(er){bad++}}
    if(typeof logAdd==='function'){const g={};es.forEach(e=>g[e.x.t]=(g[e.x.t]||0)+1);logAdd(Object.entries(g).map(([t,c])=>['To-do','Dismissed by '+by,t,c+' item'+(c===1?'':'s'),note]))}
    DSM.sel.clear();DSM.note='';if(typeof FT!=='undefined')FT.c=null;   /* Follow-through recounts with the dismissals */
    DSM.msg=bad?`Dismissed ${n}. ${bad} didn't save, try those again.`:`Dismissed ${n}.`;toast(DSM.msg)}
  catch(er){DSM.msg='Not saved: '+(er.message||er)}finally{DSM.busy=false;dsDraw()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-dz]');if(!b||b.tagName==='TEXTAREA')return;const a=b.dataset.dz;if(b.tagName==='INPUT'&&a!=='all'&&a!=='one')return;
  if(a==='all'||a==='one')return;   /* checkboxes handled on change */
  e.preventDefault();e.stopPropagation();
  if(a==='open'){DSM.open=true;DSM.msg='';dsDraw()}else if(a==='close'){DSM.open=false;dsDraw()}else if(a==='exp'){DSM.exp[b.dataset.k]=!DSM.exp[b.dataset.k];dsDraw()}else if(a==='go')dsGo()},true);
document.addEventListener('change',e=>{const b=e.target.closest('[data-dz]');if(!b)return;const a=b.dataset.dz;
  if(a==='one'){b.checked?DSM.sel.add(b.dataset.key):DSM.sel.delete(b.dataset.key);dsDraw()}
  else if(a==='all'){tdSections().filter(x=>x.k===b.dataset.k&&dsOk(x)).forEach(x=>(x.items||[]).forEach(i=>{const k=tvKey(x,i);b.checked?DSM.sel.add(k):DSM.sel.delete(k)}));dsDraw()}},true);
document.addEventListener('input',e=>{if(e.target&&e.target.id==='dsNote'){DSM.note=e.target.value;const g=document.querySelector('[data-dz="go"]');if(g&&!DSM.busy)g.title=DSM.note.trim().length<3?'Put in a note first':''}},true);

/* Monday roll-up: items left for Dave to dismiss that were over 3 days old, per manager, in that week */
if(typeof tvRollupWk==='function'){const _rw=tvRollupWk;tvRollupWk=function(sit,f){const by=_rw.apply(this,arguments);try{if(typeof TVS==='undefined'||!TVS.rows)return by;
  const end=new Date(f.end.getTime()+864e5-1);Object.values(by).forEach(r=>{if(r.dis==null)r.dis=0});
  Object.values(TVS.rows).forEach(r=>{const d=r.extra&&r.extra.dismiss;if(r.later_status!=='dismissed'||!d||!d.counts||!r.later_at)return;const t=new Date(r.later_at);if(t<f.start||t>end)return;
    (d.mgrs||[]).forEach(m=>{const x=by[m]=by[m]||{todo:0,oldest:'',days:0,notes:0,cim:0,dis:0};x.dis=(x.dis||0)+1})})}catch(e){console.warn('dismiss rollup',e)}return by}}

(function(){const st=document.createElement('style');st.textContent=`.dsln{border:1px solid var(--line);border-radius:8px;margin-top:8px;background:#fff}.dsh{display:flex;align-items:center;gap:8px;padding:6px 10px}.dstog{flex:1;display:flex;gap:10px;align-items:center;border:0;background:none;text-align:left;cursor:pointer;font:inherit;padding:2px 0}.dstog b{flex:1}.dstog span{font-size:12px;color:#777}.dstog em{font-style:normal;font-size:12px;color:var(--red);font-weight:600}
.dsrows{border-top:1px solid var(--line)}.dsrow{display:grid;grid-template-columns:22px 1fr 130px 110px;gap:8px;padding:6px 10px;border-top:1px solid #f2f2f2;font-size:13px;align-items:center;cursor:pointer}.dsrow:first-child{border-top:0}.dsold{color:var(--red);font-weight:600}
.dssum{background:#fde8eb;border-radius:8px;padding:8px 10px;margin-top:10px;font-size:13px}.dssum.g{background:#e6f4ea}@media(max-width:700px){.dsrow{grid-template-columns:22px 1fr 90px}.dsrow>:nth-child(4){display:none}}`;document.head.appendChild(st)})();
