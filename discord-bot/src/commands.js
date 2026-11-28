// /guard slash commands. They reuse the WhatsApp bot's command logic so both
// bots behave the same; only server managers can see and use them.
import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, InteractionContextType } from 'discord.js';
import { handleCommand } from '../../src/bot/commands.js';

export const guardCommand = new SlashCommandBuilder()
  .setName('guard')
  .setDescription('ScamGuard anti-scam settings')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) => s.setName('status').setDescription('Show plan, settings and scams blocked'))
  .addSubcommand((s) => s.setName('on').setDescription('Turn protection on'))
  .addSubcommand((s) => s.setName('off').setDescription('Turn protection off'))
  .addSubcommand((s) => s.setName('mode').setDescription('Detection sensitivity')
    .addStringOption((o) => o.setName('level').setDescription('normal or strict (Pro)').setRequired(true)
      .addChoices({ name: 'normal', value: 'normal' }, { name: 'strict (Pro)', value: 'strict' })))
  .addSubcommand((s) => s.setName('allow').setDescription('Trust a website (Pro)')
    .addStringOption((o) => o.setName('domain').setDescription('e.g. example.com').setRequired(true)))
  .addSubcommand((s) => s.setName('unallow').setDescription('Stop trusting a website')
    .addStringOption((o) => o.setName('domain').setDescription('e.g. example.com').setRequired(true)))
  .addSubcommand((s) => s.setName('strikes').setDescription('Warnings before a 24h timeout, 0 = never (Pro)')
    .addIntegerOption((o) => o.setName('count').setDescription('0-10').setRequired(true).setMinValue(0).setMaxValue(10)))
  .addSubcommand((s) => s.setName('activate').setDescription('Upgrade this server with a licence key')
    .addStringOption((o) => o.setName('key').setDescription('Your ScamGuard key').setRequired(true)))
  .addSubcommand((s) => s.setName('help').setDescription('List commands'));

const DISCORD_HELP = `🛡️ **ScamGuard commands** (server managers only)
\`/guard status\` – plan, settings, scams blocked
\`/guard on\` / \`/guard off\` – turn protection on or off
\`/guard mode\` – normal or strict (Pro)
\`/guard allow\` / \`/guard unallow\` – trusted websites (Pro)
\`/guard strikes\` – warnings before a 24h timeout (Pro)
\`/guard activate\` – upgrade with a licence key`;

/** Turns a slash command into the shared "!guard <cmd> <arg>" text and runs it. */
export function runGuardInteraction({ guildId, subcommand, options, isManager }, store, config) {
  if (subcommand === 'help') return DISCORD_HELP;
  const arg = subcommand === 'mode' ? '' : String(options.domain ?? options.count ?? options.key ?? '');
  const cmd = subcommand === 'mode' ? options.level : subcommand;
  const reply = handleCommand({ text: `!guard ${cmd} ${arg}`, groupJid: guildId, isAdmin: isManager }, store, config);
  // WhatsApp uses *bold*; Discord uses **bold**.
  return reply
    .replace(/\*(.+?)\*/g, '**$1**')
    .replace(/!guard (\w+)/g, '/guard $1')
    .replace(/group admins/g, 'server managers')
    .replace(/this group/g, 'this server')
    .replace(/by the maximum number of groups/g, 'by the maximum number of servers')
    .replace(/will be removed after (\d+) strike/g, 'will be timed out for 24h after $1 strike')
    .replace(/Remove after:/g, 'Timeout after:')
    .replace(/Removing repeat scammers/g, 'Timing out repeat scammers');
}

export async function onInteraction(interaction, store, config) {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'guard' || !interaction.guildId) return;
  const o = interaction.options;
  const content = runGuardInteraction({
    guildId: interaction.guildId,
    subcommand: o.getSubcommand(),
    options: { level: o.getString('level'), domain: o.getString('domain'), count: o.getInteger('count'), key: o.getString('key') },
    isManager: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
  }, store, config);
  await interaction.reply({ content, flags: MessageFlags.Ephemeral });
}
