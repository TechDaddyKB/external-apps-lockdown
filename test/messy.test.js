// Cases seen on older servers with years of messy role management.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../src/plan.js';
import { applyPlan, undoBackup, makeBackup } from '../src/apply.js';
import { createClient } from '../src/discord.js';
import { USE_EXTERNAL_APPS as U, ADMINISTRATOR, has } from '../src/permissions.js';
import { FakeDiscord } from './fake-discord.js';

const SEND = 1n << 11n, VIEW = 1n << 10n;

function messyServer() {
  const roles = [
    { id: 'g', name: '@everyone', position: 0, permissions: String(U | SEND | VIEW) },
    { id: 'booster', name: 'Server Booster', position: 3, managed: true, tags: { premium_subscriber: null }, permissions: String(U) },
    { id: 'twitch', name: 'Twitch Sub', position: 2, managed: true, tags: { integration_id: 'i1' }, permissions: String(U | SEND) },
    { id: '5', name: 'Same Position As Bot', position: 9, permissions: String(U) },
    { id: 'mod1', name: 'Mods', position: 5, permissions: '0' },
    { id: 'mod2', name: 'Helpers', position: 4, permissions: String(U) },
    { id: 'modHigh', name: 'Senior Mods', position: 12, permissions: '0' },
    { id: '7', name: 'Lockdown', position: 9, managed: true, tags: { bot_id: 'bot1' }, permissions: String(ADMINISTRATOR) },
    { id: 'extra', name: 'Extra role given to bot', position: 1, permissions: String(U) },
  ];
  const channels = [
    { id: 'stale', type: 0, name: 'old-channel', position: 1, permission_overwrites: [
      { id: 'deletedRole', type: 0, allow: String(U), deny: '0' },    // role that no longer exists
      { id: 'leftUser', type: 1, allow: String(U | SEND), deny: '0' }, // member who left
      { id: 'mod1', type: 0, allow: '0', deny: String(U) },           // moderator deny is kept
    ] },
    { id: 'forum', type: 15, name: 'forum', position: 2, permission_overwrites: [{ id: 'g', type: 0, allow: String(U), deny: String(SEND) }] },
    { id: 'stage', type: 13, name: 'stage', position: 3, permission_overwrites: [{ id: 'twitch', type: 0, allow: String(U), deny: '0' }] },
  ];
  return { guild: { id: 'g', name: 'Messy', owner_id: 'owner' }, roles, channels, members: { bot1: { roles: ['7', 'extra'] } } };
}

test('booster and integration roles ARE changed, bot roles are not', () => {
  const s = messyServer();
  const plan = buildPlan({ ...s, botMember: s.members.bot1, modRoleIds: ['mod1', 'mod2'] });
  const names = plan.roleChanges.map((c) => c.name);
  assert.ok(names.includes('Server Booster'));
  assert.ok(names.includes('Twitch Sub'));
  assert.ok(!names.includes('Lockdown'));
  assert.ok(names.includes('Extra role given to bot'), 'normal roles given to the bot are still changed');
  assert.deepEqual(plan.skippedBotRoles.map((r) => r.name), []);
});

test('position ties are broken like Discord: the older role (smaller ID) is higher', () => {
  const guild = { id: '1', name: 'T', owner_id: 'o' };
  const roles = [
    { id: '1', name: '@everyone', position: 0, permissions: '0' },
    { id: '100', name: 'Older', position: 1, permissions: String(U) },
    { id: '200', name: 'Bot', position: 1, managed: true, tags: { bot_id: 'b' }, permissions: '8' },
    { id: '300', name: 'Newer', position: 1, permissions: String(U) },
  ];
  const plan = buildPlan({ guild, roles, channels: [], botMember: { roles: ['200'] }, modRoleIds: [] });
  assert.deepEqual(plan.roleChanges.map((r) => r.name), ['Newer']);
  assert.deepEqual(plan.blockedRoles.map((r) => r.name), ['Older']);
});

test('a role at the same position as the bot, and a moderator role above it, are reported as blocked', () => {
  const s = messyServer();
  const plan = buildPlan({ ...s, botMember: s.members.bot1, modRoleIds: ['mod1', 'modHigh'] });
  assert.deepEqual(plan.blockedRoles.map((r) => r.name).sort(), ['Same Position As Bot', 'Senior Mods']);
});

test('stale overrides (deleted role, member who left) are cleaned; moderator denies kept', () => {
  const s = messyServer();
  const plan = buildPlan({ ...s, botMember: s.members.bot1, modRoleIds: ['mod1'] });
  const stale = plan.overwriteChanges.filter((c) => c.channelId === 'stale');
  assert.deepEqual(stale.map((c) => [c.targetId, c.action]), [['deletedRole', 'delete'], ['leftUser', 'edit']]);
  assert.equal(stale[0].targetName, 'role deletedRole (deleted role)');
  assert.equal(plan.overwriteChanges.find((c) => c.channelId === 'forum').action, 'edit', 'deny kept so not deleted');
});

function randomPerms(rand) {
  let p = 0n;
  for (let b = 0n; b < 52n; b++) if (rand() < 0.3) p |= 1n << b;
  return p & ~ADMINISTRATOR;
}

