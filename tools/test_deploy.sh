#!/bin/bash
# Put the current work on the TEST site only (test.html + test/). The live hub (index.html and the root hub-*.js) is NOT pushed.
# Usage: tools/test_deploy.sh "what changed"     ->  https://dmathews371.github.io/640-hub/test.html
# When Dave says to update the real hub: tools/deploy.sh "summary of the day's changes"
set -e; cd "$(dirname "$0")/.."
python3 tools/make_test.py >/dev/null
N=$(( $(cat test/.n 2>/dev/null || echo 0) + 1 )); mkdir -p test; echo $N > test/.n
V=$(grep -o "hub-start\.js?v=[0-9-]*" sheet.html | head -1 | sed 's/.*v=//')
cp hub-*.js test/
sed -i "s/TEST SITE: saves go/TEST SITE (test $N, $(TZ=America\/Chicago date '+%-m\/%-d %-I:%M %p')): saves go/" test/hub-db.js
# test.html loads its own copies from test/, with a cache tag that changes every test push
sed -E "s#src=\"hub-([a-z]+)\.js\?v=[^\"]*\"#src=\"test/hub-\1.js?v=$V-t$N\"#g" test.html > test/_t && mv test/_t test.html
timeout 280 python3 tests/smoke.py | tail -1 | grep -q "ALL PASSED" || { echo "SMOKE FAILED"; exit 1; }
timeout 590 python3 tests/crawl.py | tail -2 | grep -q "ERRORS 0" || { echo "CRAWL FAILED"; exit 1; }
echo "$(TZ=America/Chicago date '+%m/%d %I:%M %p') test $N: $1" >> test/CHANGES.txt
git add test.html test/ && git -c user.name=dmathews371 -c user.email=dmathews371@users.noreply.github.com commit -qm "test $N: $1" && git -c push.negotiate=true push -q origin main && git log --oneline -1
