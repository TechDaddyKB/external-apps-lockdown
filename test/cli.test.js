import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { main, parseArgs, cleanToken, cleanPath } from '../src/cli.js';
import { createClient } from '../src/discord.js';
import { has, USE_EXTERNAL_APPS } from '../src/permissions.js';
import { FakeDiscord, scriptedIO } from './fake-discord.js';

const tmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'eal-test-'));
const depsFor = (fake, backupDir, env = {}) => ({
  env,
  outputDir: backupDir,
  createClient: (token) => createClient({ token, fetch: fake.fetch, sleep: async () => {} }),
  openUrl: (url) => { fake.opened = url; },
  now: () => new Date('2026-12-12T10:00:00Z'),
});
const writes = (fake) => fake.calls.filter((c) => c.method === 'PATCH' || c.method === 'PUT');
const snapshot = (fake) => {
  const s = fake.servers.get('g1');
  return {
    roles: s.roles.map(({ id, permissions }) => ({ id, permissions })),
    channels: s.channels.map((c) => ({ ...c, permission_overwrites: [...c.permission_overwrites].sort((a, b) => a.id.localeCompare(b.id)) })),
  };
};

function assertLockedDown(fake, mods = ['rMod']) {
  const s = fake.servers.get('g1');
  for (const r of s.roles) {
    if (r.tags && 'bot_id' in r.tags) continue;
    assert.equal(has(r.permissions, USE_EXTERNAL_APPS), mods.includes(r.id), `role ${r.name}`);
  }
  for (const ch of s.channels) {
    for (const ow of ch.permission_overwrites) {
      const allowed = (ow.type === 0 && mods.includes(ow.id)) || (ow.type === 1 && ow.id === s.guild.owner_id);
      if (!allowed) assert.equal(has(ow.allow, USE_EXTERNAL_APPS), false, `${ch.name}/${ow.id}`);
    }
  }
}

