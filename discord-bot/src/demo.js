// Run with: npm run demo:discord   (no Discord account or token needed)
// Plays a short conversation in a pretend Discord server and shows what ScamGuard does.
import { openDb } from '../../src/store/db.js';
import { createLicense } from '../../src/billing/license.js';
import { createDiscordHandler } from './handler.js';
import { runGuardInteraction } from './commands.js';
import { createFakeServer } from './fake-discord.js';

const c = (code) => (s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const grey = c(90), red = c(31), green = c(32), cyan = c(36), bold = c(1), yellow = c(33);

const config = { licenseSecret: 'demo-secret', promoLink: 'https://example.com/scamguard', adminHint: 'Make sure I have the Manage Messages permission.' };
const store = openDb(':memory:');
const handle = createDiscordHandler({ store, config, logger: {} });
const server = createFakeServer();

const alex = server.makeUser('Alex');
const priya = server.makeUser('Priya', { mod: true });
const scammer = server.makeUser('CryptoKing', { joinedDaysAgo: 1 });

let shown = 0;
function flush() {
  for (const e of server.events.slice(shown)) {
    if (e.type === 'deleted') console.log(red(`   🗑️  deleted ${e.user}'s message`));
    if (e.type === 'bot') console.log(cyan(`   🤖 ScamGuard: ${e.content.replace(/\n/g, '\n               ')}`));
    if (e.type === 'timeout') console.log(red(`   ⏳ ${e.user} timed out for ${e.hours} hours`));
  }
  shown = server.events.length;
}

async function say(user, text) {
  console.log(`${bold(user.name)}${user === priya ? grey(' (moderator)') : ''}: ${text}`);
  const r = await handle(server.message(user, text));
  if (r.action === 'allowed') console.log(green(`   ✓ allowed${r.score !== undefined ? grey(` (risk score ${r.score})`) : ''}`));
  else if (r.score !== undefined) console.log(grey(`   risk score ${r.score}`));
  flush();
  console.log();
}

function slash(user, subcommand, options = {}) {
  const opts = Object.entries(options).map(([k, v]) => ` ${k}:${String(v).slice(0, 18)}${String(v).length > 18 ? '…' : ''}`).join('');
  console.log(`${bold(user.name)}${grey(' used')} /guard ${subcommand}${opts}`);
  const reply = runGuardInteraction({ guildId: server.guild.id, subcommand, options, isManager: user === priya }, store, config);
  console.log(yellow(`   (only ${user.name} sees) ${reply.replace(/\n/g, '\n   ')}`));
  console.log();
}

console.log(bold('\n=== ScamGuard Discord demo: #general in a pretend server ===\n'));
console.log(grey('--- Free plan ---\n'));
await say(alex, 'Anyone up for ranked tonight?');
await say(priya, 'Event signup: https://discord.gg/ourclub-events');
await say(scammer, '🎁 FREE NITRO giveaway! Claim now before it ends 👉 https://dlscord-gift.xyz/claim');
await say(scammer, 'Hello everyone! Thanks admin for allowing me to post. Join our crypto trading group, guaranteed profit daily: https://t.me/richclub');
await say(alex, 'lol that bot got deleted fast');

console.log(grey('--- Priya buys Pro and sets it up ---\n'));
slash(priya, 'activate', { key: createLicense('pro', 30, config.licenseSecret) });
slash(priya, 'strikes', { count: 2 });
slash(alex, 'off');

await say(scammer, 'EU Equity Investment Group – daily stock market updates! Everyone welcome to join: https://chat.whatsapp.com/BRUDpO6zqJRFsmDbzAvX7Q');
await say(scammer, 'Earn from home, 5000 per day, part time job. DM me https://bit.ly/3xYz');

slash(priya, 'status');
