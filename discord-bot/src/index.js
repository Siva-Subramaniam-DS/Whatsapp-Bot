// Live Discord bot. Needs DISCORD_TOKEN in the project's .env (see discord-bot/README.md).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import pino from 'pino';
import { openDb } from '../../src/store/db.js';
import { createDiscordHandler } from './handler.js';
import { guardCommand, onInteraction } from './commands.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(root, '.env') });

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('DISCORD_TOKEN is missing. Add it to the .env file in the project folder (see discord-bot/README.md).');
  process.exit(1);
}

const config = {
  licenseSecret: process.env.LICENSE_SECRET || 'change-me',
  promoLink: process.env.PROMO_LINK || '',
  adminHint: 'Make sure I have the Manage Messages and Timeout Members permissions.',
};
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const store = openDb(path.resolve(root, process.env.DISCORD_DB_PATH || './data/scamguard-discord.db'));
const onMessage = createDiscordHandler({ store, config, logger });

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // must also be switched on in the Developer Portal
  ],
});

client.once(Events.ClientReady, async (c) => {
  const devGuild = process.env.DISCORD_DEV_GUILD_ID;
  if (devGuild) await c.guilds.cache.get(devGuild)?.commands.set([guardCommand]);
  else await c.application.commands.set([guardCommand]);
  logger.info(`logged in as ${c.user.tag}, guarding ${c.guilds.cache.size} server(s)`);
  const invite = `https://discord.com/oauth2/authorize?client_id=${c.user.id}&scope=bot+applications.commands&permissions=1099511704576`;
  console.log(`\nInvite the bot to a server:\n${invite}\n`);
});

client.on(Events.MessageCreate, (m) => onMessage(m).catch((err) => logger.error({ err }, 'message handling failed')));
client.on(Events.MessageUpdate, (_old, m) => {
  // Scammers sometimes post a harmless message and edit the link in later.
  if (m.partial) return;
  onMessage(m).catch((err) => logger.error({ err }, 'edit handling failed'));
});
client.on(Events.InteractionCreate, (i) => onInteraction(i, store, config).catch((err) => logger.error({ err }, 'command failed')));

await client.login(token);
