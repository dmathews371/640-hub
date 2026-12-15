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

## Tests
    pip install playwright && playwright install chromium
    python3 tests/smoke.py

Opens every page with sample data (never touches the real sheet) and checks the main flows, plus that every script tag carries the current VERSION. Must end with ALL PASSED.

GitHub runs the same test on every push (Actions tab → "Test hub"). A red X means the last change broke something.

## Making a change
1. Edit the hub-*.js file for that page.
2. Bump VERSION in index.html and the ?v= on every script tag (same value).
3. Run the test. Push only on ALL PASSED.
