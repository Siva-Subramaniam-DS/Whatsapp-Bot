import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../../src/store/db.js';
import { createLicense } from '../../src/billing/license.js';
import { createDiscordHandler } from '../src/handler.js';
import { runGuardInteraction } from '../src/commands.js';
import { createFakeServer } from '../src/fake-discord.js';

const config = { licenseSecret: 'secret', promoLink: 'https://example.com' };
const NITRO = 'FREE NITRO giveaway! Claim now 👉 https://dlscord-gift.xyz/claim';

function setup(opts) {
  const store = openDb(':memory:');
  const server = createFakeServer(opts);
  return { store, server, handle: createDiscordHandler({ store, config, logger: {} }) };
}

test('deletes a nitro scam and posts a notice', async () => {
  const { server, handle } = setup();
  const u = server.makeUser('Scammer', { joinedDaysAgo: 1 });
  assert.equal((await handle(server.message(u, NITRO))).action, 'deleted');
  assert.equal(server.events[0].type, 'deleted');
  assert.match(server.events[1].content, /scam message was removed/);
});

test('leaves normal chat alone', async () => {
  const { server, handle } = setup();
  const u = server.makeUser('Alex');
  assert.equal((await handle(server.message(u, 'gg everyone, same time tomorrow?'))).action, 'allowed');
  assert.equal(server.events.length, 0);
});

test('moderators can post invite links', async () => {
  const { server, handle } = setup();
  const mod = server.makeUser('Mod', { mod: true });
  assert.equal((await handle(server.message(mod, NITRO))).action, 'allowed');
});

test('asks for permission when it cannot delete', async () => {
  const { server, handle } = setup({ botCanDelete: false });
  const u = server.makeUser('Scammer');
  assert.equal((await handle(server.message(u, NITRO))).action, 'no_permission');
  assert.match(server.events[0].content, /Manage Messages/);
});

test('pro plan times out after the strike limit', async () => {
  const { store, server, handle } = setup();
  const reply = runGuardInteraction({ guildId: server.guild.id, subcommand: 'activate', options: { key: createLicense('pro', 30, 'secret') }, isManager: true }, store, config);
  assert.match(reply, /Pro activated/);
  runGuardInteraction({ guildId: server.guild.id, subcommand: 'strikes', options: { count: 2 }, isManager: true }, store, config);
  const u = server.makeUser('Scammer');
  assert.equal((await handle(server.message(u, NITRO))).action, 'deleted');
  assert.equal((await handle(server.message(u, NITRO))).action, 'timed_out');
  assert.ok(server.events.some((e) => e.type === 'timeout' && e.hours === 24));
});

test('slash command replies use Discord formatting', () => {
  const store = openDb(':memory:');
  const reply = runGuardInteraction({ guildId: 'g', subcommand: 'mode', options: { level: 'strict' }, isManager: true }, store, config);
  assert.match(reply, /\*\*\/guard activate <key>\*\*/);
});

test('discord invite links score as invites', async () => {
  const { server, handle } = setup();
  const u = server.makeUser('Raider', { joinedDaysAgo: 1 });
  const r = await handle(server.message(u, 'Join our crypto trading server, daily signals! https://discord.gg/pumpgang'));
  assert.equal(r.action, 'deleted');
});
