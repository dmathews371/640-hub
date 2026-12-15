# 640-hub

640 Operations hub for Estes 640 Dallas. Live at https://dmathews371.github.io/640-hub/

All data lives in the "640 – Operations" Google Sheet. Nothing is stored in this repo.

## Files
- index.html: the page layout and styles; loads the hub-*.js files
- hub-core.js: sign-in, sheet reads/writes, shared helpers
- hub-pages.js: Attendance, People, Lookup, Issues, Points pages
- hub-reports.js: Weekly Pay and exports
- hub-saving.js: saving edits back to the sheet
- hub-settings.js: Settings, page access, tab locks, approvals, archive
- hub-thd.js: THD Call page
- hub-routes.js: Routes page
- hub-events.js / hub-start.js: clicks and startup

## Test before deploying
    pip install playwright && playwright install chromium
    python3 test_smoke.py

Opens every page with sample data (never touches the real sheet) and checks the main flows. Must end with ALL PASSED.
