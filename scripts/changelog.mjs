// Reads CHANGELOG.md. Used by the website (changelog page) and by the release
// checks, so both always agree on what the changelog says.
//
// Format:  "## Unreleased" (optional, at the top) for changes not released yet,
//          then "## X.Y.Z - YYYY-MM-DD" for each release, newest first.
export const HEADING = /^## (Unreleased|(\d+\.\d+\.\d+) - (\d{4}-\d{2}-\d{2}))\s*$/;

export function parseChangelog(md) {
  const entries = [];
  const problems = [];
  let current = null;
  md.split('\n').forEach((line, i) => {
    if (line.startsWith('## ')) {
      const m = line.match(HEADING);
      if (!m) {
        problems.push(`CHANGELOG.md line ${i + 1}: heading must be "## Unreleased" or "## X.Y.Z - YYYY-MM-DD", got "${line}"`);
        current = null;
        return;
      }
      current = m[1] === 'Unreleased'
        ? { unreleased: true, version: null, date: null, lines: [] }
        : { unreleased: false, version: m[2], date: m[3], lines: [] };
      entries.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  });
  for (const e of entries) e.body = e.lines.join('\n').trim();
  return { entries, releases: entries.filter((e) => !e.unreleased), problems };
}

const cmp = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/**
 * Checks that the version numbers and the changelog agree.
 * tag: the git tag being released (e.g. "v1.0.2"), or empty for a normal push.
 */
export function checkRelease({ changelog, packageVersion, lockVersion, programVersion, tag }) {
  const { entries, releases, problems } = parseChangelog(changelog);
  const errors = [...problems];
  if (lockVersion !== packageVersion) errors.push(`package-lock.json version ${lockVersion} does not match package.json ${packageVersion} (run: npm version ${packageVersion} --no-git-tag-version --allow-same-version)`);
  if (programVersion !== packageVersion) errors.push(`src/discord.js VERSION ${programVersion} does not match package.json ${packageVersion}`);
  if (entries.slice(1).some((e) => e.unreleased)) errors.push('"## Unreleased" must be the first section of CHANGELOG.md');
  for (let i = 1; i < releases.length; i++) {
    if (cmp(releases[i - 1].version, releases[i].version) <= 0) errors.push(`CHANGELOG.md: ${releases[i - 1].version} must be newer than the entry below it (${releases[i].version})`);
  }
  const seen = new Set();
  for (const r of releases) {
    if (seen.has(r.version)) errors.push(`CHANGELOG.md: ${r.version} appears twice`);
    seen.add(r.version);
    if (!r.body) errors.push(`CHANGELOG.md: the ${r.version} entry is empty`);
  }
  const entry = releases.find((r) => r.version === packageVersion);
  if (!entry) errors.push(`CHANGELOG.md has no "## ${packageVersion} - YYYY-MM-DD" entry for the version in package.json`);
  if (tag) {
    if (tag !== `v${packageVersion}`) errors.push(`Tag ${tag} does not match package.json version ${packageVersion} (expected v${packageVersion})`);
    if (releases[0]?.version !== packageVersion) errors.push(`The newest entry in CHANGELOG.md must be ${packageVersion} when releasing ${tag}`);
    const unreleased = entries.find((e) => e.unreleased);
    if (unreleased?.body) errors.push(`CHANGELOG.md still has notes under "## Unreleased". Move them into the ${packageVersion} entry before releasing.`);
  }
  return errors;
}
