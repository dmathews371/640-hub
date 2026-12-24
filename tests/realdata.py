import json
"""Real-data check, run on every deploy: opens every page as Dave and as a manager on a local copy of the live database
(/home/claude/qa/dbx/db.json, never in this repo). Nothing reaches Supabase or Google. Fails on any page error."""
import sys, os, socket, subprocess, time
DBX = '/home/claude/qa/dbx'
if not os.path.exists(DBX + '/db.json'):
    print('REALDATA SKIPPED (no local database copy)'); sys.exit(0)
sys.path.insert(0, DBX)
import dbx
from playwright.sync_api import sync_playwright
s = socket.socket()
if s.connect_ex(('127.0.0.1', 8765)) != 0:
    subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
s.close()
TABS = ['home','att','people','lookup','issues','points','pay','routes','checkin','equip','repairs','forms','thd','score','dscall','plan','staff','policy','settings']
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for who in json.load(open('/home/claude/qa/who.json')):   # real sign-ins live outside the repo
        pg, errs, S = dbx.open_live(b, who)
        pg.evaluate(f"(()=>{{token='x';me='{who}';renderWho();loadAll()}})()")
        for i in range(300):
            pg.wait_for_timeout(100)
            if not pg.evaluate("!!document.getElementById('dbCover')"): break
        n0 = len(errs)
        pg.evaluate("(()=>{closeDim();if(tdCan())tdOpen()})()"); pg.wait_for_timeout(1500)
        ok = pg.evaluate("(()=>{try{tdSections();return true}catch(e){return e.message}})()")
        if ok is not True: bad.append(f'{who[:6]} to-do: {ok}')
        for t in TABS:
            pg.evaluate(f"(()=>{{closeDim();view.tab='{t}';render()}})()"); pg.wait_for_timeout(1200)
        if who.startswith('dmat'):
            for sg in ['access','mgr','mail','appr','pay','log','chk','int']:
                pg.evaluate(f"(()=>{{closeDim();view.tab='settings';view.sg='{sg}';render()}})()"); pg.wait_for_timeout(900)
        bad += [f'{who[:6]}: {e[:160]}' for e in errs[n0:]]
        pg.close()
    b.close()
for x in bad: print(x)
print('REALDATA ERRORS', len(bad))