test('full beginner flow: bad token, role order fix, lockdown, leave, then undo restores everything', async () => {
  const fake = new FakeDiscord({ rateLimitEvery: 5 });
  const original = snapshot(fake);
  const dir = await tmp();
  const s = fake.servers.get('g1');

  const io = scriptedIO([
    '1',                     // lock down
    'wrong-token',           // rejected
    'Bot good-token',        // accepted, "Bot " prefix is cleaned off
    '1',                     // pick server
    '4',                     // Moderator (list: Head Admin, Server Booster, VIP, Moderator, Member)
    () => { s.roles.find((r) => r.id === 'rBot').position = 7; return ''; }, // owner drags bot role to top
    'yes',                   // confirm
    '',                      // remove bot: default yes
    'n',                     // don't open the report
    '',                      // press Enter to close
  ]);
  const code = await main([], io, depsFor(fake, dir));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /did not accept that token/);
  assert.match(io.output, /Drag "Lockdown" to the very TOP/);
  assert.match(io.output, /WARNING: these roles have "Administrator"/);
  assert.match(io.output, /DONE! 10 change\(s\) made and checked/);
  assert.equal(io.remaining.length, 0);
  assertLockedDown(fake);
  assert.equal(fake.joined.has('g1'), false, 'bot left the server');
  assert.ok(writes(fake).every((c) => c.headers['X-Audit-Log-Reason']), 'audit reasons set');

  const files = await fs.readdir(dir);
  const backupName = files.find((f) => f.startsWith('backup-'));
  const reportName = files.find((f) => f.startsWith('report-lockdown-'));
  assert.ok(reportName, 'lockdown report saved');
  const report = await fs.readFile(path.join(dir, reportName), 'utf8');
  assert.match(report, /Run type: +LOCKDOWN - changes were made/);
  assert.match(report, /Result: +10 change\(s\) made, 0 failed/);
  assert.match(report, /@everyone +Turned OFF/);
  assert.match(report, /Server Booster +Turned OFF/);
  assert.match(report, /MusicBot +Left alone \(belongs to a bot\)/);
  assert.match(report, /Moderator +Turned ON/);
  assert.match(report, /#general {3}\(in category "Chat"\)\n {2}@everyone +Turned OFF \(override removed/);
  assert.match(report, /Moderator +Kept \(moderator role\)/);
  assert.match(report, /member owner1 \(server owner\) +Kept \(server owner\)/);
  assert.match(report, /#memes\n {2}Member +Turned OFF \(its other settings kept\)/);
  assert.match(report, /ROLES WITH ADMINISTRATOR\n[^]*Head Admin/);
  assert.match(report, new RegExp(`Backup: +.*${backupName}`));
  assert.match(io.output, /A report of everything was saved here/);
  const backupPath = path.join(dir, backupName);
  assert.match(backupName, /^backup-Cool-Server-2026-12-12T10-00-00-000Z\.json$/);

  // Undo: the bot has left, so the tool asks to add it back.
  const undoIO = scriptedIO([
    '3',
    `"${backupPath}"`,       // dragged-in path with quotes
    'good-token',
    () => { fake.joined.add('g1'); return ''; },
    'YES',
    'n',                     // keep the bot
    '',                      // open the report: yes (default)
    '',
  ]);
  const undoCode = await main([], undoIO, depsFor(fake, dir));
  assert.equal(undoCode, 0, undoIO.output);
  assert.match(undoIO.output, /DONE! All 10 item\(s\) restored/);
  const undoReport = (await fs.readdir(dir)).find((f) => f.startsWith('report-undo-'));
  assert.equal(fake.opened, path.join(dir, undoReport), 'report opened');
  const ur = await fs.readFile(path.join(dir, undoReport), 'utf8');
  assert.match(ur, /Result: +10 item\(s\) put back, 0 failed/);
  assert.match(ur, /Restored to how it was before/);
  const restored = snapshot(fake);
  assert.deepEqual(restored.channels, original.channels);
  assert.deepEqual(restored.roles, original.roles);
  assert.equal(fake.joined.has('g1'), true, 'bot stayed when told to');
});

test('dry run changes nothing but saves a preview report', async () => {
  const fake = new FakeDiscord();
  const io = scriptedIO([], { interactive: false });
  const dir = await tmp();
  const code = await main(['--dry-run', '--guild', 'g1', '--mod-roles', 'rMod'], io, depsFor(fake, dir, { DISCORD_TOKEN: 'good-token' }));
  const files = await fs.readdir(dir);
  assert.deepEqual(files.map((f) => f.split('-').slice(0, 2).join('-')), ['report-preview']);
  const report = await fs.readFile(path.join(dir, files[0]), 'utf8');
  assert.match(report, /PREVIEW ONLY - nothing was changed/);
  assert.match(report, /9 change\(s\) WOULD be made/);
  assert.match(report, /@everyone +Will be turned OFF/);
  assert.match(report, /Moderator +Will be turned ON/);
  assert.match(report, /Head Admin +NOT changed: above the bot's role/);
  assert.equal(code, 0, io.output);
  assert.match(io.output, /Check only: nothing was changed/);
  assert.equal(writes(fake).length, 0);
  assert.equal(fake.joined.has('g1'), true);
});

test('--yes runs without questions and reports roles it could not change', async () => {
  const fake = new FakeDiscord();
  const io = scriptedIO([], { interactive: true });
  const code = await main(['--yes', '--guild', 'g1', '--mod-roles', 'rMod'], io, depsFor(fake, await tmp(), { DISCORD_TOKEN: 'good-token' }));
  assert.equal(code, 2, io.output);
  assert.equal(io.questions.length, 0);
  assert.match(io.output, /Not changed \(above the bot's role\): Head Admin/);
  assert.equal(fake.joined.has('g1'), false);
  const s = fake.servers.get('g1');
  assert.equal(has(s.roles.find((r) => r.id === 'g1').permissions, USE_EXTERNAL_APPS), false);
});

test('anything other than YES cancels with no changes', async () => {
  const fake = new FakeDiscord();
  fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
  const dir = await tmp();
  const io = scriptedIO(['1', 'good-token', '1', '0', 'sure', 'n', '']);
  const code = await main([], io, depsFor(fake, dir));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /Cancelled. Nothing was changed/);
  assert.equal(writes(fake).length, 0);
  const files = await fs.readdir(dir);
  assert.equal(files.length, 1, 'only a preview report, no backup');
  assert.match(files[0], /^report-preview-/);
  assert.match(await fs.readFile(path.join(dir, files[0]), 'utf8'), /none picked - only the server owner keeps it/);
});

test('menu option 2 (check only) changes nothing and saves a preview report', async () => {
  const fake = new FakeDiscord();
  fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
  const dir = await tmp();
  const io = scriptedIO(['x', '2', 'good-token', '1', '4', 'n', '']);
  const code = await main([], io, depsFor(fake, dir));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /Please type 1, 2 or 3/);
  assert.match(io.output, /Check only: nothing was changed/);
  assert.equal(writes(fake).length, 0);
  assert.equal(fake.joined.has('g1'), true);
  assert.match((await fs.readdir(dir))[0], /^report-preview-/);
});

test('bot not in any server: shows invite link and waits', async () => {
  const fake = new FakeDiscord({ joined: [] });
  fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
  const io = scriptedIO([
    '1', 'good-token',
    () => { fake.joined.add('g1'); return ''; },
    '1', '4', 'YES', '', 'n', '',
  ]);
  const code = await main([], io, depsFor(fake, await tmp()));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /client_id=app1&scope=bot&permissions=8/);
  assert.ok(fake.opened);
  assertLockedDown(fake);
});

test('running again on a locked-down server says nothing to do', async () => {
  const fake = new FakeDiscord();
  fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
  const env = { DISCORD_TOKEN: 'good-token' };
  await main(['--yes', '--stay', '--guild', 'g1', '--mod-roles', 'rMod'], scriptedIO([]), depsFor(fake, await tmp(), env));
  const io = scriptedIO([], { interactive: false });
  const dir2 = await tmp();
  const code = await main(['--yes', '--guild', 'g1', '--mod-roles', 'rMod'], io, depsFor(fake, dir2, env));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /already locked down/);
  assert.ok((await fs.readdir(dir2)).some((f) => f.startsWith('report-nothing-to-do-')));
});

