# ScamGuard for Discord

The Discord version of ScamGuard. It uses the same scam detector, plans and
licence keys as the WhatsApp bot in this repository.

It deletes scam messages (fake Nitro giveaways, crypto and investment groups,
job scams, phishing links, server-invite spam). On the Pro plan it warns
scammers and then gives them a 24-hour timeout.

## See it without a Discord account

```bash
npm install          # run in the main project folder
npm run demo:discord
```

This plays a short conversation in a pretend server and shows every message
the bot allows, deletes or times out.

## Run it for real

1. Go to <https://discord.com/developers/applications> and click **New Application**.
2. Open **Bot**:
   - Click **Reset Token** and copy the token.
   - Turn on **Message Content Intent**. Without it the bot can't read messages.
3. In the main project folder:
   ```bash
   cp .env.example .env
   ```
   In `.env`, set:
   - `DISCORD_TOKEN` to the token from step 2
   - `LICENSE_SECRET` to a long random string
   - optionally `DISCORD_DEV_GUILD_ID` to your test server's ID, so slash
     commands appear there straight away
4. Start the bot:
   ```bash
   npm install
   npm run start:discord
   ```
5. The bot prints an **invite link**. Open it and add the bot to your server.
   The link asks for only these permissions: View Channels, Send Messages,
   Manage Messages, Read Message History and Timeout Members.
6. In **Server Settings → Roles**, move the ScamGuard role **above** your
   members' roles. Otherwise Discord won't let it time them out.

## Commands

Only members with **Manage Server** can see these commands.

| Command | What it does |
|---|---|
| `/guard status` | Plan, settings and number of scams blocked |
| `/guard on` / `/guard off` | Turn protection on or off |
| `/guard mode` | Normal or strict (strict is Pro) |
| `/guard allow` / `/guard unallow` | Trusted websites (Pro) |
| `/guard strikes` | Warnings before a 24-hour timeout (Pro) |
| `/guard activate` | Upgrade the server with a licence key |

Moderators (anyone with Manage Messages) are never filtered.

## Selling on Discord

You can sell keys yourself with `node scripts/make-license.js pro 30`, the same
way as for WhatsApp. Discord also has built-in **App Subscriptions**, where
users pay inside Discord and Discord takes a share. Your app must be verified
and you must meet Discord's monetization requirements first. Check Discord's
developer docs for the current rules.

If the bot grows past 100 servers, Discord requires verification, including
approval to keep using the Message Content Intent.
