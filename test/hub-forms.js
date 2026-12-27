/* ===== Drivers › Forms: the Employee Forms Builder inside the hub =====
   forms.html runs in a frame that stays loaded while the hub re-draws. Blank forms come from the private
   640 Forms folder in Dave's Drive through his Apps Script ("Forms script" in Settings). Finished forms
   download for the manager and a copy saves to 640 Forms › Completed, except the Add/Delete and the
   drug/alcohol authorization: those carry the SSN and date of birth and are never saved. */
const FM={el:null,ready:false,q:null,tpl:{},sent:''};
const FM_NAMES={pcf:'PCF',ad:'Add / Delete',verbal:'Verbal (T-170)',written:'Written (T-175)',pkgAccident:'Accident packet',accident:'Accident report',mif:'MIF',injury:'First report of injury',auth:'Drug / alcohol authorization'};
function fmUrl(){return String((S.cfg&&S.cfg['forms script'])||'').trim()}
function fmSettings(){try{return JSON.parse((S.cfg&&S.cfg['forms'])||'{}')||{}}catch(e){return {}}}
function rForms(){
  return `<h1>Forms</h1><p class="sub">Pick a driver, fill in the form, download it. Most forms also save a copy to the 640 Forms folder in Drive.</p>`+
    (fmUrl()||PREVIEW?'':`<div class="mwarn">Forms aren't connected yet. Blank forms can't load until Dave adds the Forms script in Settings.</div>`)}
function fmPost(m){try{FM.el&&FM.el.contentWindow.postMessage(m,location.origin)}catch(e){}}
function fmMount(){const h=document.getElementById('formsHost');if(!h)return;
  const on=(!!token||PREVIEW)&&view.tab==='forms'&&canTab('forms');h.hidden=!on;if(!on)return;
  if(!FM.el){FM.el=document.createElement('iframe');FM.el.className='fmframe';FM.el.title='Forms';FM.el.src='forms.html?v='+encodeURIComponent(typeof VERSION==='string'?VERSION:'');h.appendChild(FM.el)}
  else if(FM.ready&&FM.sent!==fmKey())fmInit();
  if(isAdmin()&&typeof ST!=='undefined'&&!ST.loaded&&!ST.busy&&!ST.err&&!PREVIEW)stLoad().then(()=>{if(FM.ready&&FM.sent!==fmKey())fmInit()})}
