"""Builds the hub pages that use the database layer (hub-db.js). Run before every deploy.

Before move-in: index.html is the sheet hub (the source); this builds test.html (database, read-only for sheet tabs).
After move-in:  sheet.html is the source (the old sheet hub, kept for fallback); this builds
                index.html = the live database hub, and test.html = the test copy.
Fallback to the sheet: copy sheet.html over index.html and deploy (see tools/fallback.md)."""
import re, pathlib, hashlib
root = pathlib.Path(__file__).resolve().parent.parent
live = (root / 'sheet.html').exists()
src = (root / ('sheet.html' if live else 'index.html')).read_text()
v = re.search(r'hub-start\.js\?v=([\w-]+)', src).group(1)
h = hashlib.sha1((root / 'hub-db.js').read_bytes()).hexdigest()[:8]   # new tag whenever hub-db.js changes, so browsers never keep an old copy
add = ('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>\n'
       f'<script src="hub-db.js?v={v}-{h}"></script>\n')
db = src.replace(f'<script src="hub-start.js?v={v}"></script>', add + f'<script src="hub-start.js?v={v}"></script>', 1)
assert db != src, 'could not find hub-start.js to add the database layer'
test = re.sub(r'<title>(.*?)</title>', r'<title>TEST \1</title>', db, count=1)
if '<meta name="robots"' not in test:
    test = test.replace('<head>', '<head>\n<meta name="robots" content="noindex">', 1)
(root / 'test.html').write_text(test)
if live:
    (root / 'index.html').write_text(db)
    print('index.html (live, database) and test.html built, version', v)
else:
    print('test.html built, version', v)
