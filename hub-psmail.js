/* ===== People Source weekly payroll email (Dave & Erik) ===== */
function psSentWeeks(){return String((S.cfg&&S.cfg['people source payroll sent'])||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)}
function psGroup(){try{const G=JSON.parse((S.cfg&&S.cfg['email groups'])||'[]');return (G.find(g=>/people ?source/i.test(g.name))||{people:[]}).people.filter(p=>p.e)}catch(e){return []}}
function psWeek(we){const end=pd(we),days=[];for(let i=6;i>=0;i--){const d=new Date(end);d.setDate(d.getDate()-i);days.push(fd(d))}
  const start=pd(days[0]);
  const list=(S.people||[]).filter(p=>/people ?source/i.test(p.via||'')).filter(p=>{
    const has=S.att.some(a=>a.name===p.name&&days.includes(a.date)&&a.code);
    if(p.status==='Terminated'){const t=pd(p.term);return has||(t&&t>=start)}
    return has||p.status==='Active'||p.status==='On leave'}).sort((a,b)=>a.name.localeCompare(b.name));
  return {days,rows:list.map(p=>{const term=pd(p.term);
    const cells=days.map(d=>{const a=S.att.find(x=>x.name===p.name&&x.date===d);const after=term&&pd(d)>term;
      if(after)return {c:'',after:true};return {c:a&&a.code?a.code:'',blank:!!a&&!a.code}});
    /* Total = days at work, Training included (what People Source bills). Training is also shown on its own so it matches Weekly Pay (worked + training). */
    const worked=days.filter(d=>{const a=S.att.find(x=>x.name===p.name&&x.date===d);return a&&WORKED.includes(a.code)}).length,train=days.filter(d=>{const a=S.att.find(x=>x.name===p.name&&x.date===d);return a&&codeIs(a.code,'train')}).length;
    const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const an=days.map((d,i)=>{const a=S.att.find(x=>x.name===p.name&&x.date===d);return a&&String(a.note||'').trim()?DN[i]+': '+String(a.note).trim():''}).filter(Boolean);
    const tn=p.status==='Terminated'&&term&&term<=pd(days[6])?(worked?'Terminated '+p.term:"Didn't return · terminated "+p.term):'';
    const notes=[tn,...an].filter(Boolean).join(' · ');
    return {name:p.name,cells,worked,train,tot:worked+(train?' ('+train+' training)':''),notes,blanks:cells.filter(c=>c.blank).length}})}}
function psShort(c){return ({'Routed':'Worked','Available':'Worked','Late':'Worked · late','Training':'Training','Scheduled Off':'Off','No Call / No Show':'No call/no show'})[c]||c}
function psMail(we,ov){const W=psWeek(we);ov=ov||{};W.rows.forEach(r=>{if(ov[r.name]!=null)r.notes=ov[r.name]});const D=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const td='padding:5px 9px;border:1px solid #D9D5CE;font:14px Calibri,Arial,sans-serif;color:#2B2B2B;';
  const th=td+'background:#FFB81C;font-weight:bold;border-bottom:2px solid #2B2B2B;';
  const hd=`<tr><th style="${th}text-align:left">Name</th>${W.days.map((d,i)=>`<th style="${th}">${D[i]} ${d.slice(0,5)}</th>`).join('')}<th style="${th}">Total days</th><th style="${th}text-align:left">Notes</th></tr>`;
  const body=W.rows.map(r=>`<tr><td style="${td}font-weight:bold">${esc(r.name)}</td>${r.cells.map(c=>`<td style="${td}text-align:center">${c.after?'':esc(psShort(c.c))}</td>`).join('')}<td style="${td}text-align:center;font-weight:bold">${esc(String(r.tot))}</td><td style="${td}">${esc(r.notes)}</td></tr>`).join('');
  const html=`<div style="font:14px Calibri,Arial,sans-serif;color:#2B2B2B"><p style="margin:0 0 8px">Dallas People Source drivers, week of ${W.days[0]} – ${W.days[6]}.</p><table style="border-collapse:collapse">${hd}${body}</table></div>`;
  const text=['Dallas People Source drivers, week of '+W.days[0]+' – '+W.days[6],'',['Name',...D,'Total','Notes'].join('\t'),...W.rows.map(r=>[r.name,...r.cells.map(c=>c.after?'':psShort(c.c)),r.tot,r.notes].join('\t'))].join('\n');
  return {W,html,text,subject:`Estes Weekly Payroll Report – Dallas – Week ${W.days[0]} – ${W.days[6]}`}}
