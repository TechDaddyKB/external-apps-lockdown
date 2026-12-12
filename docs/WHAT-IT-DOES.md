# What this program changes (and what it doesn't)

Read this before you run the program, especially if your server is a few years
old and its roles have built up over time. Nothing here should surprise you later.

## The one-sentence version

It switches **one** permission, **Use External Apps**, to "off" (or to "not set") for
everyone except the server owner and the moderator roles you pick. Every other
permission on every role and channel stays exactly as it was.

---

## What it changes

### 1. Roles (Server Settings > Roles)

| Role | What happens |
|---|---|
| `@everyone` | Use External Apps is turned **off** |
| Every normal role (Member, VIP, Level 10...) | Turned **off**, if it was on |
| **Server Booster** role | Turned **off**, if it was on. Boosters are real members. |
| Twitch / YouTube subscriber roles | Turned **off**, if it was on. Subscribers are real members too. |
| The **moderator role(s)** you pick | Turned **on**, if it was off. Moderators keep the ability. |
| Roles that belong to **other bots** (MEE6, Carl-bot...) | **Not touched.** Bots don't use this permission. |

### 2. Channel and category overrides

Every channel and category has its own permission settings (in **Edit Channel >
Permissions**). Those "overrides" can switch Use External Apps back on for a role or a person
in that channel, even after you've switched it off on the role.

| Override | What happens |
|---|---|
| A role or member override that **allows** Use External Apps (green tick) | Changed to **not set** ("/"), so it follows the role again |
| An override that ends up with nothing set at all | **Removed**, so your channel lists don't fill up with empty entries |
| An override that **denies** it (red X) | **Kept.** That's already locked down. |
| Overrides for your **moderator role(s)** | **Kept** exactly as they are |
| An override for the **server owner** | **Kept** |
| Overrides for people who have **left the server** | Cleaned up like any other |

It goes through **every** category and channel: text, voice, forum, stage,
announcement and media channels, including private ones. Threads follow their
parent channel, so they're covered too.

---

## What it does NOT change

- **Any other permission.** Send Messages, Manage Roles, View Channel and the rest stay exactly as they were.
  This was tested on randomly generated messy servers and on a real Discord server.
- **Role order, names, colors, or who has which role.**
- **Channels and categories themselves.** Nothing is created, renamed, moved or deleted.
- **"Category sync" for channels.** If a channel matched its category before, it still matches afterwards.
- **Members.** Nobody is kicked, banned, timed out or given a role.

---

## Things it CAN'T fix (and tells you about)

### Roles above the bot's role

Discord **never** lets a bot change a role that sits higher in the role list than
the bot's own role, **not even with Administrator**. A newly added bot always
starts near the bottom, so on most servers the program will ask you to drag its
role to the top first. If you'd rather not, type `SKIP` and it will:

- leave those roles as they are, and
- list them clearly, both before you confirm and in the final summary.

Roles at the **same position** as the bot's role (common on older servers) are
handled the way Discord handles them: the older role counts as higher.

### Roles with "Administrator"

Administrator means "can do everything". Discord ignores every other permission for
these roles, so **no tool can stop them** from using external apps. The program
lists these roles with a warning. Give Administrator only to people you completely trust.

### Things that change after you run it

The program changes things once and leaves. If someone later:

- makes a new role (Discord may switch Use External Apps on for it), or
- adds a channel override that allows it,

then it's allowed again in those places. Running the program again is safe: it only
fixes what needs fixing, and says "Nothing needs changing" when everything is fine.

---

## Your safety nets

1. **Preview:** the full list of changes is shown first. Nothing happens until you type `YES`.
   Choose **Check only** in the menu to get the full report without changing anything.
2. **Backup:** before changing anything, it saves a backup file listing every change.
3. **Check:** afterwards, it re-reads your whole server to confirm every change worked.
4. **Undo:** the backup puts every role and override back exactly as it was. See [UNDO.md](UNDO.md).
5. **Report:** every run (check only, lockdown, undo, even "nothing to do") saves a plain-text report
   in the `ExternalAppsLockdown` folder in your home folder. It lists every role, category and channel where the
   permission was on **before the run**, and what happened to each one, with the reason if it was kept
   or skipped. [Example report](../examples/example-report.txt).
6. **Audit log:** each change appears in **Server Settings > Audit Log** with the reason
   "External Apps Lockdown". (Discord sometimes combines several near-identical entries
   made close together into one, so the count may be slightly lower than the number of changes.)

## Example

Before:

- `@everyone`: Use External Apps **on** (Discord's default)
- `Members` role: **on**
- `Moderators` role: **off**
- `#memes` channel: override for `Members` allows it, and also allows Attach Files
- `#staff` channel: override for `Moderators` allows it

After (with `Moderators` picked as the moderator role):

- `@everyone`: **off**
- `Members`: **off**
- `Moderators`: **on**
- `#memes`: the `Members` override no longer allows External Apps, but **still allows Attach Files**
- `#staff`: unchanged
