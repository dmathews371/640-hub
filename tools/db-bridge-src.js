/* ===== Database bridge (Dave, 12/22/2026) =====
   The hub reads its own database now, not the sheet. So everything these scripts save goes to the database too:
   Settings (Inbox status, Hiring read, AFM read), Incoming, Applicants, Driver Issues, Driver Metrics, Driver Stops, DVIR.
   The sheet still gets the same write; the 5-minute backup keeps it matched to the database.
   The database password ("dbToken") lives only in this project's Script Properties, never in the hub code on GitHub. */
const DB_URL='https://iedwutgkhwvueqwcadsm.supabase.co';
const DB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImllZHd1dGdraHd2dWVxd2NhZHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MjMzMDksImV4cCI6MjExMzQ5OTMwOX0.YypUqz50SrhAdclR3Rhjk1L63T4eMRTrhG4ugskhprQ';
function dbRpc_(fn,body){const tok=PropertiesService.getScriptProperties().getProperty('dbToken');if(!tok)throw new Error('database token is not set in Script Properties (dbToken)');
  const r=UrlFetchApp.fetch(DB_URL+'/rest/v1/rpc/'+fn,{method:'post',contentType:'application/json',muteHttpExceptions:true,headers:{apikey:DB_KEY,Authorization:'Bearer '+DB_KEY},payload:JSON.stringify(Object.assign({p_token:tok},body||{}))});
  if(r.getResponseCode()>=300)throw new Error('database '+fn+' '+r.getResponseCode()+': '+r.getContentText().slice(0,200));const t=r.getContentText();return t?JSON.parse(t):null}
function dbIso_(v){if(v instanceof Date)return Utilities.formatDate(v,'America/Chicago','yyyy-MM-dd');const s=String(v==null?'':v).trim();
  const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);if(m){const y=m[3].length===2?2000+(+m[3]):+m[3];return y+'-'+('0'+m[1]).slice(-2)+'-'+('0'+m[2]).slice(-2)}
  const i=s.match(/^\d{4}-\d{2}-\d{2}/);return i?i[0]:null}
function dbTxt_(v){const s=String(v==null?'':v).trim();return s===''?null:s}
function dbColL_(n){let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s}
/* grid tabs keep what the sheet shows: dates as M/D/YYYY text, numbers as numbers */
function dbCells_(vals,c0,keepBlank){const c={};(vals||[]).forEach((v,j)=>{if((v===''||v==null)&&!keepBlank)return;c[dbColL_(c0+j)]=v instanceof Date?Utilities.formatDate(v,'America/Chicago','M/d/yyyy'):(v==null?'':v)});return c}
function dbGridAppend_(tab,rows){return dbRpc_('hub_s_grid_append',{p_tab:tab,p_rows:rows.map(r=>dbCells_(r,1,false))})}
function dbGridPut_(tab,row,vals,c0){return dbRpc_('hub_s_grid',{p_tab:tab,p_rows:[{r:row,c:dbCells_(vals,c0||1,true)}]})}
/* Incoming: sheet columns A..N, in order */
const DB_INC=['inc_key','name','email_position','grp','hub_position','hired_through','location','status','start_date:d','last_email','decision','decided_by','decided_at','docusign_sent'];
function dbIncSet_(row,old){const set={};row.forEach((v,i)=>{if(i>=DB_INC.length)return;if(old&&String(old[i]==null?'':old[i])===String(v==null?'':v))return;const [f,k]=DB_INC[i].split(':');set[f]=k==='d'?dbIso_(v):dbTxt_(v)});return set}
/* Driver Issues: match one record by what the scripts know about it */
function dbIssue_(i,set,oldWhat){return dbRpc_('hub_s_save',{p_table:'driver_issues',p_rows:[{match:{issue_date:dbIso_(i.date),name:i.name,issue_type:i.type,what_happened:oldWhat==null?i.what:oldWhat},set:set,add:false}]})}
function dbIssueAdd_(r){return dbRpc_('hub_s_save',{p_table:'driver_issues',p_rows:[{match:{issue_date:dbIso_(r[0]),name:r[1],issue_type:r[3],what_happened:r[4]},set:{grp:dbTxt_(r[2]),action_taken:dbTxt_(r[5]),manager:dbTxt_(r[6]),status:dbTxt_(r[7])||'Open',closed_date:dbIso_(r[8])},add:true}]})}
/* reads come from the database too: same columns the sheet had, as text */
function dbRead_(what){return dbRpc_('hub_s_read',{p_what:what})||[]}
/* quick check: run by hand to see the database answers */
function dbTest(){const c=dbRpc_('hub_s_cfg_get',{});Logger.log('database OK. Inbox status: '+c['inbox status']+' | Hiring read: '+String(c['hiring read']).slice(0,80))}
