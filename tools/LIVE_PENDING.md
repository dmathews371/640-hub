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

8. Fuel cards (test 21, 12/24): hub-fuel.js reads the Comdata fuel report (file on Settings › Checks, or the hub inbox once an
   Outlook flow forwards "Fuel Report" emails with the 640 THD prefix). Needs the database step (fuel_tx, fuel_review) first, on test then live.
   Fills blank last 4 on People; mismatches, flagged purchases and cards to deactivate go on Dave's and Erik's to-do.

9. Person file + onboarding (test 23, 12/24): personForm is now a full page (sections + Needs attention). Onboarding checklist
   (hub-onb.js) saved in People column AM "x:Onboarding" (JSON). Live: add backup People header AM "Onboarding" before deploy.
   To-do "Hire paperwork not done (past day 2)" and the Training warning start with hires from 12/24/2026 (ONB_FROM).
10. Onboarding backfill (12/24): after the code is live, run /home/claude/qa/pending/12_onboarding_backfill.sql on live
    (47 hires since 7/15; steps from the email logs, and hire paperwork done for anyone who worked before 12/20). Key is extra 'Onboarding'.
11. Carry test work to live (12/24): at go-live, re-export from TEST and run on LIVE, instead of 12_onboarding_backfill.sql alone:
    - people extra 'Onboarding' for every person that has it on test, written on live only where live's is blank, matched by name.
    - fuel_review decisions (15 as of 6:55 AM), matched by row key, insert-if-missing.
    Nothing else from test goes to live. Live data (statuses, terminations, attendance) is never overwritten.
12. FMLA / T-191 leave (test 25-27) - GOING LIVE TONIGHT (Dave, 12/24 11:12): backup People header AN "Leave" on live before deploy. No DB migration (stored in people.extra 'Leave').
    Rows already coded FMLA keep working (stored code stays FMLA, shown as "FMLA / T-191").

## DONE on live 12/24 (v337, ~12:30 PM)
- Items 6-12 are live: database change go_live_1224_sched_travel_fuel (5-minute job on and running), "Not in Dallas" on Lists,
  backup People headers AI-AN, hub v337, test carry-over (47 onboarding records, 1 leave record, 15 fuel decisions).
## Still open (12/24 after v339)
- Nothing waiting on test. Fuel backup, fuel report flow (first run Monday) and the test refresh are done.
- Not approved yet: claims reminder to-do (THDClaims emails), fair "Sitting too long".
- On hold: corporate file fixes, "Only ones left" note, leave for office staff. Shelf: DVIR vs check-in vs Fleetio.
- Not built: recurring tasks, required notes on terminations/excused/no-action, Monday scorecard roll-up.
13. DONE on live 12/24 1:20 PM (backup ran: fuel_tx 287, fuel_review 16). Fuel in the backup: database change backup_fuel_tables (hub_export + hub_export_stamps read fuel_tx, fuel_review, keyed by k),
    then Dave pastes the 4-line edit into the "640 Hub loader (Supabase)" script (fuel tabs go to the private Staff backup sheet).
    Order on live: database change first, then the script edit (the script skips fuel until the database lists it).
## Test refresh method (12/24)
- Live has read-only hub_test_rows / hub_test_count (anon, need a key in private.test_tokens). Test has private.copy_live_table(key, table, page).
- To refresh: add a key on live, clear the people/staff child tables on test, copy parents first, big tables with small pages
  (inbox_mail page 2, thd_store page 10), reset id sequences, then REVOKE the key on live.

## 1/1/2027 (after the outside review)
- DONE on live DB: hub_export_more (backup copies claims, follow_review, app_users; backup script updated, backupAll ran OK).
- DONE on live DB: claims_owner_only (claims: admins all, managers only claims they own; claim_mail admins only).
- On test, goes live with the next deploy: relay turn-2 trailer at check-in, Home cards stack on phones, claims email sync admins only.
- Test only, apply on live with the next deploy: claims_take_function, premium_state_function (see /home/claude/640-hub-review-fixes.md).
- Known debt (third review): claim owners can write any field of their own claim (log included) through the database; close it by moving claim saves into database functions.

## DONE on live 1/1/2027 ~2:05 AM: v373
- Live DB: claims_take_function, premium_state_function (4-arg hub_premium), premium_assign_one_step.
- Site v373: new Home, work panel (Home + to-do), to-do fixes, relay turn-2 trailer, claims take + email recovery, premium earlies in the database, equipment choices/repeat marks.
- Still to do: two-computer premium test (Dave + Erik). Known debt: claim owners can write their own claim's fields; claims email reprocess if final note fails; backup load into a scratch database.
