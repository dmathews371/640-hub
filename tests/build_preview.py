"""Builds /tmp/prev.html: the hub with every hub-*.js inlined, sign-in turned off (sample data), and test hooks added."""
import re,sys,os
d=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
s=open(os.path.join(d,'sheet.html' if os.path.exists(os.path.join(d,'sheet.html')) else 'index.html')).read()   # after the move, sheet.html is the source
def inline(m):
    js=open(os.path.join(d,m.group(1))).read()
    js=re.sub(r"const CLIENT_ID\s*=\s*'[^']*'","const CLIENT_ID=''",js,count=1)
    if "/* names */\nconst NSUF=" in js:
        js=js.replace("/* names */\nconst NSUF=","""window.__t={get S(){return S},get view(){return view},render,saveAtt,askAppr,decideAppr,attLocked,safeV,renameEverywhere,pagesFor,canTab,
 setAdmin(v){isAdmin=()=>v;canEditPaid=()=>v},T};
window.__plan={PL,planParse,planChecks,planWeeks,planChanges,planEmail,rPlan,planSave};\nwindow.__thd={T,thdEmail,thdEmailHtml,parseCall,parseDfs,parseDlm,parseEod,emlOpen,render,view,thdSave,thdData,repDate};
/* names */\nconst NSUF=""",1)
    return '<script>\n'+js.replace('</script>','<\\/script>')+'\n</script>'
s=re.sub(r'<script src="(hub-[a-z]+\.js)\?v=[^"]*"></script>',inline,s)
open('/tmp/prev.html','w').write(s)
