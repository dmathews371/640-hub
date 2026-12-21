/* ===== delete a Driver Issue (Dave & Erik): wrong or entered twice ===== */
async function issueDelete(row,o={}){const i=S.issues.find(x=>x.row===row);if(!i||(!isAdmin()&&!o.sys))return;if(PREVIEW){S.issues=S.issues.filter(x=>x!==i);S.issues.forEach(x=>{if(x.row>row)x.row--});return}
  const [chk]=await batchGet([`'Driver Issues'!A${row}:E${row}`]);const r=(chk||[])[0]||[];
  if(String(r[1]||'').trim()!==i.name||String(r[4]||'').trim()!==String(i.what||'').trim())throw new Error('The sheet changed since this page loaded. Click Refresh and try again.');
  const ss=await api('?fields=sheets(properties(sheetId,title))'),sid=ss.sheets.find(x=>x.properties.title==='Driver Issues').properties.sheetId;
  await api(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[{deleteDimension:{range:{sheetId:sid,dimension:'ROWS',startIndex:row-1,endIndex:row}}}]})});
  S.issues=S.issues.filter(x=>x!==i);S.issues.forEach(x=>{if(x.row>row)x.row--});if(typeof dvBump==='function')dvBump('Driver Issue removed');
  try{await api("/values/"+encodeURIComponent("'Change Log'!A:G")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:'POST',body:JSON.stringify({values:[[new Date().toLocaleString('en-US'),me||'','Driver Issues',i.name+' · '+i.date+' · '+i.type+(i.action?' '+i.action:''),'Deleted',i.what,o.why||'']]})})}catch(e){}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-idel],[data-idelyes],[data-idelno]');if(!b)return;e.stopPropagation();const box=document.getElementById('iAct');
  if(b.dataset.idel){const row=b.dataset.idel;box.dataset.keep=box.innerHTML;box.innerHTML=`<span style="color:var(--red);font-weight:600;margin-right:auto">Delete this issue for good?</span><button class="btn ghost" data-idelno="1">Cancel</button><button class="btn red" data-idelyes="${row}">Yes, delete</button>`;return}
  if(b.dataset.idelno){box.innerHTML=box.dataset.keep||'';return}
  if(b.dataset.idelyes){b.disabled=true;try{await issueDelete(+b.dataset.idelyes);closeDim();toast('Issue deleted');render()}catch(er){const x=document.getElementById('iErr');if(x)x.textContent='Not deleted: '+er.message;b.disabled=false}}},true);
