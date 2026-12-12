# Step-by-step guide

This guide assumes you've **never made a Discord bot** and have never run a program
like this. Follow each step in order and look at the pictures. It takes about **15 minutes**.

**What you need:**

- A computer (Windows, Mac or Linux). A phone won't work for this.
- Your Discord login.
- You must be the **server owner**, or an admin whose highest role is near the top of the role list.
  The owner makes this easiest.

> **Is your server a few years old, with lots of roles?** Take two minutes to read
> [What it changes (and what it doesn't)](WHAT-IT-DOES.md) first.

**What's going to happen, in plain words:**

You'll make a little robot account (a "bot"), give the program the robot's
password (called a "token"), and add the robot to your server. The program then
flips one switch in lots of places at once. Afterwards the robot leaves, and you
throw away its password.

<details>
<summary><b>Words you'll see</b> (click to open)</summary>

- **Bot:** a Discord account run by a program instead of a person. You'll make one just for this.
- **Developer Portal:** Discord's website for making bots. It's free, and you log in with your normal Discord account.
- **Token:** the bot's password. The program needs it to act as the bot.
- **Role:** a group in your server, like "Member" or "Moderator". Permissions are switched on and off per role.
- **Override:** a channel's own permission settings for a role or person, which win over the role's settings.
- **Use External Apps:** the permission this program switches off. It lets people post replies from apps on their own account into your channels.

</details>

---

## Part 1: Make your bot (about 5 minutes)

**1.** Open this website and log in with your Discord account:
**https://discord.com/developers/applications**

**2.** Click the blue **New Application** button in the top-right corner.

![The New Application button in the top-right corner of the Developer Portal](images/portal-1-new-application.png)

**3.** A small box appears.

- Under **Name**, type a name, for example `Lockdown`.
- Leave **Team** set to **Personal**.
- Tick the box that says you agree to the terms.
- Click **Create**.

![The "Create a new app" box: type a name, tick the box, click Create](images/portal-2-create-app.png)

*Discord might ask you to prove you're human. That's normal.*

**4.** Your new app's page opens. On the left side, click **Bot**. Then click the blue
**Reset Token** button.

![The Bot page: click "Bot" on the left, then "Reset Token"](images/portal-3-bot-token.png)

**5.** Discord asks if you're sure. Click **Yes, do it!**
*If you use two-factor login, Discord asks for your code first.*

**6.** A long jumble of letters and numbers appears where the button was. That's the
**token**. Click the **Copy** button next to it.

> **Treat the token like a password.** Anyone who has it can control your bot.
> Don't post it anywhere or send it to anyone. You'll throw it away at the end.
>
> Discord only shows the token **once**. If you lose it, click **Reset Token** again
> to get a new one. That's fine.

**7.** **Leave this browser tab open.** You'll come back to it at the end.

You don't need to change any other settings on this website, such as "Public Bot" or the
"Privileged Gateway Intents" switches. Leave them as they are.

---

## Part 2: Download and open the program (about 2 minutes)

Go to the **[Releases page](https://github.com/TechDaddyKB/external-apps-lockdown/releases/latest)**.
Scroll down to **Assets** and download the right file for your computer.

### Windows

1. Download **`ExternalAppsLockdown-windows.exe`**.
   If your browser asks whether you want to keep it, click **Keep**.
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
In the pictures, **what you type is shown in blue**, and the line to look at is highlighted in yellow.

### Question 1: What do you want to do? Then paste your token

![The start of the program: type 1, then paste the token](images/program-1-start.png)

Type **1** and press **Enter**.

> **Nervous? Type 2 first.** "Check only" goes through all the same steps, but
> changes nothing. At the end it saves a **report** listing every role, category and
> channel where the permission is turned on, and what *would* happen to each. Read it,
> then run the program again and choose **1**.

Next, at **Bot token:**, paste the token you copied in Part 1:

- **Windows:** right-click inside the black window, or press **Ctrl+V**.
- **Mac:** press **Cmd+V**.

**You won't see anything appear when you paste.** That's on purpose, so nobody looking
at your screen can see the token. Just press **Enter**. The program then says how many
characters it got and that it's connected.

*If it says Discord did not accept the token, go back to the Developer Portal,
click **Reset Token** again, copy it, and paste the new one.*

### Question 2: Add the bot to your server

![The program shows a link for adding the bot to your server](images/program-2-add-bot.png)

The program shows a link and usually opens it by itself. If nothing opens, copy the link from the
window into your web browser. (To copy on Windows, select the link with your mouse and press
**Ctrl+C**. On a Mac, select it and press **Cmd+C**.)

> **Got the Discord app on your computer?** The link may open there instead of in
> your browser. The steps are the same. If your browser says **"Discord App Launched"**,
> switch to the Discord app, or click **Continue to Discord** to do it in the browser.

**a.** Under **Add to server**, choose your server. Then click **Continue**.

![Choose your server under "Add to server", then click Continue](images/discord-1-add-to-server.png)

*Your server isn't in the list? Your account needs the "Manage Server" permission in it.
Ask the owner.*

**b.** Discord asks to give the bot **Administrator**. Leave it ticked and click **Authorize**.

![Leave Administrator ticked and click Authorize](images/discord-2-authorize.png)

*The bot needs Administrator to reach every channel, including private ones. It removes itself
when it's finished.*

**c.** Go back to the program and press **Enter**. Your server appears in a list.
Type its number (usually **1**) and press **Enter**.

![Pick your server from the list](images/program-3-pick-server.png)

### Question 3: Pick your moderator role

![Type the number next to your moderator role](images/program-4-moderators.png)

Type the number next to your moderator role and press **Enter**.
For more than one role, put commas between the numbers, like `1,2`.
Type **0** if only you (the owner) should keep it.

### If it asks you to move the bot's role (it almost always does)

![The program asks you to drag the bot's role to the top](images/program-5-move-role.png)

**This happens on almost every server.** Discord puts a new bot's role at the bottom
of the list, and it never lets a bot change roles above its own role, even with
Administrator. To fix it, switch to Discord:

**a.** Click your **server name** at the top left, then **Server Settings**.

![Click the server name, then Server Settings](images/discord-3-server-settings.png)

**b.** Click **Roles** on the left. Your bot's role has the **same name as your bot**, and it's
at the **bottom** of the list. Grab it with your mouse and **drag it all the way to the top**.

![Click Roles, then drag your bot's role from the bottom to the very top](images/discord-4-roles-drag.png)

**c.** If a bar appears at the bottom asking you to save, click **Save Changes**.
Press **Esc** to close the settings.

**d.** Go back to the program and press **Enter**. It checks again.

If you can't move it (for example, you aren't the owner), type **SKIP**. The program
then leaves those roles alone and lists them as **"will NOT be changed"**, so you know
which ones to fix by hand: open each role, find **Use External Apps**, and switch it off.

### Check the list and type YES

The program shows **everything it is about to change**. Nothing has changed yet.

![The list of changes, then type YES](images/program-6-review.png)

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

![The program makes the changes, checks them, and says DONE](images/program-7-making-changes.png)

### Remove the bot, and your report

At **Remove the bot**, press **Enter** (that means yes). The bot leaves your server.

![The bot leaves, and the program saves a report](images/program-8-report.png)

At **Open the report now?**, press **Enter** to open it. It's a normal text file listing:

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

- **Easiest:** click **Bot**, then **Reset Token** (the same button as in step 4 of Part 1).
  The old token stops working. You can use the same bot again later; just get a new token.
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
- *Discord changes its website from time to time, so its pages may look a little different
  from these pictures. The buttons usually keep the same names.*