function psOpen(we){we=we||lastSat();const m=psMail(we),G=psGroup(),bl=m.W.rows.filter(r=>r.blanks),sent=psSentWeeks().includes(we);
  window.__ps={we,m,ov:{}};
  openDim(`<div class="dim" data-act="closeDim"><div class="drawer" data-stop style="max-width:1000px;width:96vw"><h2>People Source payroll email</h2>
  <p class="sub">Week ending ${esc(we)}. To: ${esc(G.map(p=>p.e).join(', ')||'no People Source email group set')}. You and Erik are copied.${sent?' <b>Already sent for this week.</b>':''}</p>
  ${bl.length?`<div class="mwarn">${bl.length} driver${bl.length>1?'s have':' has'} blank days: ${esc(bl.map(r=>r.name).join(', '))}. Fix Attendance first or the count will be short.</div>`:''}
  <p class="sub" style="margin:8px 0 0">Notes are filled in from Attendance. <b>Read them and delete anything People Source shouldn't see</b>, or type your own. What's in the box is what goes in the email.</p>
  <div class="card scroll" style="margin:10px 0"><table class="t stab"><thead><tr><th>Name</th>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>`<th>${d} ${esc(m.W.days[i].slice(0,5))}</th>`).join('')}<th>Total days</th><th>Notes</th></tr></thead><tbody>${m.W.rows.map(r=>`<tr class="${r.blanks?'flag':''}"><td><b>${esc(r.name)}</b></td>${r.cells.map(c=>`<td style="text-align:center">${c.after?'':esc(psShort(c.c))}</td>`).join('')}<td style="text-align:center"><b>${esc(String(r.tot))}</b></td><td><input class="in" data-psnote="${esc(r.name)}" value="${esc(r.notes)}" style="min-width:220px"></td></tr>`).join('')}</tbody></table></div>
  <div class="actions"><button class="btn ghost" data-act="closeDim">Close</button><button class="btn ghost" data-ps="mark">Already sent, mark it</button><button class="btn red" data-ps="open">Copy table and open Outlook</button></div>
  <p class="sub" style="margin:8px 0 0">Outlook opens with the To, Cc and subject filled in. Click in the body and press Ctrl+V.</p></div></div>`)}
async function psMarkSent(we){const w=psSentWeeks();if(w.includes(we))return;w.push(we);const v=w.slice(-30).join(', ');try{await setCfg('People Source payroll sent',v);S.cfg['people source payroll sent']=v}catch(e){toast('Not saved: '+e.message)}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ps],[data-act="psMail"]');if(!b)return;e.stopPropagation();
  if(b.dataset.act==='psMail'){psOpen(view.tab==='pay'&&view.week?view.week:lastSat());return}
  const P=window.__ps;if(!P)return;
  if(b.dataset.ps==='open'){P.m=psMail(P.we,P.ov);await copyHtml(P.m.html,P.m.text);const G=psGroup(),to=G.slice(0,1).map(p=>p.e).join(','),cc=G.slice(1).map(p=>p.e).join(',');
    mailGo(mailtoBoss('mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent(P.m.subject)+(cc?'&cc='+encodeURIComponent(cc):'')));
    await psMarkSent(P.we);closeDim();toast('Table copied. Paste it into the email.');render()}
  else if(b.dataset.ps==='mark'){await psMarkSent(P.we);closeDim();toast('Marked sent');render()}},true);
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.psnote!=null&&window.__ps)window.__ps.ov[t.dataset.psnote]=t.value});
