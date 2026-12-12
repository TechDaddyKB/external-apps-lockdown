// End-to-end check of a BUILT program against the fake Discord over HTTP:
// lock down, verify, then undo and verify the server is back to how it was.
// Usage: node test/smoke-built.mjs <path-to-program>
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { FakeDiscord } from './fake-discord.js';
import { has, USE_EXTERNAL_APPS } from '../src/permissions.js';

const program = path.resolve(process.argv[2]);
const fake = new FakeDiscord({ rateLimitEvery: 4 });
const s = fake.servers.get('g1');
s.roles.find((r) => r.id === 'rBot').position = 7;
const norm = () => JSON.stringify({ roles: s.roles, channels: s.channels.map((c) => ({ ...c, permission_overwrites: [...c.permission_overwrites].sort((a, b) => a.id.localeCompare(b.id)) })) });
const before = norm();

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const r = await fake.fetch(`http://localhost${req.url}`, {
    method: req.method, headers: { Authorization: req.headers.authorization },
    body: chunks.length ? Buffer.concat(chunks).toString() : undefined,
  });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(await r.text());
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eal-smoke-'));
const env = { ...process.env, DISCORD_TOKEN: 'good-token', DISCORD_API_BASE: `http://127.0.0.1:${server.address().port}/api/v10` };

const run = (args) => new Promise((resolve) => {
  // spawnSync would block the in-process fake server, so use async spawn.
  import('node:child_process').then(({ spawn }) => {
    const p = spawn(program, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
});

try {
  const help = await run(['--help']);
  assert.equal(help.code, 0, help.out);
  assert.match(help.out, /External Apps Lockdown/);

  const lock = await run(['--yes', '--guild', 'g1', '--mod-roles', 'rMod', '--backup-dir', backupDir]);
  assert.equal(lock.code, 0, lock.out);
  assert.match(lock.out, /DONE! 10 change\(s\) made and checked/);
  for (const r of s.roles.filter((x) => !(x.tags && 'bot_id' in x.tags))) assert.equal(has(r.permissions, USE_EXTERNAL_APPS), r.id === 'rMod', r.name);
  assert.equal(fake.joined.has('g1'), false, 'bot should have left');

  const file = fs.readdirSync(backupDir).find((f) => f.startsWith('backup-'));
  fake.joined.add('g1'); // owner re-adds the bot
  const undo = await run(['--yes', '--undo', path.join(backupDir, file), '--output-dir', backupDir]);
  assert.equal(undo.code, 0, undo.out);
  assert.match(undo.out, /DONE! All 10 item\(s\) restored/);
  assert.equal(norm(), before, 'undo restores exactly');

  env.DISCORD_TOKEN = 'nope';
  const bad = await run(['--dry-run', '--guild', 'g1', '--mod-roles', 'none', '--output-dir', backupDir]);
  assert.equal(bad.code, 1, bad.out);
  assert.match(bad.out, /did not accept that token/);

  console.log(`Smoke test passed for ${path.basename(program)}`);
} finally {
  server.close();
}
