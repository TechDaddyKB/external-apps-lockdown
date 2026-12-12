# Troubleshooting and FAQ

## Problems opening the program

**Windows says "Windows protected your PC".**
Click **More info**, then **Run anyway**. Windows shows this for new programs that
aren't from a big company.

**My antivirus deleted or blocked the program.**
Some antivirus programs distrust any new program. Download it again from the
official [Releases page](https://github.com/TechDaddyKB/external-apps-lockdown/releases/latest)
and allow it in your antivirus. If you'd rather not, you can
[run it from source](../README.md#technical-details) instead.

**Mac says it "could not verify" the program, or that it's "damaged".**
Open **System Settings > Privacy & Security**, scroll down, and click **Open Anyway**.
If there's no button, open the **Terminal** app and run this (change the path
if your file is somewhere else), then double-click the program again:
```bash
xattr -d com.apple.quarantine ~/Downloads/ExternalAppsLockdown-mac-*
```

**On Mac, double-clicking opens a text editor or does nothing.**
You downloaded the wrong file, or it wasn't unzipped. Download the `.zip`
for your Mac's chip and double-click the zip first.

**The window closes straight away.**
Open a terminal (Windows: **PowerShell**, Mac: **Terminal**). Drag the program
into it and press **Enter**. The error message will stay on screen.

## Problems while it runs

**"Discord did not accept that token."**
The token was copied only partly, or it was reset. In the Developer Portal, go to
**Bot**, click **Reset Token**, then **Copy**, and paste it again.

**Nothing appears when I paste the token.**
That's normal. It's hidden on purpose. Press **Enter** and the program tells you how
many characters it got. A bot token is usually 70 characters or more.

**My server isn't in the list.**
Open the link the program shows, choose your server and click **Authorize**. Then press
Enter in the program to refresh. If your server isn't in the dropdown on Discord's page,
your account doesn't have **Manage Server** permission there. Ask the owner.

**It says the bot's role is below some roles.**
Discord never lets a bot change roles above its own role, not even with
Administrator. Open **Server Settings > Roles**, drag the bot's role to the very top,
click **Save Changes** if asked, and press Enter. Only someone above those roles,
usually the owner, can move it that high. You can also type `SKIP` to leave those roles alone.

**The summary says some roles "will NOT be changed".**
They sit above the bot's role in **Server Settings > Roles**. Drag the bot's role to the top
and run the program again, or switch **Use External Apps** off on those roles by hand.

**I see `member 123456789` in the list.**
That's a channel override for one person, shown by their user ID. It may be someone who has
left the server. Their override is turned off like any other (unless they're the owner).

**Some changes say "FAIL".**
Read the reason next to each one. Usually the bot's role isn't at the top. Fix that and
run the program again. It only redoes what still needs doing.

**"Could not reach Discord."**
Check your internet connection. Some work or school networks block Discord.

## Questions

**Where's my report? Where's my backup?**
Both are in a folder called **`ExternalAppsLockdown`** in your home folder (Windows:
`C:\Users\YourName\ExternalAppsLockdown`, Mac: press **Cmd+Shift+H** in Finder). The
program also shows the exact path. Reports end in `.txt`, backups in `.json`.

**Can I see what it would change without changing anything?**
Yes. Choose **2) Check only** in the menu. You'll get the same list and a saved report, and
nothing on your server changes.

**Does it change anything else?**
No. It only touches the "Use External Apps" permission. Every other permission stays exactly as it was.
The full list of what it changes is in [What it changes](WHAT-IT-DOES.md).

**Does it change the Server Booster role?**
Yes, if that role had the permission switched on. Boosters are real members, so they're
treated like everyone else. Only roles that belong to other bots are skipped.

**Why does the bot need Administrator?**
So it can see and edit every channel, including private ones that normal permissions would hide
from it. It leaves your server as soon as it's finished, and you reset the token afterwards.

**Why can people with the Administrator permission still use external apps?**
Administrator overrides every permission in Discord, so no setting can limit it. The program warns
you about these roles. Only give Administrator to people you completely trust.

**Do moderators keep it?**
Yes. The moderator roles you pick keep it (they get it if they didn't already have it), and so do
their channel overrides. The server owner always has every permission.

**Will it stay turned off?**
Yes, unless someone turns it back on. New roles may come with it turned on, so run the program again
after adding roles. Running it again is safe.

**Is my token saved anywhere?**
No. It's only kept in memory while the program runs and only sent to Discord. The backup file doesn't
contain it.

**What does "Use External Apps" even do?**
It lets members use apps from their own Discord account (not apps added to your server) and have the
replies posted publicly in your channels. With it off, those replies are only shown to the person who
used the app.
