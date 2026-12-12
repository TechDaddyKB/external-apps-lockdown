import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createClient, inviteUrl, VERSION, DiscordError } from './discord.js';
import { buildPlan, totalChanges, botTopRole, isBotRole, compareRoles } from './plan.js';
import { applyPlan, undoBackup, makeBackup, validateBackup, describeError } from './apply.js';
import { buildReport, buildUndoReport, reportFileName } from './report.js';

const LINE = '-'.repeat(64);

export const HELP = `External Apps Lockdown ${VERSION}

Turns off Discord's "Use External Apps" permission for everyone except the
server owner and the moderator role(s) you pick, then removes the bot.

Just run the program with no options and follow the questions.

Options (for advanced users):
  --guild <id>         Server ID to work on
  --mod-roles <ids>    Moderator role ID(s), comma separated ("none" for none)
  --dry-run            Only show what would change (a report is still saved)
  --yes                Do not ask for confirmation (needs --guild and --mod-roles)
  --stay               Do not remove the bot from the server afterwards
  --undo <file>        Put everything back using a backup file
  --output-dir <dir>   Where reports and backups are saved
                       (default: a folder called ExternalAppsLockdown in your home folder)
  --help               Show this help

The bot token is read from the DISCORD_TOKEN environment variable, or asked for.`;

export function parseArgs(argv) {
  const args = { dryRun: false, yes: false, stay: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new UsageError(`${a} needs a value`);
      return v;
    };
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--yes' || a === '-y') args.yes = true;
    else if (a === '--stay') args.stay = true;
    else if (a === '--guild') args.guild = next();
    else if (a === '--mod-roles') args.modRoles = next();
    else if (a === '--undo') args.undo = next();
    else if (a === '--output-dir' || a === '--backup-dir') args.outputDir = next();
    else throw new UsageError(`Unknown option: ${a}`);
  }
  if (args.yes && !args.undo && (!args.guild || args.modRoles === undefined)) {
    throw new UsageError('--yes needs --guild and --mod-roles');
  }
  return args;
}

class UsageError extends Error {}
class StopError extends Error {}

