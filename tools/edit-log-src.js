/* ===== Edits made straight in the Google Sheet (Dave, 12/21/2026) =====
   The hub logs its own changes. This logs changes someone types directly into the 640 – Operations sheet, so they show
   in History and on Dave and Erik's to-do. Run hubEditSetup() once to turn it on. */
const EDIT_SKIP_=/^(Change Log|Settings|Routes|Approvals)$/;
function hubEditSetup(){if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='hubEdit'))ScriptApp.newTrigger('hubEdit').forSpreadsheet(HUB_ID).onEdit().create();return 'on'}
function hubEdit(e){try{if(!e||!e.range)return;const sh=e.range.getSheet(),name=sh.getName();if(EDIT_SKIP_.test(name))return;
  const r=e.range.getRow(),c=e.range.getColumn(),nr=e.range.getNumRows(),nc=e.range.getNumColumns(),hr=name==='Attendance'?2:1;if(r<=hr)return;
  const head=sh.getRange(hr,1,1,sh.getLastColumn()).getDisplayValues()[0],who=(e.user&&e.user.getEmail&&e.user.getEmail())||'';
  const rec=row=>{const v=sh.getRange(row,1,1,2).getDisplayValues()[0];return name==='Attendance'||name==='Attendance Archive'||name==="Driver Issues"?v[1]+' '+v[0]:(v[1]||v[0]||('row '+row))};
  const when=Utilities.formatDate(new Date(),'America/Chicago','M/d/yyyy, h:mm:ss a'),out=[];
  if(nr===1&&nc===1)out.push([when,who||'(in the sheet)',name,rec(r),(head[c-1]||('column '+c))+' (edited in the sheet)',e.oldValue==null?'':String(e.oldValue),e.value==null?String(e.range.getDisplayValue()):String(e.value)]);
  else out.push([when,who||'(in the sheet)',name,nr===1?rec(r):`rows ${r}-${r+nr-1}`,`${nr*nc} cells pasted or cleared (edited in the sheet)`,'',String(e.range.getDisplayValues().map(x=>x.join(' | ')).join(' / ')).slice(0,300)]);
  const log=SpreadsheetApp.openById(HUB_ID).getSheetByName('Change Log');log.getRange(log.getLastRow()+1,1,out.length,7).setValues(out)}catch(err){console.warn(err)}}
