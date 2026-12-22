#!/bin/bash
# Deploy: bump the version, build, test, push.  Usage: tools/deploy.sh "what changed"
set -e; cd "$(dirname "$0")/.."
SRC=index.html; [ -f sheet.html ] && SRC=sheet.html
OLD=$(grep -o "2026-[0-9-]*-[0-9]*" $SRC | head -1); N=${OLD##*-}; NEW="${OLD%-*}-$((N+1))"
sed -i "s/$OLD/$NEW/g" $SRC forms.html
python3 tools/make_test.py
timeout 280 python3 tests/smoke.py | tail -1 | grep -q "ALL PASSED" || { echo "SMOKE FAILED"; exit 1; }
timeout 590 python3 tests/crawl.py | tail -2 | grep -q "ERRORS 0" || { echo "CRAWL FAILED"; exit 1; }
timeout 400 python3 tests/realdata.py > /tmp/realdata.txt 2>&1; tail -1 /tmp/realdata.txt | grep -q "ERRORS 0\|SKIPPED" || { echo "REAL-DATA TEST FAILED"; tail -12 /tmp/realdata.txt; exit 1; }
git add -A && git -c user.name=dmathews371 -c user.email=dmathews371@users.noreply.github.com commit -qm "v$((N+1)): $1" && git -c push.negotiate=true push -q origin main && git log --oneline -1
