/* ===== Test hub only (test.html): the record tabs live in Supabase, not the Google Sheet. =====
   The hub's pages still ask for "People!A2:AG" or save "People!F113:AA113". This file answers those from the database:
   each record keeps a row number only for this page visit, tied to its permanent ID, so sorting can never point a save
   at the wrong record. Every save checks the record's version: if someone else saved it first, nothing is overwritten.
   Tabs not moved yet are read from the live sheet and can't be saved from the test hub. */
/* 12/23: test.html uses its own database (640-hub-test, a copy of live made on request), so nothing done there touches live records.
   These are the public sign-in keys Supabase gives every web page; the data is protected by sign-in and the database's own rules. */
const DB_TEST=/test\.html$/.test(location.pathname);
const DB_URL=DB_TEST?'https://vifyednnhgouxmggtzyp.supabase.co':'https://iedwutgkhwvueqwcadsm.supabase.co';
const DB_KEY=DB_TEST?'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZpZnllZG5uaGdvdXhtZ2d0enlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwNDc2NDAsImV4cCI6MjExMzYyMzY0MH0.Sv2LYOn3lPV9K7R_wK4UgQUkbeRZ4ob1XiNoZ8S0THw':'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImllZHd1dGdraHd2dWVxd2NhZHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MjMzMDksImV4cCI6MjExMzQ5OTMwOX0.YypUqz50SrhAdclR3Rhjk1L63T4eMRTrhG4ugskhprQ';
const DBC=window.supabase.createClient(DB_URL,DB_KEY,{auth:{persistSession:true,detectSessionInUrl:true,flowType:'pkce'}});
window.HUB_DB=true;

/* column layout of each tab, A, B, C…: field name, then :d date, :b yes/no, :i whole number, :n number,
   x:<name> kept in the record's extra fields, = a column the sheet calculates (read-only), '' an unused column */
const ATT_COLS=['work_date:d','name','grp','start_time','code','min_late:i','excused:b','doctor_note:b','note','entered_by','points:n','worked_day','compliance_day','x:cover'];  /* N cover: hub-cover.js */
const DBT={
  People:{t:'people',start:2,cols:['code','name','status','grp','position','start_time','hired_through','employee_no','driver_login','hire_date:d','term_date:d','term_reason','rehire_ok','cdl_expires:d','dot_expires:d','days_off','phone','email','emergency_contact','emergency_phone','uniform_size','fuel_card_last4','samsara_setup','rp_login_setup','=setup','notes','needs_review','legacy_key','x:Work phone','x:Resource sync kept','x:Hired on contingency','x:Offboarding done','x:Start check','x:Change reason','x:Home market','x:Covering','x:Helping from','x:Helping to','x:Onboarding','x:Leave']},
  Attendance:{t:'attendance',start:3,cols:ATT_COLS,arch:false},
  'Attendance Archive':{t:'attendance',start:3,cols:ATT_COLS,arch:true},
  'Driver Issues':{t:'driver_issues',start:2,cols:['issue_date:d','name','grp','issue_type','what_happened','action_taken','manager','status','closed_date:d','comp_pay','step_note','source','signed']},
  Incoming:{t:'incoming',start:2,cols:['inc_key','name','email_position','grp','hub_position','hired_through','location','status','start_date:d','last_email','decision','decided_by','decided_at','docusign_sent','confirmed_start','start_check']},
  Applicants:{t:'applicants',start:2,cols:['applicant','position','grp','recruiter','mvr','background','drug_test','clearinghouse','waiting_on','since','first_seen','report','holding_up']},
  'Check-ins':{t:'checkins',start:2,cols:['record','checkin_date:d','checkin_time','checked_in_by','by_email','driver','x:employee key','grp','route_id','route','tractor','trailer','trailer_turn2','moffett','box_truck','paperwork','route_checked','defects','moffett_from','notes','source','edited']},
  'Check-in misses':{t:'checkin_misses',start:2,cols:['code','date_missed:d','driver','whose_fault','step','reason','responsible','marked_by','marked_at','status','approval_code']},
  Defects:{t:'defects',start:2,cols:['code','record','defect_date:d','unit_type','unit','severity','whats_wrong','photo','reported_by','driver','status','loves_tracker','closed_by','closed_at','problem','vendor','sent_by','sent_at','red_tagged','location','repair_stage','expected_back','repair_history']},
  'Equipment notes':{t:'equipment_notes',start:2,cols:['note_date:d','unit','issue','action','note','note_by']},
  Trailers:{t:'trailers',start:2,cols:['route_date:d','route_id','driver','thd_label','turn','trailer','spot','bird_box','coffin','note','gmail_id']},
  'Route changes':{t:'route_changes',start:2,cols:['change_date:d','route_id','route','turn','routed_driver','driver_ran','not_in_people','thd_trailer','trailer_used','why_changed','note','entered_by','x:col 13']},
  Tasks:{t:'tasks',start:2,cols:['code','created','assigned_by','assigned_to','to_label','task','details','driver','due','urgent','status','seen','done_by','done_at','replies','cant_do_reason','x:repeats']},
  Approvals:{t:'approvals',start:2,cols:['code','appr_type','which_record','was','change_to','asked_by','asked_at','status','decided_by','decided_at','note']},
  'THD Notes':{t:'thd_notes',start:2,cols:['note_key','kind','ord','day','note','fields','note_by','updated']},
  'Nightly Check':{t:'nightly_check',start:2,cols:['check_date:d','name','grp','what_to_fix','fixed']},
  /* the private staff sheet (Dave and Erik only) */
  'S|Staff':{t:'staff',start:2,cols:['name','role','title','location','start_time','days_off','status','start_date:d','notes','employee_no','phone']},
  'S|Attendance':{t:'staff_attendance',start:2,cols:['work_date:d','name','code','min_late:i','excused:b','doc_on_file:b','note','entered_by']},
  'S|Issues':{t:'staff_issues',start:2,cols:['issue_date:d','name','issue_type','what_happened','action_taken','logged_by','status','closed_date:d','step_note']}
};
/* tabs kept cell by cell (laid out by position, or raw imports) */
const GRID=new Set(['Settings','Lists','Routes','Weekly Plan','Scorecard','Driver Metrics','Driver Stops','DVIR']);
const DB={rows:{},meta:{},warned:{},at:{},grid:{},gat:{}};   /* rows[tab] = [{h,id,version,rec}] in sheet order for this visit */
const dbCol=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
/* "People!A2:AG" -> rows 2..end, columns A..AG; "People!B113:B113" -> one cell; "People!F113" -> one cell; "'Driver Issues'!A2:M" */
function dbRange(range){const m=String(range).match(/^(.*?)!([A-Z]+)?(\d+)?(?::([A-Z]+)?(\d+)?)?$/);if(!m)return null;
  const sheet=m[1].replace(/^'|'$/g,'').replace(/''/g,"'"),hasEnd=String(range).includes(':');
  const c1=m[2]?colNum(m[2]):1,r1=m[3]?+m[3]:1;
  let c2,r2;if(hasEnd){c2=m[4]?colNum(m[4]):99;r2=m[5]?+m[5]:null}else{c2=c1;r2=r1}
  return {sheet,c1,r1,c2,r2}}
