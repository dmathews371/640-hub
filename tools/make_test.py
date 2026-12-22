"""Builds test.html from index.html: same hub, plus the database layer (hub-db.js). Run before every deploy."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / 'index.html').read_text()
v = re.search(r'hub-start\.js\?v=([\w-]+)', s).group(1)
import hashlib
h = hashlib.sha1((root / 'hub-db.js').read_bytes()).hexdigest()[:8]   # new tag whenever hub-db.js changes, so browsers never keep an old copy
add = ('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>\n'
       f'<script src="hub-db.js?v={v}-{h}"></script>\n')
s = s.replace(f'<script src="hub-start.js?v={v}"></script>', add + f'<script src="hub-start.js?v={v}"></script>', 1)
s = re.sub(r'<title>(.*?)</title>', r'<title>TEST \1</title>', s, count=1)
s = s.replace('<meta name="robots"', '<meta name="robots"', 1)
if '<meta name="robots"' not in s:
    s = s.replace('<head>', '<head>\n<meta name="robots" content="noindex">', 1)
(root / 'test.html').write_text(s)
print('test.html built, version', v)
