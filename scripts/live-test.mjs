#!/usr/bin/env node
// LIVE TEST against a real Discord server you own and use only for testing.
// It creates EAL-TEST roles/channels with messy permissions, runs the program,
// checks every role and override independently, undoes, checks the server is
// exactly as before, then deletes everything it created.
//
//   DISCORD_TOKEN=... GUILD_ID=... node scripts/live-test.mjs [program] --i-understand
//
// [program] defaults to running the source (node src/index.js). The bot must be
// in the server with Administrator. The server's own roles and channels are
// changed during the test and put back afterwards.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '../src/discord.js';
import { isBotRole } from '../src/plan.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
if (!args.includes('--i-understand')) {
  console.log('This edits a real Discord server. Re-run with --i-understand (test servers only).');
  process.exit(1);
}
const programArg = args.find((a) => !a.startsWith('--'));
const program = programArg ? [path.resolve(programArg)] : [process.execPath, path.join(here, '..', 'src', 'index.js')];
const { DISCORD_TOKEN: token, GUILD_ID: G } = process.env;
if (!token || !G) { console.log('Set DISCORD_TOKEN and GUILD_ID.'); process.exit(1); }

const c = createClient({ token });
const U = 1n << 50n, SEND = 1n << 11n, VIEW = 1n << 10n, ADMIN = 8n;
const str = (b) => b.toString();
const REASON = 'External Apps Lockdown live test';
const made = { roles: [], channels: [] };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(`${ok ? '  PASS' : '  FAIL'} ${msg}`); };

