export const TOOL_ID = 'external-apps-lockdown';
const REASON = 'External Apps Lockdown: limit "Use External Apps"';
const UNDO_REASON = 'External Apps Lockdown: undo';

export function describeError(err) {
  if (err?.code === 50013) return 'Missing permission (is the bot role at the very top of the role list?)';
  if (err?.code === 50001) return 'The bot cannot see this channel';
  if (err?.status === 404) return 'It no longer exists';
  return err?.message ?? String(err);
}

export function makeBackup({ guild, plan, modRoleIds, version, createdAt }) {
  return {
    tool: TOOL_ID,
    version,
    createdAt,
    guild: { id: guild.id, name: guild.name },
    modRoleIds,
    roleChanges: plan.roleChanges.map(({ roleId, name, action, before, after }) => ({ roleId, name, action, before, after })),
    overwriteChanges: plan.overwriteChanges.map(({ action, channelId, channelName, parentName, targetId, targetType, targetName, before, after }) =>
      ({ action, channelId, channelName, parentName, targetId, targetType, targetName, before, after })),
  };
}

async function run(steps, onProgress) {
  const done = [];
  const failed = [];
  const errors = new Map(); // change object -> error text, for the report
  let i = 0;
  for (const step of steps) {
    i++;
    try {
      await step.run();
      done.push(step.label);
      onProgress?.({ index: i, total: steps.length, label: step.label, ok: true });
    } catch (err) {
      failed.push({ label: step.label, error: describeError(err) });
      errors.set(step.change, describeError(err));
      onProgress?.({ index: i, total: steps.length, label: step.label, ok: false, error: describeError(err) });
    }
  }
  return { done, failed, errors };
}

export function applyPlan(client, guildId, plan, onProgress) {
  const steps = [
    ...plan.roleChanges.map((c) => ({
      change: c,
      label: c.action === 'grant' ? `Turned ON for moderator role @${c.name}` : `Turned off for role ${c.name.startsWith('@') ? c.name : '@' + c.name}`,
      run: () => client.setRolePermissions(guildId, c.roleId, c.after, REASON),
    })),
    ...plan.overwriteChanges.map((c) => ({
      change: c,
      label: c.action === 'delete'
        ? `Removed empty override in ${c.channelName} for ${c.targetName}`
        : `Turned off override in ${c.channelName} for ${c.targetName}`,
      run: () => c.action === 'delete'
        ? client.deleteOverwrite(c.channelId, c.targetId, REASON)
        : client.setOverwrite(c.channelId, c.targetId, c.targetType, c.after.allow, c.after.deny, REASON),
    })),
  ];
  return run(steps, onProgress);
}

export function undoBackup(client, backup, onProgress) {
  const steps = [
    ...backup.roleChanges.map((c) => ({
      change: c,
      label: `Restored role ${c.name}`,
      run: () => client.setRolePermissions(backup.guild.id, c.roleId, c.before, UNDO_REASON),
    })),
    ...backup.overwriteChanges.map((c) => ({
      change: c,
      label: `Restored override in ${c.channelName} for ${c.targetName}`,
      run: () => client.setOverwrite(c.channelId, c.targetId, c.targetType, c.before.allow, c.before.deny, UNDO_REASON),
    })),
  ];
  return run(steps, onProgress);
}

export function validateBackup(data) {
  if (!data || data.tool !== TOOL_ID || !data.guild?.id || !Array.isArray(data.roleChanges) || !Array.isArray(data.overwriteChanges)) {
    throw new Error('That file is not a backup made by External Apps Lockdown.');
  }
  return data;
}
