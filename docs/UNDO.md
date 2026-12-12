# Undoing a lockdown

Changed your mind? Every lockdown saves a **backup file**, and the program can use it
to put every role and channel back **exactly** how it was before.

## Where's my backup file?

The program showed its location after you typed YES. It's in a folder called
**`ExternalAppsLockdown`** in your home folder, next to the reports:

- **Windows:** `C:\Users\YourName\ExternalAppsLockdown`
- **Mac:** `/Users/YourName/ExternalAppsLockdown`. In Finder, press
  **Cmd+Shift+H** to open your home folder.
- **Linux:** `~/ExternalAppsLockdown`

The file name includes your server's name and the date, for example
`backup-My-Server-2026-12-12T19-25-28-665Z.json`.

## How to undo

1. If you reset or deleted your bot's token, get a new one
   ([Part 1 of the guide](GUIDE.md#part-1-make-your-bot-about-3-minutes)).
2. Open the program and type **3** (Undo).
3. **Drag the backup file into the program's window** and press **Enter**.
   (Or type the full path to the file.)
4. Paste your bot token and press **Enter**.
5. The bot probably left your server last time. The program shows a link to add it
   back. Add it the same way as before, then press **Enter**.
6. Type **YES** to put everything back.
7. Press **Enter** to remove the bot again.
8. An **undo report** is saved in the same folder, listing everything that was put back.

## Things to know

- Undo only touches the roles and overrides that the lockdown changed.
- If you changed some of those same settings by hand *after* the lockdown, undo
  puts back the *old* setting from before the lockdown.
- If a role or channel was deleted since then, that one item fails. Everything else
  is still restored.
