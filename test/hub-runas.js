/* hub-runas.js — ONE place that decides who ran where (Dave 12/28: "you keep causing these disconnects").
   Home (plan checks, routing check), Routing (Routed X of Y), the attendance paste and the to-do all read these,
   so a cover can't count on one page and not another.

   coverOf(a, any)  -> who/what this attendance row covered, from its note:
                       "Covering Austin White" / "Covered for Austin White" / "Ran Austin White's route" -> that person
                       "Covering Roanoke Store" -> the DFS side (stores are DFS routes)
                       Only for someone who worked (on-route code or Late). By default only a cover in ANOTHER group
                       is returned (it moves where the route counts); any=true returns same-group covers too.
                       Returns {name, group, start, position} or null.
   coveredNames(date) -> Set of names whose route someone else ran that day (named in a cover note, or their own
                       note says "run by X").
   ranGroup(name, date) -> the group a person's work counts in today: ADL, the resource sheet putting them only on
                       another group's tab, a cover of another group's driver or store, a note naming the group, else
                       their People group. */
const RA_ON=/^(Routed|Late|Other - Pay)$/;
function raWorked(code){try{const on=typeof codesOf==='function'?codesOf('onroute'):[];return RA_ON.test(code||'')||on.includes(code)}catch(e){return RA_ON.test(code||'')}}
function raClean(s){return String(s||'').replace(/['’]s\b/g,'').replace(/\s+(route|routes|store)$/i,'').trim()}
function raFind(nm){nm=raClean(nm);if(!nm)return null;return (typeof byName==='function'&&byName(nm))||S.people.find(p=>typeof nameMatch==='function'&&nameMatch(p.name,nm))||null}
function coverOf(a,any){if(!a||!raWorked(a.code))return null;const n=String(a.note||''),me=a.p||person(a.name)||{};
  const m=n.match(/\b(?:[Cc]over(?:ing|ed|s)?(?:\s+for)?|[Rr]an|[Rr]unning|[Rr]outed\s+for|[Ii]n\s+place\s+of|[Ii]nstead\s+of)\s+([A-Z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]+){1,2})/);
  if(m){const q=raFind(m[1]);if(q&&q.name!==a.name&&(any||(q.group&&q.group!==me.group)))return {name:q.name,group:q.group,start:q.start,position:q.position}}
  if(/\bcover(?:ing|ed|s)?\s+(?:for\s+)?[A-Za-z'’ ]+\s+store\b/i.test(n)&&(groupsAll()||[]).includes('DFS')&&(any||me.group!=='DFS'))return {name:'(store)',group:'DFS',start:'6:00 AM',position:'Driver'};
  return null}
function coveredNames(date){const out=new Set();S.att.forEach(a=>{if(a.date!==date)return;{const cf=typeof covOf==='function'?covOf(a):null;if(cf){if(!cf.u&&cf.g&&raWorked(a.code)&&cf.n)out.add(cf.n);if(raWorked(a.code))return}}  /* any answer replaces this row's old cover notes */const c=coverOf(a,true);if(c&&c.name!=='(store)')out.add(c.name);
  if(a.code&&!raWorked(a.code)&&/\b(?:run|ran|covered|driven)\s+by\s+[A-Z]/.test(String(a.note||''))&&!covNoteOverruled(a))out.add(a.name)});return out}
/* the runner named in an out driver's old note has a two-tap answer that names someone else: the note no longer counts */
function covNoteOverruled(a){if(typeof covOf!=='function')return false;const m=String(a.note||'').match(/\b(?:run|ran|covered|driven)\s+by\s+([A-Z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]+){0,2})/);const who=m&&person(m[1].trim());if(!who)return false;
  const r=S.att.find(b=>b.date===a.date&&b.name===who.name);const cf=r&&covOf(r);return !!cf&&!(cf.g&&!cf.u&&cf.n===a.name)}   /* any answer on the runner's row overrules the note unless it names this driver */
/* 1/1 (Dave): a cover is often written on the driver who was OUT ("FDC 44 run by Antoinette Moore"), not on the one who ran it.
   Who was named that way today, and for which group. Built once per day and attendance size, so pages stay fast. */
const RUNBY={k:'',m:null,w:null};
function runByFor(t){const k=t+'|'+S.att.length+'|'+(S._loadedAt||0)+'|'+(S._attRev||0);if(RUNBY.k!==k){const m=new Map(),w=new Map();S.att.forEach(b=>{if(b.date!==t)return;const q=person(b.name);  /* archived rows (older than 90 days) count too, so older emails match (ChatGPT review 1/1) */
   {const cf=typeof covOf==='function'?covOf(b):null;if(q&&cf&&cf.n&&!cf.u&&raWorked(b.code)){const out=person(cf.n);if(out){m.set(q.name,out.group);w.set(q.name,out.name)}}}  /* two-tap answer (hub-cover.js) */
   if(!q)return;
    String(b.note||'').replace(/\brun by ([A-Za-z][A-Za-z'.\- ]+?)(?=\s*(?:[·,;(]|-\s|$))/gi,(x,n)=>{const who=person(n.trim());const wr=who&&S.att.find(y=>y.date===t&&y.name===who.name),wc=wr&&typeof covOf==='function'?covOf(wr):null;if(wc)return x;  /* their two-tap answer wins over this old note */
      if(who&&who.name!==q.name){m.set(who.name,q.group);w.set(who.name,q.name)}return x})});RUNBY.k=k;RUNBY.m=m;RUNBY.w=w}return RUNBY.m}
/* whose route each "run by" person ran (name -> out driver's name) */
function runByWho(t){runByFor(t);return RUNBY.w||new Map()}
/* coverFor(a): the ONE answer to "whose route did this person run, in another group" (ChatGPT review 1/1).
   Same order as ranGroup(): a "run by" note on the out driver first, then the person's own "Covering X" note.
   If the two notes point to different groups it still picks the run-by one (like Home) and says so in .conflict. */
function coverFor(a){if(!a||!raWorked(a.code))return null;const me=a.p||person(a.name)||{};
  /* a two-tap answer (hub-cover.js) wins over notes and the resource sheet (Dave 1/1: counts move right away) */
  const cf=typeof covOf==='function'?covOf(a):null;if(cf&&cf.u)return null;  /* not sure yet / moved: their old note doesn't count either */
  if(cf&&cf.g&&!cf.u){const q=cf.n?person(cf.n):null;
    /* same group: only a named route moves anything (their shift); own route or an open route in their own group changes nothing */
    if(cf.g===me.group&&!q)return null;
    return {name:cf.n||(cf.s?'(store)':'(open)'),group:cf.g,start:q?q.start:(cf.s?'6:00 AM':me.start),position:q?q.position:me.position,conf:true,same:cf.g===me.group}}
  const own=coverOf({...a,p:me});
  let o=null;try{o=person(runByWho(a.date).get(a.name)||'')}catch(e){}
  if(o&&o.group&&o.group!==me.group){const r={name:o.name,group:o.group,start:o.start,position:o.position,rb:o.name};if(own&&own.group!==o.group)r.conflict=`${o.name}'s row says run by ${a.name}, but ${a.name}'s own note says ${own.name==='(store)'?'a store':own.name} (${own.group})`;return r}
  return own}
/* night shifts (shuttles): due the morning after. After the 9 PM switch, tonight's shuttles are not due yet (ChatGPT review 1/1: Home, Attendance and the email all use this) */
function nightDueNow(t){try{const td=todayStr();return !(t===td&&nightDay(td)===td)}catch(e){return true}}
function ranGroup(name,t){const p=person(name);if(!p)return '';if(/ADL/i.test(p.position||''))return 'ADL';
  try{const a0=attAt(p.name,t),cf=a0&&typeof covOf==='function'?covOf(a0):null;if(cf&&cf.g&&!cf.u&&raWorked(a0.code))return cf.g}catch(e){}  /* two-tap answer first */
  try{const day=R&&R.res&&R.res.map&&R.res.map[t];if(day){const hit=day.filter(x=>nameMatch(x.name,p.name)&&normTime(x.val));const other=hit.find(x=>tabGroup(x.tab)!==p.group);if(other&&!hit.some(x=>tabGroup(x.tab)===p.group))return tabGroup(other.tab)}}catch(e){}
  try{const a=attAt(p.name,t);if(a){const c=coverFor({...a,p});if(c)return c.group;
    const nt=(typeof covHas==='function'&&covHas(a))?'':String(a.note||'');for(const g of groupsAll())if(g!==p.group&&new RegExp('\\b'+g+'\\b','i').test(nt)&&/cover|side|ran|running|for/i.test(nt))return g}}catch(e){}
  try{const g0=runByFor(t).get(p.name);if(g0&&g0!==p.group)return g0}catch(e){}  /* a run-by note on someone not coded yet still moves them */
  return p.group}
/* routes run in a group today: worked, not a trainee, counted where they ran */
function ranIn(g,date,skip){const pv=typeof nightDay==='function'?nightDay(date):date;return S.att.filter(a=>{if(a.arch||!raWorked(a.code))return false;const p=person(a.name);if(!p||/trainee/i.test(p.position||'')||(skip&&skip.has(a.name)))return false;
  if(typeof preStart==='function'&&preStart(a,p))return false;if(isNight(p)?a.date!==pv:a.date!==date)return false;return ranGroup(a.name,a.date)===g})}  /* night shifts: the row is on the night before */

/* a manager on the resource sheet (e.g. "Finch, Mitchell") isn't a planned driver: no attendance row can ever cover it (Dave 12/28) */
function resIsStaff(x){try{if(!x||!x.name)return false;if(typeof byName==='function'&&byName(x.name))return false;const nm=(typeof staffNames==='function'?staffNames():[]).concat(typeof STF!=='undefined'&&STF.rows?STF.rows.map(r=>r.name||''):[]).filter(Boolean);return nm.some(n=>nameMatch(n,x.name))}catch(e){return false}}

/* the plan for a group on a day, the same way the attendance paste counts it: each day start time uses the resource sheet's own plan number
   when it has one, else the names at that time; night shifts count the names (last night's sheet day, else this one). Managers on the sheet don't count. */
function resPlan(g,date,RS0){const RS=RS0||(typeof R!=='undefined'&&R.res);if(!RS||!RS.map)return null;const rows=d=>((RS.map[d])||[]).filter(x=>tabGroup(x.tab)===g&&normTime(x.val)&&!resIsStaff(x));
  const day=rows(date);if(!day.length)return null;const starts=[...new Set(day.map(x=>normTime(x.val)).filter(t=>!isNight({start:t})))];
  let n=0;starts.forEach(t=>{const pp=RS.plan&&RS.plan[date],v=pp&&pp[g]&&pp[g][t];n+=v?+v:day.filter(x=>normTime(x.val)===t).length});
  const nc=d=>rows(d).filter(x=>isNight({start:normTime(x.val)})).length;n+=(typeof nightDay==='function'&&nc(nightDay(date)))||nc(date);return n}

/* fast lookup of one person's attendance row on one day (speed, Dave 12/28). Rows are the same objects as S.att, so code edits show at once;
   the index rebuilds when rows are added or the list is reloaded. */
let AT_IX={a:null,n:-1,m:null,t:0};
function attAt(name,date){const A=S.att;if(AT_IX.a!==A||AT_IX.n!==A.length||Date.now()-AT_IX.t>5000){const m=new Map();for(const r of A){if(r.arch)continue;const k=r.name+'\u0001'+r.date;if(!m.has(k))m.set(k,r)}AT_IX={a:A,n:A.length,m,t:Date.now()}}return AT_IX.m.get(name+'\u0001'+date)}

/* speed (Dave 12/28 "laggy"): one page draw asks the same question hundreds of times; keep the answer for a moment.
   st() lists what the answer depends on; any change there, or ms passing, works it out fresh. */
function memoT(fn,ms,st){let c=null;return function(){const s=st?st():[];if(c&&Date.now()-c.t<ms&&c.s.length===s.length&&c.s.every((x,i)=>x===s[i]))return c.v;const v=fn.apply(this,arguments);c={v,s,t:Date.now()};return v}}
