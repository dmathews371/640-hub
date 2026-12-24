# Waiting to go to the live hub

Changes tried on the test site that still need doing on live when Dave says "update the real hub".
Code goes with tools/deploy.sh. Database changes, Apps Script edits and Power Automate edits are listed here,
because they are not in the code and have to be done on live by hand, in this order.

1. Staff record (#1): database change on live (new Staff fields, hub_staff_dir, sign-in sync), fill the Staff records,
   fill the 45 older Driver Issues with no manager. The exact steps are kept off GitHub (they include names and emails).

## 2. Access rights by page (test 4, 12/23)
- Order on live: 01 Staff record first, then 02 access rights, 04 drop test readers. (03 table grants: DONE on live 12/23 4:04 PM.) (SQL kept locally, not in the repo).
- Before 02: every sign-in on app_users must have a Staff record, or it will see nothing. Compare the two lists and show Dave any difference.
- After 03: check the next backup run and inbox run still report OK (they use their own functions, so they should).
- Spot check on live as Dave, one manager and one clerk.

## 3. Small data fixes (12/23)
- Check-in misses saved "Last, First" before the 12/23 fix: change those driver names to "First Last" (2 records, both Done). Rule-based: only rows whose name has a comma and isn't on People.

## 4. Person IDs on every record (test 13, 12/23)
- Apply 06 person IDs on live (SQL kept locally): ID columns, one link trigger per table, rename follows the ID (People and Staff), Checks list of unlinked records.
- Backfill IDs with History logging off (app.loading), then check: attendance / issues / check-ins / misses / defects / trailers / route changes / tasks / nightly check all linked except names not on People; show Dave the unlinked list.
- Test a rename on live inside a transaction that is rolled back, before the code goes out.

## 5. Backup carries the new data (12/23)
- Backup script (Apps Script, already live): Staff tab gets the access columns (sign-ins, pages, view only, approver/access until, own only, outside, work went to); Tasks tab gets "repeats"; new THD store / THD heads tabs.
- Apply 09 backup_thd on live (SQL kept locally; tested on test) so the backup can read the THD call tables. Until then the backup skips them on its own.
- After step 01 on live, run backupAll once and check the Staff tab fills.

## 6. Scheduled People changes and travel drivers (test 17, 12/23)
- Database job every 5 minutes makes scheduled People changes on their date (the hub no longer does it on load). Turn the job on live BEFORE the code goes live.
- Travel drivers: Position Travel Driver with home market, covering, helping from/to; status follows the dates (Active while helping, Not in Dallas before/after). Add "Not in Dallas" to the Status list on live, and the four new People headers to the backup sheet.

7. Settings tidy (test 20, 12/24): new Lists and Rules tabs; Email groups & vendors; Approvals & records and Integrity folded into Checks;
   Run now / Check hiring emails on their feed rows; pay overrides show only people with an override plus an Add picker;
   resource folder card on Checks; to-do Settings links open the right tab. No database change needed.