const fmIso=d=>{const x=pd(d);return x?x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'):''};
function fmKey(){return (S.cfg&&S.cfg['forms']||'')+(S.cfg&&S.cfg['email groups']||'').length+'|'+S.people.length+'|'+S.att.length+'|'+isAdmin()+'|'+(typeof fmStaff==='function'?fmStaff().map(x=>x.name+x.id+x.status+x.position).join():'')}
function fmInit(){
  const codes=(S.lists&&S.lists.codes)||{},last={};
  S.att.forEach(a=>{if(!a.code||!(codes[a.code]||{}).worked)return;const d=fmIso(a.date);if(d&&(!last[a.name]||d>last[a.name].date))last[a.name]={date:d,days:[]}});
  const roster=S.people.filter(p=>p.name).map(p=>{const parts=String(p.name).trim().split(/\s+/);
    return {name:p.name,first:parts[0]||'',last:parts.slice(1).join(' '),suffix:'',id:String(p.empId||'').replace(/\.0+$/,''),loc:p.group||'',position:p.position||'',
      type:/people source/i.test(p.via||'')?'People Source':(p.via||''),status:p.status||'',key:p.name,archived:p.status==='Terminated',hire:fmIso(p.hire),dob:'',cdl:'',domicile:'',phone:String(p.phone||'')}});
  /* 12/27: Dave and Erik also get the managers and clerks (Estes employees), never anyone else */
  if(typeof fmStaff==='function')roster.push(...fmStaff());
  FM.sent=fmKey();
  fmPost({t:'init',settings:fmSettings(),roster,lastWorked:last,admin:isAdmin(),groups:(()=>{try{return JSON.parse((S.cfg&&S.cfg['email groups'])||'[]')}catch(e){return []}})()})}
function fmOpen(p){view.tab='forms';render();window.scrollTo(0,0);if(FM.ready)fmPost({t:'prefill',...p});else FM.q=p}
/* calls Dave's Apps Script with the person's hub sign-in; the script checks it against the sheet's sharing */
async function fmScript(body,again){
  const u=fmUrl();if(!u)throw new Error('Forms aren\'t connected yet (no Forms script in Settings).');
  const r=await fetch(u,{method:'POST',body:JSON.stringify({...body,tok:token})});
  const j=await r.json().catch(()=>({ok:0,err:'The forms script did not answer.'}));
  if(!j.ok&&!again&&/sign in/i.test(j.err||'')&&tokenClient){await freshToken();return fmScript(body,true)}
  if(!j.ok)throw new Error(j.err||'The forms script did not answer.');return j}
function fmTpl(name){if(!FM.tpl[name]){FM.tpl[name]=fmScript({act:'tpl',name}).then(j=>j.b64);FM.tpl[name].catch(()=>delete FM.tpl[name])}return FM.tpl[name]}
async function fmMade(m){
  if(m.form==='t191'&&typeof t191Made==='function')t191Made(m.who,m.t9);
  if(m.kind==='ps'){termMade(m.who,'ps');logAdd([['Forms',m.who||'','People Source emails','','Opened in Outlook']]);return}
  if((m.kind==='pcf'&&m.tx==='termination')||(m.kind==='ad'&&m.adAct==='Delete'))termMade(m.who,m.kind);
  const label=FM_NAMES[m.form]||m.form||'Form',file=String(m.name||'');
  if(!m.b64||['ad','auth','t191'].includes(m.kind)){logAdd([['Forms',m.who||'',label,'','Made (download only)']]);toast('Downloaded. This one is never saved to Drive.');return}
  toast('Downloaded. Saving a copy to Drive…');
  try{await fmScript({act:'save',name:file,kind:m.kind||'',b64:m.b64});logAdd([['Forms',m.who||'',label,'','Made, saved to Drive']]);toast('Saved to the 640 Forms folder')}
  catch(e){logAdd([['Forms',m.who||'',label,'','Made, not saved to Drive']]);toast('Downloaded, but not saved to Drive: '+e.message)}}
window.addEventListener('message',ev=>{
  if(ev.origin!==location.origin||!FM.el||ev.source!==FM.el.contentWindow)return;
  const m=ev.data||{};if(!m.hubForms)return;
  if(m.t==='ready'){FM.ready=true;fmInit();if(FM.q){fmPost({t:'prefill',...FM.q});FM.q=null}}
  else if(m.t==='h')FM.el.style.height=Math.max(500,(+m.h||0)+16)+'px';
  else if(m.t==='tpl')fmTpl(String(m.name||'')).then(b64=>fmPost({t:'tpl',id:m.id,b64})).catch(e=>fmPost({t:'tpl',id:m.id,err:e.message}));
  else if(m.t==='mailto'){if(/^mailto:/i.test(String(m.url||'')))mailGo(mailtoBoss(m.url))}
  else if(m.t==='made')fmMade(m);
  else if(m.t==='settings'&&isAdmin()){const v=JSON.stringify(m.s||{});
    setCfg('Forms',v).then(()=>{S.cfg['forms']=v;FM.sent=fmKey();toast('Form settings saved for everyone');logAdd([['Settings','Forms','Form settings','','Changed']])}).catch(e=>toast('Not saved: '+e.message))}
});
/* which form an Issues log row turns into */
function fmFormOf(i){const a=String(i&&i.action||'');return /written|write.?up|final/i.test(a)?'written':/verbal/i.test(a)?'verbal':''}
