/* ===== FMLA / T-191 leave (Dave 12/24) =====
   One attendance code, shown as "FMLA / T-191" (stored as FMLA so old rows still read). Coding it on an employee starts a leave:
   - look back: call outs / NC-NS / sick / Other - No Pay days since the last worked day can be changed to the leave (each one's old code and note is kept)
   - return date, or "not known yet" (then a weekly "still out?" line)
   - while out, each new daily row is filled FMLA / T-191, excused, with the leave note (like travel drivers)
   - a worked code on someone on leave asks "back from leave?"; yes closes it and the usual return-to-work (Section C) pop-up follows
   - Benefits' answer: only Dave and Erik set it. Denied opens a recode list: look-back days go back to what they were, the rest to Call Out,
     each day can be unticked; nothing changes until "Code these days". Not now leaves a to-do line.
   Stored on People col AN ("Leave") as JSON {cur, past}. Contractors (People Source etc.) can't be put on it. */
const LV_CODE='FMLA',LV_LABEL='FMLA / T-191',LV_OUT=['Call Out','No Call / No Show','Sick','Other - No Pay'],LV_DECS=['Pending','Approved: FMLA','Approved: company leave','Denied'];
const lvLbl=c=>c===LV_CODE?LV_LABEL:c;
function lvGet(p){try{const o=JSON.parse((p&&p.leave)||'{}');return {cur:o.cur||null,past:Array.isArray(o.past)?o.past:[]}}catch(e){return {cur:null,past:[]}}}
function lvCur(p){return p&&p.status==='On leave'?lvGet(p).cur:null}
/* does the leave fill this date? stops at the return date, and once Benefits said Denied */
function lvCovers(c,d){if(!c||!d||c.dec==='Denied')return false;const s=pd(c.start);if(!s||d<s)return false;const r=pd(c.ret);return !(r&&d>=r)}
const lvEmp=n=>typeof t191Emp==='function'?t191Emp(n):true;
const lvMd=s=>{const d=pd(s);return d?d.toLocaleDateString('en-US',{weekday:'short'})+' '+(d.getMonth()+1)+'/'+d.getDate():String(s||'')};
async function lvWrite(p,o,status,why){const v=JSON.stringify(o),data=[{range:`People!AN${p.row}`,values:[[v]]}];
  if(status&&status!==p.status){data.push({range:`People!C${p.row}`,values:[[status]]});data.push({range:`People!AH${p.row}`,values:[[`${why||'Leave'} · ${new Date().toLocaleDateString('en-US')}`]]})}
  try{if(!PREVIEW)await write(data);p.leave=v;if(status)p.status=status;return true}catch(e){toast('Not saved: '+e.message);return false}}
function lvRows(name,from,to){const f=pd(from),t=pd(to||todayStr());return S.att.filter(a=>a.name===name&&pd(a.date)&&pd(a.date)>=f&&pd(a.date)<=t).sort((x,y)=>pd(x.date)-pd(y.date))}

/* ---------- 1. start: the pop-up when FMLA / T-191 is picked ---------- */
let LVX=null;
function lvBack(a){/* walk back from the day before: out days are offered, days off are skipped, the first other code stops it */
  const mine=S.att.filter(x=>x.name===a.name).sort((x,y)=>pd(y.date)-pd(x.date)),d0=pd(a.date),out=[];let stop=null;
  for(const x of mine){const d=pd(x.date);if(!d||d>=d0)continue;if((d0-d)/864e5>60)break;
    if(x.code==='Scheduled Off'||(!x.code&&isOffDay(x.name,x.date))){out.push({a:x,kind:'off'});continue}
    if(LV_OUT.includes(x.code)){out.push({a:x,kind:'out'});continue}
    if(x.code===LV_CODE){out.push({a:x,kind:'lv'});continue}
    stop=x;break}
  return {list:out.reverse(),stop}}
