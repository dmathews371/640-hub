# Going back to the Google Sheet (fallback)

The database is the hub's home since the move. The sheet is kept current by the backup every 5 minutes.
If the database ever has a problem:

1. In the Apps Script project "640 Hub loader (Supabase)": run backupNow() once (catches the last changes), then delete the
   backupNow and nightlyBackup triggers (or run backupToCopy()) so nothing writes the sheet while people use it.
2. Remove the "lock" protections on the hub tabs (Data > Protected sheets and ranges, the ones described "Database is the source").
3. In the repo: `cp sheet.html index.html`, delete sheet.html, run tools/deploy.sh "back on the sheet".
4. In Settings on the sheet, clear "Hub moved". Everyone refreshes.
Moving back to the database later: run loadAll() (needs a fresh load token), then the move steps again.