test('randomized servers: only the Use External Apps bit ever changes, and undo is exact', async () => {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let round = 0; round < 25; round++) {
    const roles = [{ id: 'g', name: '@everyone', position: 0, permissions: String(randomPerms(rand)) }];
    for (let i = 1; i <= 30; i++) roles.push({ id: `r${i}`, name: `role ${i}`, position: i, permissions: String(randomPerms(rand)) });
    roles.push({ id: 'bot', name: 'Lockdown', position: 99, managed: true, tags: { bot_id: 'bot1' }, permissions: String(ADMINISTRATOR) });
    const channels = [];
    for (let c = 0; c < 40; c++) {
      const ows = [];
      for (const r of roles) {
        if (rand() < 0.15) {
          const allow = randomPerms(rand);
          ows.push({ id: r.id, type: 0, allow: String(allow), deny: String(randomPerms(rand) & ~allow) });
        }
      }
      if (rand() < 0.3) ows.push({ id: `u${c}`, type: 1, allow: String(rand() < 0.5 ? U : 0n), deny: '0' });
      if (rand() < 0.2) ows.push({ id: 'owner', type: 1, allow: String(U), deny: '0' });
      channels.push({ id: `c${c}`, type: c % 7 === 0 ? 4 : 0, name: `ch${c}`, position: c, permission_overwrites: ows });
    }
    const server = { guild: { id: 'g', name: 'Rand', owner_id: 'owner' }, roles, channels, members: { bot1: { roles: ['bot'] } } };
    const original = structuredClone(server);
    const fake = new FakeDiscord({ servers: [server], joined: ['g'], rateLimitEvery: 7 });
    const client = createClient({ token: 'good-token', fetch: fake.fetch, sleep: async () => {} });
    const mods = ['r3', 'r17'];

    const plan = buildPlan({ ...server, botMember: server.members.bot1, modRoleIds: mods });
    const backup = makeBackup({ guild: server.guild, plan, modRoleIds: mods, version: 't', createdAt: 't' });
    const res = await applyPlan(client, 'g', plan);
    assert.equal(res.failed.length, 0);

    // Only the one bit changed anywhere; everything else identical.
    for (const r of server.roles) {
      const before = BigInt(original.roles.find((x) => x.id === r.id).permissions);
      assert.equal((BigInt(r.permissions) ^ before) & ~U, 0n, `role ${r.id} other bits changed`);
      if (r.id !== 'bot') assert.equal(has(r.permissions, U), mods.includes(r.id), `role ${r.id}`);
    }
    for (const ch of server.channels) {
      const orig = original.channels.find((x) => x.id === ch.id).permission_overwrites;
      for (const o of orig) {
        const now = ch.permission_overwrites.find((x) => x.id === o.id);
        const keep = (o.type === 0 && mods.includes(o.id)) || (o.type === 1 && o.id === 'owner');
        if (!now) { assert.equal((BigInt(o.allow) & ~U) | BigInt(o.deny), 0n, 'only empty overrides deleted'); continue; }
        assert.equal(now.deny, o.deny, 'deny never changes');
        assert.equal((BigInt(now.allow) ^ BigInt(o.allow)) & ~U, 0n, 'other allow bits unchanged');
        if (!keep) assert.equal(has(now.allow, U), false);
        else assert.equal(now.allow, o.allow);
      }
      assert.equal(ch.permission_overwrites.length <= orig.length, true, 'no overrides added');
    }
    const again = buildPlan({ ...server, botMember: server.members.bot1, modRoleIds: mods });
    assert.equal(again.roleChanges.length + again.overwriteChanges.length, 0, 'second run has nothing to do');

    const undo = await undoBackup(client, backup);
    assert.equal(undo.failed.length, 0);
    const sortOw = (chs) => chs.map((c) => ({ ...c, permission_overwrites: [...c.permission_overwrites].sort((a, b) => a.id.localeCompare(b.id)) }));
    assert.deepEqual(server.roles, original.roles);
    assert.deepEqual(sortOw(server.channels), sortOw(original.channels));
  }
});

test('a big server (250 roles, 500 channels) with heavy rate limiting finishes', async () => {
  const roles = [{ id: 'g', name: '@everyone', position: 0, permissions: String(U) }];
  for (let i = 1; i < 249; i++) roles.push({ id: `r${i}`, name: `r${i}`, position: i, permissions: String(U) });
  roles.push({ id: 'bot', name: 'Lockdown', position: 300, managed: true, tags: { bot_id: 'bot1' }, permissions: '8' });
  const channels = Array.from({ length: 500 }, (_, i) => ({ id: `c${i}`, type: 0, name: `c${i}`, position: i,
    permission_overwrites: [{ id: 'g', type: 0, allow: String(U), deny: '0' }] }));
  const server = { guild: { id: 'g', name: 'Big', owner_id: 'o' }, roles, channels, members: { bot1: { roles: ['bot'] } } };
  const fake = new FakeDiscord({ servers: [server], joined: ['g'], rateLimitEvery: 3 });
  const client = createClient({ token: 'good-token', fetch: fake.fetch, sleep: async () => {} });
  const plan = buildPlan({ ...server, botMember: server.members.bot1, modRoleIds: [] });
  assert.equal(plan.roleChanges.length + plan.overwriteChanges.length, 749);
  const res = await applyPlan(client, 'g', plan);
  assert.equal(res.failed.length, 0);
  assert.ok(server.roles.every((r) => r.id === 'bot' || !has(r.permissions, U)));
});
