# How this is tested

## Automated tests (`npm test`)

They run on Windows, macOS and Linux on every push. They use a fake Discord that applies
Discord's real rules: invalid tokens are rejected, roles at or above the bot's role can't be
edited, ties are broken by role age, and some requests are rate-limited at random.

- **The full beginner flow**, with scripted answers: wrong token, then the right one, adding
  the bot, picking moderators, moving the bot's role, confirming, leaving, and then **undoing**,
  which must restore the server exactly.
- **Messy-server cases:** Server Booster and integration roles, roles tied with the bot's
  position, moderator roles above the bot, normal roles given to the bot, overrides for
  deleted roles and for members who have left, moderator *deny* overrides, forum and stage channels.
- **Randomized servers:** 25 servers, each with 30 roles carrying random permissions and 40
  channels with random overrides. After every lockdown the test checks that **no other permission
  bit changed anywhere**, that a second run finds nothing to do, and that undo is exact.
- **A big server:** 250 roles and 500 channels with heavy rate limiting.
- **Reports:** the content of the preview, lockdown, "nothing to do" and undo reports is checked
  line by line (changed, kept, skipped and blocked items, categories, owner, Administrator).
- Cancelling, check only, bad input, non-interactive mode, and bad backup files.

## Security and code-quality checks

- **CodeQL** (`.github/workflows/codeql.yml`) scans the JavaScript code and the GitHub Actions
  workflows with GitHub's *security-and-quality* checks on every push, on pull requests, and weekly.
  Results are in the repo's **Security and quality** tab.
- **ESLint** (`npm run lint`) checks code quality on every push. The build doesn't run if it fails.
- **Dependabot** watches the dependencies (only the website build has any; the program has none) and
  the GitHub Actions used by the workflows. It opens pull requests for updates and security fixes.
- **Secret scanning with push protection** blocks pushes that contain known kinds of secrets.
- Third-party GitHub Actions are pinned to an exact commit.
- **Release and docs checks** (`scripts/check-release.mjs`, `scripts/build-site.mjs --check`) make
  sure the version numbers and `CHANGELOG.md` agree, and that the website has no broken links.
  Releases are blocked if they fail. See [AGENTS.md](../AGENTS.md).

## Testing the built programs

`node test/smoke-built.mjs <program>` runs a compiled program end to end (help, lockdown, undo,
bad token) against the fake Discord over HTTP. GitHub Actions does this for every build on
its own operating system, before a release is published.

## Live test on a real Discord server

`scripts/live-test.mjs` checks the real thing. **Use a server that exists only for testing.**

```bash
DISCORD_TOKEN=... GUILD_ID=... node scripts/live-test.mjs dist/ExternalAppsLockdown-linux-x64 --i-understand
```

It creates `EAL-TEST` roles and 34 channels (categories, synced channels, a private channel,
voice, a forum, deny-only overrides, a member override for the bot, the owner's override, and
25 bulk channels), then:

1. runs a dry run, confirms nothing changed, and checks the preview report,
2. locks down the server, checks every role and override independently, and checks that the
   report lists every change,
3. runs again and expects "nothing needs changing",
4. undoes from the backup and confirms the server is exactly as it was,
5. deletes everything it created.

### Baseline result (2026-12-12, version 1.0.0)

On a real test server (17 existing roles, 10 channels, bot role at the bottom):

- Interactive run of the compiled Linux program, with "Moderators" (above the bot) and two test roles
  picked as moderators and `SKIP` typed at the role-order prompt: **67 changes, 0 failures.**
  "Moderators" was correctly reported as "will NOT be changed".
- Independent check of 108 roles and overrides: **all correct**, no other permission changed.
  31 overrides were edited and 31 empty ones removed.
- Second run: "Nothing needs changing".
- Undo from the backup: **all 67 restored, identical** to before.
- Cleanup: the server **matched its original snapshot** exactly (roles, positions, overrides).
- `scripts/live-test.mjs` then ran the same cycle unattended: **passed**.
- With reports added, `scripts/live-test.mjs` passed again, including all report checks. The report
  from that run, with IDs replaced, is [examples/example-report.txt](../examples/example-report.txt).
- Also confirmed against real Discord: invalid tokens are rejected, edits above the bot's role
  are refused (403 / 50013), and on a position tie the older role counts as higher.

## Guide pictures

- `docs/images/program-*.png` are made by `node scripts/screenshots/program-shots.mjs` from a real run
  of the program against an example server. Re-run it after changing what the program prints.
- `docs/images/portal-*.png` and `docs/images/discord-*.png` are real screenshots of Discord's
  website (December 2026), with account details blurred. Retake them if Discord changes its pages.
