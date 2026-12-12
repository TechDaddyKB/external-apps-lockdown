#!/usr/bin/env node
// Fails if the version numbers, the changelog, or the website's links are out of step.
// Usage: node scripts/check-release.mjs [tag]     (tag, e.g. v1.0.2, only when releasing)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './changelog.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const tag = process.argv[2] || '';
const errors = checkRelease({
  changelog: read('CHANGELOG.md'),
  packageVersion: JSON.parse(read('package.json')).version,
  lockVersion: JSON.parse(read('package-lock.json')).version,
  programVersion: read('src/discord.js').match(/export const VERSION = '([^']+)'/)?.[1],
  tag,
});
if (errors.length) {
  console.error(`Release checks FAILED${tag ? ` for ${tag}` : ''}:`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error('See AGENTS.md, "Releasing".');
  process.exit(1);
}
console.log(`Release checks passed${tag ? ` for ${tag}` : ''}: versions and CHANGELOG.md agree.`);