test('bad input is rejected politely', async () => {
  const fake = new FakeDiscord();
  fake.servers.get('g1').roles.find((r) => r.id === 'rBot').position = 7;
  const io = scriptedIO(['1', '', 'good-token', 'abc', '1', '99', '4', 'YES', '', 'n', '']);
  const code = await main([], io, depsFor(fake, await tmp()));
  assert.equal(code, 0, io.output);
  assert.match(io.output, /Nothing was pasted/);
  assert.match(io.output, /not one of the numbers/);
  assert.match(io.output, /only numbers from the list/);
});

test('undo with a file that is not a backup', async () => {
  const dir = await tmp();
  const bogus = path.join(dir, 'x.json');
  await fs.writeFile(bogus, '{"hello":1}');
  const io = scriptedIO([], { interactive: false });
  const code = await main(['--undo', bogus], io, depsFor(new FakeDiscord(), dir, { DISCORD_TOKEN: 'good-token' }));
  assert.equal(code, 1);
  assert.match(io.output, /not a backup made by External Apps Lockdown/);
});

test('argument and input cleaning', () => {
  assert.throws(() => parseArgs(['--yes']), /needs --guild/);
  assert.throws(() => parseArgs(['--bogus']), /Unknown option/);
  assert.equal(parseArgs(['--guild', '1', '--mod-roles', 'none', '--yes']).yes, true);
  assert.equal(cleanToken('  "Bot abc.def"  '), 'abc.def');
  assert.equal(cleanPath("& 'C:\\Users\\me\\backup.json'"), 'C:\\Users\\me\\backup.json');
  if (process.platform !== 'win32') assert.equal(cleanPath('/tmp/my\\ file.json'), '/tmp/my file.json');
});

test('--help prints usage', async () => {
  const io = scriptedIO([]);
  assert.equal(await main(['--help'], io, {}), 0);
  assert.match(io.output, /--mod-roles/);
});
