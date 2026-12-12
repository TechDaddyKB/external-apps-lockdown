# Instructions for AI agents and contributors

These rules apply to **every agent and person** who changes this repository (Claude, Codex,
Grok, Copilot or anyone else). `CLAUDE.md` points here, so there is one set of rules.

The people using this tool are **non-technical Discord server owners**. The guide website is
how they learn to use it, so **the docs and the website must always match the program**.
CI enforces part of this (see "What CI checks"). The rest depends on you.

## The rules

1. **Every change that a user could notice updates the docs in the same commit or pull request.**
   That includes new or changed behavior, prompts, messages, menu options, flags, report contents,
   file names and locations, download file names, and requirements. Update every page it affects:

   | If you change... | Update |
   |---|---|
   | What the program asks or prints | `docs/GUIDE.md`, and regenerate the program pictures (see below) |
   | What gets changed on a server, or what is skipped | `docs/WHAT-IT-DOES.md`, plus the "Technical details" section of `README.md` |
   | Undo, backups or reports | `docs/UNDO.md`, `docs/GUIDE.md` ("Your report"), and `examples/example-report.txt` if the report format changed |
   | Errors, or anything that can go wrong | `docs/TROUBLESHOOTING.md` |
   | Tests, checks or scanning | `docs/TESTING.md` |
   | Download files, platforms, flags | `README.md`, `docs/GUIDE.md` Part 2, and the release notes in `.github/workflows/build.yml` |
   | Discord's own screens, as the guide shows them | Retake the `docs/images/portal-*.png` / `discord-*.png` screenshots and blur any account details |

2. **Every change that a user could notice gets a line in `CHANGELOG.md`** under `## Unreleased`
   (create that heading at the top if it isn't there). Write for non-technical readers: say
   what changed for them, not how the code changed. If the program's behavior did *not* change,
   say so. Internal-only changes (refactors, tests, CI) can be summed up in one line.

3. **Every release updates the changelog and the website.** Follow "Releasing" below. The
   website's Changelog page is built from `CHANGELOG.md`, so a correct changelog entry *is* the
   website update. Never release without one.

4. **Never edit the website's output by hand.** The site at
   https://techdaddykb.github.io/external-apps-lockdown/ is built from `docs/`, `CHANGELOG.md`,
   `examples/` and `site/style.css` by `scripts/build-site.mjs`, and published automatically by the
   `Website` workflow when those change and on every release. Change the source files instead.

5. **Before you finish, run `npm run check`** (lint, tests, release checks, website build and link
   check), and fix what it reports. If you changed `src/`, also build and test the program (below).

## Releasing

1. Pick the new version `X.Y.Z` (bug fix: raise Z; new feature: raise Y).
2. Set it everywhere: `npm version X.Y.Z --no-git-tag-version` (updates `package.json` and
   `package-lock.json`), and `VERSION` in `src/discord.js`.
3. In `CHANGELOG.md`, rename `## Unreleased` to `## X.Y.Z - YYYY-MM-DD` (today's date). Make sure
   it describes every user-visible change since the last release, in plain language. Leave no notes
   under `## Unreleased`.
4. Check the docs and pictures still match the program (rule 1).
5. Run `npm run check`, commit, push to `main`, and wait for CI to pass.
6. Tag and push: `git tag -a vX.Y.Z -m "External Apps Lockdown X.Y.Z" && git push origin vX.Y.Z`.
   This builds, tests and publishes the release, and the website updates itself.
7. **Verify** that the release has 6 files that match `SHA256SUMS.txt`, that each Mac zip unpacks
   straight to the program, that the website's home page shows the new version, and that the
   Changelog page lists the new entry.

## What CI checks (and blocks)

- `node scripts/check-release.mjs [tag]`: the versions in `package.json`, `package-lock.json` and
  `src/discord.js` agree; `CHANGELOG.md` has a dated entry for that version, in order, not empty;
  and when releasing, the tag matches and nothing is left under `## Unreleased`.
- `node scripts/build-site.mjs _site --check`: the website builds, and no link, picture or
  `#section` link is broken.
- ESLint, the tests on Windows/macOS/Linux, the built programs tested end to end, and the Mac zip
  layout. CodeQL scans for security and code-quality problems. Dependabot opens update pull requests.

Builds and releases don't run if any of these fail.

## Useful commands

| Command | What it does |
|---|---|
| `npm run check` | Everything below except building the programs |
| `npm test` | Unit and end-to-end tests against a fake Discord |
| `npm run lint` | ESLint |
| `npm run site` | Build the website into `_site/` (add `--check` to check links) |
| `sh scripts/build.sh linux-x64` | Build one program into `dist/` (needs Bun). Targets: `windows-x64 linux-x64 linux-arm64 macos-arm64 macos-x64` |
| `node test/smoke-built.mjs dist/<program>` | Test a built program end to end |
| `node scripts/screenshots/program-shots.mjs` | Regenerate the program pictures in `docs/images/` (needs Chromium or Chrome) |
| `DISCORD_TOKEN=... GUILD_ID=... node scripts/live-test.mjs <program> --i-understand` | Full test on a **real test server**, never one with real members. Never commit tokens. |

## Brand

This is a [Tech Daddy Digital](https://techdaddydigital.com/) tool and follows that site's look:
navy ground `#0B1120`, panels `#121B2E`, the brand gradient
(`#0195DA` → `#00B361` → `#AF0070` → `#6E0075`), white circuit-trace art, and condensed uppercase
headings. The stylesheet is `site/style.css`.

- The icon master is `brand/icon.svg`. After changing it or `brand/social-preview.html`, run
  `sh scripts/build-brand.sh` (needs rsvg-convert, ImageMagick and Chromium) and commit the results.
  Never edit the generated PNG/ICO files by hand.
- The Windows program gets its icon and details in `scripts/build.sh` (Windows builds only).
  CI checks them.
- This tool is also listed on techdaddydigital.com under Discord tools (private repo
  `TechDaddyKB/techdaddydigital-site`). When a release changes what the tool does or its version, update
  that listing too.

## Other rules for this project

- The program has **no runtime dependencies**. Don't add any. Dev dependencies (ESLint, `marked` for
  the website) are fine.
- Only the "Use External Apps" permission may ever be changed by the program. Every other permission
  must stay exactly as it was; the randomized tests check this.
- Never put a token, a real server ID or anyone's account details in the repo, the pictures or the
  docs. Blur screenshots.
- This is an independent tool, not made by Discord. Don't make it look official.