function lvStartForm(a){const b=lvBack(a);LVX={k:attKey(a),b};
  const n=b.list.filter(x=>x.kind==='out').length;
  const rows=b.list.map(x=>`<div class="lvrow ${x.kind}">${x.kind==='out'?`<input type="checkbox" data-lvb="${esc(attKey(x.a))}" checked aria-label="Change ${esc(x.a.date)} to ${LV_LABEL}">`:'<span class="lvsp"></span>'}
      <b>${esc(lvMd(x.a.date))}</b><span class="lvc ${x.kind}">${esc(x.kind==='off'?'Scheduled Off':lvLbl(x.a.code))}</span><span class="lvn">${esc(x.kind==='off'?'Skipped, not a leave day':x.kind==='lv'?'Already on the leave code':(x.a.note||'No note'))}${x.a.exc?' · excused':''}</span></div>`).join('');
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal lvd" data-stop role="dialog" aria-label="Start leave">
    <h2>Start leave: ${esc(a.name)}</h2><p class="sub">${LV_LABEL} on ${esc(lvMd(a.date))}. Check the days before, then set the return.</p>
    <h3>1. Days before that look like the same absence</h3>
    ${b.list.length?`<p class="sub">Back to ${b.stop?'the last day worked, '+esc(lvMd(b.stop.date))+' ('+esc(b.stop.code||'blank')+')':'the start of the records'}. Ticked days change to ${LV_LABEL}, excused, and the leave starts on the first one. What each day was is kept. Untick a day to leave it as it is.</p><div class="lvlist">${rows}</div>
      ${n?`<p class="sub" id="lvBackTxt">${n} day${n>1?'s':''} will change. Past days that are closed go to Dave or Erik for approval, as usual.</p>`:''}`:`<p class="sub">Nothing to change: ${b.stop?'he worked '+esc(lvMd(b.stop.date))+'.':'no earlier days.'}</p>`}
    <h3>2. When is ${esc(a.name.split(' ')[0])} expected back?</h3>
    <div class="lvgrid"><label class="lvf">Back on (from the T-191, doctor's note or the driver)<input class="in" type="date" id="lvRet"></label>
      <label class="cb" style="align-self:end"><input type="checkbox" id="lvUnk">Not known yet</label></div>
    <p class="sub">Each scheduled day up to that date is filled with ${LV_LABEL} as the day comes, like travel drivers. With no date he stays on leave until someone ends it, and every week his manager gets "Still out?".</p>
    <h3>3. Paperwork</h3>
    <div class="lvgrid"><label class="lvf">T-191 sent to Benefits<input class="in" type="date" id="lvSent"></label>
      <label class="cb" style="align-self:end"><input type="checkbox" id="lvDoc" ${a.doc?'checked':''}>Doctor's note on file</label>
      <label class="lvf" style="grid-column:1/-1">Note (goes on every leave day)<input class="in" id="lvNote" value="${esc(a.note||'')}" placeholder="e.g. Out with family medical, doctor's note on file"></label>
      ${isAdmin()?`<label class="lvf">Benefits' answer (Dave and Erik only)<select class="in" id="lvDec">${LV_DECS.slice(0,3).map(o=>`<option>${o}</option>`).join('')}</select></label>`:''}</div>
    <div class="err" id="lvErr"></div>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-lvgo="one">Just this day</button><button class="btn red" data-lvgo="start">Start leave</button></div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-lvgo]');if(!b||!LVX)return;e.stopPropagation();
  const a=attBy(LVX.k),err=document.getElementById('lvErr'),val=id=>String((document.getElementById(id)||{}).value||'').trim(),chk=id=>!!(document.getElementById(id)||{}).checked;
  if(!a)return closeDim();const p=person(a.name);if(!p)return closeDim();
  const note=val('lvNote');if(!note)return err.textContent='Type the note: why he is out.';
  if(b.dataset.lvgo==='one'){if(!offOk(a,LV_CODE))return;a.code=LV_CODE;a.exc=true;a.doc=chk('lvDoc');a.note=note;a.min='';closeDim();saveAtt(attKey(a));render();if(typeof t191Check==='function')t191Check(a);return}
  const ret=val('lvRet'),unk=chk('lvUnk');if(!ret&&!unk)return err.textContent='Pick the date he is expected back, or tick Not known yet.';
  if(ret&&pd(fd(new Date(ret+'T12:00')))<=pd(a.date))return err.textContent='The return date has to be after '+a.date+'.';
  b.disabled=true;
  const ticked=[...document.querySelectorAll('[data-lvb]')].filter(x=>x.checked).map(x=>attBy(x.dataset.lvb)).filter(Boolean);
  const orig={};ticked.forEach(x=>{orig[x.date]={code:x.code,note:x.note||'',exc:!!x.exc,doc:!!x.doc}});
  const start=ticked.length?ticked.map(x=>x.date).sort((x,y)=>pd(x)-pd(y))[0]:a.date;
  const sent=val('lvSent'),o=lvGet(p);if(o.cur)o.past.push({...o.cur,end:o.cur.end||'',how:o.cur.how||'replaced'});
  o.cur={start,ret:ret?fd(new Date(ret+'T12:00')):'',unk:!ret,sent:sent?fd(new Date(sent+'T12:00')):'',doc:chk('lvDoc'),note,dec:isAdmin()&&val('lvDec')?val('lvDec'):'Pending',decBy:'',by:me,at:todayStr(),chk:todayStr(),orig};
  if(isAdmin()&&o.cur.dec!=='Pending'){o.cur.decBy=me;o.cur.decAt=todayStr()}
  if(!await lvWrite(p,o,'On leave','Leave started '+start)){b.disabled=false;return}
  [...ticked,a].forEach(x=>{x.code=LV_CODE;x.exc=true;x.doc=o.cur.doc;x.min='';x.note=(x===a||!orig[x.date])?note:note+' · was '+orig[x.date].code;saveAtt(attKey(x))});
  closeDim();toast(`${p.name} is on leave from ${start}${ticked.length?` (${ticked.length} earlier day${ticked.length>1?'s':''} changed)`:''}.`,6000);render()},true);

