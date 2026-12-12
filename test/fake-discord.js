// An in-memory imitation of the parts of the Discord API this tool uses.
// It enforces the same rules Discord does: valid token, role hierarchy,
// membership, and it can simulate rate limits.
import { USE_EXTERNAL_APPS, ADMINISTRATOR } from '../src/permissions.js';

const UEA = USE_EXTERNAL_APPS.toString();
const BOTH = (USE_EXTERNAL_APPS | (1n << 11n)).toString(); // external apps + send messages

export function sampleServer() {
  return {
    guild: { id: 'g1', name: 'Cool Server', owner_id: 'owner1' },
    roles: [
      { id: 'g1', name: '@everyone', position: 0, permissions: BOTH, managed: false },
      { id: 'rMember', name: 'Member', position: 1, permissions: UEA, managed: false },
      { id: 'rMod', name: 'Moderator', position: 2, permissions: '0', managed: false },
      { id: 'rVip', name: 'VIP', position: 3, permissions: UEA, managed: false },
      { id: 'rOtherBot', name: 'MusicBot', position: 4, permissions: UEA, managed: true, tags: { bot_id: 'music' } },
      { id: 'rBooster', name: 'Server Booster', position: 4, permissions: UEA, managed: true, tags: { premium_subscriber: null } },
      { id: 'rBot', name: 'Lockdown', position: 5, permissions: ADMINISTRATOR.toString(), managed: true, tags: { bot_id: 'bot1' } },
      { id: 'rAdmin', name: 'Head Admin', position: 6, permissions: (ADMINISTRATOR | USE_EXTERNAL_APPS).toString(), managed: false },
    ],
    channels: [
      { id: 'cat1', type: 4, name: 'Chat', position: 0, permission_overwrites: [
        { id: 'g1', type: 0, allow: UEA, deny: '0' },
        { id: 'rMod', type: 0, allow: UEA, deny: '0' },
      ] },
      { id: 'c1', type: 0, name: 'general', position: 1, parent_id: 'cat1', permission_overwrites: [
        { id: 'g1', type: 0, allow: UEA, deny: '0' },
        { id: 'rMod', type: 0, allow: UEA, deny: '0' },
      ] },
      { id: 'c2', type: 0, name: 'memes', position: 2, permission_overwrites: [
        { id: 'rMember', type: 0, allow: BOTH, deny: '1024' },
        { id: 'user9', type: 1, allow: UEA, deny: '0' },
        { id: 'owner1', type: 1, allow: UEA, deny: '0' },
      ] },
      { id: 'c3', type: 2, name: 'Voice', position: 3, permission_overwrites: [
        { id: 'g1', type: 0, allow: '0', deny: UEA },
      ] },
    ],
    members: { bot1: { roles: ['rBot'] } },
  };
}

export class FakeDiscord {
  constructor({ token = 'good-token', servers = [sampleServer()], joined = ['g1'], rateLimitEvery = 0 } = {}) {
    this.token = token;
    this.servers = new Map(servers.map((s) => [s.guild.id, s]));
    this.joined = new Set(joined);
    this.rateLimitEvery = rateLimitEvery;
    this.calls = [];
    this.writes = 0;
    this.fetch = this.fetch.bind(this);
  }

