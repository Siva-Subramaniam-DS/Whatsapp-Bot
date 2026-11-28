// Decides what to do with each Discord message. Uses the same detector, plans
// and database as the WhatsApp bot; a Discord server is stored as a "group".
import { scoreMessage, verdict, fingerprint } from '../../src/detector/index.js';
import { can } from '../../src/billing/plans.js';

const DAY = 86_400_000;
const NOTICE_COOLDOWN_MS = 60_000;
const PERMISSION_REMINDER_MS = 6 * 3600_000;
const NOTICE_LIFETIME_MS = 15_000; // bot notices delete themselves to keep channels clean
export const TIMEOUT_MS = DAY; // repeat scammers are timed out for 24 hours

export function createDiscordHandler({ store, config, logger = console }) {
  const lastNotice = new Map();
  const lastReminder = new Map();
  const cooled = (map, key, ms) => {
    const now = Date.now();
    if ((map.get(key) ?? 0) > now - ms) return false;
    map.set(key, now);
    return true;
  };

  const notice = async (channel, content) => {
    const sent = await channel.send({ content, allowedMentions: { parse: ['users'] } });
    setTimeout(() => sent.delete?.().catch(() => {}), NOTICE_LIFETIME_MS).unref?.();
    return sent;
  };

  return async function onMessage(message) {
    if (!message.guild || message.author.bot || !message.content) return { action: 'ignored' };
    const { guild, member, channel, author } = message;

    // Moderators are trusted.
    if (member?.permissions.has('ManageMessages')) return { action: 'allowed' };

    const group = store.group(guild.id);
    if (!group.enabled) return { action: 'allowed' };

    const now = Date.now();
    const { score, reasons } = scoreMessage(message.content, {
      allowList: group.allow_list,
      newMember: (member?.joinedTimestamp ?? now) > now - 3 * DAY || author.createdTimestamp > now - 7 * DAY,
      seenInOtherGroups: store.seenInOtherGroups(fingerprint(message.content), guild.id),
    });
    if (verdict(score, group.mode) !== 'delete') return { action: 'allowed', score };

    const me = guild.members.me;
    if (!me?.permissionsIn(channel).has('ManageMessages')) {
      if (cooled(lastReminder, guild.id, PERMISSION_REMINDER_MS)) {
        await channel.send('⚠️ That message looks like a scam, but I need the **Manage Messages** permission to delete it.').catch(() => {});
      }
      return { action: 'no_permission', score };
    }

    await message.delete();
    store.incrementBlocked(guild.id);
    logger.info?.({ guild: guild.id, score, reasons }, 'scam deleted');

    if (can(group.plan, 'warnAndRemove') && group.max_strikes > 0) {
      const strikes = store.addStrike(guild.id, author.id);
      if (strikes >= group.max_strikes && member?.moderatable) {
        await member.timeout(TIMEOUT_MS, 'ScamGuard: repeated scam messages');
        store.clearStrikes(guild.id, author.id);
        await notice(channel, `🚫 <@${author.id}> was timed out for 24 hours for posting scams.`);
        return { action: 'timed_out', score };
      }
      await notice(channel, `🛡️ <@${author.id}> your message was removed as a likely scam. Warning ${strikes}/${group.max_strikes}.`);
      return { action: 'deleted', score };
    }

    if (cooled(lastNotice, guild.id, NOTICE_COOLDOWN_MS)) {
      const promo = can(group.plan, 'showPromo') && config.promoLink ? `\nProtect your server too: <${config.promoLink}>` : '';
      await notice(channel, `🛡️ A likely scam message was removed by ScamGuard.${promo}`);
    }
    return { action: 'deleted', score };
  };
}