/* ---------- 2. catch the code before the normal save (window capture runs before the page's own handlers) ---------- */
function lvCatch(a,c,el){const p=person(a.name);if(!p)return false;
  if(c===LV_CODE&&a.code!==LV_CODE){if(!lvEmp(a.name)){toast(`${a.name} isn't an Estes employee (${p.via||'contractor'}), so ${LV_LABEL} doesn't apply. Use Call Out or Other.`,7000);return true}
    const cur=lvCur(p);if(cur&&lvCovers(cur,pd(a.date))){a.code=LV_CODE;a.exc=true;a.note=a.note||cur.note||'On leave';a.min='';saveAtt(attKey(a));render();return true}
    lvStartForm(a);return true}
  if(WORKC.includes(c)&&lvCur(p)&&pd(a.date)>=pd(lvCur(p).start)){lvBackAsk(a,c);return true}
  return false}
window.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||t.dataset.f!=='code'||!t.closest||!t.closest('.arow'))return;const a=attBy(t.closest('.arow').dataset.row);if(!a)return;
  const c=t.value;if(lvCatch(a,c,t)){e.stopImmediatePropagation();t.value=a.code||''}},true);
window.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.arow [data-q]');if(!t)return;const a=attBy(t.closest('.arow').dataset.row);if(!a||a.code===t.dataset.q)return;
  if(lvCatch(a,t.dataset.q,t)){e.stopImmediatePropagation();e.preventDefault()}},true);

/* ---------- 3. back from leave ---------- */
function lvBackAsk(a,c){const p=person(a.name),cur=lvCur(p);LVX={k:attKey(a),c};
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal lvd" data-stop role="dialog" aria-label="Back from leave">
    <h2>Is ${esc(a.name)} back from leave?</h2><p class="sub">${esc(c)} on ${esc(lvMd(a.date))}. On leave since ${esc(cur.start)}${cur.ret?', set to run to '+esc(cur.ret):''}.</p>
    <p>Yes ends the leave (last day out ${esc(lvMd(fd(new Date(pd(a.date).getTime()-864e5))))}), sets him back to Active, and the return-to-work steps come next: physician's release, Section C of the T-191, and the original T-191 and release sent to Benefits.</p>
    <p class="sub">No changes just this day and keeps the leave going.</p>
    <div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn ghost" data-lvbk="no">No, just this day</button><button class="btn red" data-lvbk="yes">Yes, end the leave</button></div></div></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-lvbk]');if(!b||!LVX)return;e.stopPropagation();const a=attBy(LVX.k),c=LVX.c;if(!a)return closeDim();const p=person(a.name);
  if(!offOk(a,c))return;
  if(b.dataset.lvbk==='yes'){b.disabled=true;const o=lvGet(p);if(o.cur){const end=fd(new Date(pd(a.date).getTime()-864e5)),same=pd(a.date)<=pd(o.cur.start);o.past.push({...o.cur,end:same?o.cur.start:end,how:same?'cancelled the same day':'back',back:a.date});o.cur=null}
    if(!await lvWrite(p,o,'Active','Back from leave '+a.date)){b.disabled=false;return}}
  a.code=c;a.exc=false;if(c!=='Late')a.min='';closeDim();saveAtt(attKey(a));render();if(typeof t191Check==='function')t191Check(a)},true);