const usd=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${+m[2]}/${+m[3]}/${m[1]}`:''};
/* the database's own date reader: null for empty, undefined for text that isn't a date (kept raw). Named apart from the hub's isoOf (12/23: it used to replace it everywhere) */
function dbIso(v){const s=String(v??'').trim().replace(/^'/,'');if(!s)return null;let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`}return undefined}
function cellOut(spec,rec){if(!spec)return '';
  if(spec==='=setup'){if(!rec.name)return '';const n=(rec.employee_no?1:0)+(rec.driver_login?1:0)+(b(rec.samsara_setup)?1:0)+(b(rec.rp_login_setup)?1:0)+(rec.uniform_size?1:0);return n+' of 5'}
  if(spec.startsWith('x:'))return (rec.extra||{})[spec.slice(2)]??'';
  const [f,k]=spec.split(':'),v=rec[f];if(v===null||v===undefined)return '';
  if(k==='d')return usd(v);if(k==='b')return v===true;return v}
function cellIn(spec,v,rec,set,extra){if(!spec||spec.startsWith('='))return;
  const s=v===null||v===undefined?'':String(v).replace(/^'/,'');
  if(spec.startsWith('x:')){const k=spec.slice(2);if(s===''&&!(k in extra))return;extra[k]=s;return}
  const [f,k]=spec.split(':');
  if(k==='d'){const d=dbIso(s);if(d===undefined){set[f]=null;extra['raw '+f]=s}else{set[f]=d;delete extra['raw '+f]}return}
  if(k==='b'){set[f]=s===''?null:(v===true||/^(true|yes|y|x)$/i.test(s));return}
  if(k==='i'){const n=parseInt(s,10);set[f]=isNaN(n)?null:n;return}
  if(k==='n'){const n=parseFloat(s);set[f]=isNaN(n)?null:n;return}
  if(v===true||v===false){set[f]=v?'TRUE':'FALSE';return}   /* checkbox columns kept as TRUE / FALSE, like the sheet */
  set[f]=s===''?null:s}
function dbLabel(tab,rec){const n=rec.name||rec.driver||rec.applicant||rec.unit||rec.code||rec.record||rec.inc_key||rec.note_key||'';
  const d=rec.work_date||rec.issue_date||rec.checkin_date||rec.route_date||rec.change_date||rec.note_date||rec.defect_date||'';return d&&tab!=='People'?`${n} (${usd(d)})`:n}

/* 12/26 audit: a database login that ran out while the computer slept (401 "JWT expired") gets one fresh login and one retry; any read that still fails marks this load as incomplete */
const dbAuthErr=e=>/jwt|expired|401|invalid claim|not authenticated/i.test(String((e&&(e.message||e.code))||e));
async function dbRelog(){try{if(!DB.relog)DB.relog=DBC.auth.refreshSession().finally(()=>setTimeout(()=>DB.relog=null,5000));const {data}=await DB.relog;if(data&&data.session){DB_SESSION=data.session;return true}}catch(e){}return false}
async function dbAll(q){const out=[];for(let from=0;;from+=1000){let {data,error}=await q().range(from,from+999);
  if(error&&dbAuthErr(error)&&await dbRelog())({data,error}=await q().range(from,from+999));
  if(error){DB.failAt=Date.now();DB.failMsg=error.message;throw new Error(error.message)}out.push(...data);if(data.length<1000)break}return out}
async function dbLoadTab(tab){const T=DBT[tab];
  let rows=await dbAll(()=>DBC.from(T.t).select('*').is('removed_at',null).order('sheet_row',{ascending:true,nullsFirst:false}).order('created_at',{ascending:true}).order('id'));
  /* no roster page (Check-in, Routing, Equipment only): the database gives names, groups and status, not phones, emergency contacts, notes or term reasons */
  if(T.t==='people'){DB.lite=false;if(!rows.length){try{const {data}=await DBC.rpc('hub_people_lite');if(Array.isArray(data)&&data.length){rows=data;DB.lite=true}}catch(e){}}}
  if(T.t==='attendance')rows=rows.filter(r=>!!(r.extra&&r.extra.archived)===T.arch);
  /* 12/26 audit: a record keeps the row number it got the first time this page saw it. Numbering by position meant
     a record hidden by someone else (merged duplicate, deleted issue) moved every later record up one, and an open
     page saved onto the neighbour. New records go on the end; a hidden record leaves a gap (a save to it is refused). */
  const prev=DB.rows[tab],had=new Map((prev||[]).map(x=>[x.id,x.h]));let next=prev&&prev.length?Math.max(...prev.map(x=>x.h))+1:T.start;
  DB.rows[tab]=rows.map((rec,i)=>{let h=had.get(rec.id);if(h==null)h=prev?next++:T.start+i;return {h,id:rec.id,version:rec.version,rec}}).sort((a,b)=>a.h-b.h);DB.ix[tab]=null;DB.at[tab]=Date.now();return DB.rows[tab]}
/* the newest copy of one record, read straight from the database (forms use it so a field you didn't touch keeps what's saved now) */
async function dbFreshRow(tab,h){const T=DBT[tab];if(!T)return null;const hit=dbHit(tab,h);if(!hit)return null;await dbFresh(tab,[hit]);const row=[];for(let c=1;c<=T.cols.length;c++)row.push(cellOut(T.cols[c-1],hit.rec));return row}
/* row lookups go through an index so big tabs (Trailers 7,000+ rows) don't freeze the page */
DB.ix=DB.ix||{};
function dbHit(tab,h){const L=DB.rows[tab]||[];let m=DB.ix[tab];if(!m||m.n!==L.length){m=new Map(L.map(x=>[x.h,x]));m.n=L.length;DB.ix[tab]=m}return m.get(h)}
async function dbFresh(tab,hits){if(!hits.length)return;
  if(hits.length>150){const all=await dbAll(()=>DBC.from(DBT[tab].t).select('*').is('removed_at',null).order('id'));const m=new Map(all.map(d=>[d.id,d]));hits.forEach(x=>{const r=m.get(x.id);if(r){x.rec=r;x.version=r.version}});return}
  const {data,error}=await DBC.from(DBT[tab].t).select('*').in('id',hits.map(x=>x.id));if(error)throw new Error(error.message);
  const m=new Map((data||[]).map(d=>[d.id,d]));hits.forEach(x=>{const r=m.get(x.id);if(r){x.rec=r;x.version=r.version}})}

/* read: same shape the Sheets API gives back */
async function dbRead(range){const R=dbRange(range);
  if(R.sheet==='Change Log')return dbReadLog(R);
  const T=DBT[R.sheet];
  const hot=dbHot(R.sheet);
  if(!hot&&(R.r2===null||!DB.rows[R.sheet]))await dbLoadTab(R.sheet);
  let list=DB.rows[R.sheet];
  if(R.r2!==null){list=list.filter(x=>x.h>=R.r1&&x.h<=R.r2);if(!hot)await dbFresh(R.sheet,list)}else list=list.filter(x=>x.h>=R.r1);
  const out=[];list.forEach(x=>{const row=[];for(let c=R.c1;c<=Math.min(R.c2,T.cols.length);c++)row.push(cellOut(T.cols[c-1],x.rec));while(row.length&&(row[row.length-1]===''||row[row.length-1]===null))row.pop();out[x.h-R.r1]=row});
  for(let i=0;i<out.length;i++)if(!out[i])out[i]=[];return out}
/* Change log in full for the range asked (Dave 12/30): the database hands back 1,000 rows per call, so this pages until the range is in.
   It was one call of 1,000 = only ~1 day, so History and Manager activity undercounted any range past today. */
async function dbReadLog(R){const since=LOGC.want||0,P=1000,base=()=>{let q=DBC.from('change_log');return q};
  let hq=DBC.from('change_log').select('id',{count:'exact',head:true});if(since)hq=hq.gte('at',new Date(since).toISOString());const {count,error:ce}=await hq;if(ce)throw new Error(ce.message);
  const pages=Math.min(Math.ceil((count||0)/P),200),got=await Promise.all(Array.from({length:pages},(_,i)=>{let q=DBC.from('change_log').select('*').order('at',{ascending:false}).order('id',{ascending:false}).range(i*P,i*P+P-1);if(since)q=q.gte('at',new Date(since).toISOString());return q}));
  const seen=new Set();let data=[];for(const g of got){if(g.error)throw new Error(g.error.message);for(const r of g.data||[])if(!seen.has(r.id)){seen.add(r.id);data.push(r)}}
  data.sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0);LOGC.since=since;
  const fmt=x=>x==null?'':/^\d{4}-\d{2}-\d{2}$/.test(String(x))?usd(String(x)):String(x);   /* dates read like the sheet: 12/21/2026 */
  const tabOf=t=>t==='staff'||t==='app_users'?'People & access':(Object.keys(DBT).find(k=>DBT[k].t===t&&!DBT[k].arch)||t).replace(/^S\|/,'Staff '),out=[];
  /* column names from the live sheet's header row, and names for records this page hasn't loaded */
  DB.heads=DB.heads||{};const tabs=[...new Set((data||[]).map(e=>tabOf(e.tbl)).filter(t=>DBT[t]&&!DB.heads[t]))];
  if(tabs.length){try{const got=await _batchGet(tabs.map(t=>`'${t}'!${DBT[t].start-1}:${DBT[t].start-1}`));tabs.forEach((t,i)=>DB.heads[t]=((got[i]||[])[0]||[]).map(String))}catch(e){}}
  const known=new Map(Object.values(DB.rows).flat().map(x=>[x.id,x.rec])),need={};
  (data||[]).forEach(e=>{if(e.record_id&&!known.has(e.record_id)&&DBT[tabOf(e.tbl)])(need[e.tbl]=need[e.tbl]||new Set()).add(e.record_id)});
  for(const [t,ids] of Object.entries(need)){const a=[...ids];for(let i=0;i<a.length;i+=150){const {data:r}=await DBC.from(t).select('*').in('id',a.slice(i,i+150));(r||[]).forEach(x=>known.set(x.id,x))}}
  (data||[]).forEach(e=>{const tab=tabOf(e.tbl),T=DBT[tab],r0=known.get(e.record_id),rec=r0?dbLabel(tab,r0):(e.label||'');
    const when=new Date(e.at).toLocaleString('en-US',{month:'numeric',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
    const head=f=>{if(!T)return f;const i=T.cols.findIndex(s=>s.split(':')[0]===f);return i>=0?(DB.heads[tab]&&DB.heads[tab][i])||f:f};
    if(e.tbl==='app_users')return;   /* access-list changes are a different shape; they stay in the database */
    if(e.action==='added'){out.push([when,e.who,tab,rec,'Added','',rec]);return}
    {const x=(e.changes||{}).extra,cw=x&&x.was&&x.was.cover||'',cn=x&&x.now&&x.now.cover||'';if(cw!==cn&&typeof covLine==='function'){const L=c=>c?covLine({cover:c,name:'',date:''})||c:'nothing';out.push([when,e.who,tab,rec,'Cover (who they ran for)',L(cw),L(cn)])}}   /* test 156: cover answers show in the history */
    Object.entries(e.changes||{}).forEach(([f,v])=>{if(f==='extra'||f==='person_id'||!v||typeof v!=='object')return;out.push([when,e.who,tab,rec,e.action==='changed'?head(f):e.action+': '+head(f),fmt(v.was),fmt(v.now)])})});
  return out.slice(R.r1-2>0?R.r1-2:0)}

/* a leading ' is the sheet's "keep this as text" mark (IDs, fuel card digits); the database stores the text itself */
/* save: by permanent ID, refused if someone saved that record after this page read it */
async function dbWrite(data){const byRow={};
  for(const d of data){const R=dbRange(d.range),T=DBT[R.sheet];
    if(R.sheet==='Change Log')continue;   /* the database keeps its own Change Log */
    (d.values||[]).forEach((vals,i)=>{const h=R.r1+i,k=R.sheet+'|'+h;(byRow[k]=byRow[k]||{tab:R.sheet,h,cells:[]}).cells.push({c1:R.c1,vals})})}
  for(const w of Object.values(byRow)){const T=DBT[w.tab],hit=dbHit(w.tab,w.h);
    if(!hit)throw new Error(`Row ${w.h} on ${w.tab} isn't a record in the database. Refresh and try again.`);
    const set={},extra={...(hit.rec.extra||{})};w.cells.forEach(c=>c.vals.forEach((v,j)=>cellIn(T.cols[c.c1-1+j],v,hit.rec,set,extra)));
    if(JSON.stringify(extra)!==JSON.stringify(hit.rec.extra||{}))set.extra=extra;
    if(!Object.keys(set).length)continue;
    if((T.t==='people'&&DB.lite)||(typeof stfCanEditTbl==='function'&&!stfCanEditTbl(T.t)))throw new Error(stfNoEdit(w.tab));
    let {data:got,error}=await DBC.from(T.t).update(set).eq('id',hit.id).eq('version',hit.version).select();if(error&&dbAuthErr(error)&&await dbRelog())({data:got,error}=await DBC.from(T.t).update(set).eq('id',hit.id).eq('version',hit.version).select());
    if(error)throw new Error(dbErr(error,w.tab));
    if(!got||!got.length){setTimeout(()=>loadAll(),300);throw new Error(`${dbLabel(w.tab,hit.rec)} was changed by someone else since this page loaded, so nothing was overwritten. The page is refreshing; enter your change again.`)}
    hit.rec=got[0];hit.version=got[0].version}}
async function dbAppend(range,rows){const R=dbRange(range),T=DBT[R.sheet];
  const recs=rows.map(vals=>{const set={},extra=T.arch?{archived:true}:{};vals.forEach((v,j)=>cellIn(T.cols[R.c1-1+j],v,{},set,extra));set.extra=extra;return set});
  if((T.t==='people'&&DB.lite)||(typeof stfCanEditTbl==='function'&&!stfCanEditTbl(T.t)))throw new Error(stfNoEdit(R.sheet));
  if(!DB.rows[R.sheet])await dbLoadTab(R.sheet);const list=DB.rows[R.sheet];let h=list.length?Math.max(...list.map(x=>x.h))+1:T.start;
  recs.forEach((r,i)=>r.sheet_row=null);
  /* 12/26 audit: attendance rows keep the group and start time the driver had that day (they came in blank after the move), so old days don't shift when someone changes groups */
  if(T.t==='attendance'&&typeof person==='function')recs.forEach(r=>{const p=r.name&&person(r.name);if(p){if(!r.grp&&p.group)r.grp=p.group;if(!r.start_time&&p.start)r.start_time=String(p.start)}});
  const {data:got,error}=await DBC.from(T.t).insert(recs).select();if(error)throw new Error(dbErr(error,R.sheet));
  const h0=h;(got||[]).forEach(rec=>{list.push({h:h++,id:rec.id,version:rec.version,rec})});return h0}
function dbErr(e,tab){const m=String(e.message||e);if(dbAuthErr(e))return 'Your database sign-in ran out (computer asleep?). Refresh the page and save again.';if(/row-level security|permission denied/i.test(m))return typeof stfNoEdit==='function'?stfNoEdit(tab):'You can look at '+tab+' but not change it. Ask Dave or Erik.';if(/attendance_one_per_day/.test(m))return 'That driver already has an attendance row for that day.';
  if(/people_code_unique/.test(m))return 'Someone else on People already has that ID.';if(/fuel_card/.test(m))return 'Fuel card: last 4 digits only.';
  if(/row-level security|permission denied/i.test(m))return 'Your login isn\'t allowed to save this in the database. Ask Dave or Erik.';return tab+': '+m}
function dbBlocked(what){const k=what;if(!DB.warned[k]){DB.warned[k]=1;toast(`Test hub: ${what} still lives in the Google Sheet, so it isn't saved from here.`)}console.warn('[test hub] blocked save:',what)}

/* ---- grid tabs: Settings, Lists, Routes, imports. Stored cell by cell so reads come back exactly like the sheet ---- */
const onGrid=range=>{const R=dbRange(range);return R&&GRID.has(R.sheet)?R:null};
/* what Google does with typed-in values (USER_ENTERED): plain numbers become numbers, TRUE/FALSE become yes/no, a leading ' keeps text */
function gridIn(v){if(v===null||v===undefined)return '';if(typeof v!=='string')return v;if(v.startsWith("'"))return v.slice(1);
  if(/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v))return +v;if(/^(true|false)$/i.test(v))return /^true$/i.test(v);return v}
async function gridRows(R){if(DB.grid[R.sheet]&&Date.now()-(DB.gat[R.sheet]||0)<DB_TTL)return DB.grid[R.sheet].filter(x=>x.r>=R.r1&&(R.r2===null||x.r<=R.r2));const out=[];for(let from=0;;from+=1000){let q=DBC.from('sheet_grid').select('r,cells').eq('tab',R.sheet).gte('r',R.r1);if(R.r2!==null)q=q.lte('r',R.r2);
    const {data,error}=await q.order('r').range(from,from+999);if(error)throw new Error(error.message);out.push(...data);if(data.length<1000)break}return out}
async function gridRead(range){const R=dbRange(range),rows=await gridRows(R),out=[];
  rows.forEach(x=>{const row=[];for(let c=R.c1;c<=Math.min(R.c2,200);c++){const v=x.cells[dbCol(c-1)];row.push(v===undefined||v===null?'':v)}
    while(row.length&&row[row.length-1]==='')row.pop();if(row.length)out[x.r-R.r1]=row});
  for(let i=0;i<out.length;i++)if(!out[i])out[i]=[];return out}
async function gridWrite(list){const byTab={};
  list.forEach(({range,values})=>{const R=dbRange(range);(values||[]).forEach((vals,i)=>{const c={};(vals||[]).forEach((v,j)=>{c[dbCol(R.c1-1+j)]=gridIn(v)});(byTab[R.sheet]=byTab[R.sheet]||[]).push({r:R.r1+i,c})})});
  for(const [tab,rows] of Object.entries(byTab)){delete DB.grid[tab];let {error}=await DBC.rpc('hub_grid_put',{p_tab:tab,p_rows:rows});if(error&&dbAuthErr(error)&&await dbRelog())({error}=await DBC.rpc('hub_grid_put',{p_tab:tab,p_rows:rows}));if(error)throw new Error(dbAuthErr(error)?dbErr(error,tab):tab+': '+error.message)}}
async function gridAppend(range,rows){const R=dbRange(range);delete DB.grid[R.sheet];
  const {data,error}=await DBC.rpc('hub_grid_append',{p_tab:R.sheet,p_rows:rows.map(vals=>{const c={};(vals||[]).forEach((v,j)=>{c[dbCol(R.c1-1+j)]=gridIn(v)});return c})});
  if(error)throw new Error(R.sheet+': '+error.message);return data}
async function gridClear(range){const R=dbRange(range);delete DB.grid[R.sheet];const rows=await gridRows(R);if(!rows.length)return;
  const blank=rows.map(x=>{const c={};for(let k=R.c1;k<=Math.min(R.c2,200);k++){const L=dbCol(k-1);if(L in x.cells)c[L]=''}return {r:x.r,c}}).filter(x=>Object.keys(x.c).length);
  if(blank.length){const {error}=await DBC.rpc('hub_grid_put',{p_tab:R.sheet,p_rows:blank});if(error)throw new Error(R.sheet+': '+error.message)}}
/* sheet structure changes (delete rows, tab locks) never touch a tab the database owns */
let DB_SIDS=null;async function dbSheetIds(){if(!DB_SIDS){const j=await _api('?fields=sheets(properties(sheetId,title))');DB_SIDS={};(j.sheets||[]).forEach(x=>DB_SIDS[x.properties.sheetId]=x.properties.title)}return DB_SIDS}
const dbOwned=t=>!!DBT[t]||GRID.has(t)||t==='Change Log';

/* swap the hub's sheet calls */
const _batchGet=batchGet,_api=api,_gfetch=gfetch,_write=write,_appendRows=appendRows;
/* Everything the hub saves goes to the database: record tabs (one row per record, permanent IDs), the grid tabs
   (Settings, Lists, Routes, imports), the staff sheet and the Change Log. The Google Sheet is the backup, copied from here.
   LIVE (index.html): files that aren't the hub's own data (Loves tracker, THD data, hub inbox, Drive, Gmail) still change as before.
   TEST (test.html): those outside files are read-only, so the test can't touch them. */
const DB_LIVE=!/test\.html$/.test(location.pathname);
/* Change Log lines for grid tabs and outside files go to the database log (record tabs are logged by the database itself) */
async function dbLogRows(rows){const keep=(rows||[]).filter(r=>r&&r[2]&&!DBT[r[2]]&&r[2]!=='Change Log');if(!keep.length)return;
  try{await DBC.rpc('hub_log',{p_rows:keep.map(r=>({tab:r[2],rec:String(r[3]??''),field:String(r[4]??''),was:String(r[5]??''),now:String(r[6]??'')}))})}catch(e){console.warn('log',e)}}
/* header rows of record tabs (row 1, or row 2 on Attendance) still come from the sheet; they're labels only */
const onDb=range=>{const R=dbRange(range);if(!R)return null;if(R.sheet==='Change Log')return R;const T=DBT[R.sheet];if(!T)return null;if(R.r2!==null&&R.r2<T.start)return null;return R};
const where=range=>onDb(range)?'db':onGrid(range)?'grid':'sheet';
const outside=what=>{if(DB_LIVE)return false;dbBlocked(what);return true};
batchGet=async function(ranges){await dbReady();const out=[];
  const live=ranges.map((r,i)=>[r,i]).filter(([r])=>where(r)==='sheet');const got=live.length?await _batchGet(live.map(x=>x[0])):[];
  live.forEach(([,i],j)=>out[i]=got[j]);
  for(let i=0;i<ranges.length;i++)if(out[i]===undefined)out[i]=where(ranges[i])==='grid'?await gridRead(ranges[i]):await dbRead(ranges[i]);return out};
write=async function(data,opt={}){if(PREVIEW)return;await dbReady();
  const db=data.filter(d=>where(d.range)==='db'),grid=data.filter(d=>where(d.range)==='grid'),other=data.filter(d=>where(d.range)==='sheet');
  if(other.length){if(DB_LIVE)throw new Error('Not saved: '+other.map(d=>dbRange(d.range).sheet).join(', ')+' is not a hub tab the database knows. Tell Dave.');other.forEach(d=>dbBlocked(dbRange(d.range).sheet))}
  /* grid tabs: log what changed, the same way the sheet hub did (record tabs are logged by the database) */
  const rs=opt.log===false||typeof logChanges!=='function'?[]:grid.filter(d=>!(typeof LOGSKIP!=='undefined'&&LOGSKIP.test(d.range)));let before=null;
  if(rs.length){try{const sh=[...new Set(rs.map(d=>dbRange(d.range).sheet))],hr=x=>(typeof HEADROW!=='undefined'&&HEADROW[x])||1;
    const got=await batchGet([...rs.map(d=>d.range),...sh.map(x=>`'${x}'!${hr(x)}:${hr(x)}`)]);before={vals:got.slice(0,rs.length),heads:Object.fromEntries(sh.map((x,i)=>[x,(got[rs.length+i]||[])[0]||[]]))}}catch(e){before=null}}
  if(grid.length)await gridWrite(grid);if(db.length)await dbWrite(db);
  if(before)logChanges(rs,before).catch(()=>{})};
appendRows=async function(range,rows,opt={}){if(PREVIEW)return 0;await dbReady();
  const w=where(range);
  if(w==='grid')return gridAppend(range,rows);
  if(w==='sheet'){if(DB_LIVE)throw new Error('Not saved: '+dbRange(range).sheet+' is not a hub tab the database knows. Tell Dave.');dbBlocked(dbRange(range).sheet);return 0}
  if(dbRange(range).sheet==='Change Log'){await dbLogRows(rows);return 0}
  if(/^'?Attendance'?!/.test(range)&&S.att){const dup=rows.find(r=>r[0]&&r[1]&&S.att.some(a=>normK(a.date)===normK(r[0])&&normK(a.name)===normK(r[1])));if(dup)throw new Error(`${dup[1]} already has an attendance row for ${dup[0]}.`)}
  return dbAppend(range,rows)};
api=async function(path,opt={}){path=String(path);const body=opt.body?(()=>{try{return JSON.parse(opt.body)}catch(e){return {}}})():{};
  /* one range: read, write, add, clear */
  const m=path.match(/^\/values\/([^?:]+)(:append|:clear)?/);
  if(m){const range=decodeURIComponent(m[1]),w=where(range);
    if(w!=='sheet'){await dbReady();
      if(m[2]===':append'){if(dbRange(range).sheet==='Change Log'){await dbLogRows(body.values);return {updates:{updatedRange:'x!A0'}}}return {updates:{updatedRange:`x!A${await appendRows(range,body.values||[])}`}}}
      if(m[2]===':clear'){if(w==='grid'){await gridClear(range);return {}}throw new Error('Clearing record rows is not allowed; hide the record instead.')}
      if(opt.method==='PUT'){if(w==='grid')await gridWrite([{range,values:body.values||[]}]);else await dbWrite([{range,values:body.values||[]}]);return {}}
      return {values:w==='grid'?await gridRead(range):await dbRead(range)}}}
  /* many ranges at once */
  if(/^\/values:batchUpdate/.test(path)){const data=body.data||[];const mine=data.filter(d=>where(d.range)!=='sheet'),rest=data.filter(d=>where(d.range)==='sheet');
    if(mine.length)await write(mine,{log:false});
    if(rest.length){if(DB_LIVE)throw new Error('Not saved: '+rest.map(d=>dbRange(d.range).sheet).join(', ')+' is not a hub tab the database knows. Tell Dave.');rest.forEach(d=>dbBlocked(dbRange(d.range).sheet))}return {}}
  /* many ranges at once: sheet-only ranges go straight to Google (going back through batchGet here looped forever and froze the page) */
  if(/^\/values:batchGet/.test(path)){const q=new URLSearchParams(path.split('?')[1]||'');const rs=q.getAll('ranges');
    if(rs.every(r=>where(r)==='sheet'))return _api(path,opt);
    const out=new Array(rs.length),sh=rs.map((r,i)=>[r,i]).filter(([r])=>where(r)==='sheet');
    if(sh.length){q.delete('ranges');const p2='/values:batchGet?'+sh.map(([r])=>'ranges='+encodeURIComponent(r)).join('&')+(q.toString()?'&'+q.toString():'');
      const got=(await _api(p2,opt)).valueRanges||[];sh.forEach(([,i],j)=>out[i]=(got[j]||{}).values||[])}
    for(let i=0;i<rs.length;i++)if(out[i]===undefined){await dbReady();out[i]=where(rs[i])==='grid'?await gridRead(rs[i]):await dbRead(rs[i])}
    return {valueRanges:rs.map((r,i)=>({range:r,values:out[i]}))}}
  /* sheet structure (delete rows, add rows, tab locks): never on a tab the database owns */
  if(/^:batchUpdate/.test(path)){const sid=await dbSheetIds(),reqs=body.requests||[];
    const ok=reqs.filter(q=>{const r=Object.values(q)[0]||{},id=(r.range||r.protectedRange&&r.protectedRange.range||{}).sheetId??r.sheetId;return id===undefined||!dbOwned(sid[id])});
    if(ok.length<reqs.length)console.warn('[db] skipped sheet structure change on a database tab',reqs.length-ok.length);
    if(!ok.length||outside('sheet layout'))return {};return _api(path,{...opt,body:JSON.stringify({...body,requests:ok})})}
  if(opt.method&&opt.method!=='GET'&&outside(path.slice(0,40)))return {};
  return _api(path,opt)};
/* other Google files (Loves tracker, THD data, hub inbox, Drive, Gmail): live hub changes them as before; the test hub only reads */
gfetch=async function(url,opt={}){if(!DB_LIVE&&opt.method&&opt.method!=='GET'&&/googleapis\.com\/(v4\/spreadsheets|drive|upload|gmail)/.test(url)&&!/\/messages\/[^/]+\?|\/attachments\//.test(url)){dbBlocked('that file');return new Response('{}',{status:200,headers:{'Content-Type':'application/json'}})}return _gfetch(url,opt)};
/* the private staff sheet: same database, staff tables (Dave and Erik only) */
const sKey=r=>{const m=String(r).match(/^'?(.*?)'?!(.*)$/);return `'S|${m[1].replace(/''/g,"'")}'!${m[2]}`};
if(typeof sGet==='function'){
  sGet=async ranges=>batchGet(ranges.map(sKey));
  sAppend=async(range,rows)=>{if(PREVIEW)return 0;if(/Change Log/.test(range)){await dbLogRows(rows.map(r=>[r[0],r[1],'Staff '+r[2],r[3],r[4]||'Change','','']));return 0}return appendRows(sKey(range),rows.map(r=>r.map(safeV)))};
  sWrite=async(data,checks=[])=>{if(PREVIEW)return;
    if(checks.length){const got=await sGet(checks.map(c=>c.range));checks.forEach((c,i)=>{const have=((got[i]||[])[0]||[]).map(v=>String(v??'').trim().toLowerCase()),want=c.want.map(v=>String(v??'').trim().toLowerCase());
      if(want.some((w,k)=>have[k]!==w)){ST.loaded=false;throw new Error('That row changed. Refresh the staff page and try again.')}})}
    await write(data.map(d=>({...d,range:sKey(d.range),values:d.values.map(r=>r.map(safeV))})),{log:false})};
  sLog=(tab,rec,change)=>{if(PREVIEW)return;dbLogRows([[new Date().toLocaleString('en-US'),me,'Staff '+tab,rec,change,'','']])};
}
/* deleting a Driver Issue hides the record (nothing is ever deleted from the database) */
if(typeof issueDelete==='function')issueDelete=async function(row,o={}){const i=S.issues.find(x=>x.row===row);if(!i||(!isAdmin()&&!o.sys))return;
  const h=dbHit('Driver Issues',row);if(!h)throw new Error('Refresh and try again.');
  const {data,error}=await DBC.from('driver_issues').update({removed_at:new Date().toISOString(),extra:{...(h.rec.extra||{}),'hidden because':o.why||'deleted in the hub'}}).eq('id',h.id).eq('version',h.version).select();
  if(error)throw new Error(dbErr(error,'Driver Issues'));if(!data||!data.length)throw new Error('That issue changed since this page loaded. Click Refresh and try again.');
  S.issues=S.issues.filter(x=>x!==i);DB.rows['Driver Issues']=(DB.rows['Driver Issues']||[]).filter(x=>x!==h)};
if(typeof archiveNow==='function')archiveNow=async()=>{toast('The database keeps old attendance in one table, so there is nothing to archive.')};

/* database login (Google), separate from the hub's own Google login */
let DB_SESSION=null;
async function dbReady(){if(DB_SESSION)return;const {data}=await DBC.auth.getSession();DB_SESSION=data.session;if(!DB_SESSION){dbGate();throw new Error('Sign in to the database first.')}}
function dbGate(){if(document.getElementById('dbGate'))return;const d=document.createElement('div');d.id='dbGate';
  d.style.cssText='position:fixed;inset:0;background:rgba(43,43,43,.86);z-index:9999;display:flex;align-items:center;justify-content:center';
  d.innerHTML=`<div style="background:#fff;border-radius:10px;padding:24px 26px;max-width:380px;text-align:center;font:15px system-ui">
    <h2 style="margin:0 0 8px;font-size:20px">${DB_LIVE?'640 Operations':'640 hub, test copy'}</h2><p style="margin:0 0 16px;color:#555">${DB_LIVE?'The hub now saves to its own database. Sign in once with the Google account you use for the hub.':'This copy runs on the new database. Sign in with the Google account you use for the hub.'}</p>
    <button id="dbIn" style="background:#C8102E;color:#fff;border:0;border-radius:6px;padding:10px 18px;font-size:15px;cursor:pointer">Sign in to the database</button></div>`;
  document.body.appendChild(d);d.querySelector('#dbIn').onclick=()=>DBC.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}})}
