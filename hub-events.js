document.addEventListener('click',e=>{
  if(!e.target.closest('.xmenu'))document.querySelectorAll('.xmenu.open').forEach(x=>x.classList.remove('open'));else if(e.target.closest('.xdd'))setTimeout(()=>document.querySelectorAll('.xmenu.open').forEach(x=>x.classList.remove('open')),0);
  const t=e.target.closest('[data-termmake],[data-termlog],[data-t191],[data-t191rtw],[data-t191make],[data-fmd],[data-fmi],[data-appr],[data-rday],[data-offbv],[data-offbf],[data-pg],[data-ppos],[data-pvia],[data-ptab],[data-wkc],[data-incf],[data-incadd],[data-incdone],[data-rg],[data-rpos],[data-pos],[data-pip],[data-q],[data-tab],[data-show],[data-sort],[data-pstat],[data-istat],[data-pts],[data-act],[data-person],[data-close],[data-look],[data-clearrev],[data-issue],[data-idel],[data-fg],[data-flt],[data-sec],[data-fclr]');
  if(!t)return;
  if(t.dataset.act==='closeDim'&&e.target.closest('[data-stop]')&&!e.target.closest('button'))return;
  if(t.dataset.incf){view.inc=t.dataset.incf;render();return}
  if(t.dataset.offbv){view.offb=t.dataset.offbv;render();return}
  if(t.dataset.offbf){offbForm(t.dataset.offbf);return}
  if(t.dataset.incdone){incDecide(+t.dataset.incdone,t.dataset.incdec);return}
  if(t.dataset.incadd){const x=S.inc.find(y=>y.row===+t.dataset.incadd);incAdding=x.row;const sd=pd(hsCan(x)),started=x.status==="Started"||(sd&&sd<=new Date());openDim(personForm({name:x.name,status:started?'Active':'Offered',group:x.group,position:x.pos,via:x.via,hire:started?incHireDay(x):hsCan(x),review:'Added from hiring email - finish their info'}));return}
  if(t.dataset.pg){const g=t.dataset.pg;view.pg=(g==='*'||view.pg===g)?'':g;view.ppos='';render();return}
  if(t.dataset.pvia!==undefined){const k=t.dataset.pvia;view.pvia=(k==='*'||view.pvia===k)?'':k;view.ppos='';render();return}
  if(t.dataset.fg!==undefined){view.fg=t.dataset.fg;view.fv=[];view.fp=[];saveF();render();return}
  if(t.dataset.fclr){view[t.dataset.fclr==='v'?'fv':'fp']=[];view.fdo=t.dataset.fclr;saveF();render();return}
  if(t.dataset.flt==='clear'){view.fg='';view.fv=[];view.fp=[];saveF();render();return}
  if(t.dataset.sec!==undefined){if(!view.col)view.col=new Set();const k=t.dataset.sec;view.col.has(k)?view.col.delete(k):view.col.add(k);render();return}
  if(t.dataset.wkc){openWkc(t.dataset.wkc);return}
  if(t.dataset.appr){t.disabled=true;decideAppr(t.dataset.appr,t.dataset.ok==='1');return}
  if(t.dataset.idel){if(!isAdmin())return;const i=S.issues.find(x=>x.row===+t.dataset.idel);if(!i||!confirm(`Remove this ${i.type.toLowerCase()} for ${i.name} on ${i.date}?\n\n${i.what}\n\nIt stays in the Change Log.`))return;
    write([{range:`'Driver Issues'!A${i.row}:B${i.row}`,values:[['','']]},{range:`'Driver Issues'!D${i.row}:I${i.row}`,values:[['','','','','','']]},{range:`'Driver Issues'!K${i.row}:M${i.row}`,values:[['','','']]}]).then(()=>{S.issues=S.issues.filter(x=>x!==i);toast('Removed');render()}).catch(e=>toast('Not removed: '+e.message));return}
  if(t.dataset.ptab){view.ptab=t.dataset.ptab;render();return}
  if(t.dataset.ppos!==undefined){const k=t.dataset.ppos;view.ppos=(k==='*'||view.ppos===k)?'':k;render();return}
  if(t.dataset.rg){view.rg=t.dataset.rg;view.rpos='';if(view.fg&&view.fg!==view.rg){view.fg=view.rg;view.fp=[];saveF()}render();return}
  if(t.dataset.rday!==undefined){showRouteDay(t.dataset.rday);return}
  if(t.dataset.rpos!==undefined){const k=t.dataset.rpos;view.rpos=(k==='*'||view.rpos===k)?'':k;render();return}
  if(t.dataset.pos!==undefined){const k=t.dataset.pos;view.pos=(k==='*'||view.pos===k)?'':k;render();return}
  if(t.dataset.pip!==undefined){const k=t.dataset.pip;if(k==='*')view.off.clear();else view.off.has(k)?view.off.delete(k):view.off.add(k);render()}
  else if(t.dataset.q){const row=t.closest('.arow'),a=attBy(row.dataset.row);if(a.code!==t.dataset.q&&!offOk(a,t.dataset.q))return;if(a.code===t.dataset.q)return;const was=a.code;a.code=t.dataset.q;if(a.code!=='Late')a.min='';
    /* 12/26 audit: Late (or another out code) back to Routed / Available: its note no longer fits, so it's cleared and shown once */
    if(was&&a.note&&['Routed','Available'].includes(a.code)&&!['Routed','Available','Scheduled Off'].includes(was)){toast(`${a.name}: ${was} note cleared ("${String(a.note).slice(0,80)}"). Type a new note if one is needed.`,7000);a.note=''}
    saveAtt(attKey(a));render()}
  else if(t.dataset.tab){if(view._fgOnce&&t.dataset.tab!=='att'){view.fg=view._fgOnce.fg;view._fgOnce=null}view.tab=t.dataset.tab;view.q='';render();window.scrollTo(0,0)}
  else if(t.dataset.show){view.show=t.dataset.show;view.off.clear();view.pos='';render()}
  else if(t.dataset.sort){view.sort=t.dataset.sort;render()}
  else if(t.dataset.pstat){view.pstat=t.dataset.pstat;render()}
  else if(t.dataset.istat){view.istat=t.dataset.istat;render()}
  else if(t.dataset.pts){view.pts=t.dataset.pts;render()}
  else if(t.dataset.person){openDim(personForm(S.people.find(p=>p.row===+t.dataset.person)))}
  else if(t.dataset.close){closeIssue(+t.dataset.close)}
  else if(t.dataset.issue){openDim(issueForm(S.issues.find(x=>x.row===+t.dataset.issue)))}
  else if(t.dataset.clearrev){const p=S.people.find(x=>x.row===+t.dataset.clearrev);if(!p)return;const was=String(p.review||'').trim();
    if(!confirm(`Mark ${p.name} reviewed?\n\n"${was}"\n\nThis note moves to their Notes so nothing is lost.`))return;
    /* keep what the review note said: it can hold real history (why they left, what's missing) */
    const stamp=`${todayStr()} reviewed: ${was}`;p.review='';if(was)p.notes=p.notes?p.notes+' | '+stamp:stamp;
    write([{range:`People!Z${p.row}:AA${p.row}`,values:[[p.notes||'','']]}]).then(()=>toast('Marked reviewed: '+p.name+'. The note is in their Notes.')).catch(er=>toast('Not saved: '+er.message));render()}
  else if(t.dataset.termmake){termMake(t.dataset.termmake)}
  else if(t.dataset.termlog){termLog(t.dataset.termlog)}
  else if(t.dataset.t191){t191Log(t.dataset.t191,t.dataset.t191from)}
  else if(t.dataset.t191rtw){t191Log(t.dataset.t191rtw,t.dataset.t191from,true)}
  else if(t.dataset.t191make){t191Make(t.dataset.t191make,t.dataset.t191name,t.dataset.t191from)}
  else if(t.dataset.fmd){fmOpen({name:t.dataset.fmd})}
  else if(t.dataset.fmi){const i=S.issues.find(x=>String(x.row)===t.dataset.fmi);if(i)fmOpen({name:i.name,form:fmFormOf(i),issue:{date:i.date,what:i.what,type:i.type}})}
  else if(t.dataset.look){view.who=t.dataset.look;view.tab='lookup';render();window.scrollTo(0,0)}
  else if(t.dataset.act==='clrAtt'){const row=t.closest('.arow'),a=row&&attBy(row.dataset.row);if(!a)return;
    if((a.code||a.note)&&!confirm(`Clear ${a.name}'s ${a.code||'entry'}${a.note?` and the note "${a.note}"`:''}?`))return;
    a.code='';a.min='';a.exc=false;a.doc=false;a.note='';saveAtt(attKey(a));render()}
  else {const a=t.dataset.act;
    if(a==='signin')signIn(); else if(a==='reload')loadAll(); else if(a==='closeDim')closeDim(); else if(a==='fToggle'){} else if(a==='xmenu'){t.closest('.xmenu').classList.toggle('open')} else if(a==='doCopyMail')doCopyMail(); else if(a==='lkAll'){view.lkAll=!view.lkAll;render()} else if(a==='lkAddDay'){const v=document.getElementById('lkDate').value;if(!v)return toast('Pick a date first');openWkc(view.who+'|'+fromIso(v))} else if(a==='lkIssue'){openDim(issueForm({name:view.who}))} else if(a==='saveWkc')saveWkc();
    else if(a==='newPerson'){incAdding=0;openDim(personForm({}))} else if(a==='savePerson')savePerson(+t.dataset.prow||0);
    else if(a==='newIssue')openDim(issueForm()); else if(a==='saveIssue')saveIssue(+t.dataset.irow||0);
    else if(a==='addAtt'){const on=new Set(attRows().day.map(x=>x.name));
      /* only people who could have worked that day (Dave 12/22): not before their hire date, and a terminated person only up to their last day */
      const dd=pd(view.date),okDay=p=>{const h=pd(p.hire),t=pd(p.term);if(h&&dd&&dd<h)return false;if(p.status==='Terminated')return !!(t&&dd&&dd<=t);return true};
      const opts=S.people.filter(p=>p.status!=='Never started'&&okDay(p)).map(p=>p.name).sort().map(n=>`<option ${on.has(n)?'disabled':''}>${esc(n)}</option>`).join('');
      openDim(`<div class="dim" data-act="closeDim"><div class="drawer" data-stop><h2>Add a person to ${esc(view.date)}</h2><p class="sub">For someone missed, or a back-dated entry. People already on this day are greyed out.</p>
      <select class="in" id="addWho" style="width:100%">${opts}</select><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="doAddAtt">Add</button></div>
      <h3 style="margin:22px 0 4px;padding-top:16px;border-top:1px solid #E3E0DA">Not on the list yet?</h3><p class="sub">For a new driver starting today. This adds them to People as Active and puts them on today's attendance. Fill in the rest of their info on People later.</p>
      <div class="form"><label class="full">Full name<input class="in" id="nwName" placeholder="First Last"></label>
      <label>Group<select class="in" id="nwGroup">${S.lists.group.map(g=>`<option>${esc(g)}</option>`).join('')}</select></label>
      <label>Position<select class="in" id="nwPos">${S.lists.position.map(g=>`<option>${esc(g)}</option>`).join('')}</select></label>
      <label>Start time<select class="in" id="nwStart">${S.lists.start.map(g=>`<option>${esc(g)}</option>`).join('')}</select></label>
      <label>Hired through<select class="in" id="nwVia">${S.lists.via.map(g=>`<option>${esc(g)}</option>`).join('')}</select></label></div>
      <div class="err" id="nwErr"></div><div class="actions"><button class="btn red" data-act="doAddNew">Add new person</button></div></div></div>`)}
    else if(a==='exportPay'){const end=pd(view.week);end.setHours(23,59);if(new Date()<end&&!confirm('This week isn\'t over yet (it ends Saturday '+view.week+'). Exporting now locks it for managers. Dave or Erik can unlock it on this page. Export anyway?'))return;exportPay()}
    else if(a==='unlockWeek'){if(!isAdmin())return;setPaid(view.week,false).then(()=>{toast('Unlocked. Managers can edit '+view.week+' again. Exporting again re-locks it.');render()}).catch(e=>toast('Not saved: '+e.message))}
    else if(a==='exportWeek')exportWeek();
    else if(a==='copyEmail')copyEmail();
    else if(a==='bulkRouted'){const left=attRows().rows.filter(x=>!x.code&&!(typeof trnIs==='function'&&trnIs(x.p))&&!notStarted(x)&&!isOffDay(x.name,x.date)&&!(isDrug(x.p)&&isCont(x.p))&&!(view.sort==='start'&&view.col&&view.col.has(String(x.p.start||''))));
      openDim(`<div class="dim pop" data-act="closeDim"><div class="drawer" data-stop><h2>Mark ${left.length} Routed?</h2><p class="sub">Everyone still blank in this view gets Routed for ${esc(view.date)}. Fix anyone who was late or out first. Trainees are left out: code them Training.</p><div style="font-size:14px;line-height:1.8">${left.map(x=>esc(x.name)).join('<br>')}</div><div class="actions"><button class="btn ghost" data-act="closeDim">Cancel</button><button class="btn red" data-act="doBulk">Mark ${left.length} Routed</button></div></div></div>`)}
    else if(a==='loadArch'){loadArchive()}
    else if(a==='archiveNow'){archiveNow().catch(e=>toast('Archive stopped: '+e.message))}
    else if(a==='doBulk'){const left=attRows().rows.filter(x=>!attLocked(x.date)&&!x.code&&!(typeof trnIs==='function'&&trnIs(x.p))&&!notStarted(x)&&!isOffDay(x.name,x.date)&&!(isDrug(x.p)&&isCont(x.p))&&!(view.sort==='start'&&view.col&&view.col.has(String(x.p.start||'')))),by=me.split('@')[0];closeDim();
      left.forEach(x=>{const r=attBy(attKey(x));if(!r)return;r.code='Routed';r.by=by});
      write(left.map(x=>({range:`${attSheet(x)}!E${x.row}:J${x.row}`,values:[['Routed','',x.exc,x.doc,x.note,by]]}))).then(()=>toast(left.length+' marked Routed')).catch(e=>toast('Not saved: '+e.message));render()}
    else if(a==='doAddNew')addNewPerson();
    else if(a==='doAddAtt'){const n=document.getElementById('addWho').value;closeDim();addAttRow(n)}
  }
});
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-jump]');if(!a)return;e.preventDefault();const el=document.getElementById(a.dataset.jump);el&&el.scrollIntoView({behavior:'smooth',block:'start'})},true);
document.addEventListener('toggle',e=>{const d=e.target;if(d.classList&&d.classList.contains('fdd'))view.fdo=d.open?d.dataset.fdk:(view.fdo===d.dataset.fdk?'':view.fdo)},true);
document.addEventListener('change',e=>{const t=e.target;if(t.closest&&t.closest('.arow')&&t.dataset.f==='note'){const a=attBy(t.closest('.arow').dataset.row);if(!a)return;a.note=t.value;saveAtt(attKey(a));if(a.code==='Terminated')termFromAtt(a)}});
/* Dragging to highlight text and letting go outside a window used to count as a click outside and close it. Ignore those. */
let __downT=null;
document.addEventListener('mousedown',e=>{__downT=e.target},true);
document.addEventListener('click',e=>{const d=__downT;__downT=null;if(d&&d!==e.target&&e.target.contains&&e.target.contains(d)&&d.closest&&d.closest('input,textarea,select,[contenteditable],.drawer,.modal')){e.stopImmediatePropagation();e.preventDefault()}},true);
document.addEventListener('change',e=>{
  const t=e.target, row=t.closest('.arow');
  if(t.dataset.fvv!==undefined||t.dataset.fpv!==undefined){const k=t.dataset.fvv!==undefined?'fv':'fp',v=t.dataset.fvv??t.dataset.fpv;view[k]=t.checked?[...view[k],v]:view[k].filter(x=>x!==v);if(k==='fv')view.fp=view.fp.filter(x=>x);view.fdo=k==='fv'?'v':'p';saveF();render();return}
  if(row&&t.dataset.f){const a=attBy(row.dataset.row);
    if(t.dataset.f==='code'&&!offOk(a,t.value)){render();return}
    if(t.dataset.f==='exc'||t.dataset.f==='doc')a[t.dataset.f]=t.checked; else a[t.dataset.f]=t.value;
    if(t.dataset.f==='code'){if(a.code!=='Late')a.min='';saveAtt(attKey(a));if(a.code==='Terminated')termFromAtt(a);render();t191Check(a);return}
    saveAtt(attKey(a));if(t.dataset.f==='exc')t191Check(a); return}
  if(t.dataset.offb){offbToggle(+t.dataset.offb,t.dataset.k,t.checked);return}
  if(t.dataset.offbs){offbSet(+t.dataset.offbs,t.dataset.k,t.value);return}
  if(t.id==='rDay'){showRouteDay(t.value);return}
  if(t.id==='attDate'){view.date=fromIso(t.value)||todayStr();render()}
  if(t.id==='whoSel'&&person(t.value)){view.who=t.value;render()}
  if(t.id==='payWeek'){view.week=fromIso(t.value)||thisSat();render()}
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.closest('.arow')&&t.dataset.f==='note'){const a=attBy(t.closest('.arow').dataset.row);if(a)a.note=t.value}  /* saved on change (done typing), not every key */
  if(t.id==='logQ'){view.logq=t.value;const pos=t.selectionStart;render();const n=document.getElementById('logQ');n.focus();n.setSelectionRange(pos,pos);return}
  if(['attQ','pQ','iQ'].includes(t.id)){view.q=t.value;const pos=t.selectionStart;render();const n=document.getElementById(t.id);n.focus();n.setSelectionRange(pos,pos)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDim();if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.wkc){e.preventDefault();openWkc(e.target.dataset.wkc)}});

