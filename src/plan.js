import { ADMINISTRATOR, USE_EXTERNAL_APPS, has, add, remove } from './permissions.js';

const CHANNEL_KIND = { 0: 'text', 2: 'voice', 4: 'category', 5: 'announcement', 13: 'stage', 15: 'forum', 16: 'media' };

export function channelLabel(ch) {
  return ch.type === 4 ? `category "${ch.name}"` : `#${ch.name}`;
}

export function botTopRole(roles, botMember) {
  const mine = roles.filter((r) => botMember.roles.includes(r.id));
  return mine.sort((a, b) => b.position - a.position)[0] ?? null;
}

/**
 * Work out every change needed. Pure function: reads data, changes nothing.
 * - Removes "Use External Apps" from every role except the moderator roles.
 * - Makes sure the moderator roles have it.
 * - Removes it from every channel/category override that turns it on,
 *   except overrides for moderator roles and the server owner.
 */
export function buildPlan({ guild, roles, channels, botMember, modRoleIds = [] }) {
  const mods = new Set(modRoleIds);
  const roleById = new Map(roles.map((r) => [r.id, r]));
  const top = botTopRole(roles, botMember);
  const botTop = top?.position ?? 0;
  const botRoleIds = new Set(botMember.roles);
  const canEdit = (r) => r.id === guild.id || r.position < botTop;

  const plan = {
    roleChanges: [],
    overwriteChanges: [],
    blockedRoles: [],
    skippedBotRoles: [],
    adminRoles: [],
    botRoleName: top?.name ?? null,
  };

  for (const role of [...roles].sort((a, b) => b.position - a.position)) {
    const name = role.id === guild.id ? '@everyone' : role.name;
    if (has(role.permissions, ADMINISTRATOR) && !mods.has(role.id) && !role.managed) {
      plan.adminRoles.push({ roleId: role.id, name });
    }
    if (mods.has(role.id)) {
      if (has(role.permissions, USE_EXTERNAL_APPS)) continue;
      const change = { roleId: role.id, name, action: 'grant', before: role.permissions, after: add(role.permissions, USE_EXTERNAL_APPS) };
      (canEdit(role) ? plan.roleChanges : plan.blockedRoles).push(change);
      continue;
    }
    if (!has(role.permissions, USE_EXTERNAL_APPS)) continue;
    if (role.managed || botRoleIds.has(role.id)) {
      plan.skippedBotRoles.push({ roleId: role.id, name });
      continue;
    }
    const change = { roleId: role.id, name, action: 'remove', before: role.permissions, after: remove(role.permissions, USE_EXTERNAL_APPS) };
    (canEdit(role) ? plan.roleChanges : plan.blockedRoles).push(change);
  }

  const ordered = [...channels].sort((a, b) => (a.type === 4) === (b.type === 4) ? a.position - b.position : a.type === 4 ? -1 : 1);
  for (const ch of ordered) {
    for (const ow of ch.permission_overwrites ?? []) {
      const isRole = Number(ow.type) === 0;
      if (isRole && mods.has(ow.id)) continue;
      if (!isRole && ow.id === guild.owner_id) continue;
      if (!has(ow.allow, USE_EXTERNAL_APPS)) continue;
      const targetName = isRole
        ? (ow.id === guild.id ? '@everyone' : roleById.get(ow.id)?.name ?? `role ${ow.id}`)
        : `member ${ow.id}`;
      plan.overwriteChanges.push({
        channelId: ch.id,
        channelName: channelLabel(ch),
        channelKind: CHANNEL_KIND[ch.type] ?? 'channel',
        targetId: ow.id,
        targetType: Number(ow.type),
        targetName,
        before: { allow: String(ow.allow), deny: String(ow.deny) },
        after: { allow: remove(ow.allow, USE_EXTERNAL_APPS), deny: String(ow.deny) },
      });
    }
  }
  return plan;
}

export const totalChanges = (plan) => plan.roleChanges.length + plan.overwriteChanges.length;