function dbBar(){const t=document.createElement('div');t.id='dbBar';t.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9000;background:#FFB81C;color:#2B2B2B;font:600 13px system-ui;padding:5px 12px;display:flex;gap:12px;align-items:center';
  t.innerHTML=`<span>TEST SITE (test 162, 1/1 10:31 PM): saves go to the test database only (a copy of live). Nothing here changes the real hub, the Loves tracker, Gmail or Drive.</span><span id="dbWho" style="font-weight:400"></span><span style="flex:1"></span><button id="dbOut" style="border:1px solid #2B2B2B;background:transparent;border-radius:4px;padding:2px 8px;cursor:pointer">Sign out of database</button>`;
  document.body.appendChild(t);t.querySelector('#dbOut').onclick=async()=>{await DBC.auth.signOut();location.reload()}}
DBC.auth.onAuthStateChange((ev,s)=>{DB_SESSION=s;const w=document.getElementById('dbWho');if(w)w.textContent=s?'Database: '+s.user.email:''});
document.addEventListener('DOMContentLoaded',()=>{if(!DB_LIVE)dbBar();DBC.auth.getSession().then(({data})=>{DB_SESSION=data.session;if(!DB_SESSION)dbGate();else{const w=document.getElementById('dbWho');if(w)w.textContent='Database: '+DB_SESSION.user.email}})});

