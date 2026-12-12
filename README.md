<p align="center"><a href="https://techdaddykb.github.io/external-apps-lockdown/"><img src="brand/social-preview.png" alt="External Apps Lockdown: stop external app image raids on your Discord server" width="820"></a></p>

# External Apps Lockdown

[![Tests and build](https://github.com/TechDaddyKB/external-apps-lockdown/actions/workflows/build.yml/badge.svg)](https://github.com/TechDaddyKB/external-apps-lockdown/actions/workflows/build.yml)

**Protect your Discord server from image raids done through "external apps".**

Discord has a permission called **Use External Apps**. When it is on, anyone can use
apps they installed on *their own account* to post messages and images into your
channels, even though those apps were never added to your server. Raiders have
used this for years to flood servers with shocking or illegal images.

This program turns that permission **off for everyone**, except:

- the **server owner**, and
- the **moderator role(s)** you choose.

It fixes it everywhere: on every role **and** in every channel and category
override. Then the bot removes itself from your server.

**Running it on an established server?** Read **[What it changes (and what it
doesn't)](docs/WHAT-IT-DOES.md)** first. It's written in plain language and lists every
case, including booster roles, roles the bot can't reach, and Administrator roles.

> **Never made a Discord bot before?** Go to the website:
> **[https://techdaddykb.github.io/external-apps-lockdown/](https://techdaddykb.github.io/external-apps-lockdown/)**. It has the download buttons and a
> step-by-step guide with a picture for every click. It takes about 15 minutes.
> (The same guide is also [here on GitHub](docs/GUIDE.md).)

## Download

Go to the **[Releases page](https://github.com/TechDaddyKB/external-apps-lockdown/releases/latest)** and download the file for your computer:

| Your computer | File to download |
|---|---|
| Windows | `ExternalAppsLockdown-windows.exe` |
| Mac with Apple chip (M1, M2, M3, M4...) | `ExternalAppsLockdown-mac-apple-silicon.zip` |
| Mac with Intel chip | `ExternalAppsLockdown-mac-intel.zip` |
| Linux | `ExternalAppsLockdown-linux-x64` (or `-arm64`) |

You don't need to install anything else.

## The short version

1. Make a bot in the [Discord Developer Portal](https://discord.com/developers/applications) and copy its token.
2. Run the program and paste the token.
3. Click the link it gives you to add the bot to your server.
4. Pick your moderator role, check the list of changes, and type `YES`.
   (Or choose **Check only** first, to get a report without changing anything.)
5. The bot removes itself. Reset the token in the Developer Portal.

## Is it safe?

- **It shows you everything before changing anything** and waits for you to type `YES`.
- **It saves a backup** before making changes, so you can [undo everything](docs/UNDO.md) later.
- **It saves a plain-English report** every time it runs, including **Check only** runs that change
  nothing. The report lists every role, category and channel where the permission was on, and what
  happened to each one. [See an example](examples/example-report.txt).
- **It checks its own work** afterwards and tells you if anything didn't work.
- **It only changes the "Use External Apps" permission.** Every other permission stays as it was.
  [Exactly what it changes](docs/WHAT-IT-DOES.md).
- **Your token stays on your computer.** It is only sent to Discord, it is never saved, and it's hidden while you paste it.
- Every change shows up in your server's **Audit Log** with the reason "External Apps Lockdown".
- The code is small and open for anyone to read in [`src/`](src/).

## What turning it off actually does

Members can still use their personal apps, but the replies are shown **only to them**
(as an "only you can see this" message). Nobody else in the channel sees them, so
the raids stop working.

## Help

- [Step-by-step guide](docs/GUIDE.md)
- [What it changes (and what it doesn't)](docs/WHAT-IT-DOES.md)
- [Undoing a lockdown](docs/UNDO.md)
- [Troubleshooting and FAQ](docs/TROUBLESHOOTING.md)

---

## Technical details

<details>
<summary>What exactly it changes</summary>

- **Roles:** removes `USE_EXTERNAL_APPS` (`1 << 50`) from every role, including `@everyone`,
  the Server Booster role and integration (Twitch/YouTube) roles. It adds the permission to the
  moderator roles you pick if they don't already have it. Only bot roles (`tags.bot_id`) are skipped.
- **Channel and category overrides:** every role or member override that *allows* the
  permission is set back to neutral ("/"). An override left completely empty is deleted
  (undo recreates it). Overrides for moderator roles and the server owner are left alone.
  Overrides that *deny* it are kept.
- **Not changed:** roles above the bot's own role (Discord doesn't allow it). Role order follows
  Discord's rule: higher position wins, and on a tie the older role (smaller ID) wins. The program
  tells you how to move the bot's role to the top. Roles with **Administrator** ignore
  all permissions, so the program warns you about them.
- Exit codes: `0` done (or nothing to do), `1` error, `2` finished but something was skipped or failed.
- The bot uses only Discord's REST API (no always-on connection, no privileged intents) and asks
  for Administrator so it can see and edit every channel, including private ones.
- It follows Discord's rate limits automatically.
- Reports (`report-<kind>-<server>-<time>.txt`) and backups (`backup-<server>-<time>.json`) are
  saved in `~/ExternalAppsLockdown` (change with `--output-dir`).

</details>

<details>
<summary>Running from source or in scripts</summary>

Needs Node.js 20 or newer. There are no dependencies.

```bash
git clone https://github.com/TechDaddyKB/external-apps-lockdown.git
cd external-apps-lockdown
node src/index.js
```

Non-interactive (the token is read from `DISCORD_TOKEN`):

```bash
DISCORD_TOKEN=... node src/index.js --guild <server id> --mod-roles <role id>,<role id> --dry-run
DISCORD_TOKEN=... node src/index.js --guild <server id> --mod-roles <role id> --yes
DISCORD_TOKEN=... node src/index.js --undo ~/ExternalAppsLockdown/backup-....json --yes
```

Run `node src/index.js --help` for all options.

**Tests:** `npm test` (Node 22+). See [docs/TESTING.md](docs/TESTING.md) for what's covered,
including the live test against a real Discord server (`scripts/live-test.mjs`).

**Building the programs:** `sh scripts/build.sh` (needs [Bun](https://bun.sh)). Releases are built
by GitHub Actions when a `v*` tag is pushed.

</details>

## Contributing

Changes by people and AI agents follow [AGENTS.md](AGENTS.md): every change a user could notice
updates the docs and `CHANGELOG.md`, and every release updates the website's
[Changelog](https://techdaddykb.github.io/external-apps-lockdown/changelog.html). Run `npm run check`
before you push.

## Branding

External Apps Lockdown is a [Tech Daddy Digital](https://techdaddydigital.com/) tool. The icon is
`brand/icon.svg`; `sh scripts/build-brand.sh` regenerates every icon size, the Windows program
icon and the social preview image from it.

## License

MIT. See [LICENSE](LICENSE).
