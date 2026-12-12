import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, DiscordError, inviteUrl } from '../src/discord.js';
import { FakeDiscord } from './fake-discord.js';

const noSleep = async () => {};

test('waits and retries when rate limited', async () => {
  const fake = new FakeDiscord({ rateLimitEvery: 2 });
  const slept = [];
  const c = createClient({ token: 'good-token', fetch: fake.fetch, sleep: async (ms) => slept.push(ms) });
  for (let i = 0; i < 4; i++) await c.setRolePermissions('g1', 'rMember', '0', 'test');
  assert.equal(slept.length, 3); // writes 2, 4 and 6 are rate limited
  assert.ok(slept.every((ms) => ms >= 10));
});

test('bad token raises a 401 DiscordError', async () => {
  const fake = new FakeDiscord();
  const c = createClient({ token: 'nope', fetch: fake.fetch, sleep: noSleep });
  await assert.rejects(c.me(), (e) => e instanceof DiscordError && e.status === 401);
});

test('sends audit log reason and JSON body', async () => {
  const fake = new FakeDiscord();
  const c = createClient({ token: 'good-token', fetch: fake.fetch, sleep: noSleep });
  await c.setRolePermissions('g1', 'rMember', '0', 'Some reason');
  const call = fake.calls.at(-1);
  assert.equal(call.headers['X-Audit-Log-Reason'], 'Some%20reason');
  assert.deepEqual(call.body, { permissions: '0' });
});

test('retries network errors then gives a friendly message', async () => {
  let n = 0;
  const c = createClient({ token: 't', fetch: async () => { n++; throw new Error('ENOTFOUND'); }, sleep: noSleep });
  await assert.rejects(c.me(), /internet connection/);
  assert.equal(n, 3);
});

test('invite link asks for Administrator in bot scope', () => {
  assert.equal(inviteUrl('123'), 'https://discord.com/oauth2/authorize?client_id=123&scope=bot&permissions=8');
});