/* ---- load everything at once, draw once ----
   Opening or refreshing the hub pulls every tab from the database together. The page's own loaders then read that copy
   (good for 20 seconds) instead of each going back to the database, and the first screen stays on "Loading" until
   every loader is finished, so counts (to-do, badges) show their final number instead of climbing. */
const DB_TTL=20000;
const dbHot=tab=>!!DB.rows[tab]&&Date.now()-(DB.at[tab]||0)<DB_TTL;
async function gridAll(tab){const out=[];for(let from=0;;from+=1000){const {data,error}=await DBC.from('sheet_grid').select('r,cells').eq('tab',tab).order('r').range(from,from+999);if(error){DB.failAt=Date.now();throw new Error(error.message)}out.push(...data);if(data.length<1000)break}
  DB.grid[tab]=out;DB.gat[tab]=Date.now();return out}
async function dbPrefetch(){let bad=0;await Promise.all([...Object.keys(DBT).map(t=>dbLoadTab(t).catch(()=>{bad++})),...[...GRID].map(g=>gridAll(g).catch(()=>{bad++}))]);if(!bad)DB.failAt=0;else DB.failAt=DB.failAt||Date.now()}
let DB_PEND=0,DB_SETTLED=false;
for(const f of ['batchGet','api','write','appendRows','gfetch']){const o=window[f];if(typeof o!=='function')continue;window[f]=async function(...a){DB_PEND++;try{return await o.apply(this,a)}finally{DB_PEND--}}}
async function dbSettle(cap=12000){const t0=Date.now();let calm=0;while(Date.now()-t0<cap){await new Promise(r=>setTimeout(r,100));calm=DB_PEND===0?calm+100:0;if(calm>=600)return}}
function dbCover(on){let c=document.getElementById('dbCover');if(!on){if(c)c.remove();return}
  if(c)return;c=document.createElement('div');c.id='dbCover';c.style.cssText='position:fixed;inset:0;background:#f4f4f2;z-index:9990;display:flex;align-items:center;justify-content:center;font:600 16px system-ui;color:#2B2B2B';
  c.innerHTML='<div style="text-align:center"><div style="font-size:20px;margin-bottom:6px">640 Operations</div><div style="font-weight:400;color:#6b7177">Loading…</div></div>';document.body.appendChild(c)}
{const _la=loadAll;loadAll=async function(...a){const first=!DB_SETTLED;if(first)dbCover(true);
  try{await dbReady();await dbPrefetch()}catch(e){}
  try{return await _la.apply(this,a)}
  finally{if(first){try{const W=[];if(typeof tdFetch==='function'&&tdCan())W.push(tdFetch());if(typeof fdRefresh==='function'&&isAdmin())W.push(fdRefresh().catch(()=>{}));   /* feeds check normally waits 8 s */
      await Promise.race([Promise.all(W),new Promise(r=>setTimeout(r,15000))])}catch(e){}   /* the to-do's own sources too, so its count is final before the page shows */
    await dbSettle(15000);
    try{if(typeof fdRefresh==='function'&&isAdmin())await Promise.race([fdRefresh(),new Promise(r=>setTimeout(r,5000))])}catch(e){}   /* once more, after the inbox jobs, so the feeds count is final */DB_SETTLED=true;for(const f of [()=>render(),()=>renderWho(),()=>{if(typeof tdRedraw==='function')tdRedraw(true)}])try{f()}catch(e){console.warn('redraw',e)}dbCover(false)}}}}
