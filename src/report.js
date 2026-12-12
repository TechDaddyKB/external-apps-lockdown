// Builds the plain-English report saved after every run.
const W = 34;
const row = (name, result) => `  ${name.length >= W ? name + '\n' + ' '.repeat(W + 2) : name.padEnd(W)}${result}`;
const where = (c) => (c.parentName ? `${c.channelName}   (in category "${c.parentName}")` : c.channelName);

const TITLES = {
  preview: 'PREVIEW ONLY - nothing was changed',
  lockdown: 'LOCKDOWN - changes were made',
  'nothing-to-do': 'CHECK - nothing needed changing',
  undo: 'UNDO - settings were put back',
};

export function reportFileName(kind, guildName, createdAt) {
  const safe = guildName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'server';
  return `report-${kind}-${safe}-${createdAt.replace(/[:.]/g, '-')}.txt`;
}

function header(lines, { kind, guild, createdAt, version }) {
  const title = 'EXTERNAL APPS LOCKDOWN REPORT';
  lines.push(title, '='.repeat(title.length), '');
  lines.push(`Server:      ${guild.name}  (ID ${guild.id})`);
  lines.push(`Date:        ${createdAt.replace('T', ' ').replace(/\.\d+Z$/, ' UTC')}`);
  lines.push(`Run type:    ${TITLES[kind]}`);
  lines.push(`Program:     External Apps Lockdown ${version}`);
}

/**
 * kind: 'preview' | 'lockdown' | 'nothing-to-do'
 * errors: Map(change -> error text) from applyPlan (lockdown only)
 */
export function buildReport({ kind, guild, plan, modRoleNames, createdAt, version, errors = new Map(), backupFile, stillAllowed = 0 }) {
  const done = kind === 'lockdown';
  const lines = [];
  header(lines, { kind, guild, createdAt, version });
  lines.push(`Moderators:  ${modRoleNames.length ? modRoleNames.join(', ') : '(none picked - only the server owner keeps it)'}`);

  const changes = plan.roleChanges.length + plan.overwriteChanges.length;
  const failed = errors.size;
  lines.push('');
  if (kind === 'preview') lines.push(`Result:      ${changes} change(s) WOULD be made. Nothing has been changed yet.`);
  else if (kind === 'nothing-to-do') lines.push('Result:      Nothing needed changing.');
  else lines.push(`Result:      ${changes - failed} change(s) made, ${failed} failed.`);
  if (plan.blockedRoles.length) lines.push(`             ${plan.blockedRoles.length} role(s) could NOT be changed (above the bot's role). See below.`);
  if (done && stillAllowed) lines.push(`             After checking, ${stillAllowed} place(s) still allow it.`);
  if (backupFile) lines.push(`Backup:      ${backupFile}`, '             (keep this file: it lets you undo everything)');

  lines.push('', 'Use External Apps lets members post replies from apps on their own account into', 'your channels. With it off, those replies are only shown to the person who used the app.');

  const changed = (c, off, on) => {
    const err = errors.get(c);
    if (err) return `FAILED: ${err}`;
    if (kind === 'preview') return c.action === 'grant' ? `Will be turned ON` : `Will be turned OFF`;
    return c.action === 'grant' ? on : off;
  };

  // ---- Roles
  lines.push('', '', 'ROLES WHERE IT WAS TURNED ON BEFORE THIS RUN', '-'.repeat(44));
  const onRoles = [
    ...plan.roleChanges.filter((c) => c.action === 'remove').map((c) => row(c.name, changed(c, 'Turned OFF'))),
    ...plan.keptRoles.map((r) => row(r.name, 'Kept ON (moderator role)')),
    ...plan.blockedRoles.filter((c) => c.action === 'remove').map((c) => row(c.name, 'NOT changed: above the bot\'s role. Turn it off by hand.')),
    ...plan.skippedBotRoles.map((r) => row(r.name, 'Left alone (belongs to a bot)')),
  ];
  lines.push(...(onRoles.length ? onRoles : ['  (none)']));

  const grants = [...plan.roleChanges.filter((c) => c.action === 'grant'), ...plan.blockedRoles.filter((c) => c.action === 'grant')];
  if (grants.length) {
    lines.push('', 'MODERATOR ROLES THAT DID NOT HAVE IT', '-'.repeat(36));
    for (const c of grants) {
      lines.push(row(c.name, plan.blockedRoles.includes(c) ? 'NOT changed: above the bot\'s role. Turn it on by hand if wanted.' : changed(c, '', 'Turned ON')));
    }
  }

  // ---- Channels
  lines.push('', '', 'CHANNELS AND CATEGORIES WHERE AN OVERRIDE TURNED IT ON', '-'.repeat(54));
  lines.push('(An "override" is a channel\'s own permission setting for a role or person.)', '');
  const byChannel = new Map();
  const add = (c, text) => {
    const key = where(c);
    if (!byChannel.has(key)) byChannel.set(key, []);
    byChannel.get(key).push(row(c.targetName, text));
  };
  for (const c of plan.overwriteChanges) {
    add(c, changed(c, c.action === 'delete' ? 'Turned OFF (override removed: it had nothing else set)' : 'Turned OFF (its other settings kept)'));
  }
  for (const k of plan.keptOverwrites) add(k, k.reason === 'owner' ? 'Kept (server owner)' : 'Kept (moderator role)');
  if (!byChannel.size) lines.push('  (none)');
  for (const [ch, rows] of byChannel) lines.push(ch, ...rows, '');

  // ---- Admin
  if (plan.adminRoles.length) {
    lines.push('', 'ROLES WITH ADMINISTRATOR', '-'.repeat(24));
    lines.push('Administrator overrides every permission, so people with these roles can', 'ALWAYS use external apps. Only give it to people you completely trust.');
    plan.adminRoles.forEach((r) => lines.push(`  ${r.name}`));
  }

  lines.push('', '', 'NOT TOUCHED: every other permission, role order, names, members, and channels', 'themselves. Only the "Use External Apps" setting was looked at.');
  return lines.join('\n') + '\n';
}

export function buildUndoReport({ guild, backup, createdAt, version, errors, backupFile }) {
  const lines = [];
  header(lines, { kind: 'undo', guild, createdAt, version });
  const total = backup.roleChanges.length + backup.overwriteChanges.length;
  lines.push(`Backup used: ${backupFile ?? '(given file)'}  (made ${backup.createdAt})`);
  lines.push('', `Result:      ${total - errors.size} item(s) put back, ${errors.size} failed.`, '');
  lines.push('ROLES PUT BACK', '-'.repeat(14));
  if (!backup.roleChanges.length) lines.push('  (none)');
  for (const c of backup.roleChanges) lines.push(row(c.name, errors.get(c) ? `FAILED: ${errors.get(c)}` : 'Restored to how it was before'));
  lines.push('', 'CHANNEL AND CATEGORY OVERRIDES PUT BACK', '-'.repeat(39));
  if (!backup.overwriteChanges.length) lines.push('  (none)');
  const byChannel = new Map();
  for (const c of backup.overwriteChanges) {
    const key = where(c);
    if (!byChannel.has(key)) byChannel.set(key, []);
    byChannel.get(key).push(row(c.targetName, errors.get(c) ? `FAILED: ${errors.get(c)}` : 'Restored'));
  }
  for (const [ch, rows] of byChannel) lines.push(ch, ...rows, '');
  return lines.join('\n') + '\n';
}
