import { ADMINISTRATOR, USE_EXTERNAL_APPS, has, add, remove } from './permissions.js';

const CHANNEL_KIND = { 0: 'text', 2: 'voice', 4: 'category', 5: 'announcement', 13: 'stage', 15: 'forum', 16: 'media' };

export function channelLabel(ch) {
  const kind = { 2: 'voice channel', 4: 'category', 13: 'stage', 15: 'forum', 16: 'media channel' }[ch.type];
  return kind ? `${kind} "${ch.name}"` : `#${ch.name}`;
}

// Roles Discord creates for bots. Other "managed" roles (Server Booster,
// Twitch/YouTube subscriber roles) are held by real people, so they ARE changed.
export function isBotRole(role) {
  return Boolean(role.tags && 'bot_id' in role.tags);
}

// Discord's role order: higher position wins; on a tie (common on older
// servers) the older role, the one with the smaller ID, is higher.
export function compareRoles(a, b) {
  if (a.position !== b.position) return a.position - b.position;
  if (a.id === b.id) return 0;
  const numeric = /^\d+$/.test(a.id) && /^\d+$/.test(b.id);
  const aOlder = numeric ? BigInt(a.id) < BigInt(b.id) : a.id < b.id;
  return aOlder ? 1 : -1;
}

export function botTopRole(roles, botMember) {
  const mine = roles.filter((r) => botMember.roles.includes(r.id));
  return mine.sort((a, b) => compareRoles(b, a))[0] ?? null;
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
  const canEdit = (r) => r.id === guild.id || (top !== null && compareRoles(r, top) < 0);

  const plan = {
    roleChanges: [],
    overwriteChanges: [],
    blockedRoles: [],
    skippedBotRoles: [],
    adminRoles: [],
    keptRoles: [],       // moderator roles that already had it
    keptOverwrites: [],  // moderator/owner overrides that allow it
    botRoleName: top?.name ?? null,
  };
  const channelById = new Map(channels.map((c) => [c.id, c]));

  for (const role of [...roles].sort((a, b) => compareRoles(b, a))) {
    const name = role.id === guild.id ? '@everyone' : role.name;
    if (has(role.permissions, ADMINISTRATOR) && !mods.has(role.id) && !isBotRole(role)) {
      plan.adminRoles.push({ roleId: role.id, name });
    }
    if (mods.has(role.id)) {
      if (has(role.permissions, USE_EXTERNAL_APPS)) { plan.keptRoles.push({ roleId: role.id, name }); continue; }
      const change = { roleId: role.id, name, action: 'grant', before: role.permissions, after: add(role.permissions, USE_EXTERNAL_APPS) };
      (canEdit(role) ? plan.roleChanges : plan.blockedRoles).push(change);
      continue;
    }
    if (!has(role.permissions, USE_EXTERNAL_APPS)) continue;
    if (isBotRole(role)) {
      plan.skippedBotRoles.push({ roleId: role.id, name });
      continue;
    }
    const change = { roleId: role.id, name, action: 'remove', before: role.permissions, after: remove(role.permissions, USE_EXTERNAL_APPS) };
    (canEdit(role) ? plan.roleChanges : plan.blockedRoles).push(change);
  }

  const ordered = [...channels].sort((a, b) => (a.type === 4) === (b.type === 4) ? a.position - b.position : a.type === 4 ? -1 : 1);
  for (const ch of ordered) {
    const parent = ch.parent_id ? channelById.get(ch.parent_id) : null;
    const parentName = parent ? parent.name : null;
    for (const ow of ch.permission_overwrites ?? []) {
      const isRole = Number(ow.type) === 0;
      if (!has(ow.allow, USE_EXTERNAL_APPS)) continue;
      const targetName = isRole
        ? (ow.id === guild.id ? '@everyone' : roleById.get(ow.id)?.name ?? `role ${ow.id} (deleted role)`)
        : ow.id === guild.owner_id ? `member ${ow.id} (server owner)` : `member ${ow.id}`;
      if ((isRole && mods.has(ow.id)) || (!isRole && ow.id === guild.owner_id)) {
        plan.keptOverwrites.push({ channelId: ch.id, channelName: channelLabel(ch), parentName, targetId: ow.id, targetName, reason: isRole ? 'moderator' : 'owner' });
        continue;
      }
      const newAllow = remove(ow.allow, USE_EXTERNAL_APPS);
      plan.overwriteChanges.push({
        // An override left with nothing allowed or denied is deleted (undo recreates it).
        action: newAllow === '0' && String(ow.deny) === '0' ? 'delete' : 'edit',
        channelId: ch.id,
        channelName: channelLabel(ch),
        parentName,
        channelKind: CHANNEL_KIND[ch.type] ?? 'channel',
        targetId: ow.id,
        targetType: Number(ow.type),
        targetName,
        before: { allow: String(ow.allow), deny: String(ow.deny) },
        after: { allow: newAllow, deny: String(ow.deny) },
      });
    }
  }
  return plan;
}

export const totalChanges = (plan) => plan.roleChanges.length + plan.overwriteChanges.length;
