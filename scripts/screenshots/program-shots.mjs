// Renders pictures of the program's window for the guide, from a REAL run of
// the program against an example server (the fake Discord used by the tests).
// Usage: node scripts/screenshots/program-shots.mjs   (needs chromium or google-chrome)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { main } from '../../src/cli.js';
import { createClient } from '../../src/discord.js';
import { FakeDiscord } from '../../test/fake-discord.js';
import { USE_EXTERNAL_APPS, ADMINISTRATOR } from '../../src/permissions.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = path.join(root, 'docs', 'images');
const U = USE_EXTERNAL_APPS.toString();
const base = (1n << 10n) | (1n << 11n) | (1n << 15n) | (1n << 16n);
const P = (b) => (base | b).toString();

const server = {
  guild: { id: '100', name: 'My Server', owner_id: '900' },
  roles: [
    { id: '100', name: '@everyone', position: 0, permissions: P(USE_EXTERNAL_APPS) },
    { id: '170', name: 'Lockdown', position: 1, managed: true, tags: { bot_id: 'bot1' }, permissions: ADMINISTRATOR.toString() },
    { id: '110', name: 'Member', position: 2, permissions: P(USE_EXTERNAL_APPS) },
    { id: '120', name: 'Level 10', position: 3, permissions: P(0n) },
    { id: '130', name: 'VIP', position: 4, permissions: P(USE_EXTERNAL_APPS) },
    { id: '140', name: 'Server Booster', position: 5, managed: true, tags: { premium_subscriber: null }, permissions: P(USE_EXTERNAL_APPS) },
    { id: '150', name: 'Moderator', position: 6, permissions: P(0n) },
    { id: '160', name: 'Admin', position: 7, permissions: (ADMINISTRATOR | USE_EXTERNAL_APPS).toString() },
  ],
  channels: [
    { id: '200', type: 4, name: 'Welcome', position: 0, permission_overwrites: [] },
    { id: '201', type: 0, name: 'rules', position: 1, parent_id: '200', permission_overwrites: [] },
    { id: '202', type: 4, name: 'Chat', position: 2, permission_overwrites: [{ id: '100', type: 0, allow: U, deny: '0' }] },
    { id: '203', type: 0, name: 'general', position: 3, parent_id: '202', permission_overwrites: [{ id: '100', type: 0, allow: U, deny: '0' }] },
    { id: '204', type: 0, name: 'memes', position: 4, parent_id: '202', permission_overwrites: [{ id: '110', type: 0, allow: P(USE_EXTERNAL_APPS), deny: '0' }] },
    { id: '205', type: 0, name: 'staff', position: 5, permission_overwrites: [{ id: '100', type: 0, allow: '0', deny: '1024' }, { id: '150', type: 0, allow: U, deny: '0' }] },
    { id: '206', type: 2, name: 'Hangout', position: 6, parent_id: '202', permission_overwrites: [{ id: '130', type: 0, allow: U, deny: '0' }] },
  ],
  members: { bot1: { roles: ['170'] } },
};
const fake = new FakeDiscord({ servers: [server], joined: [] });
fake.fetch = ((orig) => async (url, init) => {
  const r = await orig(url, init);
  // Friendlier names for the pictures.
  if (url.endsWith('/users/@me')) return new Response(JSON.stringify({ id: 'bot1', username: 'Lockdown' }), { status: 200 });
  if (url.endsWith('/oauth2/applications/@me')) return new Response(JSON.stringify({ id: '1312345678901234567' }), { status: 200 });
  return r;
})(fake.fetch.bind(fake));

