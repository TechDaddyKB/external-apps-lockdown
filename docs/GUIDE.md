# Step-by-step guide

This guide assumes you have never done anything like this before. Just follow
each step in order. It takes about **10 minutes**.

**What you need:**

- A computer (Windows, Mac or Linux). A phone won't work for this.
- You must be the **server owner**, or an admin whose highest role is near the top of the role list.
  The owner makes this easiest.

> **Is your server a few years old, with lots of roles?** Take two minutes to read
> [What it changes (and what it doesn't)](WHAT-IT-DOES.md) first.

**What's going to happen, in plain words:**

You'll make a little robot account (a "bot"), give the program the robot's
password (called a "token"), and add the robot to your server. The program then
flips one switch in lots of places at once. Afterwards the robot leaves, and you
throw away its password.

---

## Part 1: Make your bot (about 3 minutes)

1. Open this website and log in with your Discord account:
   **https://discord.com/developers/applications**

2. Click the **New Application** button in the top-right corner.

3. Type a name, for example `Lockdown`. Tick the box that says you agree to the
   terms, then click **Create**.
   *(Discord might ask you to prove you're human. That's normal.)*

4. On the left side of the page, click **Bot**.

5. Find the **Reset Token** button and click it. Click **Yes, do it!**
   *(If you use two-factor login, Discord will ask for your code.)*

6. A long jumble of letters and numbers appears. That's the **token**.
   Click **Copy**.

   > **Treat the token like a password.** Anyone who has it can control your bot.
   > Don't post it anywhere or send it to anyone. You'll throw it away at the end.

7. **Leave this browser tab open.** You'll come back to it at the end.

You don't need to change any other settings on this website.

---

## Part 2: Download and open the program (about 2 minutes)

Go to the **[Releases page](https://github.com/TechDaddyKB/external-apps-lockdown/releases/latest)**.
Scroll down to **Assets** and download the right file for your computer.

### Windows

1. Download **`ExternalAppsLockdown-windows.exe`**.
   If your browser asks if you want to keep it, click **Keep**.
2. Open your **Downloads** folder and double-click **ExternalAppsLockdown-windows**.
3. A blue box may say **"Windows protected your PC"**. That happens because the
   program is new and not from a big company. Click **More info**, then **Run anyway**.
4. A black window opens. That's the program. Go to **Part 3**.

### Mac

1. **Check which chip your Mac has:** click the Apple logo in the top-left corner,
   then **About This Mac**.
   - If it says **Chip: Apple M1/M2/M3/M4...**, download **`ExternalAppsLockdown-mac-apple-silicon.zip`**
   - If it says **Processor: Intel...**, download **`ExternalAppsLockdown-mac-intel.zip`**
2. Open your **Downloads** folder and double-click the zip file to unpack it.
3. Double-click the program that appears.
4. Your Mac will say it **"could not verify"** the program. That happens because
   the program isn't registered with Apple. Click **Done** (or **OK**), then:
   - Open **System Settings**, then **Privacy & Security**.
   - Scroll down. You'll see a message about **ExternalAppsLockdown**. Click **Open Anyway**.
   - Type your Mac password if it asks, then click **Open Anyway** again.
5. A Terminal window opens. That's the program. Go to **Part 3**.

### Linux

1. Download **`ExternalAppsLockdown-linux-x64`** (or `-arm64` for ARM computers such as a Raspberry Pi).
2. Open a terminal in your Downloads folder and run:
   ```bash
   chmod +x ExternalAppsLockdown-linux-x64 && ./ExternalAppsLockdown-linux-x64
   ```

---

## Part 3: Follow the program (about 5 minutes)

The program asks you a few questions. Type your answer and press **Enter**.

### Question 1: What do you want to do?

```
What do you want to do?
  1) Lock down my server (turn the permission off)
  2) Check only: show what would change, and save a report (changes nothing)
  3) Undo a previous lockdown using a backup file
Type 1, 2 or 3 and press Enter [1]:
```

Type **1** and press **Enter**.

> **Nervous? Type 2 first.** "Check only" goes through all the same steps, but
> changes nothing. At the end it saves a **report** listing every role, category and
> channel where the permission is turned on, and what *would* happen to each. Read it,
> then run the program again and choose **1**.

### Question 2: Paste your bot token

```
Bot token:
```

Paste the token you copied in Part 1:

- **Windows:** right-click inside the black window, or press **Ctrl+V**.
- **Mac:** press **Cmd+V**.

**You won't see anything appear when you paste.** That's on purpose, so nobody looking
at your screen can see the token. Just press **Enter**.

The program then says how many characters it got and `Connected as bot "Lockdown"`.

*If it says Discord did not accept the token, go back to the Developer Portal,
click **Reset Token** again, copy it, and paste the new one.*

### Question 3: Add the bot to your server

The program shows a link and usually opens it in your web browser by itself.
If it doesn't open, copy the link from the window into your browser.

On the Discord page that opens:

1. Under **Add to Server**, choose your server.
2. Click **Continue**.
3. It asks for **Administrator**. Leave it ticked and click **Authorize**.
   *(The bot needs Administrator to reach private channels. It removes itself when it's finished.)*

Go back to the program and press **Enter**. Your server appears in a list.
Type its number (usually **1**) and press **Enter**.

### Question 4: Pick your moderator role

```
STEP 3: Which role(s) are your moderators? They will KEEP the permission.
  1) Admin
  2) Moderator
  3) VIP
  4) Member
  0) No moderator role (only the owner keeps it)
```

Type the number next to your moderator role and press **Enter**.
For more than one role, put commas between the numbers, like `1,2`.
Type **0** if only you (the owner) should keep it.

### If it asks you to move the bot's role

**This happens on almost every server.** Discord puts a new bot's role near the bottom
of the list, and it never lets a bot change roles above its own role, even with
Administrator. The program lists the roles it can't reach. To fix it:

1. In Discord, open your server, click the server name at the top, and choose **Server Settings**.
2. Click **Roles**.
3. Find the role with the **same name as your bot** (for example `Lockdown`).
   Grab it and **drag it to the very top** of the list.
4. If a bar appears at the bottom asking you to save, click **Save Changes**.
5. Go back to the program and press **Enter**. It checks again.

If you can't move it (for example, you aren't the owner), type **SKIP**. The program
then leaves those roles alone and lists them as **"will NOT be changed"**, so you know
which ones to fix by hand: open each role, find **Use External Apps**, and switch it off.

### Check the list and say YES

The program shows **everything it is about to change**. Nothing has changed yet.

```
Roles losing the permission: 3
  - VIP
  - Member
  - @everyone
Moderator roles getting the permission: 1
  + Moderator
Channel/category overrides to turn off: 2 (in 2 channels/categories)
  - category "Chat": @everyone
  - #memes: Member

Type YES to make these changes (anything else cancels):
```

Read the list. If it looks right, type **YES** and press **Enter**.
Anything else cancels without changing anything (you still get a preview report).

On a big server the list can be long. That's normal: older servers often have the
permission switched on in many channels. Only the Use External Apps setting is changed
in each place. A name like `member 123456789` is an override for one person; the
number is their Discord user ID.

> **You may see a WARNING about "Administrator".** People with a role that has
> Administrator can do *everything* in your server, and Discord doesn't let any
> setting stop them. Only give Administrator to people you completely trust.

The program saves a **backup**, makes the changes, then checks them:

```
  DONE! 6 change(s) made and checked.
  Only the owner and your moderators can use external apps now.
```

### Remove the bot

```
Remove the bot from "My Server" now? (Y/n):
```

Press **Enter** (that means yes). The bot leaves your server.

### Your report

```
A report of everything was saved here:
  C:\Users\You\ExternalAppsLockdown\report-lockdown-My-Server-2026-12-12T19-50-00-000Z.txt
Open the report now? (Y/n):
```

Press **Enter** to open it. It's a normal text file listing:

- every **role** that had the permission turned on, and what happened to it,
- every **category and channel** where an override turned it on, for which role or
  person, and what happened to it,
- anything that was **kept** (your moderators, the server owner) or **couldn't be changed**, and why,
- roles with **Administrator**.

[See an example report](../examples/example-report.txt). Keep it so you know what was
changed. You could also post it in your staff channel.

Press **Enter** once more to close the window.

---

## Part 4: Throw away the token (1 minute)

Go back to the Developer Portal tab from Part 1 and do **one** of these:

- **Easiest:** click **Bot**, then **Reset Token**. The old token stops working.
  You can use the same bot again later with a new token.
- **Or:** click **General Information**, scroll to the bottom, and click **Delete App**.

**You're done!** Your server is protected.

---

## Good to know

- **New roles:** when you make a new role later, Discord may turn "Use External Apps"
  on for it by default. Untick it in the role's settings, or just run this program again.
  It only changes what needs changing, and tells you when nothing does.
- **Keep the report and backup files.** They're in a folder called `ExternalAppsLockdown` in your
  home folder (the program shows exactly where). The report tells you what changed. The
  backup is what lets you [undo the lockdown](UNDO.md).
- **Something went wrong?** See [Troubleshooting](TROUBLESHOOTING.md).
