/* ===== Travel drivers (Dave 12/23) =====
   Drivers from other markets who help Dallas. They are on People with Position "Travel Driver",
   their home market, who they cover and the dates they help. They are never terminated:
   while helping they are Active (so they show in attendance, routing and counts);
   before and after, their status is "Not in Dallas", which every Active-only list leaves out.
   The database sets that status from the dates every 5 minutes (private.sched_apply). */
const TRAVEL_POS='Travel Driver',TRAVEL_OFF='Not in Dallas';
const TRAVEL_MARKETS=['642 Houston','417 Philadelphia','629 Richmond','636 Washington DC'];
function isTravel(p){return String(p&&p.position||'').trim().toLowerCase()===TRAVEL_POS.toLowerCase()}
/* where they are today: here / coming / done (by the dates) */
function travelWhen(p){const t=pd(todayStr()),f=pd(p.tfrom),e=pd(p.tto);
  if(f&&t<f)return 'coming';if(e&&t>e)return 'done';if(f)return 'here';return p.status==='Active'?'here':'done'}
function travelFields(p){const on=isTravel(p),iso=v=>esc(isoOf(v||''));
  return `<div class="full" id="pfTravel" style="${on?'':'display:none'};border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:#F7F9FC">
    <div style="font-weight:700;margin-bottom:6px">Travel driver</div>
    <div class="sub" style="margin:0 0 8px">Helping Dallas from another market. Leave the end date blank if it's open-ended. Status follows the dates: Active while helping, ${TRAVEL_OFF} before and after.</div>
    <div class="form" style="margin:0">
      <label>Home market<input class="in" data-pf="home" list="tvMk" value="${esc(p.home||'')}" placeholder="642 Houston"><datalist id="tvMk">${TRAVEL_MARKETS.map(m=>`<option>${esc(m)}</option>`).join('')}</datalist></label>
      <label>Covering<input class="in" data-pf="cover" value="${esc(p.cover||'')}" placeholder="Who or what they cover"></label>
      <label>Helping Dallas from<input class="in" data-pf="tfrom" type="date" value="${iso(p.tfrom)}"></label>
      <label>Helping Dallas to<input class="in" data-pf="tto" type="date" value="${iso(p.tto)}"></label>
    </div></div>`}
function travelCheck(p){if(!isTravel(p))return '';
  if(!p.home)return 'A travel driver needs a home market.';if(!p.tfrom)return 'A travel driver needs the first day they help Dallas.';
  const f=pd(p.tfrom),e=pd(p.tto);if(f&&e&&e<f)return 'The last day helping is before the first day.';
  if(p.status==='Terminated')return `A travel driver isn't terminated from Dallas. Use ${TRAVEL_OFF} once they go home, or clear the dates.`;
  /* status follows the dates, so a save never fights the database */
  const w=travelWhen(p);p.status=w==='here'?'Active':TRAVEL_OFF;return ''}
/* show or hide the travel box as the position changes */
document.addEventListener('change',e=>{const s=e.target.closest('[data-pf="position"]');if(!s)return;const b=document.getElementById('pfTravel');if(b)b.style.display=s.value.trim().toLowerCase()===TRAVEL_POS.toLowerCase()?'':'none'});
function travelList(){return (S.people||[]).filter(isTravel)}
function travelChip(){const n=travelList().length;if(!n&&view.pstat!=='travel')return '';return `<button class="chip ${view.pstat==='travel'?'on':''}" data-pstat="travel">Travel drivers<span class="n">${n}</span></button>`}
function rTravel(){const L=travelList(),ord={here:0,coming:1,done:2},lbl={here:'Helping Dallas now',coming:'Coming',done:'Back home'};
  L.sort((a,b)=>ord[travelWhen(a)]-ord[travelWhen(b)]||a.name.localeCompare(b.name));
  const dd=v=>v?esc(v):'<span class="sub">open</span>';
  return `<h1>People</h1><p class="sub">Travel drivers: drivers from other markets who help Dallas. They're never terminated here. While helping they're Active, so they show in attendance and routing. Before and after, they're ${TRAVEL_OFF} and stay out of Dallas counts.</p>${pBar()}
  ${L.length?`<div class="card scroll"><table class="t"><thead><tr><th>Name</th><th>Home market</th><th>Covering</th><th>Helping from</th><th>To</th><th>Now</th><th>Status</th></tr></thead><tbody>
  ${L.map(p=>{const w=travelWhen(p);return `<tr class="click" data-person="${p.row}"><td><b>${esc(p.name)}</b></td><td>${esc(p.home||'')}</td><td>${esc(p.cover||'')}</td><td>${dd(p.tfrom)}</td><td>${dd(p.tto)}</td>
    <td><span class="pill" style="${w==='here'?'background:var(--grn,#DDF3E4)':''}">${lbl[w]}</span></td><td>${esc(p.status)}</td></tr>`}).join('')}</tbody></table></div>`
  :`<div class="card spad"><p class="sub" style="margin:0">No travel drivers yet. Add one with <b>Add a person</b>, pick Position <b>${TRAVEL_POS}</b>, and fill in the home market and dates.</p></div>`}`}
/* new dates typed over a visit that already started: write the old visit to the notes first (the database does the same when a visit ends) */
function travelLine(x){return 'Helped Dallas '+(x.tfrom||'')+'–'+(x.tto||'open')+(x.home?', from '+x.home:'')+(x.cover?', covering '+x.cover:'')}
function travelKeep(ex,p){if(!ex||!isTravel(ex)||!ex.tfrom)return;const f=pd(ex.tfrom);if(!f||f>pd(todayStr()))return;
  if(ex.tfrom===p.tfrom&&(ex.tto||'')===(p.tto||''))return;const line=travelLine(ex);if(String(p.notes||'').includes(line))return;
  p.notes=(p.notes?p.notes+'\n':'')+line}
