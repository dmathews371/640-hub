/* ===== Policies: search the Estes hourly and salaried policy manuals (Dave and Erik only) =====
   The manuals live in Dave's Drive folder "640 Policy Manuals (Dave and Erik only)", shared with Erik only.
   Nothing from the manuals is in this code: the hub reads the index sheet with the signed-in person's Google login,
   so anyone else gets "no access" from Google itself. The page is also hidden from everyone but Dave and Erik. */
const POL={sheet:'1POQhNVv_3PiflNm8XcDNZD3o6ulx0BsMCMkWRKdeSRs',hl:[],jump:0,
  pdf:{Hourly:'1hOdhwt4xTy6ji67272qsDSL5tQaV-V8G',Salaried:'1M6j7oHeHeiZNKKJHyxUezAzgbvfdHTw8'},
  folder:'1BrdTbdr8U4TUmAMO4JBT9Tf4HgHa8svP',rows:null,err:'',busy:false,q:'',man:'Hourly',pol:''};
async function polLoad(){if(POL.busy||POL.rows)return;POL.busy=true;POL.err='';
  try{if(PREVIEW){POL.rows=(window.__polSample||[]);return}
    const r=await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${POL.sheet}/values/${encodeURIComponent('A2:F1000')}`);
    if(r.status===403||r.status===404){POL.err='Your Google account doesn\'t have access to the policy manuals. Dave can share the folder with you.';return}
    if(!r.ok)throw new Error('Google said '+r.status);
    POL.rows=((await r.json()).values||[]).map(x=>({man:x[0]||'',pdf:+x[1]||0,pg:x[2]||'',pol:x[3]||'',title:x[4]||'',text:String(x[5]||'').replace(/[\u0000-\u0009\u000b-\u001f]/g,'').replace(/ +/g,' ')})).filter(x=>x.text)}
  catch(e){POL.err='Couldn\'t load the manuals: '+e.message}
  finally{POL.busy=false;if(view.tab==='policy')render()}}
const polEsc=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function polSnips(text,words,max=3){const out=[],low=text.toLowerCase();let from=0;
  for(let n=0;n<max;n++){let best=-1;words.forEach(w=>{const i=low.indexOf(w,from);if(i>=0&&(best<0||i<best))best=i});if(best<0)break;
    const s=Math.max(0,best-110),e=Math.min(text.length,best+190);out.push((s?'…':'')+text.slice(s,e)+(e<text.length?'…':''));from=e}
  return out}
function polMark(s,words){let h=esc(s);words.forEach(w=>{if(w.length>1)h=h.replace(new RegExp('('+polEsc(esc(w))+')','gi'),'<mark>$1</mark>')});return h}
function rPolicy(){if(!isAdmin())return '<div class="empty">Only Dave and Erik can see this page.</div>';
  if(!POL.rows&&!POL.err)polLoad();
  const head=`<h1>Policies</h1><p class="sub">Estes hourly and salaried policy manuals (2019). Only you and Erik can open this. Search a word or a policy number (like HR 5.00).</p>`;
  if(POL.err)return head+`<div class="mwarn">${esc(POL.err)}</div>`;
  if(!POL.rows)return head+'<div class="empty">Loading the manuals…</div>';
  const mans=['Hourly','Salaried','Both'];
  const bar=`<div class="bar"><input class="in" type="search" id="polQ" placeholder="Search: no call, refusal to sign, cell phone, HR 5.00…" value="${esc(POL.q)}" style="flex:1;min-width:240px">
    ${mans.map(m=>`<button class="chip ${POL.man===m?'on':''}" data-polman="${m}">${m}</button>`).join('')}
    <a class="btn ghost sm" href="https://drive.google.com/drive/folders/${POL.folder}" target="_blank" rel="noopener">Open folder</a></div>`;
  const pool=POL.rows.filter(r=>POL.man==='Both'||r.man===POL.man);
  const q=POL.q.trim().toLowerCase();
  if(!q&&!POL.pol){/* table of contents */
    const seen=new Map();pool.forEach(r=>{if(!r.pol)return;const k=r.man+'|'+r.pol;if(!seen.has(k))seen.set(k,r)});
    const list=[...seen.values()];
    return head+bar+`<div class="card scroll tall"><table class="t sticky"><thead><tr><th>Policy</th><th>Title</th><th>Manual</th><th>Book page</th></tr></thead><tbody>
    ${list.map(r=>`<tr class="click" data-polgo="${esc(r.man+'|'+r.pol)}"><td><b>${esc(r.pol)}</b></td><td>${esc(r.title)}</td><td>${esc(r.man)}</td><td>${esc(r.pg)}</td></tr>`).join('')}</tbody></table></div>`}
  let hits,words=[];
  if(POL.pol){const [m,p]=POL.pol.split('|'),pages=POL.rows.filter(r=>r.man===m&&r.pol===p).sort((a,b)=>a.pdf-b.pdf),f=pages[0]||{};
    setTimeout(()=>{const t=document.querySelector(POL.jump?`[data-polpg="${POL.jump}"]`:'.polfull mark');polMk=-1;if(t)t.scrollIntoView({block:'center'})},60);
    /* reading view: the pages joined into one document, with headings, lists and short paragraphs (hub-polfmt.js); book page marks in the margin */
    const joined=pages.map(r=>` \u0002P${r.pdf}|${String(r.pg||'').replace(/\D/g,'')}\u0002 `+polNoPg(r.text,r.pg)).join(' ');
    let body=polFormat(joined,f.title,POL.hl);let hn=0;const toc=[];
    body=body.replace(/\s?\u0002P(\d+)\|(\d*)\u0002\s?/g,(x,pdf,pg)=>`<span class="polpgm" data-polpg="${pdf}">${pg?'Book page '+pg:''}</span>`)
      .replace(/<h3 class="polh3">([^<]*(?:<mark>[^<]*<\/mark>[^<]*)*)<\/h3>/g,(x,t)=>{const id='polh'+(++hn);toc.push([id,t.replace(/<[^>]+>/g,'')]);return `<h3 class="polh3" id="${id}">${t}</h3>`});
    const nm=(body.match(/<mark>/g)||[]).length,pgs=pages.map(x=>x.pg).filter(Boolean);
    return head+bar+`<p style="margin:0 0 10px"><button class="btn ghost sm" data-polgo="">← ${POL.q?'Back to results':'All policies'}</button></p>
    <section class="card polfull"><div class="polhd"><span class="polno">${esc(f.pol||'Front')}</span><div><h2>${esc(polTitle(f.title||'Front of manual',pages[0]&&pages[0].text))}</h2>
      <p class="sub" style="margin:2px 0 0">${esc(m)} manual · book page${pgs.length>1?'s':''} ${esc(pgs.length>1?pgs[0]+'–'+pgs[pgs.length-1]:pgs[0]||'—')}</p></div>
      <a class="btn ghost sm polpdf" href="https://drive.google.com/file/d/${POL.pdf[m]}/view" target="_blank" rel="noopener">Open the PDF</a></div>
      <div class="polwrap">${toc.length>1||nm?`<nav class="poltoc" aria-label="On this page">${toc.length>1?`<b>On this page</b>${toc.map(([id,t])=>`<a href="#${id}" data-poltoc="${id}">${esc(t)}</a>`).join('')}`:''}
        ${nm?`<div class="polfind">${nm} match${nm>1?'es':''} for <b>${esc(POL.hl.join(' '))}</b><br><button class="btn ghost sm" data-polnext="1">Next match ↓</button></div>`:''}</nav>`:''}
      <div class="poldoc">${body}</div></div></section>`}
  else{const pm=q.match(/^([a-z]{1,4})\s*([\d.]+)$/i),ws=q.split(/\s+/).filter(Boolean);words=pm?[]:ws;
    hits=pool.map(r=>{const low=r.text.toLowerCase();
      if(pm){const ok=r.pol.toLowerCase().replace(/\s/g,'')===(pm[1]+pm[2]).toLowerCase()||r.pol.toLowerCase().replace(/\s/g,'')===(pm[1]+pm[2]+(pm[2].includes('.')?'':'.00')).toLowerCase();return ok?{r,sn:[r.text.slice(0,400)+'…'],n:1}:null}
      const phrase=low.includes(q),all=ws.every(w=>low.includes(w)||r.title.toLowerCase().includes(w));if(!phrase&&!all)return null;
      const n=(phrase?50:0)+ws.reduce((s,w)=>s+(low.split(w).length-1)+(r.title.toLowerCase().includes(w)?10:0),0);
      return {r,sn:polSnips(r.text,phrase?[q]:ws),n}}).filter(Boolean).sort((a,b)=>b.n-a.n).slice(0,40)}
  return head+bar+(POL.pol?`<p style="margin:0 0 10px"><button class="btn ghost sm" data-polgo="">← All policies</button></p>`:'')+`<p class="sub" style="margin:0 0 8px">${hits.length?hits.length+' page'+(hits.length===1?'':'s'):'Nothing found. Try fewer words.'}</p>`+
   hits.map(({r,sn})=>`<section class="card blk polhit click" data-polgo="${esc(r.man+'|'+r.pol)}" data-poljump="${r.pdf}"><div class="polh"><b>${esc(r.pol||'Front of manual')}</b> ${esc(r.title)}<span class="spacer"></span><span class="tag">${esc(r.man)}</span><span class="sub" style="margin:0">Book page ${esc(r.pg||'—')}</span>
     <span class="btn red sm">Read full policy</span></div>
     ${sn.map(s=>`<p class="polsn">${polMark(s,words)}</p>`).join('')}</section>`).join('')}
let polT=0;
document.addEventListener('input',e=>{if(e.target.id!=='polQ')return;clearTimeout(polT);const v=e.target.value;polT=setTimeout(()=>{POL.q=v;POL.pol='';POL.hl=[];POL.jump=0;render();const i=document.getElementById('polQ');if(i){i.focus();i.setSelectionRange(v.length,v.length)}},250)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-polman],[data-polgo]');if(!b)return;
  if(b.dataset.polman){POL.man=b.dataset.polman;render();return}
  const go=b.dataset.polgo||'';if(!go){POL.pol='';POL.hl=[];POL.jump=0;render();scrollTo(0,0);return}
  const q=POL.q.trim().toLowerCase();POL.hl=b.dataset.poljump&&q&&!/^[a-z]{1,4}\s*[\d.]+$/i.test(q)?(POL.rows.some(r=>r.text.toLowerCase().includes(q))?[q]:q.split(/\s+/)):[];
  POL.jump=+b.dataset.poljump||0;POL.pol=go;render();if(!POL.jump)scrollTo(0,0)});
(()=>{const st=document.createElement('style');st.textContent=`.polhit .polh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.polsn{margin:6px 0;font-size:13.5px;line-height:1.5;white-space:pre-wrap}.polsn mark,.poltx mark{background:#FFB81C66;padding:0 1px}.polhit.click{cursor:pointer}.polhit.click:hover{border-color:#FFB81C}.polpg{margin:0 0 14px}.polpgn{font-size:11.5px;color:#6b6b6b;border-top:1px solid var(--line);padding-top:6px;margin-bottom:6px}.poltx{white-space:pre-wrap;font-size:14px;line-height:1.55;max-width:860px}
.polfull{padding:0;overflow:hidden}.polhd{display:flex;gap:14px;align-items:flex-start;padding:18px 22px 14px;border-bottom:1px solid var(--line)}
.polhd h2{margin:0;font-size:24px;line-height:1.2}.polno{background:#2B2B2B;color:#fff;font-weight:700;border-radius:6px;padding:5px 9px;white-space:nowrap;font-size:14px}.polpdf{margin-left:auto;flex:none}
.polwrap{display:flex;align-items:flex-start}.poltoc{flex:0 0 200px;position:sticky;top:8px;padding:18px 14px;font-size:14px;border-right:1px solid var(--line);align-self:stretch}
.poltoc b{display:block;font-size:12px;color:var(--mute);margin-bottom:6px}.poltoc a{display:block;color:inherit;text-decoration:none;padding:5px 8px;border-radius:6px}.poltoc a:hover{background:#F3F2EF}
.polfind{margin-top:14px;background:#FFF3D6;border-radius:8px;padding:10px;font-size:13px}.polfind .btn{margin-top:6px}
.poldoc{flex:1;min-width:0;padding:18px 28px 28px;max-width:780px;font-size:15.5px;line-height:1.6}.poldoc p{margin:0 0 12px}
.poldoc .polh3{font-size:18px;margin:22px 0 8px;padding-top:12px;border-top:1px solid var(--line);scroll-margin-top:12px}.poldoc ul,.poldoc ol{margin:0 0 14px;padding-left:24px}.poldoc li{margin:0 0 7px;padding-left:3px}.poldoc li p{margin:0 0 6px}
.poldoc li::marker{color:#C8102E;font-weight:700}.poldoc mark{background:#FFE08A;border-radius:3px;padding:0 2px}.poldoc mark.on{outline:2px solid #C8102E}
.polpgm{display:block;font-size:11.5px;color:#8E8A84;margin:6px 0;text-align:right}.polpgm:empty{display:none}
@media(max-width:760px){.polwrap{display:block}.poltoc{border-right:0;border-bottom:1px solid var(--line);position:static}.poltoc b,.poltoc a{display:none}.poldoc{padding:14px 16px 22px}.polhd{flex-wrap:wrap;padding:14px 16px}.polhd h2{font-size:20px}.polpdf{margin-left:0}}`;document.head.appendChild(st)})();

/* Next match: walk the highlighted words in the reading view */
let polMk=-1;document.addEventListener('click',e=>{const b=e.target.closest('[data-polnext],[data-poltoc]');if(!b)return;e.preventDefault();
  if(b.dataset.poltoc){const h=document.getElementById(b.dataset.poltoc);if(h)h.scrollIntoView({behavior:'smooth',block:'start'});return}
  const L=[...document.querySelectorAll('.poldoc mark')];if(!L.length)return;L.forEach(x=>x.classList.remove('on'));polMk=(polMk+1)%L.length;L[polMk].classList.add('on');L[polMk].scrollIntoView({behavior:'smooth',block:'center'})});