// Record exactly what the person would see, split into screens.
const transcript = [];
const show = (t) => transcript.push(...String(t).split('\n'));
const answers = [
  ['Type 1, 2 or 3', '1'],
  ['Bot token:', null, 'secret'],
  ['Press Enter after you have added the bot', () => { fake.joined.add('100'); return ''; }],
  ['Type 1 and press Enter', '1', 'cut'],
  ['Type the number(s)', '2', 'cut'],
  ['Press Enter when done', () => { server.roles.find((r) => r.id === '170').position = 9; return ''; }, 'cut'],
  ['Type YES', 'YES', 'cut'],
  ['Remove the bot', '', 'cut'],
  ['Open the report now?', ''],
  ['Press Enter to close', ''],
];
const io = {
  interactive: true,
  print: show,
  async ask(q) { return this._answer(q, false); },
  async askSecret(q) { return this._answer(q, true); },
  async _answer(q, secret) {
    const [match, a, flag] = answers.shift();
    if (!q.includes(match)) throw new Error(`Expected prompt "${match}" but got "${q}"`);
    const value = typeof a === 'function' ? a() : a ?? 'token';
    const lines = q.split('\n');
    lines[lines.length - 1] += secret ? '' : `<b>${value}</b>`;
    show(lines.join('\n'));
    if (secret) show('\n(Got it: 72 characters, hidden for safety.)');
    return value;
  },
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eal-shots-'));
await main([], io, {
  env: {}, outputDir: 'C:\\Users\\You\\ExternalAppsLockdown',
  createClient: (token) => createClient({ token: 'good-token', fetch: fake.fetch, sleep: async () => {} }),
  openUrl: () => {}, now: () => new Date('2026-12-12T19:50:00Z'),
  // keep report/backup files out of the repo
  ...{ outputDir: tmp },
});

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/&lt;b&gt;(.*?)&lt;\/b&gt;/g, '<b class="typed">$1</b>');
const fixPaths = (s) => s.split(tmp).join('C:\\Users\\You\\ExternalAppsLockdown').replace(/\//g, (m, i, str) => (str.includes('ExternalAppsLockdown') && /ExternalAppsLockdown[\\/]/.test(str) ? '\\' : m));
function render(name, lines, highlight = []) {
  const body = lines.map((l) => {
    let html = esc(fixPaths(l));
    if (highlight.some((h) => l.includes(h))) html = `<span class="hl">${html}</span>`;
    return html;
  }).join('\n');
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#eef1f5;padding:24px;font-family:system-ui,sans-serif}
    .win{width:860px;border-radius:10px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.25);background:#0c0c0c}
    .bar{background:#2b2b2b;color:#ddd;font-size:13px;padding:9px 14px;display:flex;gap:8px;align-items:center}
    .bar i{width:12px;height:12px;border-radius:50%;background:#555;display:inline-block}
    pre{margin:0;padding:16px 18px;color:#d4d4d4;font:15px/1.45 'DejaVu Sans Mono',monospace;white-space:pre-wrap}
    .typed{color:#5fd7ff;font-weight:bold}
    .hl{background:#3a3a00;color:#ffe873}
  </style><div class="win"><div class="bar"><i></i><i></i><i></i>&nbsp;ExternalAppsLockdown</div><pre>${body}</pre></div>`;
  const htmlFile = path.join(tmp, `${name}.html`);
  fs.writeFileSync(htmlFile, html);
  const height = 110 + lines.length * 22;
  const browser = ['chromium', 'google-chrome-stable', 'google-chrome'].find((b) => { try { execFileSync('which', [b]); return true; } catch { return false; } });
  execFileSync(browser, ['--headless', '--disable-gpu', '--hide-scrollbars', `--window-size=910,${height}`, `--screenshot=${path.join(outDir, name + '.png')}`, `file://${htmlFile}`], { stdio: 'ignore' });
  console.log('wrote', `docs/images/${name}.png`);
}

// Cut the transcript into screens by the program's own headings.
const find = (text, from = 0) => {
  const i = transcript.findIndex((l, n) => n >= from && l.includes(text));
  if (i < 0) throw new Error(`Not in transcript: ${text}`);
  return i;
};
const slice = (fromText, toText) => {
  const a = find(fromText);
  return transcript.slice(a, find(toText, a) + 1);
};
render('program-1-start', slice('What do you want to do?', 'Connected as bot'), ['Type 1, 2 or 3', 'Bot token:']);
render('program-2-add-bot', slice('STEP 2', 'Press Enter after you have added the bot'), ['https://discord.com/oauth2']);
render('program-3-pick-server', slice('The bot is in these servers', 'Working on server'), ['Type 1 and press Enter']);
render('program-4-moderators', slice('STEP 3', 'Moderator role(s):'), ['Type the number(s)']);
render('program-5-move-role', slice("The bot's role", 'Press Enter when done'), ['Drag "Lockdown"']);
const review = slice('Here is what will change', 'Type YES');
render('program-6-review', ['-'.repeat(64), ...review], ['Type YES']);
render('program-7-making-changes', slice('Backup saved', 'Remove the bot'), ['DONE!']);
render('program-8-report', slice('The bot has left', 'Press Enter to close'), ['A report of everything']);