/* ---------- 4. the person file: Leave section ---------- */
function lvHas(p){const o=lvGet(p);return !!(o.cur||o.past.length||p.status==='On leave')}
function lvStrip(p,c){const rows=lvRows(p.name,c.start,c.end||todayStr());
  return `<div class="lvstrip">${rows.map(a=>`<span class="lvday ${a.code===LV_CODE?'lv':a.code==='Scheduled Off'?'off':codeIs(a.code,'present')?'ok':'bad'}" title="${esc(a.date+' · '+(lvLbl(a.code)||'blank'))}">${esc(String(a.date).replace(/\/\d{4}$/,''))}</span>`).join('')}${c.ret&&!c.end?`<span class="lvday ret" title="Expected back">${esc(String(c.ret).replace(/\/\d{4}$/,''))}</span>`:''}</div>`}
function lvSection(p){const o=lvGet(p),c=lvCur(p);
  const past=o.past.length?`<h3 style="margin-top:18px">Earlier leaves</h3>${o.past.slice().reverse().map(x=>`<div class="lvpast"><b>${esc(x.start)} to ${esc(x.end||'?')}</b> · ${esc(x.how==='back'?'came back '+(x.back||''):x.how==='denied'?'denied, days recoded':x.how||'')} · Benefits: ${esc(x.dec||'Pending')}${x.note?' · '+esc(x.note):''}${x.review&&isAdmin()?` <button type="button" class="btn ghost sm" data-lvrev="1">Separation review done</button>`:''}</div>`).join('')}`:'';
  if(!c)return `<p class="sub">${p.status==='On leave'?'Status is On leave but no leave is set up. Code '+LV_LABEL+' on Attendance to start one, or change the status.':'Not on leave. Coding '+LV_LABEL+' on Attendance starts one.'}</p>${past}`;
  const days=Math.round((pd(todayStr())-pd(c.start))/864e5)+1,adm=isAdmin(),denPend=c.dec==='Denied';
  return `<div class="lvcard"><div class="lvtop"><span class="pfpill gold">On leave · day ${days}${c.ret?' · back '+esc(c.ret):' · return not known'}</span>
      ${denPend?'<span class="pfpill bad">Denied · days not recoded yet</span>':''}</div>
    <div class="lvgrid">
      <label class="lvf">First day out<input class="in" value="${esc(c.start)}" disabled></label>
      <label class="lvf">Expected back<input class="in" type="date" data-lvf="ret" value="${esc(isoOf(c.ret||''))}"></label>
      <label class="lvf">T-191 sent to Benefits<input class="in" type="date" data-lvf="sent" value="${esc(isoOf(c.sent||''))}"></label>
      <label class="lvf">Benefits' answer${adm?`<select class="in" data-lvf="dec">${LV_DECS.map(d=>`<option ${d===c.dec?'selected':''}>${d}</option>`).join('')}</select>`:`<input class="in" value="${esc(c.dec||'Pending')}" disabled title="Dave or Erik set this">`}</label>
      <label class="cb"><input type="checkbox" data-lvf="doc" ${c.doc?'checked':''}>Doctor's note on file</label>
      <label class="lvf" style="grid-column:1/-1">Note on each leave day<input class="in" data-lvf="note" value="${esc(c.note||'')}"></label></div>
    ${lvStrip(p,c)}
    <div class="actions" style="justify-content:flex-start">${c.unk&&!c.ret?`<button type="button" class="btn ghost" data-lvact="week">Still out: keep going another week</button>`:''}${denPend?`<button type="button" class="btn red" data-lvact="deny">Recode the denied days</button>`:''}<button type="button" class="btn red" data-lvact="save">Save leave</button></div>
    <p class="sub">To end the leave, code his first day back (Routed, Available, Training…) on Attendance and answer Yes.</p></div>${past}`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-lvact]');if(!b)return;const f=b.closest('.pfile');const row=f&&f.querySelector('[data-act="savePerson"]')&&f.querySelector('[data-act="savePerson"]').dataset.prow;
  const p=S.people.find(x=>String(x.row)===String(row));if(!p)return;const o=lvGet(p);if(!o.cur)return;e.stopPropagation();
  if(b.dataset.lvact==='week'){o.cur.chk=todayStr();if(await lvWrite(p,o))toast('Kept on leave. Asked again in a week.');return lvRedraw(p)}
  if(b.dataset.lvact==='deny')return lvDenyForm(p);
  const g=k=>f.querySelector(`[data-lvf="${k}"]`),iso=v=>v?fd(new Date(v+'T12:00')):'';const was=o.cur.dec;
  o.cur.ret=iso(g('ret').value);if(o.cur.ret)o.cur.unk=false;o.cur.sent=iso(g('sent').value);o.cur.doc=g('doc').checked;o.cur.note=g('note').value.trim()||o.cur.note;
  if(g('dec')&&!g('dec').disabled&&g('dec').value!==was){o.cur.dec=g('dec').value;o.cur.decBy=me;o.cur.decAt=todayStr()}
  if(!await lvWrite(p,o))return;toast('Leave saved.');lvRedraw(p);if(o.cur.dec==='Denied'&&was!=='Denied')lvDenyForm(p)},true);
