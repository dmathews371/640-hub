"""Clicks through every menu page like a person would (admin and manager, desktop and phone), clicks every safe button on each page, and fails on page errors, "undefined"/"NaN" on screen, or a page that scrolls sideways on a phone. Preview data only. Run after tests/smoke.py."""
import json,sys,re
from playwright.sync_api import sync_playwright
SKIP=re.compile(r'reload|sign out|log out|print|download|export|copy|delete|remove|run now|send|open in|email|mailto',re.I)
out={'errs':[],'pages':{},'bad':[]}
with sync_playwright() as p:
    b=p.chromium.launch()
    for role in ['admin','manager']:
      for vp in [(1400,950),(390,844)]:
        pg=b.new_page(viewport={'width':vp[0],'height':vp[1]});cur={'where':''}
        pg.on('pageerror',lambda e,c=cur:out['errs'].append(f"{role} {vp[0]} {c['where']}: {e}"))
        pg.on('console',lambda m,c=cur:out['errs'].append(f"{role} {vp[0]} {c['where']} console: {m.text}") if m.type=='error' and 'favicon' not in m.text and 'ERR_' not in m.text and 'CORS' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.route('**/gsi/client',lambda r:r.fulfill(body=''));pg.route('**/fonts.googleapis.com/**',lambda r:r.abort())
        pg.goto('file:///tmp/prev.html');pg.wait_for_timeout(1200)
        if role=='manager':pg.evaluate("__t.setAdmin(false);__t.render()")
        tabs=pg.evaluate("[...new Set([...document.querySelectorAll('[data-tab]')].map(b=>b.dataset.tab))]")
        
        seen=set();q=list(tabs)
        while q:
            t=q.pop(0)
            if t in seen: continue
            seen.add(t);cur['where']=t
            pg.evaluate("(typeof tdwClose==='function'&&tdwClose()),closeDim&&closeDim()")
            # click the menu like a person (open nav on phone first if needed)
            loc=pg.locator(f'[data-tab="{t}"]').first
            if not loc.is_visible():
                pg.evaluate(f"(()=>{{const e=document.querySelector('[data-tab=\"{t}\"]');if(e)e.click();else{{view.tab='{t}';__t.render()}}}})()")
            else: loc.click()
            pg.wait_for_timeout(250)
            q+= [x for x in pg.evaluate("[...new Set([...document.querySelectorAll('[data-tab]')].map(b=>b.dataset.tab))]") if x not in seen]
            txt=pg.evaluate("document.getElementById('app').innerText")
            if len(txt.strip())<30: out['bad'].append(f"{role} {vp[0]} {t}: page nearly empty")
            for w in ['undefined','NaN','[object Object]','null null','Invalid Date']:
                if w in txt: 
                    i=txt.find(w);out['bad'].append(f"{role} {vp[0]} {t}: shows '{w}' near: {txt[max(0,i-60):i+40]!r}")
            if vp[0]<500:
                wide=pg.evaluate("document.documentElement.scrollWidth-window.innerWidth")
                if wide>20: out['bad'].append(f"{role} {vp[0]} {t}: page scrolls sideways by {wide}px")
            # click every safe button on the page once
            n=pg.evaluate("document.querySelectorAll('#app button, #app [data-act], #app .chip').length")
            for i in range(min(n,120)):
                try:
                    info=pg.evaluate(f"(()=>{{const els=[...document.querySelectorAll('#app button, #app [data-act], #app .chip')];const e=els[{i}];if(!e||!e.offsetParent)return null;return e.innerText.trim().slice(0,40)+'|'+(e.dataset.act||'')}})()")
                    if not info or SKIP.search(info): continue
                    cur['where']=f"{t} > {info}"
                    pg.evaluate(f"(()=>{{const els=[...document.querySelectorAll('#app button, #app [data-act], #app .chip')];const e=els[{i}];window.confirm=()=>false;window.alert=()=>{{}};window.prompt=()=>null;window.open=()=>null;e&&e.click()}})()")
                    pg.wait_for_timeout(60)
                    pg.evaluate("document.querySelector('.drawer,.modal')&&closeDim()")
                    if pg.evaluate("view.tab")!=t: pg.evaluate(f"view.tab='{t}';__t.render()")
                except Exception as ex: out['bad'].append(f"{role} {vp[0]} {t}: crawl error {ex}")
            cur['where']=t
        out['pages'][f'{role} {vp[0]}']=sorted(seen)
        pg.close()
    b.close()
print(json.dumps({'pages':out['pages']},indent=0)[:1500])
print('ERRORS',len(out['errs']));[print(' ',e[:300]) for e in dict.fromkeys(out['errs'])]
print('ISSUES',len(out['bad']));[print(' ',e[:300]) for e in dict.fromkeys(out['bad'])]
sys.exit(1 if out['errs'] or out['bad'] else 0)