const snapshot = async () => {
  const [roles, channels] = await Promise.all([c.roles(G), c.channels(G)]);
  return { roles, channels };
};
const normalize = (s) => JSON.stringify({
  roles: s.roles.map(({ id, name, permissions, position }) => ({ id, name, permissions, position })).sort((a, b) => a.id.localeCompare(b.id)),
  channels: s.channels.map((ch) => ({ id: ch.id, parent_id: ch.parent_id, ows: [...ch.permission_overwrites].sort((a, b) => a.id.localeCompare(b.id)) })).sort((a, b) => a.id.localeCompare(b.id)),
});
const run = (extra) => new Promise((resolve) => {
  const p = spawn(program[0], [...program.slice(1), ...extra], { env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => resolve({ code, out }));
});

function verifyLocked(before, after, mods, owner, botTopBlocked) {
  let bad = 0;
  for (const rb of before.roles) {
    const ra = after.roles.find((x) => x.id === rb.id);
    if (((BigInt(ra.permissions) ^ BigInt(rb.permissions)) & ~U) !== 0n) { bad++; console.log(`    role ${rb.name}: other permissions changed`); }
    if (isBotRole(rb) || botTopBlocked.has(rb.id)) continue;
    const hasNow = (BigInt(ra.permissions) & U) !== 0n;
    if (hasNow !== mods.includes(rb.id)) { bad++; console.log(`    role ${rb.name}: wrong state`); }
  }
  for (const cb of before.channels) {
    const ca = after.channels.find((x) => x.id === cb.id);
    for (const ob of cb.permission_overwrites) {
      const oa = ca.permission_overwrites.find((x) => x.id === ob.id);
      const keep = (ob.type === 0 && mods.includes(ob.id)) || (ob.type === 1 && ob.id === owner);
      if (!oa) { if ((BigInt(ob.allow) & ~U) || BigInt(ob.deny) || keep) { bad++; console.log(`    ${cb.name}/${ob.id}: wrongly deleted`); } continue; }
      if (oa.deny !== ob.deny || ((BigInt(oa.allow) ^ BigInt(ob.allow)) & ~U)) { bad++; console.log(`    ${cb.name}/${ob.id}: other settings changed`); }
      if (keep ? oa.allow !== ob.allow : (BigInt(oa.allow) & U) !== 0n) { bad++; console.log(`    ${cb.name}/${ob.id}: wrong state`); }
    }
  }
  return bad;
}

async function cleanup() {
  for (const id of [...made.channels].reverse()) await c.request('DELETE', `/channels/${id}`, undefined, REASON).catch(() => {});
  for (const id of made.roles) await c.request('DELETE', `/guilds/${G}/roles/${id}`, undefined, REASON).catch(() => {});
}

let original = null;
try {
  const guild = await c.guild(G);
  const me = await c.me();
  console.log(`Live test on "${guild.name}" using ${programArg ?? 'node src/index.js'}`);
  original = await snapshot();

  console.log('Setting up messy roles and channels...');
  const role = async (name, perms) => { const r = await c.request('POST', `/guilds/${G}/roles`, { name, permissions: str(perms) }, REASON); made.roles.push(r.id); return r.id; };
  const chan = async (body) => { const ch = await c.request('POST', `/guilds/${G}/channels`, body, REASON); made.channels.push(ch.id); return ch.id; };
  const ow = (id, type, allow, deny = 0n) => ({ id, type, allow: str(allow), deny: str(deny) });
  const member = await role('EAL-TEST Member', U | SEND | VIEW);
  const vip = await role('EAL-TEST VIP', U);
  const mod = await role('EAL-TEST Mod', 0n);
  const helper = await role('EAL-TEST Helper', U);
  const admin = await role('EAL-TEST Admin', ADMIN | U);
  const clean = await role('EAL-TEST Clean', SEND);
  const catOws = [ow(G, 0, U), ow(member, 0, U | SEND), ow(mod, 0, U), ow(helper, 0, 0n, U)];
  const catA = await chan({ name: 'EAL-TEST Cat A', type: 4, permission_overwrites: catOws });
  await chan({ name: 'eal-synced', type: 0, parent_id: catA, permission_overwrites: catOws });
  await chan({ name: 'eal-private', type: 0, parent_id: catA, permission_overwrites: [ow(G, 0, 0n, VIEW), ow(vip, 0, VIEW | U), ow(me.id, 1, U), ow(guild.owner_id, 1, U), ow(clean, 0, U, SEND)] });
  await chan({ name: 'EAL Voice', type: 2, parent_id: catA, permission_overwrites: [ow(member, 0, U)] });
  await chan({ name: 'eal-forum', type: 15, parent_id: catA, permission_overwrites: [ow(G, 0, U, SEND)] }).catch(() => console.log('  (forum channels not available here, skipped)'));
  const catB = await chan({ name: 'EAL-TEST Cat B', type: 4, permission_overwrites: [ow(G, 0, 0n, U)] });
  await chan({ name: 'eal-deny-but-role-allows', type: 0, parent_id: catB, permission_overwrites: [ow(G, 0, 0n, U), ow(member, 0, U)] });
  await chan({ name: 'eal-orphan', type: 0, permission_overwrites: [ow(vip, 0, U | SEND), ow(admin, 0, U)] });
  const bulk = await chan({ name: 'EAL-TEST Bulk', type: 4, permission_overwrites: [] });
  for (let i = 1; i <= 25; i++) await chan({ name: `eal-bulk-${String(i).padStart(2, '0')}`, type: 0, parent_id: bulk, permission_overwrites: [ow(G, 0, U), ow(i % 2 ? member : vip, 0, U | SEND)] });
  const before = await snapshot();
  const mods = [mod, helper];
  const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eal-live-'));
  const base = ['--guild', G, '--mod-roles', mods.join(','), '--stay', '--backup-dir', backupDir];

  console.log('Dry run...');
  const dry = await run([...base, '--dry-run']);
  check(dry.code === 0 && /Check only: nothing was changed/.test(dry.out), 'dry run exits cleanly');
  check(normalize(await snapshot()) === normalize(before), 'dry run changed nothing');
  const reportOf = (kind) => {
    const f = fs.readdirSync(backupDir).filter((x) => x.startsWith(`report-${kind}-`)).sort().at(-1);
    return f ? fs.readFileSync(path.join(backupDir, f), 'utf8') : '';
  };
  const preview = reportOf('preview');
  check(/PREVIEW ONLY - nothing was changed/.test(preview), 'preview report saved');
  check(/#eal-bulk-25 {3}\(in category "EAL-TEST Bulk"\)\n( {2}.*\n)*? {2}@everyone +Will be turned OFF/.test(preview), 'preview report lists channels with their category');
  check(/EAL-TEST Mod +Will be turned ON/.test(preview) && /EAL-TEST Helper +Kept ON \(moderator role\)/.test(preview), 'preview report shows moderator roles');
  check(/\(server owner\)\s+Kept \(server owner\)/.test(preview), 'preview report shows the owner override kept');

  console.log('Lockdown...');
  const lock = await run([...base, '--yes']);
  check(/DONE!/.test(lock.out) && !/FAIL/.test(lock.out), `lockdown reported success (exit ${lock.code})`);
  const locked = await snapshot();
  const blocked = new Set((lock.out.match(/Not changed \(above the bot's role\): (.*)/)?.[1] ?? '').split(', ').filter(Boolean)
    .map((n) => before.roles.find((r) => r.name === n)?.id));
  check(verifyLocked(before, locked, mods, guild.owner_id, blocked) === 0, 'every role and override is correct, nothing else changed');
  const lockReport = reportOf('lockdown');
  const planned = Number(lock.out.match(/DONE! (\d+) change/)?.[1]);
  const listed = (lockReport.match(/Turned (OFF|ON)( \(|$)/gm) ?? []).length;
  check(/Result: +\d+ change\(s\) made, 0 failed/.test(lockReport) && listed === planned, `lockdown report lists all ${planned} changes (found ${listed})`);
  check(/EAL-TEST Admin/.test(lockReport.split('ROLES WITH ADMINISTRATOR')[1] ?? ''), 'lockdown report warns about Administrator roles');
  if (process.env.KEEP_REPORTS) fs.writeFileSync(path.join(process.env.KEEP_REPORTS, 'live-lockdown-report.txt'), lockReport);

  console.log('Second run...');
  const again = await run([...base, '--yes']);
  check(/already locked down/.test(again.out), 'second run finds nothing to do');
  check(/CHECK - nothing needed changing/.test(reportOf('nothing-to-do')), 'second run saves a "nothing needed" report');

  console.log('Undo...');
  const file = path.join(backupDir, fs.readdirSync(backupDir).find((f) => f.startsWith('backup-')));
  const undo = await run(['--undo', file, '--yes', '--stay', '--output-dir', backupDir]);
  check(undo.code === 0 && /DONE! All/.test(undo.out), 'undo reported success');
  check(/UNDO - settings were put back[^]*Result: +\d+ item\(s\) put back, 0 failed/.test(reportOf('undo')), 'undo report saved');
  check(normalize(await snapshot()) === normalize(before), 'undo restored the server exactly');
} catch (err) {
  failures++;
  console.log(`  FAIL ${err.message}`);
} finally {
  console.log('Cleaning up test roles and channels...');
  await cleanup();
  if (original) check(normalize(await snapshot()) === normalize(original), 'server is exactly as it was before the test');
}
console.log(failures ? `\nLIVE TEST FAILED (${failures})` : '\nLIVE TEST PASSED');
process.exit(failures ? 1 : 0);
