# Changelog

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
- Security and quality checks: CodeQL (security-and-quality), ESLint, Dependabot, secret scanning.
- Guide website with pictures: https://techdaddykb.github.io/external-apps-lockdown/
- Tested against a real Discord server with a reusable live test (`scripts/live-test.mjs`).
