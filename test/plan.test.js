import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../src/plan.js';
import { has, USE_EXTERNAL_APPS } from '../src/permissions.js';
import { sampleServer } from './fake-discord.js';

const input = (mods = ['rMod'], s = sampleServer()) => ({
  guild: s.guild, roles: s.roles, channels: s.channels,
  botMember: { roles: s.members.bot1.roles }, modRoleIds: mods,
});

test('removes from @everyone and normal roles, grants moderators', () => {
  const plan = buildPlan(input());
  const byName = Object.fromEntries(plan.roleChanges.map((c) => [c.name, c]));
  assert.equal(byName['@everyone'].action, 'remove');
  assert.equal(byName['@everyone'].after, '2048', 'other bits kept');
  assert.equal(byName.Member.action, 'remove');
  assert.equal(byName.VIP.action, 'remove');
  assert.equal(byName.Moderator.action, 'grant');
  assert.ok(has(byName.Moderator.after, USE_EXTERNAL_APPS));
});

test('roles above the bot are blocked, bot roles skipped, admins flagged', () => {
  const plan = buildPlan(input());
  assert.deepEqual(plan.blockedRoles.map((r) => r.name), ['Head Admin']);
  assert.deepEqual(plan.skippedBotRoles.map((r) => r.name), ['MusicBot']);
  assert.deepEqual(plan.adminRoles.map((r) => r.name), ['Head Admin']);
  assert.equal(plan.botRoleName, 'Lockdown');
});

test('overrides: removes allows, keeps moderators, owner and denies', () => {
  const plan = buildPlan(input());
  const keys = plan.overwriteChanges.map((c) => `${c.channelId}:${c.targetId}`);
  assert.deepEqual(keys, ['cat1:g1', 'c1:g1', 'c2:rMember', 'c2:user9']);
  const memes = plan.overwriteChanges.find((c) => c.targetId === 'rMember');
  assert.equal(memes.after.allow, '2048');
  assert.equal(memes.after.deny, '1024');
  assert.equal(plan.overwriteChanges[0].channelName, 'category "Chat"');
});

test('no moderator roles: moderator overrides are removed too', () => {
  const plan = buildPlan(input([]));
  assert.ok(plan.overwriteChanges.some((c) => c.targetId === 'rMod'));
  assert.ok(!plan.roleChanges.some((c) => c.action === 'grant'));
});

test('moderator role that already has it is left alone', () => {
  const s = sampleServer();
  s.roles.find((r) => r.id === 'rMod').permissions = USE_EXTERNAL_APPS.toString();
  const plan = buildPlan(input(['rMod'], s));
  assert.ok(!plan.roleChanges.some((c) => c.name === 'Moderator'));
});