function lvRedraw(p){const box=document.getElementById('lvBox');if(box)box.innerHTML=lvSection(p)}

/* ---------- 5. Denied: recode the days ---------- */
function lvDenyDays(p){const c=lvGet(p).cur;if(!c)return [];
  return lvRows(p.name,c.start,todayStr()).filter(a=>a.code===LV_CODE).map(a=>{const og=(c.orig||{})[a.date];return {a,to:og?og.code:'Call Out',note:og?og.note:a.note,exc:og?og.exc:false,doc:og?og.doc:false,og:!!og}})}
function lvPts(p,list){const keep=list.map(x=>({a:x.a,code:x.a.code,exc:x.a.exc}));const before=pointsFor(p.name);
  list.forEach(x=>{x.a.code=x.to;x.a.exc=x.exc});const after=pointsFor(p.name);keep.forEach(k=>{k.a.code=k.code;k.a.exc=k.exc});return {before,after}}
function lvDenyForm(p){const L=lvDenyDays(p);LVX={p:p.name};
  if(!L.length){toast('No leave days to recode.');return}
  const pts=lvPts(p,L),nOg=L.filter(x=>x.og).length;
  openDim(`<div class="dim ctr" data-act="closeDim"><div class="modal lvd" data-stop role="dialog" aria-label="T-191 denied">
    <h2>Benefits denied ${esc(p.name)}'s T-191</h2>
    <p class="sub">These days are no longer excused. Code them as listed? Days the look-back changed go back to what they were. Untick a day to keep it as ${LV_LABEL} for now.</p>
    <div class="lvsum"><div><b>${L.length} days</b><span>${esc(L[0].a.date)} to ${esc(L[L.length-1].a.date)}</span></div><div><b>${pts.before} → ${pts.after} points</b><span>${nOg} go back to what they were, ${L.length-nOg} become Call Out</span></div>
      <div class="dk"><b>Dave and Erik review it</b><span>A separation review line goes on their to-do after this is coded</span></div></div>
    <div class="lvtick"><span id="lvCnt">All ${L.length} ticked · scroll to see every day</span><span><button type="button" class="btn ghost sm" data-lvall="1">Tick all</button> <button type="button" class="btn ghost sm" data-lvall="0">Untick all</button></span></div>
    <div class="lvlist scroll" tabindex="0" aria-label="Days to recode">${L.map(x=>`<div class="lvrow"><input type="checkbox" data-lvd="${esc(attKey(x.a))}" checked aria-label="Code ${esc(x.a.date)} as ${esc(x.to)}"><b>${esc(lvMd(x.a.date))}</b><span class="lvc bad">→ ${esc(x.to)}</span><span class="lvn">${x.og?'Was '+esc(x.to)+' before the leave'+(x.note?' · note kept: '+esc(x.note):''):'On the leave code from the start · note: '+esc(x.note||'')}</span></div>`).join('')}</div>
    <p class="sub">His status goes back to Active and the leave closes. Points are recounted and any write-up now due goes on the to-do. Closed days go to Dave or Erik for approval, as usual.</p>
    <div class="err" id="lvErr"></div>
    <div class="actions"><span class="sub" style="flex:1 1 220px;margin:0">Not now leaves "Recode ${esc(p.name)}'s denied leave" on the to-do.</span><button class="btn ghost" data-act="closeDim">Not now</button><button class="btn red" data-lvden="1">Code these ${L.length} days</button></div></div></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-lvall]');if(!b)return;e.stopPropagation();document.querySelectorAll('[data-lvd]').forEach(x=>x.checked=b.dataset.lvall==='1');lvCount()},true);
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.lvd!==undefined)lvCount()},true);
function lvCount(){const all=[...document.querySelectorAll('[data-lvd]')],n=all.filter(x=>x.checked).length,el=document.getElementById('lvCnt'),btn=document.querySelector('[data-lvden]');
  if(el)el.textContent=n===all.length?`All ${n} ticked · scroll to see every day`:`${n} of ${all.length} ticked`;if(btn)btn.textContent=`Code these ${n} days`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-lvden]');if(!b||!LVX||!LVX.p)return;e.stopPropagation();const p=person(LVX.p);if(!p)return closeDim();
  const L=lvDenyDays(p),on=new Set([...document.querySelectorAll('[data-lvd]')].filter(x=>x.checked).map(x=>x.dataset.lvd)),pick=L.filter(x=>on.has(attKey(x.a)));
  if(!pick.length)return document.getElementById('lvErr').textContent='Nothing ticked.';b.disabled=true;
  const o=lvGet(p),kept=L.length-pick.length;o.past.push({...o.cur,end:todayStr(),how:'denied',review:true,recoded:pick.length,kept});o.cur=null;
  if(!await lvWrite(p,o,'Active','Leave denied by Benefits, days recoded')){b.disabled=false;return}
  pick.forEach(x=>{x.a.code=x.to;x.a.exc=x.exc;x.a.doc=x.doc;x.a.note=x.note||x.a.note;saveAtt(attKey(x.a))});
  closeDim();toast(`${pick.length} day${pick.length>1?'s':''} recoded for ${p.name}${kept?`, ${kept} left as ${LV_LABEL}`:''}.`,6000);render()},true);

/* ---------- 6. to-do lines ---------- */
function lvTodo(mine){const items=[],adm=isAdmin(),t=pd(todayStr());
  S.people.forEach(p=>{const o=lvGet(p),c=lvCur(p),go=['pleave',p.name];
    if(c&&mine(p.name)){
      if(c.dec==='Denied')items.push({b:p.name,m:`Recode ${p.name.split(' ')[0]}'s denied leave (${lvDenyDays(p).length} days)`,go,o:0,bad:true});
      else{const r=pd(c.ret);
        if(r&&t>=r)items.push({b:p.name,m:`Past his return date (${c.ret}) and still on leave · code his first day back, or set a new date`,go,o:1,bad:true});
        else if(r&&(r-t)/864e5<=2)items.push({b:p.name,m:`Due back ${c.ret} · get the release, put him on a route`,go,o:2});
        if(!c.ret&&(t-pd(c.chk||c.start))/864e5>=6)items.push({b:p.name,m:`Still out since ${c.start}? Set a return date, or keep going another week`,go,o:3});
        if(!c.doc)items.push({b:p.name,m:"Doctor's note not marked on file",go,o:5})}}
    if(adm)o.past.filter(x=>x.review).forEach(x=>items.push({b:p.name,m:`Separation review: leave denied, ${x.recoded} day${x.recoded>1?'s':''} recoded ${x.end}`,go,o:0,bad:true}))});
  return items.length?[{k:'leave',t:'Leave (FMLA / T-191)',n:items.length,bad:items.some(x=>x.bad),go:['tab','att','Open Attendance'],note:'Each line clears when it is done on the Leave section of their person file.',items:items.sort((a,b)=>a.o-b.o)}]:[]}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-lvrev]');if(!b)return;e.stopPropagation();const f=b.closest('.pfile'),sv=f&&f.querySelector('[data-act="savePerson"]'),p=sv&&S.people.find(x=>String(x.row)===String(sv.dataset.prow));if(!p)return;await lvReviewed(p);lvRedraw(p)},true);
async function lvReviewed(p){const o=lvGet(p);o.past.forEach(x=>{if(x.review){x.review=false;x.reviewed=me+' '+todayStr()}});if(await lvWrite(p,o))toast('Marked reviewed.')}

/* T-191 counts as done once the leave has a sent date that covers the run */
function lvSentFor(name,r){const p=person(name);if(!p)return false;const o=lvGet(p),all=[...(o.cur?[o.cur]:[]),...o.past],f=pd(r.days[0].date),l=pd(r.days[r.days.length-1].date);
  return all.some(c=>c.sent&&pd(c.start)&&pd(c.start)<=l&&(!c.end||pd(c.end)>=f))}
