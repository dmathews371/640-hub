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
_root=os.path.join(HERE,'..');_ix=open(os.path.join(_root,'index.html')).read()
_v=_re.search(r"const VERSION = 'v([^']+)'",_ix)
_tags=_re.findall(r'<script src="(hub-[a-z]+\.js)\?v=([^"]+)"',_ix)
ok(bool(_v),'index.html has a VERSION')
ok(_v and all(t[1]==_v.group(1) for t in _tags),'every script tag uses VERSION '+(_v.group(1) if _v else '?'))
ok(sorted(t[0] for t in _tags)==sorted(f for f in os.listdir(_root) if _re.fullmatch(r'hub-[a-z]+\.js',f)),'every hub-*.js file is loaded')
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1500,'height':1000});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**/gsi/client',lambda r:r.fulfill(body=''))
    pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
    pg.goto('file:///tmp/prev.html');pg.wait_for_timeout(1000)
    for tab in ['att','people','lookup','issues','points','pay','routes','thd','plan','settings']:
        pg.click(f'[data-tab="{tab}"]');pg.wait_for_timeout(400)
        ok(pg.locator('#app h1').count()>0,f'page {tab} renders')
        pg.screenshot(path=f'/tmp/smoke-{tab}.png')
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
    pg.click('[data-tab="settings"]');pg.wait_for_timeout(300);ok(pg.locator('#sArch').count()==1,'archive card on Settings');ok(pg.locator('#sPages').count()==1,'page access card on Settings')
    ok(not errs,'no page errors '+json.dumps(errs[:5]))
    b.close()
print('FAILED: %d'%len(fails) if fails else 'ALL PASSED');sys.exit(1 if fails else 0)
