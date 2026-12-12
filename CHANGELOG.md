# Changelog

## Unreleased

- New look: an icon for External Apps Lockdown, and the website now matches the
  [Tech Daddy Digital](https://techdaddydigital.com/) brand. Shared links show a preview picture.
- On Windows, the program now shows its icon, with "Tech Daddy Digital" as the publisher
  in its file details.
- The website has a new **Changelog** page listing every version and what changed, and the home page
  shows when the latest version came out. No change in what the program does.

## 1.0.2 - 2026-12-12

- Fixed the Mac downloads: the zip now unpacks straight to the program, instead of to a
  folder called "dist" with the program inside (affected 1.0.0 and 1.0.1).
- The build now checks the Mac zips so this can't come back.

No change in what the program does.

## 1.0.1 - 2026-12-12

No change in what the program does: the same lockdown, undo, reports and checks as 1.0.0.

- Internal clean-ups found by the new code-quality checks (ESLint).
- Updated the tools used to test, build and publish (GitHub Actions), and pinned a third-party one.
- Added security and quality scanning: CodeQL, ESLint, Dependabot and secret scanning.
- New guide website with download buttons and a picture for every step:
  https://techdaddykb.github.io/external-apps-lockdown/

## 1.0.0 - 2026-12-12

- First release: turns off "Use External Apps" on every role and every channel/category
  override except the owner and chosen moderator roles, then removes the bot.
- Interactive step-by-step mode, "Check only" mode, automatic backup, undo, and a check afterwards.
- A plain-English report is saved after every run (check only, lockdown, nothing to do, undo), listing
  every role, category and channel where the permission was on, and what happened to each.
- Single-file programs for Windows, macOS (Apple Silicon and Intel) and Linux.
- Covers older, messy servers: Server Booster and integration roles are included (only bot roles
  are skipped), role-position ties follow Discord's rule, overrides left empty are removed, and
  roles the bot can't reach are listed clearly.
- Tested against a real Discord server with a reusable live test (`scripts/live-test.mjs`).
