/* ===== Preview data ===== */
function loadPreview(){
  banner('Preview with sample data. Nothing here is saved to your sheet.');
  const P=[['P-0001','Sample Driver A','Active','FDC','Relay Driver','1:00 AM','Estes','100001','','8/11/2025','','',false,'9/8/2033','8/7/2027'],
    ['P-0002','Sample Helper B','Active','ProHub','ProHub Helper','5:30 AM','Estes','','','11/16/2026','','',false,'10/4/2033',''],
    ['P-0003','Sample Driver C','Active','DFS','Floater','6:00 AM','Estes','100002','','1/8/2024','','',false,'9/4/2031','12/16/2027'],
    ['P-0004','Sample Trainee D','Active','FDC','Trainee','4:30 AM','People Source','','','12/2/2026','','',false,'',''],
    ['P-0005','Sample Driver E','Active','FDC','Driver','4:30 AM','Estes','','','1/29/2024','','',false,'',''],
    ['P-0006','Sample Driver F','Active','DFS','Driver','6:00 AM','Estes','100003','','8/8/2022','','',false,'4/3/2031','7/8/2027'],
    ['P-0007','Sample Driver G','Active','ProHub','ProHub Box','5:30 AM','Estes','','','9/28/2026','','',false,'',''],
    ['P-0008','Sample Driver H','Terminated','FDC','Relay Driver','6:00 AM','Estes','','','11/16/2026','12/10/2026','Fired: conduct',false,'','']];
  S.people=P.map((r,i)=>rowToPerson(r.concat(Array(13).fill('')),i+2));
  const t=todayStr(), y=new Date();y.setDate(y.getDate()-1);const ys=fd(y);
  S.att=[[t,'Sample Driver A','Routed'],[t,'Sample Driver C','Late',25],[t,'Sample Driver E','Call Out'],[t,'Sample Driver G','Routed'],[ys,'Sample Driver E','No Call / No Show'],[ys,'Sample Driver A','Late',15],['11/2/2026','Sample Driver E','Call Out']]
    .map((r,i)=>({row:i+3,date:r[0],name:r[1],code:r[2],min:r[3]||'',exc:false,doc:false,note:'',by:'sample'}));
  S.issues=[{row:2,date:'12/3/2026',name:'Sample Driver E',type:'Compliance',what:'Did not notify management of early release',action:'Coaching',mgr:'Manager One',open:'Closed',closed:'12/3/2026'},{row:3,date:'12/2/2026',name:'Sample Driver A',type:'Driver issue',what:'Seatbelt warning',action:'Verbal',mgr:'Manager Two',open:'Open',closed:''}];
  const codes={Routed:[1,1,0,0],Available:[1,1,0,0],Training:[0,0,1,0],Late:[1,1,0,.5],'Call Out':[0,0,0,1],'No Call / No Show':[0,0,0,1],Sick:[0,0,0,0],Vacation:[0,0,0,0],Appointment:[0,0,0,0],'Scheduled Off':[0,0,0,0],FMLA:[0,0,0,0],'Other - Pay':[1,1,0,0],'Other - No Pay':[0,0,0,0]};
  S.lists={status:['Offered','Active','On leave','Terminated','Never started'],group:['FDC','DFS','ProHub'],position:['Driver','Relay Driver','Floater','Trainee','ProHub Box','ProHub Flat','ProHub Helper'],start:['1:00 AM','4:30 AM','5:00 AM','5:30 AM','6:00 AM','6:30 AM'],via:['Estes','People Source','Other contractor'],reason:['Quit or resigned','Fired: conduct','Fired: attendance','Never started','Other'],itype:['Driver issue','Compliance'],action:['Coaching','Verbal','Written','Final','Termination','None'],oc:['Open','Closed'],managers:['Manager Four','Manager Two','Manager One',"Manager Three",'Manager Five'],
    codes:Object.fromEntries(Object.entries(codes).map(([k,v])=>[k,{worked:!!v[0],comp:!!v[1],train:!!v[2],pts:v[3]}])),flat:1000/6,comp:500/6,train:150,flatCap:1000,compCap:500,lookback:365,due:10,
    levels:[{from:0,level:'OK',todo:'Manager awareness'},{from:1.5,level:'Watch',todo:'Document to file'},{from:3,level:'Coaching',todo:'Coaching, 1-day comp'},{from:4,level:'Verbal',todo:'Verbal warning, 2-day comp'},{from:5,level:'Written',todo:'Written warning, 3-day comp'},{from:6,level:'Final',todo:'Termination review'}]};
  if(ROSTER_PG.some(canTab))ensureToday(); renderWho(); render();
}

renderTabs(); initAuth();
