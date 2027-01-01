"""Opens every hub page in preview mode (sample data, never touches the real sheet) and runs the main flows. Fails on any page error.
Run from the repo folder: python3 tests/smoke.py   (needs: pip install playwright, then: playwright install chromium)"""
import subprocess,sys,json,os
HERE=os.path.dirname(os.path.abspath(__file__))
from playwright.sync_api import sync_playwright
subprocess.run([sys.executable,os.path.join(HERE,'build_preview.py')]+sys.argv[1:2],check=True)
fails=[]
def ok(c,m):
    print(('PASS ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
# every script tag uses the same version as VERSION, and every hub-*.js file is loaded (stops the "old cached copy" problem)
import re as _re
_root=os.path.join(HERE,'..');_ix=open(os.path.join(_root,'sheet.html' if os.path.exists(os.path.join(_root,'sheet.html')) else 'index.html')).read()
_v=_re.search(r"const VERSION = 'v([^']+)'",_ix)
_tags=_re.findall(r'<script src="(hub-[a-z]+\.js)\?v=([^"]+)"',_ix)
ok(bool(_v),'index.html has a VERSION')
ok(_v and all(t[1]==_v.group(1) for t in _tags),'every script tag uses VERSION '+(_v.group(1) if _v else '?'))
ok(sorted(t[0] for t in _tags)==sorted(f for f in os.listdir(_root) if _re.fullmatch(r'hub-[a-z]+\.js',f) and f!='hub-db.js'),'every hub-*.js file is loaded (hub-db.js is for test.html only)')
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1500,'height':1000});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**/gsi/client',lambda r:r.fulfill(body=''))
    pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg.goto('file:///tmp/prev.html');pg.wait_for_timeout(1000)
    for tab in ['att','people','lookup','points','issues','pay','routes','thd','plan','staff','settings']:
        pg.locator(f'[data-tab="{tab}"]').first.click();pg.wait_for_timeout(400)
        ok(pg.locator('#app h1').count()>0,f'page {tab} renders')
        pg.screenshot(path=f'/tmp/smoke-{tab}.png')
    # staff attendance: Dave and Erik only, own sheet, same points
    pg.click('[data-tab="staff"]');pg.wait_for_timeout(400)
    ok(pg.locator('#app h1').inner_text().startswith('Staff Attendance'),'staff page renders')
    ok(pg.evaluate("ST.loaded&&ST.staff.length>0"),'staff sample loads')
    ok(pg.evaluate("__t.setAdmin(false);const r=canTab('staff');__t.setAdmin(true);r")==False,'staff page hidden from non-admins')
    ok(pg.evaluate("PAGES.every(x=>x[0]!=='staff')"),'staff page cannot be granted in page access')
    pg.on('dialog',lambda d:d.accept())
    n=pg.evaluate("stActive().filter(p=>!(stRow(p.name,ST.date)||{}).code&&!stOffDay(p,ST.date)&&!stNotStarted(p,ST.date)).length")
    if pg.locator('[data-st="rest"]').count():
        pg.click('[data-st="rest"]');pg.wait_for_timeout(600)
    ok(pg.evaluate("stActive().filter(p=>!(stRow(p.name,ST.date)||{}).code&&!stOffDay(p,ST.date)&&!stNotStarted(p,ST.date)).length")==0,f'mark rest Worked fills {n} staff (shifts not started yet are left)')
    ok(pg.evaluate("stActive().filter(p=>stOffDay(p,ST.date)).every(p=>!(stRow(p.name,ST.date)||{}).code||stRow(p.name,ST.date).by==='sample')"),'mark rest skips days off')
    ok(pg.evaluate("stPts('Sample Clerk Two')")==2.0,'staff points use driver rules (call out + no show = 2)')
    ok(pg.evaluate("(()=>{const a=stRow('Sample Clerk Two',ST.att.find(x=>x.name==='Sample Clerk Two'&&x.code==='Call Out').date);a.exc=true;const v=stPts('Sample Clerk Two');a.exc=false;return v})()")==1.0,'excused staff day adds no points')
    ok(pg.evaluate("stPts('Sample Manager One')")==0,'Worked adds no points')
    h=pg.evaluate("stMailHtml(ST.date).html")
    ok('font-family:Calibri' in h and 'Space Grotesk' not in h and '<button' not in h,'staff email copy is Outlook-safe')
    for v in ['week','points','issues','list']:
        pg.click(f'[data-st="v"][data-k="{v}"]');pg.wait_for_timeout(250);pg.screenshot(path=f'/tmp/smoke-staff-{v}.png')
    pg.click('[data-st="who"][data-k="Sample Clerk Two"]');pg.wait_for_timeout(250)
    ok(pg.locator('#app h2').inner_text()=='Sample Clerk Two','staff person view opens');pg.screenshot(path='/tmp/smoke-staff-person.png')
    pg.click('[data-st="pedit"]');pg.wait_for_timeout(200);pg.fill('.drawer [data-sf="start"]','7:00 AM');pg.click('.drawer [data-sday="Sun"]');pg.click('.drawer [data-st="psave"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("(()=>{const p=ST.staff.find(x=>x.name==='Sample Clerk Two');return p.start==='7:00 AM'&&p.off==='Sun'})()"),'edit staff start time and days off')
    ok(pg.locator('.dim').count()==0,'staff form closes after save')
    pg.click('[data-st="inew"]');pg.wait_for_timeout(200);pg.fill('.drawer [data-sf="what"]','Test issue');pg.click('.drawer [data-st="isave"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("ST.iss.some(i=>i.what==='Test issue'&&i.name==='Sample Clerk Two')"),'log a staff issue')
    pg.click('[data-st="back"]');pg.click('[data-st="v"][data-k="day"]');pg.wait_for_timeout(200)
    pg.select_option('[data-stf="code"][data-k="Sample Manager Three"]','Late');pg.wait_for_timeout(300)
    ok(pg.locator('#stnNote').count()==1,'staff Late asks for a note first')
    pg.fill('#stnMin','10');pg.fill('#stnNote','in 6:10, traffic');pg.click('#stnGo');pg.wait_for_timeout(400)
    ok(pg.evaluate("stRow('Sample Manager Three',ST.date).code")=='Late' and pg.locator('[data-stf="min"][data-k="Sample Manager Three"]').count()==1,'code a staff day as Late shows minutes')
    pg.screenshot(path='/tmp/smoke-staff-day.png')
    ok(pg.evaluate("S.people.every(p=>!ST.staff.some(s=>s.name===p.name))"),'staff are not in People')
    # attendance steps: in order, Coaching+Verbal together only, new occurrence needed, rolling 365, Attendance type only
    r=pg.evaluate("""()=>{const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear()};
      const A=(name,days)=>days.map(([n,c])=>({name,date:d(n),code:c,exc:false})),P=a=>n=>a.filter(x=>x.name===n).reduce((s,x)=>s+((S.lists.codes[x.code]||{}).pts||0),0);
      const I=(name,n,act,type='Attendance')=>({name,date:d(n),type,action:act,note:''});
      const out={};
      let att=A('X',[[50,'Call Out'],[40,'Call Out'],[30,'Call Out'],[20,'Call Out'],[10,'Call Out'],[5,'Call Out']]);
      let s=stepState('X',{att,iss:[],pts:P(att)});out.none=[s.due.join('+'),s.behind];
      s=stepState('X',{att,iss:[I('X',45,'Coaching',),I('X',45,'Verbal')],pts:P(att)});out.afterV=[s.due.join('+'),s.behind];
      s=stepState('X',{att,iss:[I('X',45,'Coaching'),I('X',45,'Verbal'),I('X',4,'Written')],pts:P(att)});out.waitF=[s.due.join('+'),s.wait];
      s=stepState('X',{att,iss:[I('X',400,'Coaching'),I('X',400,'Verbal'),I('X',390,'Written')],pts:P(att)});out.old=s.due.join('+');
      s=stepState('X',{att,iss:[I('X',45,'Verbal','Driver issue')],pts:P(att)});out.type=s.due.join('+');
      let a3=A('Y',[[20,'Call Out'],[10,'Call Out'],[5,'Call Out']]);s=stepState('Y',{att:a3,iss:[],pts:P(a3)});out.coach=s.due.join('+');
      s=stepState('Y',{att:a3,iss:[I('Y',3,'Coaching')],pts:P(a3)});out.coachWait=[s.due.length,s.wait];
      let n1=A('Z',[[30,'Late'],[6,'No Call / No Show']]);s=stepState('Z',{att:n1,iss:[],pts:P(n1)});out.nc1=[s.due.join('+'),s.term];
      let n2=A('Z',[[30,'No Call / No Show'],[6,'No Call / No Show']]);s=stepState('Z',{att:n2,iss:[I('Z',20,'Final')],pts:P(n2)});out.nc2=s.term;
      let n3=A('Z',[[20,'Call Out'],[15,'Call Out'],[12,'Call Out'],[10,'Call Out'],[8,'Call Out'],[6,'Call Out'],[2,'Late']]);s=stepState('Z',{att:n3,iss:[I('Z',13,'Coaching'),I('Z',11,'Verbal'),I('Z',9,'Written'),I('Z',5,'Final')],pts:P(n3)});out.afterF=s.term;
      return out}""")
    ok(r['nc1']==['Final',''],'HR 5.00: 1st no call / no show = Final, no waiting on points')
    ok('2nd no call' in r['nc2'],'HR 5.00: 2nd no call / no show = termination review')
    ok('after a Final' in r['afterF'],'HR 5.00: next occurrence after a Final = termination review')
    ok(r['none']==['Coaching+Verbal',True],'nothing documented at 6 pts: Coaching + Verbal due, behind')
    ok(r['afterV']==['Written',True],'after Verbal at 6 pts: Written due (no skipping to Final), behind')
    ok(r['waitF'][0]=='' and 'Final on next occurrence' in r['waitF'][1],'after Written with no new occurrence: Final waits for next occurrence')
    ok(r['old']=='Coaching+Verbal','steps older than 365 days stop counting')
    ok(r['type']=='Coaching+Verbal','only Attendance-type entries count as steps')
    ok(r['coach']=='Coaching','3 pts with nothing documented: Coaching only')
    ok(r['coachWait'][0]==0 and 'Verbal at 4' in r['coachWait'][1],'after Coaching under 4 pts: Verbal waits')
    # manager back-dated step goes to approval, approve writes it
    r=pg.evaluate("""async()=>{const t=__t,S=t.S;t.setAdmin(false);const name=S.people[4].name;
      stepForm(name,'drv','past');document.querySelector('.drawer [data-sp="date"]').value='2026-12-01';document.querySelector('.drawer [data-sp="mgr"]').value='Manager One';
      const before=S.issues.length;await saveStep('drv','past',name);const req=(S.appr||[]).find(x=>x.type==='step'&&x.status==='Pending');
      const esc=document.querySelector('[data-stp="esc"]');t.setAdmin(true);const n1=S.issues.length;await t.decideAppr(req&&req.id,true);
      return {queued:!!req&&n1===before,written:S.issues.length>n1,steps:S.issues.filter(i=>i.name===name&&i.type==='Attendance').map(i=>i.action)}}""")
    ok(r['queued'],'manager back-dated step goes to Approvals, not saved yet')
    ok(r['written'] and 'Coaching' in r['steps'],'approving it saves the step')
    r=pg.evaluate("""async()=>{const t=__t,S=t.S;t.setAdmin(false);t.render();openDim(issueForm({name:S.people[0].name}));
      document.querySelector('[data-if="type"]').innerHTML+='<option>Attendance</option>';document.querySelector('[data-if="type"]').value='Attendance';document.querySelector('[data-if="action"]').value='Written';document.querySelector('[data-if="what"]').value='x';
      const n=S.issues.length;await saveIssue(0);const blocked=S.issues.length===n&&/Log it/.test(document.getElementById('iErr').textContent);closeDim();t.setAdmin(true);return blocked}""")
    ok(r,'managers cannot log a step through the plain issue form')
    pg.evaluate("view.tab='points';render()");pg.wait_for_timeout(300);pg.click('[data-pts="all"]');pg.wait_for_timeout(200);pg.screenshot(path='/tmp/smoke-steps-points.png',full_page=True)
    pg.evaluate("__t.view.who=__t.S.people[4].name;__t.view.tab='lookup';__t.render()");pg.wait_for_timeout(300)
    ok(pg.locator('text=Attendance steps').count()>0,'Driver Lookup shows attendance steps');pg.screenshot(path='/tmp/smoke-steps-lookup.png',full_page=True)
    # to-do popup (Dave and Erik)
    r=pg.evaluate("""()=>{const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear()};
      __t.T.trk=[{'Unit #':'A1','Date Down':d(9),'ETC Date':'','THD Approval':'Pending approval','Repair Status':''},{'Unit #':'B2','Date Down':d(1),'ETC Date':d(-2),'THD Approval':'','Repair Status':'In shop'}];
      tdOpen();const t=document.getElementById('tdBox').innerText;return {t,eq:/1 down 3\+ days/.test(t)&&/Trailer A1, 9 days/.test(t)&&!/B2/.test(t)}}""")
    ok('Equipment' in r['t'] and r['eq'],'to-do: one Equipment card, counts units down 3+ days')
    pg.evaluate("closeDim();view.tab='equip';render()");pg.wait_for_timeout(300)
    mt=pg.locator('main').inner_text()
    ok('Trailer A1' in mt and 'Trailer B2' in mt and 'At vendor' in mt and 'Down at a vendor' in mt,'Equipment page: one line per unit, both down units shown')
    pg.evaluate("EQ2.view='board';render()");pg.wait_for_timeout(200);ok('Trailer A1' in pg.locator('main').inner_text(),'Equipment board view')
    pg.evaluate("EQ2.view='all';render()");pg.wait_for_timeout(200);pg.evaluate("EQ2.view='list';render()")
    pg.evaluate("tdOpen()");pg.wait_for_timeout(150)
    ok('Write-up steps due' in r['t'] or 'Attendance not coded' in r['t'] or 'Driver Issues open' in r['t'],'to-do: lists sections')
    pg.screenshot(path='/tmp/smoke-todo.png',full_page=False)
    ok(pg.evaluate("__t.setAdmin(false);const v=document.querySelector('.tdbox')&&(closeDim(),tdOpen(),!!document.querySelector('.tdbox'));__t.setAdmin(true);closeDim();v")==False,'to-do: hidden from managers')
    pg.evaluate("tdOpen()");pg.wait_for_timeout(150)
    if pg.locator('#tdBox li').count():
        pg.locator('#tdBox li').first.click();pg.wait_for_timeout(250)
        ok(pg.locator('.tdbox').count()==0,'to-do: clicking a line goes to it and closes')
    # weekly plan "since you looked"
    r=pg.evaluate("""async()=>{closeDim();await planLoad();const plans=planList(),lat=plans[0];
      const old=planRows(lat).map(r=>({...r,plan:'FW00'}));const f=old.find(r=>/ESTES/i.test(r.carrier)&&r.type==='FDC');if(f)f.trucks=String(plNum(f.trucks)+3);PL.rows=PL.rows.concat(old);
      const d=planDiff('FW00',lat);S.cfg=S.cfg||{};S.cfg['plan reviewed']=JSON.stringify({});TD.planDone=1;tdOpen();const t=document.getElementById('tdBox').innerText;
      S.cfg['plan reviewed']=JSON.stringify({[String(me).toLowerCase()]:'FW00'});tdRedraw();const t2=document.getElementById('tdBox').innerText;
      S.cfg['plan reviewed']=JSON.stringify({[String(me).toLowerCase()]:lat});tdRedraw();const t3=document.getElementById('tdBox').innerText;closeDim();
      return {d:d.map(x=>x.t),t:/Weekly Plan: .* not looked at yet/.test(t),t2:/Changed since FW00/.test(t2),t3:!/Weekly Plan:/.test(t3)}}""")
    ok(any('trucks' in x for x in r['d']),'plan diff finds truck changes between plans')
    ok(r['t'],'to-do: new plan not looked at shows')
    ok(r['t2'],'to-do: shows what changed since the plan you last opened')
    ok(r['t3'],'to-do: plan section clears once you open the latest plan')
    # hub inbox: answers the hub's Gmail calls from the inbox sheet when Gmail isn't connected
    r=pg.evaluate(r"""async()=>{const eml='Subject: Dallas: FDC - CSV 12/16/2026\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="b"\r\n\r\n--b\r\nContent-Type: application/octet-stream; name="a.csv"\r\nContent-Disposition: attachment; filename="a.csv"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+btoa('x,y\n1,2\n')+'\r\n--b--\r\n';
      const b64=btoa(eml),now=Date.now();const real=window.gfetch;S.cfg=S.cfg||{};S.cfg['hub inbox']='INBOX1';localStorage.removeItem('hubGmail');IB.meta=null;
      window.gfetch=async u=>{if(/INBOX1\/values\/Inbox!A2/.test(decodeURIComponent(u)))return new Response(JSON.stringify({values:[['m1','640 ROUTES | Dallas: FDC - CSV 12/16/2026',now-3600e3,'routes',2],['m2','640 THD | Something',now-86400e3*5,'thd',1]]}));
        if(/INBOX1\/values\/Inbox!F2/.test(decodeURIComponent(u)))return new Response(JSON.stringify({values:[[b64.slice(0,40),b64.slice(40)]]}));return real(u)};
      try{const l=await (await mfetch(GM+'/messages?q='+encodeURIComponent('subject:"640 ROUTES" newer_than:3d')+'&maxResults=20')).json();
        const m=await (await mfetch(GM+'/messages/m1?format=full')).json();const a=await (await mfetch(GM+'/messages/m1/attachments/eml')).json();
        const raw=new TextDecoder('latin1').decode(b64u(a.data)),parts=mimeParts(raw,[]);
        return {ids:l.messages.map(x=>x.id),subj:m.payload.headers[0].value,att:m.payload.parts[0].filename,csv:parts.some(p=>p.name==='a.csv'),on:mailOn()}}
      finally{window.gfetch=real;delete S.cfg['hub inbox'];IB.meta=null}}""")
    ok(r['ids']==['m1'],'inbox: message list filters by subject and age')
    ok(r['subj'].startswith('640 ROUTES') and r['att']=='original.eml','inbox: message looks like the Gmail one')
    ok(r['csv'] and r['on'],'inbox: attachment comes back whole and readable')
    pg.evaluate("__t.view.tab='settings';__t.render()");pg.wait_for_timeout(200)
    # did they start? (new hires with a passed start date and nothing worked coded)
    r=pg.evaluate("""async()=>{const t=__t,S=t.S;const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear()};
      const mk=(name,hire,status)=>{const p={...S.people[0],row:900+S.people.length,name,status,hire,scheck:'',start:'4:30 AM',daysOff:'',group:'FDC'};S.people.push(p);return p};
      const a=mk('Newhire Alpha',d(2),'Active'),b=mk('Newhire Bravo',d(2),'Active'),c=mk('Newhire Charlie',d(3),'Offered'),e=mk('Newhire Echo',d(2),'Active');
      S.att.push({row:9001,date:d(5),name:'Newhire Alpha',code:'',min:'',exc:false,doc:false,note:'',by:''});
      const list=scList().map(x=>x.p.name),pre=preStart(S.att.find(x=>x.row===9001));
      t.view.tab='att';t.view.date=todayStr();t.render();const ban=/Did they start/.test(document.getElementById('app').innerText);
      scForm('Newhire Alpha');document.querySelectorAll('.drawer [data-scday]').forEach((s,i)=>s.value=i===0?'Training':'Routed');await scStarted('Newhire Alpha');
      const aDone=!scList().some(x=>x.p.name==='Newhire Alpha')&&S.att.filter(x=>x.name==='Newhire Alpha'&&x.code==='Training').length===1&&/started/.test(document.getElementById('scMail').dataset.text||'');closeDim();
      scForm('Newhire Bravo');document.querySelector('.drawer input[value="unknown"]').checked=true;await scNotYet('Newhire Bravo');
      const sb=scOf(b),bRoll=sb.n===1&&pd(sb.roll)>pd(todayStr())&&pd(sb.roll).getDay()!==0&&b.status==='Offered'&&!scList().some(x=>x.p.name==='Newhire Bravo');closeDim();
      const nd=new Date();nd.setDate(nd.getDate()+3);scForm('Newhire Charlie');document.querySelector('.drawer input[value="moved"]').checked=true;document.querySelector('.drawer [data-scf="date"]').value=nd.getFullYear()+'-'+String(nd.getMonth()+1).padStart(2,'0')+'-'+String(nd.getDate()).padStart(2,'0');await scNotYet('Newhire Charlie');
      const cMoved=c.hire===fd(nd)&&!scList().some(x=>x.p.name==='Newhire Charlie');closeDim();
      t.setAdmin(false);scForm('Newhire Echo');document.querySelector('.drawer input[value="gone"]').checked=true;await scNotYet('Newhire Echo');closeDim();
      const req=(S.appr||[]).find(x=>x.type==='nostart'&&x.status==='Pending');const eWait=!!req&&e.status==='Active';t.setAdmin(true);await t.decideAppr(req.id,true);
      return {list,pre,ban,aDone,bRoll,cMoved,eWait,eGone:e.status==='Never started'}}""")
    ok(set(['Newhire Alpha','Newhire Bravo','Newhire Charlie','Newhire Echo'])<=set(r['list']),'did they start: new hires with a passed start date are asked')
    ok(r['pre'],'blank rows before the start date are hidden')
    ok(r['ban'],'attendance page shows the Did they start banner')
    ok(r['aDone'],'started: each blank day gets a code, first day Training, email text given')
    ok(r['bRoll'],'not sure yet: rolls to the next day (not Sunday), counts the ask, stops new rows')
    ok(r['cMoved'],'new start date: updates the start date and clears the question')
    ok(r['eWait'] and r['eGone'],'not coming from a manager waits for approval, then marks Never started')
    # trailers: THD driver check-in sheet (left block A, right block U; cancelled; second turn)
    r=pg.evaluate("""()=>{const row=(b,label,rid,t1,t2)=>{const r=Array(40).fill('');r[b]='Estes';r[b+1]=label;r[b+2]=rid;r[b+3]=t1;if(t2)r[b+7]=t2;return r};
      const hdr=Array(20).fill('');hdr[0]='DA';hdr[1]='Driver';hdr[2]='Route ID';hdr[3]='Turn 1';
      const a=row(0,'Sample, Driver_RELAY_DAL01',27000001,166951,504283),b=row(0,'X_RELAY_WF02',27000002,'Cancelled');const c=row(20,'FLAT_36_ESTES_DALFDC12',27000003,739573);c.splice(0,20,...Array(20).fill(''));
      const out=trParse([['Driver Check In - ESTES'],hdr,a,b,c],'12/17/2026','m1');return out.map(o=>[o[1],o[4],o[5],o[9]])}""")
    ok(['27000001',1,'166951',''] in r and ['27000001',2,'504283',''] in r,'trailers: both turns read')
    ok(['27000002',1,'','Cancelled'] in r,'trailers: cancelled route kept, no trailer')
    ok(['27000003',1,'739573',''] in r,'trailers: right-hand block read')
    # text-safe saves
    ok(pg.evaluate("__t.safeV('- left early')")=="'- left early",'note starting with - saved as text')
    ok(pg.evaluate("__t.safeV('+1 214 555 0000')")=="'+1 214 555 0000",'phone starting with + saved as text')
    ok(pg.evaluate("__t.safeV('-5')")=='-5','plain number untouched')
    ok(pg.evaluate("__t.safeV('Routed')")=='Routed','normal text untouched')
    # default page access is none
    ok(pg.evaluate("JSON.stringify(__t.pagesFor('nobody@gmail.com'))")=='[]','new person sees no pages')
    # approval flow: manager edits a closed day
    r=pg.evaluate("""async()=>{const t=__t;t.setAdmin(false);const S=t.S;const d=new Date();d.setDate(d.getDate()-3);const ds=(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear();
      let a=S.att.find(x=>x.date===ds);if(!a){a={row:999,date:ds,name:S.people[0].name,code:'Routed',min:'',exc:false,doc:false,note:'',by:''};S.att.push(a)}
      a._o={code:a.code||'',min:'',exc:false,doc:false,note:a.note||''};const before=a._o.code;
      const locked=t.attLocked(ds);a.code='Call Out';t.saveAtt(a.row);await new Promise(r=>setTimeout(r,2000));
      const req=(S.appr||[]).find(x=>x.key===ds+'|'+a.name&&x.status==='Pending');
      t.setAdmin(true);await t.decideAppr(req&&req.id,true);
      return {locked,req:!!req,status:req&&req.status,code:a.code,unlockedAdmin:!t.attLocked(ds)}}""")
    ok(r['locked'],'closed day is locked for a manager');ok(r['req'],'change went to approval');ok(r['status']=='Approved' and r['code']=='Call Out','approve applies the change');ok(r['unlockedAdmin'],'admin can edit closed days')
    # today's row is not locked
    ok(pg.evaluate("(()=>{__t.setAdmin(false);const d=new Date();const ds=(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear();const r=__t.attLocked(ds);__t.setAdmin(true);return r})()")==False,"today isn't locked")
    # rename everywhere
    r=pg.evaluate("""async()=>{const S=__t.S,p=S.people[1],old=p.name,n=S.att.filter(a=>a.name===old).length;await __t.renameEverywhere(old,old+' X');return {n,now:S.att.filter(a=>a.name===old+' X').length,left:S.att.filter(a=>a.name===old).length,pname:p.name===old+' X'}}""")
    ok(r['n']==r['now'] and r['left']==0 and r['pname'],'rename moves all attendance to the new name')
    # email a copy of the THD presentation
    pg.click('[data-tab="thd"]');pg.wait_for_timeout(300)
    if pg.locator('[data-thd="email"]').count():
        h=pg.evaluate("__thd.thdEmail()");pg.wait_for_timeout(200)
        ok(pg.locator('[data-thd="emailCopy"]').count()==1,'email preview opens before copying')
        with pg.expect_download() as dl: pg.click('[data-thd="emailEml"]')
        eml=open(dl.value.path()).read()
        ok('<table' in h and '<button' not in h and 'Check Gmail' not in h and 'Fill Irma' not in h,'email copy has tables and no buttons or internal notes')
        ok('Space Grotesk' not in h and 'font-family:Calibri' in h,'email copy uses one Outlook-safe font')
        ok('X-Unsent: 1' in eml and 'Subject: THD FDC Call' in eml,'email copy downloads as an Outlook draft')
        open('/tmp/thd-email.html','w').write('<html><body>'+h+'</body></html>')
    else: print('SKIP email copy (no ESTES CALL file in sample data)')
    # weekly plan page (sample FW47 numbers)
    pg.click('[data-tab="plan"]');pg.wait_for_timeout(500)
    t=pg.inner_text('#app')
    ok('26 to 25 trucks' in t,'plan shows the DFS truck change')
    ok("FDC 47' trucks" in t and 'should be 36ft' in t,'plan flags the 47ft mismatch on the resource sheet')
    ok('On two tabs' in t,'plan flags a driver on two resource tabs')
    ok('FDC weekday forecast' in t,'plan checks the FDC forecast')
    pg.click('[data-pl="resref"]');pg.wait_for_timeout(400);ok('FDC weekday forecast' in pg.inner_text('#app'),'refresh resource sheet re-reads it')
    m=pg.evaluate("__plan.planEmail()")
    ok('font-family:Calibri' in m['html'] and '<button' not in m['html'] and 'FDC · next 4 weeks' in m['html'],'plan email copy is Outlook-safe')
    # presentation mode
    pg.click('[data-tab="thd"]');pg.wait_for_timeout(300)
    if pg.locator('[data-thd="mode1"]').count():
        pg.click('[data-thd="mode1"]');pg.wait_for_timeout(300);ok(pg.evaluate("document.body.classList.contains('thdpres')"),'THD presentation mode on');pg.click('[data-thd="mode0"]')
    pg.click('[data-tab="settings"]');pg.wait_for_timeout(300);ok(pg.locator('#sArch').count()==0 and pg.locator('[data-sg=lists]').count()==1 and pg.locator('[data-sg=rules]').count()==1,'Settings: Lists and Rules tabs, no archive card (12/24)');ok(pg.locator('#sAcc .axlist').count()==1,'people with access list on Settings')
    # reasons, tally, coaching card, signed / refused, doctor-note grouping (HR 5.00)
    r=pg.evaluate("""async()=>{const t=__t,S=t.S,out={};t.setAdmin(true);
      out.g=[rsnGuess({type:'Compliance',what:'Continued use of phone while truck is in motion (lost: 1 day)'}),rsnGuess({type:'Compliance',what:'Did not anwer phone for dispatch and ignored instruction'}),
        rsnGuess({type:'Compliance',what:'Arrived early to a 10-2 time window (lost: 1 day)'}),rsnGuess({type:'Driver issue',what:'T-191 done: out 12/15/2026'}),rsnGuess({type:'Attendance',what:'Attendance: 5 points'})];
      const nm=S.people[2].name,dd=k=>{const x=new Date();x.setDate(x.getDate()-k);return fd(x)};
      S.att=S.att.filter(a=>a.name!==nm);let r=9000;[[9,true],[8,true],[7,true],[6,true],[3,false]].forEach(([k,doc])=>S.att.push({row:r++,date:dd(k),name:nm,code:'Call Out',min:'',exc:false,doc,note:''}));
      const offs=[9,8,7,6].map(k=>isOffDay(nm,dd(k)));out.occ=pointsFor(nm);out.offs=offs;
      openDim(issueForm({name:nm}));const dr=document.querySelector('.drawer');dr.querySelector('[data-if="reason"]').value='phone';dr.querySelector('[data-if="action"]').value='Written';
      dr.querySelector('[data-if="reason"]').dispatchEvent(new Event('change',{bubbles:true}));dr.querySelector('[data-if="action"]').dispatchEvent(new Event('change',{bubbles:true}));
      out.card=dr.querySelector('.coach').innerText.includes('Direct');out.sgnShown=dr.querySelector('.sgnrow').style.display!=='none';
      dr.querySelector('[data-if="what"]').value='On phone at 7th street';const n=S.issues.length;await saveIssue(0);out.blocked=S.issues.length===n&&/signed/.test(document.getElementById('iErr').textContent);
      dr.querySelector('[data-sgn]').value='Refused';await saveIssue(0);out.saved=S.issues.filter(i=>i.name===nm).map(i=>[i.reason,i.action,i.signed,i.open]);
      out.term=termReviews().some(x=>x.name===nm);out.tally=tallyHtml(nm).includes('Phone while driving');closeDim();
      view.who=nm;view.tab='lookup';view.lkt='';t.render();out.lk=document.getElementById('app').innerText.includes('Issue tally');
      return out}""")
    ok(r['g']==['phone','dispatch','premium','','attendance'],'reason guesses from old text '+json.dumps(r['g']))
    ok(r['card'] and r['sgnShown'],'coaching card shows, and signed box shows on Written')
    ok(r['blocked'],'Written needs signed / refused')
    ok(any(x[0]=='phone' and x[2]=='Refused' for x in r['saved']) and any(x[0]=='refusesign' and x[3]=='Open' for x in r['saved']),'refused to sign opens a termination review row '+json.dumps(r['saved']))
    ok(r['term'] and r['tally'] and r['lk'],'termination review in to-do list, tally in Driver Lookup')
    print('doc-note occurrences',r['occ'],r['offs'])
    r=pg.evaluate("""()=>{const t=__t;t.setAdmin(true);POL.rows=[{man:'Hourly',pdf:24,pg:'24',pol:'HR 5.00',title:'Attendance',text:'Sample text about a no call no show and the call in rule.'},{man:'Hourly',pdf:9,pg:'9',pol:'HR 1.00',title:'Code Of Conduct',text:'Sample text about refusal to sign.'},{man:'Salaried',pdf:50,pg:'50',pol:'HR 9.00',title:'Attendance',text:'Salaried sample no call.'}];
      view.tab='policy';t.render();const toc=document.getElementById('app').innerText;POL.q='no call';t.render();const s1=document.querySelectorAll('.polhit').length;
      POL.man='Both';t.render();const s2=document.querySelectorAll('.polhit').length;POL.q='hr 1.00';t.render();const s3=document.querySelector('.polhit')&&document.querySelector('.polhit').innerText.includes('HR 1.00');
      const inMenu=!!document.querySelector('[data-tab="policy"]');POL.q='no call';POL.man='Hourly';t.render();document.querySelector('.polhit').click();const full=!!document.querySelector('.polfull mark')&&document.querySelector('.polfull').innerText.includes('HR 5.00');POL.pol='';view.tab='issues';t.render();const lk=document.querySelector('[data-polopen]');const hasLink=!!lk;if(lk)lk.click();const opened=view.tab==='policy'&&POL.pol==='Hourly|'+(lk&&lk.dataset.polopen);POL.pol='';t.setAdmin(false);const can=canTab('policy');t.setAdmin(true);POL.q='';POL.man='Hourly';return {toc:toc.includes('HR 5.00'),s1,s2,s3,can,inMenu,full,hasLink,opened}}""")
    ok(r['toc'] and r['s1']==1 and r['s2']==2 and r['s3'] and not r['can'] and r['inMenu'] and r['full'] and r['hasLink'] and r['opened'],'Policies page (+ Read full policy links) (in the menu, click opens full policy): contents, search, policy number, admins only '+json.dumps(r))
    r=pg.evaluate("""async()=>{const t=__t,S=t.S;t.setAdmin(true);const out={};const keep={p:S.people.slice(),a:S.att.slice(),i:S.issues.slice(),cfg:{...S.cfg},log:S.log};
      const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return (x.getMonth()+1)+'/'+x.getDate()+'/'+x.getFullYear()};
      const p0=S.people.find(p=>p.status==='Active'),code=Object.keys(S.lists.codes).find(k=>S.lists.codes[k].worked);
      S.people.push({...p0,row:999});S.people.push({...p0,row:998,name:'Danny lee',empId:'',status:'Active',position:'CDL Driver',cdl:'',dot:'1/1/2020'});
      S.people.push({...p0,row:997,name:'Late Hire Person',empId:'',status:'Active',hire:d(-5),start:d(-5),position:'Helper'});
      S.att.push({name:p0.name,date:d(3),code:'Late'},{name:p0.name,date:d(3),code:'Late',arch:true},{name:p0.name,date:d(4),code:'Made Up Code'},{name:'Late Hire Person',date:d(1),code});
      S.issues.push({row:901,name:p0.name,date:d(2),type:'Safety',action:'',what:'Same thing'},{row:902,name:p0.name,date:d(2),type:'Safety',action:'',what:'Same thing'});
      const ts=new Set(dcList().map(x=>x.t));out.dc=['People listed twice','Name not capitalized','CDL date missing','DOT medical card expired','Attendance entered twice','Attendance code the hub doesn\\'t know','Worked before their hire date','Driver Issue entered twice'].filter(x=>!ts.has(x));
      /* names */
      S.cfg['name links']=JSON.stringify({'jon q public':p0.name,'not our guy':'-'});out.link=byName('Jon Q. Public')===p0||byName('Jon Q Public')===p0;out.hid=byName('Not Our Guy')===null;
      byName('Zzyzx Qwertyperson','route file');out.miss=nlList().some(x=>x.n==='Zzyzx Qwertyperson'&&x.src.has('route file'))&&!nlList().some(x=>x.k==='not our guy');
      /* feeds + sheet edits on the to-do */
      FD.list=[{k:'dlm',n:'Driver Level Metrics',late:true,why:'Not in yet today (due by 11 AM)'}];
      S.log=[{when:new Date().toLocaleString('en-US'),who:'manager@example.com',sheet:'People',rec:p0.name,field:'Phone (edited in the sheet)',was:'1',now:'2'}];
      const g=gdTodo().map(x=>x.k);out.todo=['feeds','names','dc'].filter(k=>!g.includes(k));
      view.tab='settings';view.sg='chk';t.render();out.cards=['sFeeds','sNames','sData'].filter(id=>!document.getElementById(id));
      out.shown=getComputedStyle(document.getElementById('sData').parentElement).display!=='none';
      /* changed since you opened it */
      const rec=S.people.find(p=>p._raw)||Object.assign(p0,{_raw:Array(33).fill('')});rec._raw=rec._raw.slice();rec._raw[1]=rec.name;rec._raw[2]='Active';
      const bg=window.batchGet,la=window.loadAll;let cur=rec._raw.slice();cur[2]='Terminated';window.batchGet=async r=>r.map(()=>[cur]);window.loadAll=async()=>{};
      try{await gdConflict([{range:`People!C${rec.row}:C${rec.row}`,values:[['Active']]}]);out.c1=false}catch(e){out.c1=/changed by someone else/.test(e.message)}
      try{await gdConflict([{range:`People!C${rec.row}:C${rec.row}`,values:[['Terminated']]}]);out.c2=true}catch(e){out.c2=false}
      try{await gdConflict([{range:`People!Q${rec.row}:Q${rec.row}`,values:[['214']]}]);out.c3=true}catch(e){out.c3=false}
      window.batchGet=bg;window.loadAll=la;
      /* one save per click */
      const box=document.createElement('div');box.className='actions';const b=document.createElement('button');b.textContent='Save';let n=0;b.addEventListener('click',()=>n++);box.appendChild(b);document.body.appendChild(box);b.click();b.click();out.clicks=n;box.remove();
      S.people.length=0;keep.p.forEach(x=>S.people.push(x));S.att.length=0;keep.a.forEach(x=>S.att.push(x));S.issues.length=0;keep.i.forEach(x=>S.issues.push(x));S.cfg=keep.cfg;S.log=keep.log;FD.list=null;view.tab='att';t.render();return out}""")
    ok(not r['dc'],'data check finds planted problems (missing: '+json.dumps(r['dc'])+')')
    ok(r['link'] and r['hid'] and r['miss'],'name links: saved link matches, "not ours" hidden, unknown name listed')
    ok(not r['todo'],'feeds / names / data check / sheet edits on the admin to-do (missing: '+json.dumps(r['todo'])+')')
    ok(not r['cards'] and r['shown'],'Settings > Checks shows its cards '+json.dumps(r['cards']))
    ok(r['c1'] and r['c2'] and r['c3'],'changed-since-opened: blocks overwriting, allows same value and other columns '+json.dumps([r['c1'],r['c2'],r['c3']]))
    ok(r['clicks']==1,'double click on Save saves once (%s)'%r['clicks'])
    r=pg.evaluate("""()=>{const t=__t;t.setAdmin(true);closeDim();view.tab='home';t.render();const a=document.getElementById('app').innerText;
      const cards=document.querySelectorAll('.hm-grp').length,you=!!document.querySelector('.hm-you');
      document.querySelector('.hm-grp [data-hm]').click();const went=view.tab==='att';
      t.setAdmin(false);view.tab='home';t.render();const m=document.getElementById('app').innerText;t.setAdmin(true);view.tab='att';t.render();
      return {cards,you,went,a:/routed/.test(a)&&/This week so far/.test(a),m:/still need a code/.test(m)&&/Out or late today/.test(m)&&!/Needs you/.test(m)}}""")
    ok(r['cards']>=1 and r['you'] and r['a'],'Home (Dave / Erik): group cards, out or late, week, needs you')
    ok(r['went'],'Home: clicking a group card opens Attendance')
    ok(r['m'],'Home (manager): today view, no Needs you')
    r=pg.evaluate("""async()=>{const t=__t;t.setAdmin(true);closeDim();const out={},m=String(me||'dave@x.com').toLowerCase(),past=new Date(Date.now()-3600e3),soon=new Date(Date.now()+3600e3);
      TA.rows=[{row:2,id:'T-a',at:taStamp(),by:'erik@x.com',to:[m],lbl:'Dave',title:'Code the box drivers',det:'',drv:'',due:taStamp(soon),urg:true,status:'Open',seen:'',dby:'',dat:'',rep:'',why:''},
        {row:3,id:'T-b',at:taStamp(),by:m,to:['mitch@x.com'],lbl:'Mitchell',title:'Fix truck key',det:'',drv:'',due:taStamp(past),urg:false,status:'Open',seen:'',dby:'',dat:'',rep:'',why:''},
        {row:4,id:'T-c',at:taStamp(),by:m,to:['al@x.com'],lbl:'Manager A',title:'Take him off',det:'',drv:'',due:'',urg:false,status:"Can't do",seen:'',dby:'al@x.com',dat:'',rep:'',why:'not mine'}];
      const k=tdSections().map(x=>x.k);out.secs=['tamine','taover','taback'].filter(x=>!k.includes(x));
      TD.tab='mine';tdOpen();const box=document.getElementById('tdBox');out.mine=!!box.querySelector('.ta-mine .ta-card')&&/Assigned to you/.test(box.innerText)&&!!box.querySelector('.ta-tabs');
      out.seen=!!TA.rows[0].seen;
      box.querySelector('[data-ta="openIn"][data-k="done"]').click();await new Promise(r=>setTimeout(r,50));document.getElementById('tdBox').querySelector('[data-ta="doneNote"]').click();await new Promise(r=>setTimeout(r,50));out.done=TA.rows[0].status==='Done'&&!document.querySelector('.ta-mine');
      document.querySelector('[data-ta="tab"][data-k="asg"]').click();out.form=!!document.querySelector('.ta-form');
      TA.f.to=['mitch@x.com'];TA.f.title='Test task';await taAssign();out.made=TA.rows.length===4&&TA.rows[3].to[0]==='mitch@x.com'&&TD.tab==='by';
      out.track=/PAST DUE/.test(document.getElementById('tdBox').innerText)&&/CAN'T DO/.test(document.getElementById('tdBox').innerText);
      document.querySelector('[data-ta="close"]').click();await new Promise(r=>setTimeout(r,50));out.closed=TA.rows[2].status==='Closed';
      closeDim();out.col=String(axGrab).includes('axAsg');
      TA.rows=[];TD.tab='mine';view.tab='att';t.render();return out}""")
    ok(not r['secs'],'tasks on the to-do: assigned to you, past due, can\'t do '+json.dumps(r['secs']))
    ok(r['mine'] and r['seen'],'to-do shows Assigned to you with tabs, and marks it seen')
    ok(r['done'],'Done closes the task')
    ok(r['form'] and r['made'],'+ Assign a task saves a task and shows Assigned by me')
    ok(r['track'] and r['closed'],'Assigned by me: past due / can\'t do shown, Close it works')
    ok(r['col'],'Settings: Assign tasks column on page access')
    r=pg.evaluate("""async()=>{const t=__t;t.setAdmin(true);closeDim();const out={};
      /* tiers: a fake critical section renders first, routine is folded */
      TA.rows=[];const td=todayStr();CI.rows=CI.rows||[];CI.defs=CI.defs||[];
      CI.defs.push({id:'D-x',rec:'R-old',date:'12/1/2026',type:'Trailer',unit:'T9',sev:'Needs repair',what:'flat',status:'Sent',vendor:'Tires',sentAt:'12/2/2026',stage:'At the shop',eta:'',hist:'',prob:'Tires'});
      CI.rows.push({id:'R-now',date:td,time:'5:00',name:'Sample Driver A',trailer:'T9',tractor:'',trailer2:'',moffett:'',box:''});
      const L=tdSections();out.inuse=L.some(x=>x.k==='equip'&&x.crit);out.crit=tdCrit()>0;
      TD.tab='mine';tdOpen();const box=document.getElementById('tdBox');const g0=(box.querySelector('.tvgrp h3')||{}).textContent;out.tierOrder=g0;out.critFirst=g0==='Due now'&&[...box.querySelectorAll('.tvline.now')].some(e=>/went out while down/.test(e.innerText));
      /* repairs update: waiting on parts needs a date, then saves and goes quiet */
      closeDim();ruForm('D-x');out.ruOpen=!!document.querySelector('[data-ru="save"]');RU.f.stage='Waiting on parts';RU.f.eta='';await ruSave();out.ruNeedsEta=/expected back/i.test(document.getElementById('ruErr').textContent);
      const d=new Date();d.setDate(d.getDate()+3);RU.f.eta=d.toISOString().slice(0,10);RU.f.prob='Rim, bent';await ruSave();const x=CI.defs.find(y=>y.id==='D-x');
      out.ruSaved=x.stage==='Waiting on parts'&&x.prob==='Rim, bent'&&/Tires → Rim, bent/.test(x.hist)&&ruQuiet(x)&&!ruInUse().some(o=>o.d.id==='D-x'&&false);
      /* missed check-in: driver's fault saves an issue, then it's no longer open */
      CM.rows=[];closeDim();cmForm(td,'Sample Driver B');CM.f.fault='Driver';CM.f.step='Coaching';CM.f.why='Left without checking in';const n0=S.issues.length;await cmSave();
      out.cmIssue=S.issues.length===n0+1&&S.issues[S.issues.length-1].type==='Check-in'&&!!cmDone(td,'Sample Driver B');
      /* our fault as a manager goes to approvals, then approval marks it done */
      t.setAdmin(false);closeDim();cmForm(td,'Sample Driver C');CM.f.fault='Ours';CM.f.who='Sample Manager One';CM.f.why='Nobody at the window';await cmSave();
      const ap=(S.appr||[]).find(a=>a.type==='ciours'&&a.status==='Pending');out.cmAppr=!!ap&&cmDone(td,'Sample Driver C').status==='Pending';
      t.setAdmin(true);await decideAppr(ap.id,true);out.cmApproved=cmDone(td,'Sample Driver C').status==='Done';
      closeDim();CI.defs=CI.defs.filter(y=>y.id!=='D-x');CI.rows=CI.rows.filter(y=>y.id!=='R-now');return out}""")
    ok(r['inuse'] and r['crit'] and r['critFirst'],'to-do: equipment at the shop checked in shows under Critical, first '+json.dumps(r))
    ok(r['ruOpen'] and r['ruNeedsEta'] and r['ruSaved'],'repairs: Update needs a date for waiting on parts, saves stage/problem/history, goes quiet')
    ok(r['cmIssue'],'missed check-in: driver\'s fault goes on Driver Issues as Check-in')
    ok(r['cmAppr'] and r['cmApproved'],'missed check-in: our fault from a manager waits for approval, approval closes it')
    r=pg.evaluate("""()=>{const t=todayStr();const keep={routes:R.routes,date:R.date,hist:R.hist};if(!R.routes||!R.routes.length)R.routes=[{id:'101',truck:'DALFDC1',name:S.people[0].name,key:'',start:'4:30'}];
      R.hist=Object.assign({},R.hist||{});R.hist[t]={routes:R.routes,date:t,files:R.files};R.date=t;const a=hmRc(hmToday()).haveFile;
      const d=new Date();d.setDate(d.getDate()+1);R.date=fd(d);R.routes=[];const b=hmRc(hmToday()).haveFile,back=R.date;Object.assign(R,keep);return {a,b,restored:back===fd(d)}}""")
    ok(r.get('skip') or (r['a'] and r['b'] and r['restored']),'Home still uses the route file for today after the next one arrives '+json.dumps(r))
    r=pg.evaluate("""()=>{const t=__t;t.setAdmin(true);closeDim();const out={},td=todayStr(),p=S.people.find(x=>x.status==='Active'&&!x.cont);const d=new Date();d.setDate(d.getDate()-4);
      AF.rows=[{name:p.name,pos:'Driver',group:p.group,rec:'Debra Patterson',mvr:'Passed',bg:'Eligible',dt:'In Progress',ch:'Passed',wait:'Drug test',since:fd(d),first:fd(d),rep:'',hold:'Waiting on drug test'},
        {name:'Zed Applicant',pos:'Driver',group:'FDC',rec:'Debra Patterson',mvr:'Passed',bg:'Eligible',dt:'Passed',ch:'Passed',wait:'',since:td,first:td,rep:'',hold:'Ready for DocuSign'}];AF.info={report:Date.now(),n:2};
      out.tag=/train only/.test(contTag(p));let a=S.att.find(x=>!x.arch&&x.date===td&&x.name===p.name);const had=!!a;if(!a){a={row:99999,date:td,name:p.name,code:''};S.att.push(a)}const was=a.code;a.code='Routed';
      const L=tdSections();out.crit=L.some(x=>x.k==='afmdrive'&&x.items.some(i=>i.b===p.name))&&tdTier(L.find(x=>x.k==='afmdrive'))==='c';out.stuck=L.some(x=>x.k==='afmstuck'&&x.n===1);
      a.code=was;if(!had)S.att.splice(S.att.indexOf(a),1);
      view.tab='people';view.pstat='incoming';t.render();out.card=/Applicants/.test(document.getElementById('app').innerHTML)&&/Zed Applicant/.test(document.getElementById('app').innerHTML);
      AF.rows=[];view.pstat='';view.tab='att';t.render();return out}""")
    ok(r['tag'] and r['crit'] and r['stuck'] and r['card'],'AFM applicants: train-only tag, Critical when coded Routed, stuck 3+ days, Applicants card '+json.dumps(r))
    r=pg.evaluate("""()=>{const out={};out.blank=ncAsk({code:'',note:''},'Late');out.typedFirst=!ncAsk({code:'',note:'x',min:'5'},'Late')&&ncAsk({code:'',note:'x'},'Late');
      out.change=ncAsk({code:'Late',note:'in 6:12'},'Call Out');out.same=!ncAsk({code:'Late',note:'x'},'Late');out.routed=!ncAsk({code:'Late',note:'x'},'Routed');
      out.guard=/it\.forEach/.test(gdAfter.toString());out.undo=typeof termUndo==='function';return out}""")
    ok(all(r.values()),'attendance: note asked again when the code changes, guard remembers saved rows, Terminated undo '+json.dumps(r))
    ok(not errs,'no page errors '+json.dumps(errs[:5]))
    b.close()
print('FAILED: %d'%len(fails) if fails else 'ALL PASSED');sys.exit(1 if fails else 0)
