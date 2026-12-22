# Going back to the Google Sheet (fallback)

The database is the hub's home since the move. The sheet is kept current by the backup every 5 minutes.
If the database ever has a problem:

1. In the Apps Script project "640 Hub loader (Supabase)": run backupNow() once (catches the last changes), then delete the
   backupNow and nightlyBackup triggers (or run backupToCopy()) so nothing writes the sheet while people use it.
2. Remove the "lock" protections on the hub tabs (Data > Protected sheets and ranges, the ones described "Database is the source").
3. In the repo: `cp sheet.html index.html`, delete sheet.html, run tools/deploy.sh "back on the sheet".
4. In Settings on the sheet, clear "Hub moved". Everyone refreshes.
Moving back to the database later: run loadAll() (needs a fresh load token), then the move steps again.

## Unlock the sheet tabs (do this first when falling back)
Move-in day (12/22/2026) locked every hub tab on "640 – Operations" and the staff file to Dave only.
Each lock has the description "Database is the source…". To fall back, open Data › Protect sheets and ranges and set those editors back the way they were. The hub tabs used "page access" editors: everyone with that hub page, plus Dave and Erik.
Then in the Apps Script project run backupToCopy(), so the backup stops writing to the live sheet.
