import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseChangelog, checkRelease } from '../scripts/changelog.mjs';

const CL = `# Changelog

## Unreleased

## 1.1.0 - 2026-12-20

- New thing.

## 1.0.0 - 2026-12-12

- First release.
`;
const ok = { changelog: CL, packageVersion: '1.1.0', lockVersion: '1.1.0', programVersion: '1.1.0' };

test('parses releases and an empty Unreleased section', () => {
  const { entries, releases, problems } = parseChangelog(CL);
  assert.deepEqual(problems, []);
  assert.equal(entries[0].unreleased, true);
  assert.deepEqual(releases.map((r) => [r.version, r.date, r.body]), [['1.1.0', '2026-12-20', '- New thing.'], ['1.0.0', '2026-12-12', '- First release.']]);
});

test('a consistent repo passes, with and without a matching tag', () => {
  assert.deepEqual(checkRelease(ok), []);
  assert.deepEqual(checkRelease({ ...ok, tag: 'v1.1.0' }), []);
});

test('mismatched versions are caught', () => {
  assert.match(checkRelease({ ...ok, programVersion: '1.0.0' }).join(), /src\/discord.js VERSION 1.0.0/);
  assert.match(checkRelease({ ...ok, lockVersion: '1.0.0' }).join(), /package-lock.json/);
  assert.match(checkRelease({ ...ok, tag: 'v1.2.0' }).join(), /does not match package.json/);
});

test('a version without a changelog entry is caught', () => {
  const errs = checkRelease({ ...ok, packageVersion: '1.2.0', lockVersion: '1.2.0', programVersion: '1.2.0' });
  assert.match(errs.join(), /no "## 1.2.0 - YYYY-MM-DD" entry/);
});

test('releasing with notes still under Unreleased is caught', () => {
  const cl = CL.replace('## Unreleased\n', '## Unreleased\n\n- Forgot to move this.\n');
  assert.deepEqual(checkRelease({ ...ok, changelog: cl }), [], 'fine on a normal push');
  assert.match(checkRelease({ ...ok, changelog: cl, tag: 'v1.1.0' }).join(), /still has notes under "## Unreleased"/);
});

test('bad headings, wrong order, duplicates and empty entries are caught', () => {
  assert.match(checkRelease({ ...ok, changelog: CL.replace('## 1.0.0 - 2026-12-12', '## v1.0.0') }).join(), /heading must be/);
  assert.match(checkRelease({ ...ok, changelog: CL.replace('## 1.0.0', '## 1.2.0') }).join(), /must be newer/);
  assert.match(checkRelease({ ...ok, changelog: CL.replace('## 1.0.0 - 2026-12-12\n\n- First release.', '## 1.0.0 - 2026-12-12') }).join(), /entry is empty/);
  assert.match(checkRelease({ ...ok, changelog: `${CL}\n## Unreleased\n` }).join(), /must be the first section/);
});

test('the real CHANGELOG.md parses cleanly', async () => {
  const fs = await import('node:fs');
  const { problems, releases } = parseChangelog(fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'));
  assert.deepEqual(problems, []);
  assert.ok(releases.length >= 3);
});
