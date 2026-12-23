/* ===== THD fiscal calendar (same rules as the RDM Hub) =====
   A fiscal year ends on the Sunday nearest Jan 31 of the next year and starts the Monday after the last one ended.
   FY2027 = Feb 1, 2027 to Jan 30, 2028. Weeks run Monday to Sunday; quarters are 13 weeks (Q4 gets week 53 in a long year). */
function fyEndAuto(y){const d=new Date(y+1,0,31),w=d.getDay();d.setDate(d.getDate()+(w<=3?-w:7-w));return d}
/* a start date set by hand on Settings (if THD ever moves it) wins over the rule */
function fyOverrides(){try{return JSON.parse((typeof S!=='undefined'&&S.cfg&&S.cfg['fiscal year starts'])||'{}')||{}}catch(e){return {}}}
function fyStart(y){const o=fyOverrides()[y];if(o){const d=new Date(o+'T00:00');if(!isNaN(d))return d}const d=fyEndAuto(y-1);d.setDate(d.getDate()+1);return d}
function fyEnd(y){const d=fyStart(y+1);d.setDate(d.getDate()-1);return d}
function fiscalOf(dt){const d=new Date(dt||Date.now());d.setHours(0,0,0,0);let y=d.getFullYear();
  if(d<fyStart(y))y--;else if(d>fyEnd(y))y++;
  const st=fyStart(y),days=Math.round((d-st)/864e5),fw=Math.floor(days/7)+1,q=Math.min(4,Math.ceil(fw/13)),ws=new Date(st);ws.setDate(st.getDate()+(fw-1)*7);const we=new Date(ws);we.setDate(ws.getDate()+6);
  return {fy:y,fw,q,qw:fw-(q-1)*13,start:ws,end:we,fyStart:st,fyEnd:fyEnd(y),code:y*100+fw}}
/* 202707 -> {start, end} of that fiscal week */
function fiscalWeek(code){code=+code;const y=Math.floor(code/100),fw=code%100,s=fyStart(y);s.setDate(s.getDate()+(fw-1)*7);const e=new Date(s);e.setDate(s.getDate()+6);return {fy:y,fw,start:s,end:e}}
const fyTag=y=>'FY'+String(y).slice(-2);
const mdShort=d=>(d.getMonth()+1)+'/'+d.getDate();
/* sidebar: which fiscal week it is, under the Operations title */
function fwTagDraw(){const el=document.getElementById('fwTag');if(!el)return;const f=fiscalOf();
  el.textContent=`${fyTag(f.fy)} · FW${f.fw} · Q${f.q} wk ${f.qw}`;
  el.title=`THD fiscal week ${f.fw} of ${fyTag(f.fy)}: ${f.start.toDateString()} to ${f.end.toDateString()}`}
document.addEventListener('DOMContentLoaded',fwTagDraw);fwTagDraw();setInterval(fwTagDraw,30*60e3);

/* ---- Settings › Fiscal calendar: any year, generated from the rule ---- */
const FYC={y:null};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function fyCalendar(y){const st=fyStart(y),en=fyEnd(y),n=Math.round((en-st)/864e5+1)/7,weeks={};
  for(let fw=1;fw<=n;fw++){const a=new Date(st);a.setDate(st.getDate()+(fw-1)*7);const b=new Date(a);b.setDate(a.getDate()+6);const q=Math.min(4,Math.ceil(fw/13));weeks[fw]={start:iso(a),end:iso(b),quarter:q,quarter_week:fw-(q-1)*13}}
  const quarters=[1,2,3,4].map(q=>{const ws=Object.entries(weeks).filter(([,w])=>w.quarter===q);return {quarter:q,name:['First','Second','Third','Fourth'][q-1]+' Quarter',fw_start:+ws[0][0],fw_end:+ws[ws.length-1][0],start_date:ws[0][1].start,end_date:ws[ws.length-1][1].end}});
  return {year:y,fiscal_year_start:iso(st),fiscal_year_end:iso(en),quarters,weeks}}
function fyCard(){const cur=fiscalOf(),y=FYC.y||cur.fy,C=fyCalendar(y),ov=fyOverrides()[y]||'',n=Object.keys(C.weeks).length;
  const fmt=s=>{const d=new Date(s+'T00:00');return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})};
  return `<div class="card spad" id="sFy"><h2 class="sh">Fiscal calendar</h2>
  <p class="sub" style="margin:0 0 10px">THD's fiscal year, worked out by the same rule as the RDM Hub: it ends on the Sunday closest to Jan 31, so FW01 is usually the first full week of February (some years it starts the last days of January). Weeks run Monday to Sunday. The sidebar shows this week.</p>
  <div class="bar" style="margin:0 0 10px">${[cur.fy-1,cur.fy,cur.fy+1,cur.fy+2].map(v=>`<button class="chip ${v===y?'on':''}" data-fyy="${v}">${fyTag(v)}${v===cur.fy?' · this year':''}</button>`).join('')}<span class="sp"></span><button class="btn ghost sm" data-fyc="copy">Copy as JSON (RDM Hub format)</button></div>
  <p style="margin:0 0 8px"><b>${fyTag(y)}</b>: ${fmt(C.fiscal_year_start)} to ${fmt(C.fiscal_year_end)} · ${n} weeks${n===53?' (long year: week 53 goes in Q4)':''}</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px">${C.quarters.map(q=>`<div class="card" style="padding:8px 10px;margin:0"><b>Q${q.quarter}</b> <span class="sub">FW${q.fw_start}–${q.fw_end}</span>
    <table class="t" style="margin-top:4px;font-size:12.5px">${Object.entries(C.weeks).filter(([,w])=>w.quarter===q.quarter).map(([fw,w])=>`<tr style="${y===cur.fy&&+fw===cur.fw?'background:#FFF3CC;font-weight:700':''}"><td>FW${fw}</td><td>${fmt(w.start).replace(/, \d{4}$/,'')} – ${fmt(w.end).replace(/, \d{4}$/,'')}</td></tr>`).join('')}</table></div>`).join('')}</div>
  <div class="bar" style="margin:10px 0 0"><label class="sub" style="margin:0">If THD sets a different start for ${fyTag(y)}: <input class="in" type="date" data-fyc="ov" value="${esc(ov)}" style="width:auto"></label>${ov?`<button class="btn ghost sm" data-fyc="clear">Use the rule again</button>`:''}<span class="sub" style="margin:0">${esc(FYC.msg||'')}</span></div></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-fyy],[data-fyc]');if(!b||b.tagName==='INPUT')return;
  if(b.dataset.fyy){FYC.y=+b.dataset.fyy;FYC.msg='';render();return}
  const y=FYC.y||fiscalOf().fy;
  if(b.dataset.fyc==='copy'){const t=JSON.stringify(fyCalendar(y),null,2);try{await navigator.clipboard.writeText(t);toast(fyTag(y)+' calendar copied (same layout as fiscal_calendar_'+y+'.json).')}catch(er){toast('Copy failed')}}
  if(b.dataset.fyc==='clear'){const o=fyOverrides();delete o[y];await setCfg('Fiscal year starts',JSON.stringify(o));FYC.msg='Back to the rule.';fwTagDraw();render()}});
document.addEventListener('change',async e=>{const t=e.target;if(!(t.dataset&&t.dataset.fyc==='ov'))return;const y=FYC.y||fiscalOf().fy,o=fyOverrides();if(t.value)o[y]=t.value;else delete o[y];
  try{await setCfg('Fiscal year starts',JSON.stringify(o));FYC.msg='Saved.';fwTagDraw()}catch(er){FYC.msg='Not saved: '+er.message}render()});