  reply(status, body, headers = {}) {
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status, headers: { 'content-type': 'application/json', ...headers },
    });
  }

  server(id) {
    const s = this.servers.get(id);
    return s && this.joined.has(id) ? s : null;
  }

  async fetch(url, init = {}) {
    const method = init.method ?? 'GET';
    const p = new URL(url).pathname.replace(/^\/api\/v10/, '');
    const body = init.body ? JSON.parse(init.body) : undefined;
    this.calls.push({ method, path: p, body, headers: init.headers });

    if (init.headers?.Authorization !== `Bot ${this.token}`) return this.reply(401, { message: '401: Unauthorized', code: 0 });

    if (method !== 'GET' && this.rateLimitEvery) {
      this.writes++;
      if (this.writes % this.rateLimitEvery === 0) {
        return this.reply(429, { message: 'You are being rate limited.', retry_after: 0.01, global: false });
      }
    }

    let m;
    if (method === 'GET' && p === '/users/@me') return this.reply(200, { id: 'bot1', username: 'Lockdown' });
    if (method === 'GET' && p === '/oauth2/applications/@me') return this.reply(200, { id: 'app1', name: 'Lockdown' });
    if (method === 'GET' && p === '/users/@me/guilds') {
      return this.reply(200, [...this.joined].map((id) => ({ id, name: this.servers.get(id).guild.name })));
    }
    if ((m = p.match(/^\/users\/@me\/guilds\/(\w+)$/)) && method === 'DELETE') {
      if (!this.joined.delete(m[1])) return this.reply(404, { message: 'Unknown Guild', code: 10004 });
      return this.reply(204);
    }
    if ((m = p.match(/^\/guilds\/(\w+)(\/.*)?$/))) {
      const s = this.server(m[1]);
      if (!s) return this.reply(404, { message: 'Unknown Guild', code: 10004 });
      const rest = m[2] ?? '';
      if (method === 'GET' && rest === '') return this.reply(200, s.guild);
      if (method === 'GET' && rest === '/roles') return this.reply(200, structuredClone(s.roles));
      if (method === 'GET' && rest === '/channels') return this.reply(200, structuredClone(s.channels));
      let match;
      if (method === 'GET' && (match = rest.match(/^\/members\/(\w+)$/))) {
        const mem = s.members[match[1]];
        return mem ? this.reply(200, { user: { id: match[1] }, ...structuredClone(mem) }) : this.reply(404, { code: 10007, message: 'Unknown Member' });
      }
      if (method === 'PATCH' && (match = rest.match(/^\/roles\/(\w+)$/))) {
        const role = s.roles.find((x) => x.id === match[1]);
        if (!role) return this.reply(404, { code: 10011, message: 'Unknown Role' });
        const idx = (r) => s.roles.indexOf(r); // array order stands in for creation order
        const above = (a, b) => a.position > b.position || (a.position === b.position && idx(a) < idx(b));
        const botTop = s.members.bot1.roles.map((id) => s.roles.find((x) => x.id === id)).reduce((t, r) => (above(r, t) ? r : t));
        if (role.id !== s.guild.id && !above(botTop, role)) return this.reply(403, { code: 50013, message: 'Missing Permissions' });
        role.permissions = String(body.permissions);
        return this.reply(200, role);
      }
    }
    if ((m = p.match(/^\/channels\/(\w+)\/permissions\/(\w+)$/)) && method === 'DELETE') {
      for (const s of this.servers.values()) {
        const ch = s.channels.find((c) => c.id === m[1]);
        if (!ch) continue;
        ch.permission_overwrites = ch.permission_overwrites.filter((o) => o.id !== m[2]);
        return this.reply(204);
      }
      return this.reply(404, { code: 10003, message: 'Unknown Channel' });
    }
    if ((m = p.match(/^\/channels\/(\w+)\/permissions\/(\w+)$/)) && method === 'PUT') {
      for (const s of this.servers.values()) {
        const ch = s.channels.find((c) => c.id === m[1]);
        if (!ch) continue;
        if (!this.joined.has(s.guild.id)) return this.reply(403, { code: 50001, message: 'Missing Access' });
        const ow = { id: m[2], type: body.type, allow: String(body.allow), deny: String(body.deny) };
        const i = ch.permission_overwrites.findIndex((o) => o.id === m[2]);
        if (i >= 0) ch.permission_overwrites[i] = ow; else ch.permission_overwrites.push(ow);
        return this.reply(204);
      }
      return this.reply(404, { code: 10003, message: 'Unknown Channel' });
    }
    return this.reply(404, { message: `Fake has no route for ${method} ${p}`, code: 0 });
  }
}

// Scripted stand-in for the terminal: answers come from a list.
// An answer may be a function (run for side effects) that returns the text.
export function scriptedIO(answers, { interactive = true } = {}) {
  const queue = [...answers];
  const lines = [];
  const questions = [];
  const next = async (q) => {
    questions.push(q);
    if (!queue.length) throw new Error(`No scripted answer left for question: ${q}\n--- output so far ---\n${lines.join('\n')}`);
    const a = queue.shift();
    return typeof a === 'function' ? a() : a;
  };
  return {
    interactive,
    lines,
    questions,
    remaining: queue,
    print: (t = '') => lines.push(...String(t).split('\n')),
    ask: next,
    askSecret: next,
    get output() { return lines.join('\n'); },
  };
}