export function cleanToken(raw) {
  return String(raw ?? '').trim().replace(/^["']|["']$/g, '').replace(/^Bot\s+/i, '').trim();
}

export function cleanPath(raw) {
  // Handles paths pasted or dragged in from Windows, macOS and Linux terminals.
  let p = String(raw ?? '').trim();
  if (p.startsWith('& ')) p = p.slice(2).trim();
  p = p.replace(/^["']|["']$/g, '');
  if (process.platform !== 'win32') p = p.replace(/\\ /g, ' ');
  if (p.startsWith('~')) p = path.join(os.homedir(), p.slice(1));
  return p;
}

const isYes = (s) => /^(y|yes)$/i.test(String(s).trim());

export async function main(argv, io, deps = {}) {
  const env = deps.env ?? process.env;
  // DISCORD_API_BASE exists only so the built program can be tested against a fake server.
  const makeClient = deps.createClient ?? ((token) => createClient({ token, ...(env.DISCORD_API_BASE ? { baseUrl: env.DISCORD_API_BASE } : {}) }));
  const open = deps.openUrl ?? (() => {});
  const now = deps.now ?? (() => new Date());
  const print = io.print;
  let args;

  try {
    args = parseArgs(argv);
  } catch (err) {
    print(err.message);
    print('Run with --help to see the options.');
    return 1;
  }
  if (args.help) { print(HELP); return 0; }

  const interactive = io.interactive && !args.yes;
  const outputDir = args.outputDir ?? deps.outputDir ?? path.join(os.homedir(), 'ExternalAppsLockdown');
  const saveFile = async (name, text) => {
    await fs.mkdir(outputDir, { recursive: true });
    const file = path.join(outputDir, name);
    await fs.writeFile(file, text);
    return file;
  };

  const pressEnter = async (msg = 'Press Enter to continue...') => {
    if (interactive) await io.ask(msg);
  };

  try {
    print(LINE);
    print(`  External Apps Lockdown ${VERSION}`);
    print('  Turns off "Use External Apps" for everyone except the owner');
    print('  and your moderators, then removes itself from your server.');
    print(LINE);

    let mode = args.undo ? 'undo' : 'lockdown';
    if (!args.undo && interactive) {
      print('');
      print('What do you want to do?');
      print('  1) Lock down my server (turn the permission off)');
      print('  2) Check only: show what would change, and save a report (changes nothing)');
      print('  3) Undo a previous lockdown using a backup file');
      for (;;) {
        const choice = (await io.ask('Type 1, 2 or 3 and press Enter [1]: ')).trim();
        if (choice === '' || choice === '1') break;
        if (choice === '2') { args.dryRun = true; break; }
        if (choice === '3') { mode = 'undo'; break; }
        print('Please type 1, 2 or 3.');
      }
    }

    let backup;
    if (mode === 'undo') backup = await loadBackupFile(args.undo, io, interactive);

    const { client, me, app } = await connect(io, env, makeClient, interactive);

    const ctx = { io, args, client, me, app, open, interactive, saveFile, now };
    const { code, report } = mode === 'undo'
      ? await runUndo({ ...ctx, backup })
      : await runLockdown(ctx);

    if (report) {
      print('');
      print('A report of everything was saved here:');
      print(`  ${report}`);
      if (interactive) {
        const answer = await io.ask('Open the report now? (Y/n): ');
        if (answer.trim() === '' || isYes(answer)) open(report);
      }
    }
    await pressEnter('\nPress Enter to close this window...');
    return code;
  } catch (err) {
    if (err instanceof StopError) {
      print('');
      print(err.message);
      await pressEnter('\nPress Enter to close this window...');
      return 0;
    }
    print('');
    print('Something went wrong:');
    print(`  ${err instanceof DiscordError ? describeError(err) + ` (${err.message})` : err.message}`);
    print('See the Troubleshooting guide on the project page for help.');
    await pressEnter('\nPress Enter to close this window...');
    return 1;
  }
}

async function loadBackupFile(given, io, interactive) {
  let file = given;
  for (;;) {
    if (!file) {
      if (!interactive) throw new Error('No backup file given. Use --undo <file>.');
      io.print('');
      io.print('Drag the backup file into this window (or type its full path), then press Enter.');
      file = await io.ask('Backup file: ');
    }
    try {
      const data = validateBackup(JSON.parse(await fs.readFile(cleanPath(file), 'utf8')));
      data.sourceFile = path.resolve(cleanPath(file));
      io.print(`Loaded backup for server "${data.guild.name}" made ${data.createdAt}.`);
      return data;
    } catch (err) {
      const msg = err.code === 'ENOENT' ? 'That file could not be found.' : err instanceof SyntaxError ? 'That file is not a backup file.' : err.message;
      if (!interactive) throw new Error(msg, { cause: err });
      io.print(msg);
      file = null;
    }
  }
}

async function connect(io, env, makeClient, interactive) {
  let token = cleanToken(env.DISCORD_TOKEN);
  if (!token && !interactive) throw new Error('Set the DISCORD_TOKEN environment variable.');
  if (!token) {
    io.print('');
    io.print('STEP 1: Paste your bot token.');
    io.print('  (Copy it from the Discord Developer Portal, then right-click or');
    io.print('   press Ctrl+V / Cmd+V here. It stays hidden while you paste, so nobody can see it.)');
  }
  for (;;) {
    if (!token) token = cleanToken(await io.askSecret('Bot token: '));
    if (!token) { io.print('Nothing was pasted. Try again.'); continue; }
    const client = makeClient(token);
    try {
      const me = await client.me();
      const app = await client.application();
      io.print(`Connected as bot "${me.username}".`);
      return { client, me, app };
    } catch (err) {
      if (err instanceof DiscordError && err.status === 401) {
        if (!interactive) throw new Error('Discord did not accept that token.', { cause: err });
        io.print('Discord did not accept that token. Make sure you copied the whole');
        io.print('thing (use "Reset Token" in the Developer Portal to get a fresh one).');
        token = '';
        continue;
      }
      throw err;
    }
  }
}

async function pickGuild({ io, args, client, app, open, interactive, wantedId }) {
  const link = inviteUrl(app.id);
  let opened = false;
  for (;;) {
    const guilds = await client.guilds();
    const target = wantedId ?? args.guild;
    if (target) {
      const g = guilds.find((x) => x.id === target);
      if (g) return g;
      if (!interactive) throw new Error(`The bot is not in server ${target}. Invite it first: ${link}`);
      io.print('');
      io.print('The bot needs to be in that server first. Open this link, pick the server,');
      io.print('and click "Authorize":');
      io.print(`  ${link}`);
      if (!opened) { open(link); opened = true; }
      await io.ask('Press Enter after you have added the bot...');
      continue;
    }
    io.print('');
    io.print('STEP 2: Add the bot to your server.');
    if (guilds.length === 0) {
      io.print('Open this link (it may already have opened in your browser), choose your');
      io.print('server, and click "Continue" then "Authorize":');
      io.print(`  ${link}`);
      if (!opened) { open(link); opened = true; }
      if (!interactive) throw new Error('The bot is not in any server yet.');
      await io.ask('Press Enter after you have added the bot...');
      continue;
    }
    io.print('The bot is in these servers:');
    guilds.forEach((g, i) => io.print(`  ${i + 1}) ${g.name}`));
    io.print(`Not listed? Add the bot with this link, then just press Enter to refresh:`);
    io.print(`  ${link}`);
    const answer = await io.ask(guilds.length === 1 ? 'Type 1 and press Enter: ' : `Type a number (1-${guilds.length}) and press Enter: `);
    const n = Number(answer);
    if (Number.isInteger(n) && n >= 1 && n <= guilds.length) return guilds[n - 1];
    if (answer) io.print('That is not one of the numbers in the list.');
  }
}

async function loadServer(client, guildId, botId) {
  const [guild, roles, channels, botMember] = await Promise.all([
    client.guild(guildId), client.roles(guildId), client.channels(guildId), client.member(guildId, botId),
  ]);
  return { guild, roles, channels, botMember };
}

async function pickModRoles({ io, args, server }) {
  const { guild, roles } = server;
  if (args.modRoles !== undefined) {
    if (/^none$/i.test(args.modRoles.trim())) return [];
    const ids = args.modRoles.split(',').map((s) => s.trim()).filter(Boolean);
    const unknown = ids.filter((id) => !roles.some((r) => r.id === id));
    if (unknown.length) throw new Error(`These role IDs are not in the server: ${unknown.join(', ')}`);
    return ids;
  }
  const choices = roles.filter((r) => r.id !== guild.id && !isBotRole(r)).sort((a, b) => compareRoles(b, a));
  io.print('');
  io.print('STEP 3: Which role(s) are your moderators? They will KEEP the permission.');
  choices.forEach((r, i) => io.print(`  ${i + 1}) ${r.name}`));
  io.print('  0) No moderator role (only the owner keeps it)');
  for (;;) {
    const answer = await io.ask('Type the number(s), separated by commas (example: 2 or 2,5): ');
    if (answer.trim() === '0') return [];
    const nums = answer.split(',').map((s) => Number(s.trim()));
    if (nums.length && nums.every((n) => Number.isInteger(n) && n >= 1 && n <= choices.length)) {
      const picked = [...new Set(nums)].map((n) => choices[n - 1]);
      io.print(`Moderator role(s): ${picked.map((r) => r.name).join(', ')}`);
      return picked.map((r) => r.id);
    }
    io.print('Please type only numbers from the list.');
  }
}

function printPlan(io, plan) {
  io.print('');
  io.print(LINE);
  io.print('  Here is what will change');
  io.print(LINE);
  const removes = plan.roleChanges.filter((c) => c.action === 'remove');
  const grants = plan.roleChanges.filter((c) => c.action === 'grant');
  io.print(`Roles losing the permission: ${removes.length}`);
  removes.forEach((c) => io.print(`  - ${c.name}`));
  if (grants.length) {
    io.print(`Moderator roles getting the permission: ${grants.length}`);
    grants.forEach((c) => io.print(`  + ${c.name}`));
  }
  const byChannel = new Map();
  for (const c of plan.overwriteChanges) {
    if (!byChannel.has(c.channelName)) byChannel.set(c.channelName, []);
    byChannel.get(c.channelName).push(c.targetName);
  }
  io.print(`Channel/category overrides to turn off: ${plan.overwriteChanges.length} (in ${byChannel.size} channels/categories)`);
  [...byChannel].slice(0, 40).forEach(([ch, targets]) => io.print(`  - ${ch}: ${targets.join(', ')}`));
  if (byChannel.size > 40) io.print(`  ...and ${byChannel.size - 40} more channels (all listed in the backup file)`);
  if (plan.blockedRoles.length) {
    io.print(`Roles that will NOT be changed (they are above the bot's role): ${plan.blockedRoles.length}`);
    plan.blockedRoles.forEach((c) => io.print(`  x ${c.name}${c.action === 'grant' ? ' (moderator role, would have been given the permission)' : ''}`));
  }
  if (plan.skippedBotRoles.length) {
    io.print(`Bot roles left alone (bots do not use this): ${plan.skippedBotRoles.map((r) => r.name).join(', ')}`);
  }
  if (plan.adminRoles.length) {
    io.print('');
    io.print('WARNING: these roles have "Administrator", which ignores every permission');
    io.print('setting, including this one. Anyone with them can still use external apps:');
    plan.adminRoles.forEach((r) => io.print(`  ! ${r.name}`));
    io.print('Only give Administrator to people you fully trust.');
  }
}

async function ensureHierarchy({ io, client, guildId, botId, modRoleIds, interactive }) {
  for (;;) {
    const server = await loadServer(client, guildId, botId);
    const plan = buildPlan({ ...server, modRoleIds });
    if (!plan.blockedRoles.length) return { server, plan };
    const botRole = botTopRole(server.roles, server.botMember)?.name ?? 'the bot';
    io.print('');
    io.print(`The bot's role ("${botRole}") is below some roles, so Discord will not let`);
    io.print('it change them, even with Administrator:');
    plan.blockedRoles.forEach((r) => io.print(`  - ${r.name}`));
    if (!interactive) {
      io.print('Continuing without changing those roles.');
      return { server, plan };
    }
    io.print('');
    io.print('To fix it (the server owner can always do this):');
    io.print('  1. In Discord, open Server Settings > Roles.');
    io.print(`  2. Drag "${botRole}" to the very TOP of the list.`);
    io.print('  3. If a bar asks you to save, click "Save Changes".');
    const answer = await io.ask('Press Enter when done (or type SKIP to leave those roles as they are): ');
    if (/^skip$/i.test(answer.trim())) return { server, plan };
  }
}

async function offerLeave({ io, args, client, guild, interactive }) {
  if (args.stay) {
    io.print('The bot is staying in the server (--stay).');
    return;
  }
  let leave = true;
  if (interactive) {
    const answer = await io.ask(`\nRemove the bot from "${guild.name}" now? (Y/n): `);
    leave = answer.trim() === '' || isYes(answer);
  }
  if (!leave) {
    io.print('The bot is still in your server. You can kick it any time.');
    return;
  }
  await client.leaveGuild(guild.id);
  io.print(`The bot has left "${guild.name}".`);
}

function printProgress(io) {
  return ({ index, total, label, ok, error }) =>
    io.print(`  [${index}/${total}] ${ok ? 'OK  ' : 'FAIL'} ${label}${ok ? '' : ` -> ${error}`}`);
}

async function runLockdown({ io, args, client, me, app, open, interactive, saveFile, now }) {
  const partial = await pickGuild({ io, args, client, app, open, interactive });
  let server = await loadServer(client, partial.id, me.id);
  io.print(`Working on server "${server.guild.name}".`);

  const modRoleIds = await pickModRoles({ io, args, server });
  const checked = await ensureHierarchy({ io, client, guildId: server.guild.id, botId: me.id, modRoleIds, interactive });
  server = checked.server;
  const { plan } = checked;
  const { guild } = server;
  const modRoleNames = modRoleIds.map((id) => server.roles.find((r) => r.id === id)?.name ?? id);
  const base = { guild, modRoleNames, version: VERSION };
  const saveReport = (kind, extra = {}) => {
    const createdAt = now().toISOString();
    return saveFile(reportFileName(kind, guild.name, createdAt), buildReport({ ...base, kind, plan, createdAt, ...extra }));
  };

  printPlan(io, plan);
  if (totalChanges(plan) === 0) {
    io.print('');
    io.print('Nothing needs changing. Your server is already locked down.');
    const report = await saveReport('nothing-to-do');
    if (!args.dryRun) await offerLeave({ io, args, client, guild, interactive });
    return { code: 0, report };
  }
  if (args.dryRun) {
    io.print('');
    io.print('Check only: nothing was changed.');
    return { code: 0, report: await saveReport('preview') };
  }
  if (interactive) {
    const answer = await io.ask('\nType YES to make these changes (anything else cancels): ');
    if (!/^yes$/i.test(answer.trim())) {
      io.print('Cancelled. Nothing was changed.');
      return { code: 0, report: await saveReport('preview') };
    }
  }

  const createdAt = now().toISOString();
  const backup = makeBackup({ guild, plan, modRoleIds, version: VERSION, createdAt });
  const safeName = guild.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || guild.id;
  const backupFile = await saveFile(`backup-${safeName}-${createdAt.replace(/[:.]/g, '-')}.json`, JSON.stringify(backup, null, 2));
  io.print('');
  io.print(`Backup saved (keep it to undo later):`);
  io.print(`  ${backupFile}`);
  io.print('');
  io.print('Making changes...');
  const result = await applyPlan(client, guild.id, plan, printProgress(io));

  io.print('');
  io.print('Checking the result...');
  const after = buildPlan({ ...(await loadServer(client, guild.id, me.id)), modRoleIds });
  const remaining = totalChanges(after);
  const report = await saveReport('lockdown', { errors: result.errors, backupFile, stillAllowed: remaining });

  io.print('');
  io.print(LINE);
  if (!result.failed.length && remaining === 0) {
    io.print(`  DONE! ${result.done.length} change(s) made and checked.`);
    io.print(after.blockedRoles.length
      ? '  Everything the bot was allowed to change is done. See the roles below.'
      : '  Only the owner' + (modRoleIds.length ? ' and your moderators' : '') + ' can use external apps now.');
  } else {
    io.print(`  Finished with problems: ${result.done.length} worked, ${result.failed.length} failed.`);
    result.failed.forEach((f) => io.print(`  ! ${f.label}: ${f.error}`));
    if (remaining) io.print(`  ${remaining} place(s) still allow it. Fix the problem above and run again.`);
  }
  if (after.blockedRoles.length) io.print(`  Not changed (above the bot's role): ${after.blockedRoles.map((r) => r.name).join(', ')}`);
  io.print(LINE);

  await offerLeave({ io, args, client, guild, interactive });
  io.print('');
  io.print('Last step: go to the Discord Developer Portal and click "Reset Token"');
  io.print('on the Bot page (or delete the application) so the old token is useless.');
  return { code: result.failed.length || remaining || after.blockedRoles.length ? 2 : 0, report };
}

async function runUndo({ io, args, client, app, backup, open, interactive, saveFile, now }) {
  const partial = await pickGuild({ io, args, client, app, open, interactive, wantedId: backup.guild.id });
  const count = backup.roleChanges.length + backup.overwriteChanges.length;
  io.print('');
  io.print(`This will put back ${backup.roleChanges.length} role(s) and ${backup.overwriteChanges.length} override(s)`);
  io.print(`in "${partial.name}" exactly as they were before the lockdown.`);
  if (interactive) {
    const answer = await io.ask('Type YES to undo (anything else cancels): ');
    if (!/^yes$/i.test(answer.trim())) throw new StopError('Cancelled. Nothing was changed.');
  }
  io.print('Restoring...');
  const result = await undoBackup(client, backup, printProgress(io));
  const createdAt = now().toISOString();
  const report = await saveFile(reportFileName('undo', partial.name, createdAt),
    buildUndoReport({ guild: { id: partial.id, name: partial.name }, backup, createdAt, version: VERSION, errors: result.errors, backupFile: backup.sourceFile }));
  io.print('');
  io.print(result.failed.length
    ? `Finished: ${result.done.length} restored, ${result.failed.length} failed.`
    : `DONE! All ${count} item(s) restored.`);
  await offerLeave({ io, args, client, guild: { id: partial.id, name: partial.name }, interactive });
  return { code: result.failed.length ? 2 : 0, report };
}
