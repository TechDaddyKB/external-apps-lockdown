// Tiny Discord REST client. No gateway connection is needed for this tool.
export const API_BASE = 'https://discord.com/api/v10';
export const VERSION = '1.0.0';

export class DiscordError extends Error {
  constructor(status, body, method, path) {
    super(`${method} ${path} failed: ${status} ${body?.message ?? ''}`.trim());
    this.status = status;
    this.code = body?.code;
    this.body = body;
  }
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createClient({
  token,
  fetch = globalThis.fetch,
  sleep = defaultSleep,
  baseUrl = API_BASE,
  maxRetries = 6,
}) {
  async function request(method, path, body, reason) {
    for (let attempt = 0; ; attempt++) {
      const headers = {
        Authorization: `Bot ${token}`,
        'User-Agent': `DiscordBot (https://github.com/external-apps-lockdown, ${VERSION})`,
      };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (reason) headers['X-Audit-Log-Reason'] = encodeURIComponent(reason);

      let res;
      try {
        res = await fetch(baseUrl + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (err) {
        if (attempt < 2) { await sleep(1500); continue; }
        const e = new Error(`Could not reach Discord (${err.message}). Check your internet connection.`);
        e.network = true;
        throw e;
      }

      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }

      if (res.status === 429 && attempt < maxRetries) {
        const seconds = Number(data?.retry_after ?? res.headers.get('retry-after') ?? 1);
        await sleep(Math.ceil(seconds * 1000) + 100);
        continue;
      }
      if (res.status >= 500 && attempt < 2) { await sleep(1500); continue; }
      if (!res.ok) throw new DiscordError(res.status, data, method, path);

      if (res.headers.get('x-ratelimit-remaining') === '0') {
        const after = Number(res.headers.get('x-ratelimit-reset-after'));
        if (after > 0) await sleep(Math.ceil(after * 1000));
      }
      return data;
    }
  }

  return {
    request,
    me: () => request('GET', '/users/@me'),
    application: () => request('GET', '/oauth2/applications/@me'),
    guilds: () => request('GET', '/users/@me/guilds'),
    guild: (g) => request('GET', `/guilds/${g}`),
    roles: (g) => request('GET', `/guilds/${g}/roles`),
    channels: (g) => request('GET', `/guilds/${g}/channels`),
    member: (g, u) => request('GET', `/guilds/${g}/members/${u}`),
    setRolePermissions: (g, r, permissions, reason) =>
      request('PATCH', `/guilds/${g}/roles/${r}`, { permissions }, reason),
    setOverwrite: (c, target, type, allow, deny, reason) =>
      request('PUT', `/channels/${c}/permissions/${target}`, { type, allow, deny }, reason),
    deleteOverwrite: (c, target, reason) =>
      request('DELETE', `/channels/${c}/permissions/${target}`, undefined, reason),
    leaveGuild: (g) => request('DELETE', `/users/@me/guilds/${g}`),
  };
}

export function inviteUrl(applicationId) {
  return `https://discord.com/oauth2/authorize?client_id=${applicationId}&scope=bot&permissions=8`;
}
