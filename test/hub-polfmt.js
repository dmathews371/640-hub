/* ===== Policies: turn the manual's flat text into a readable page =====
   The manuals were pulled from PDFs, so line breaks and bullets came through as one long run of text.
   polFormat() puts the shape back: section headings, bullet lists, numbered lists, short paragraphs,
   and "Term–meaning" bullets with the term in bold. Nothing is reworded. Book page marks stay in the margin. */
const POL_SECT=/^(Policy|Purpose|Scope|Definitions?|Procedures?|Responsibilit(?:y|ies)|Exceptions?|Enforcement|Practices|Eligibility|Guidelines|General|Discipline|Reporting|Testing|Notice|Application)$/;
/* words used anywhere in the manuals: tells "A ll" (split by the PDF) from "A list" (two real words) */
let POL_WORDS=null;function polWords(){if(!POL_WORDS||!POL_WORDS.size){POL_WORDS=new Map();((typeof POL!=='undefined'&&POL.rows)||[]).forEach(r=>String(r.text).toLowerCase().split(/[^a-z’']+/).forEach(w=>w&&POL_WORDS.set(w,(POL_WORDS.get(w)||0)+1)))}return POL_WORDS}
/* join when the whole word is far more common in the manuals than the piece: "A lcohol", "T he"; "A list" stays */
function polJoin(t){const W=polWords();if(!W.size)return t;return t.replace(/\b([A-Z]) ([a-z]{2,})\b/g,(m,a,b)=>{const j=(a+b).toLowerCase(),cj=W.get(j)||0,cb=W.get(b)||0;return cj>=3&&cj>cb*3?a+b:m})}
function polClean(t){return polJoin(String(t||'')
  .replace(/•\s*([A-Z])\s+([a-z])/g,'• $1$2'))        // "•C ompany" -> "• Company" (PDF split the first letter)
  .replace(/\s*•\s*/g,' • ')
  .replace(/\bEstes Safety Department\s*/g,'')
  .replace(/\s+/g,' ').trim()}
/* the book page number the PDF dropped mid-sentence ("appropriate 68 manager") */
function polNoPg(t,pg){const n=+String(pg).replace(/\D/g,'');if(!n)return t;const near=d=>Math.abs(+d-n)<=1;return String(t).replace(/([a-z,;)]) (\d{1,3}) (?=[a-z])/g,(m,a,d)=>near(d)?a+' ':m).replace(/([a-z,;])\s+(\d{1,3})\s*$/,(m,a,d)=>near(d)?a:m).replace(/^\s*(\d{1,3})\s+(?=[a-z])/,(m,d)=>near(d)?'':m)}
/* split into sentences without breaking "U.S.", "e.g.", "No.", times or numbered items */
function polSentences(t){const out=[];let cur='';const parts=t.split(/(?<=[.!?][”"’)]?)\s+(?=[A-Z“"(•])/);
  parts.forEach(p=>{cur=cur?cur+' '+p:p;if(/\b(?:[A-Z]|U\.S|e\.g|i\.e|No|Mr|Ms|Mrs|Dr|St|Inc|Co|vs|etc)\.$/.test(cur)||/(?:^|\s)\d{1,2}\.$/.test(cur))return;out.push(cur);cur=''});
  if(cur)out.push(cur);return out}
function polFormat(text,title,hl){
  let t=polClean(text);const e=s=>polMark(s,hl||[]);
  /* drop the title when the page starts by repeating it */
  const lead=(t.match(/^\u0002[^\u0002]*\u0002\s*/)||[''])[0];t=t.slice(lead.length);
  if(title){const T=String(title).toUpperCase().replace(/[^A-Z]/g,''),head=t.slice(0,title.length+40).toUpperCase().replace(/[^A-Z]/g,'');
    if(T.length>8&&head.startsWith(T.slice(0,Math.min(T.length,30)))){const m=t.match(/^[A-Z0-9 ,/&’'()–-]{8,}(?=\s[A-Z][a-z])/);if(m)t=t.slice(m[0].length).trim()}}
  t=lead+t;
  /* blocks: headings "CAPS WORDS:" and lone section words, bullets, numbered items */
  const blocks=[];let buf='';const flush=()=>{if(buf.trim())blocks.push({k:'p',t:buf.trim()});buf=''};
  const toks=t.split(/(\s•\s|\b[A-Z][A-Z0-9/&,’'() -]{3,}[A-Z)]:\s|(?:^|\s)(?:\(?\d{1,2}[.)]|\([a-h]\)|[a-h]\.)\s(?=[A-Z“]))/);
  toks.forEach(x=>{if(x==null||x==='')return;
    if(x===' • '){flush();blocks.push({k:'li'});return}
    if(/^[A-Z][A-Z0-9/&,’'() -]{3,}[A-Z)]:\s$/.test(x)){flush();blocks.push({k:'h',t:x.trim().replace(/:$/,'')});return}
    const n=x.match(/^\s?\(?(\d{1,2}|[a-h])[.)]\s$/);if(n){flush();blocks.push({k:/\d/.test(n[1])?'ol':'ol2',n:n[1]});return}
    const last=blocks[blocks.length-1];if(last&&(last.k==='li'||last.k==='ol'||last.k==='ol2')&&last.t==null){last.t=x.trim();return}
    buf+=x});
  flush();
  /* a bullet or numbered item runs until its first sentence ends when the rest reads as normal text again */
  /* bullets that hide more "Term–meaning" items after a period get split into their own bullets */
  /* a section word hiding at the end of a list item ("...for trucks. Procedure") starts a new section */
  const SW=POL_SECT.source.slice(2,-2);const B0=[];blocks.forEach(b=>{if(b.k!=='p'&&b.k!=='h'&&b.t){const m=b.t.match(new RegExp('^(.*?[.!?;:])\\s+('+SW+')(?:\\s+(.*))?$'));
      if(m){B0.push({...b,t:m[1]});B0.push({k:'h',t:m[2]});if(m[3])B0.push({k:'p',t:m[3]});return}}B0.push(b)});
  const B=[];B0.forEach(b=>{if(b.k==='li'&&b.t){b.t.split(/(?<=[.:])\s+(?=(?:[A-Z][\w/’']*(?:\s+(?:and|or|of|to|the|for|with|on|in|\/)?\s*[A-Z][\w/’']*){0,6})\s?[–—])/).forEach(x=>B.push({k:'li',t:x}));return}
    if(b.k==='p'){const m=b.t.match(/^((?:[A-Z][\w/’']*\s?){1,6})[–—]/);if(m&&B.length&&B[B.length-1].k==='h'){B.push({k:'li',t:b.t});return}}
    B.push(b)});
  /* lone section words ("Policy In furtherance of...") become headings */
  const B2=[];B.forEach(b=>{if(b.k!=='p'){B2.push(b);return}
    const s=polSentences(b.t);let cur=[];const out=()=>{if(cur.length){B2.push({k:'p',t:cur.join(' ')});cur=[]}};
    const tail=s.length&&s[s.length-1].match(/^(.*[.!?:;])\s+(\w+)$/);if(tail&&POL_SECT.test(tail[2])){s[s.length-1]=tail[1];s.push('\u0001'+tail[2])}
    s.forEach(x=>{if(x.startsWith('\u0001')||POL_SECT.test(x.trim())){out();B2.push({k:'h',t:x.replace('\u0001','').trim()});return}const m=x.match(/^(\w+)\s+(?=[A-Z])/);if(m&&POL_SECT.test(m[1])&&x.length>m[1].length+20){out();B2.push({k:'h',t:m[1]});x=x.slice(m[0].length)}
      cur.push(x);if(cur.length>=3||cur.join(' ').length>520)out()});out()});
  /* render: consecutive list items share one list */
  let h='',open='';const close=()=>{if(open){h+=`</${open}>`;open=''}};
  B2.forEach(b=>{if(!b.t&&b.k!=='h')return;
    if(b.k==='h'){close();h+=`<h3 class="polh3">${e(b.t.charAt(0)+b.t.slice(1).toLowerCase())}</h3>`;return}
    if(b.k==='p'){close();h+=`<p>${e(b.t)}</p>`;return}
    const tg=b.k==='li'?'ul':'ol',st=b.k==='ol'?+b.n:b.k==='ol2'?b.n.charCodeAt(0)-96:1,tag=tg==='ol'?`ol${b.k==='ol2'?' type="a"':''} start="${st}"`:'ul';
    if(open!==tg||(tg==='ol'&&st===1)){close();h+=`<${tag}>`;open=tg}
    const dm=b.t.match(/^([^–—:.]{3,60}?)\s?[–—]\s?(.+)$/),body=dm?`<b>${e(dm[1])}</b> — ${e(dm[2])}`:e(b.t);
    /* a long item reads better split into short paragraphs inside the same bullet */
    const ps=polSentences(dm?dm[2]:b.t);h+=`<li>${ps.length>3?ps.reduce((a,x,i)=>a+(i&&i%3===0?'</p><p>':' ')+e(x),'<p>'+(dm?`<b>${e(dm[1])}</b> —`:'')).replace('<p> ','<p>')+'</p>':body}</li>`});
  close();return h}
/* the index sheet cut some titles short ("...Policy For"): take the full title from the top of the text when it starts the same way */
function polTitle(title,text){const t=String(title||''),m=polClean(text).match(/^[A-Z0-9 ,/&’'()–-]{8,}(?=\s[A-Z][a-z])/);if(!m)return t;
  const full=m[0].trim().toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replace(/\b(And|Or|Of|For|The|To|In|On|A)\b/g,(w,x,i)=>i?w.toLowerCase():w);
  return full.toLowerCase().startsWith(t.toLowerCase().slice(0,20))&&full.length>t.length?full:t}
