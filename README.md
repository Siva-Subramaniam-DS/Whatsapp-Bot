# 🛡️ ScamGuard for WhatsApp

A WhatsApp group bot that **deletes scam messages for everyone and removes the sender**.
No database, no stored messages, no commands to abuse.

It catches the usual group spam: fake investment and crypto groups, "part-time job"
scams, phishing, prize and KYC scams, and spam group-invite and Telegram links.

![Node.js](https://img.shields.io/badge/node-%3E%3D20-brightgreen) ![Tests](https://img.shields.io/badge/tests-node%3Atest-blue)

> [!WARNING]
> WhatsApp has no official API for moderating groups. ScamGuard uses
> [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial library that connects
> as a *linked device*. This breaks WhatsApp's Terms of Service, and WhatsApp can ban the number.
> **Always use a spare number for the bot, never your personal one.**

---

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Quick start (demo, no WhatsApp needed)](#quick-start-demo-no-whatsapp-needed)
- [Running the bot](#running-the-bot)
- [Configuration](#configuration)
- [Privacy](#privacy)
- [Safety rules](#safety-rules)
- [Security](#security)
- [Customising the scam rules](#customising-the-scam-rules)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)

---

## Features

- 🗑️ **Deletes scams for everyone** and 🚫 **removes the sender** from the group.
- 🔍 **Checks more than plain text:** image, video and document captions, document file
  names, polls, and messages in disappearing or view-once mode.
- ✏️ **Catches edited messages.** A scammer can't post something harmless and edit a link
  in later.
- 👮 **Never touches admins**, and only acts in groups where the bot is an admin.
- ⚖️ **Two modes:** `normal` (only clear scams) and `strict` (also borderline messages).
- ✅ **Trusted domains** that are never treated as scams.
- 🔒 **Stores nothing:** messages are scored in memory and thrown away.
- 🔁 **Reconnects automatically** with backoff, and logs in again without a new QR scan.

## How it works

Every new group message gets a **risk score** from simple, readable rules
([src/detector/rules.js](src/detector/rules.js)):

| Signal | Points |
|---|---|
| WhatsApp group invite or channel link | 45 |
| Shortened link (`bit.ly`, `tinyurl.com`, `linktr.ee`, …) | 25 |
| Link that moves people to a private chat (`t.me`, `wa.me`, `wa.link`, …) | 20 |
| Suspicious website ending (`.xyz`, `.top`, `.vip`, `.club`, …) | 20 |
| Investment words ("stock market", "crypto", "forex", …) | 10 each, max 30 |
| Recruiting words ("hello everyone", "dm me", "thanks admin", …) | 10 each, max 25 |
| Money-promise words ("guaranteed profit", "earn from home", …) | 15 each, max 30 |
| Phishing words ("verify your account", "kyc update", "airdrop", …) | 15 each, max 30 |
| Any link together with scam words | +10 |
| Forwarded many times, with a link or scam words | +10 |

The bot then compares the score with the mode's threshold:

| Score | `normal` mode | `strict` mode |
|---|---|---|
| 0–39 | allowed | allowed |
| 40–59 | allowed | **deleted + sender removed** |
| 60+ | **deleted + sender removed** | **deleted + sender removed** |

Links to domains in `TRUSTED_DOMAINS` are ignored when scoring.

**Example:** a message saying *"Hello everyone! Thank you to the administrator… Daily updates on
the stock market 👉 chat.whatsapp.com/…"* scores 110 and is removed. An invite link
posted **on its own** scores 45, so `normal` mode leaves it alone and `strict` mode removes it.

## Requirements

- [Node.js](https://nodejs.org) **20 or newer** (the LTS version is fine)
- A **spare WhatsApp number** on a phone, for the bot
- A computer or server that stays on while the bot runs

## Quick start (demo, no WhatsApp needed)

The demo plays a short conversation in a pretend group so you can see what the bot does:

```bash
npm install
npm run demo
```

```
Alex: Courts booked for Thursday 7pm, who is in?
   ✓ allowed (risk score 0)

Priya (admin): Juniors group link: https://chat.whatsapp.com/ABCDEFGHIJKLMNOP
   ✓ allowed (risk score 45)

+1 555 0100: 🏅EU Equity Investment Group
Hello everyone! Thank you to the administrator for allowing me to post this.
Daily updates on the stock market 👉 https://chat.whatsapp.com/BRUDpO6zqJRFsmDbzAvX7Q
   🗑️  message deleted for everyone (risk score 110)
   🚫 +1 555 0100 removed from the group

+44 7700 900123: Part time job, earn from home 5000 per day! DM me https://t.me/richclub
   🗑️  message deleted for everyone (risk score 70)
   🚫 +44 7700 900123 removed from the group
```

## Running the bot

1. **Install the packages**
   ```bash
   npm install
   ```
2. **Start the bot**
   ```bash
   npm start
   ```
3. **Link the bot's WhatsApp.** A QR code appears in the terminal. On the bot's phone, open
   WhatsApp → **Settings → Linked devices → Link a device** and scan it.
4. **Add the bot to your groups and make it a group admin.** It does nothing in groups where
   it isn't an admin, and logs a reminder the first time it sees a scam there.

Keep the terminal open (or run it with a process manager such as `pm2` or a `systemd` service).
After the first scan, the login is saved in `auth/` and the bot reconnects on its own.

You'll see something like:

```
ScamGuard is running (normal mode). It works in every group where this number is an admin.
```

## Configuration

All settings are optional. Copy the example file and edit it:

```bash
cp .env.example .env        # macOS / Linux
copy .env.example .env      # Windows
```

| Variable | Default | Description |
|---|---|---|
| `MODE` | `normal` | `normal` removes clear scams only (score 60+). `strict` also removes borderline messages and invite links posted on their own (score 40+). |
| `TRUSTED_DOMAINS` | *(empty)* | Comma-separated websites never treated as scams, e.g. `myclub.com,chat.whatsapp.com`. Subdomains are included. |
| `AUTH_DIR` | `./auth` | Folder where the WhatsApp login is saved. Keep it private. |
| `LOG_LEVEL` | `info` | Log detail: `error`, `warn`, `info` or `debug`. |

> Adding `chat.whatsapp.com` to `TRUSTED_DOMAINS` stops invite links from counting toward
> the score. Use it if your groups share invite links often.

## Privacy

- **No database.** ScamGuard saves nothing about people or messages.
- Each message is checked in memory and then discarded. Message text is never saved or logged.
- Logs show only what happened and the risk score, never phone numbers, names or message text.
  The WhatsApp library's own logging is turned off because it can include phone numbers.
- It doesn't download old chat history and it ignores Status updates and Channels.
- It never acts on private chats, only groups.
- The only file it writes is the WhatsApp login in `auth/`. Group admin lists are cached
  **in memory** for 5 minutes and never written to disk.

## Safety rules

- **Admins are never removed**, whatever they post.
- The bot only acts in groups where **its own number is an admin**.
- It only acts on messages over the mode's threshold. Normal chat and ordinary links are left alone.
- It **has no commands**, so group members can't control or misuse it.
- If someone spams, they are removed only once and every scam message is still deleted.

## Security

- **The `auth/` folder is your WhatsApp login.** Anyone who copies it can use that WhatsApp
  account. Never share it, upload it, or commit it. It's already in `.gitignore`.
- **To log the bot out**, open WhatsApp on the bot's phone → **Linked devices**, remove the device,
  then delete the `auth/` folder.
- Run `npm audit` now and then and keep the dependencies up to date.

## Customising the scam rules

All detection rules are in [src/detector/rules.js](src/detector/rules.js):

- `KEYWORD_GROUPS`: add or remove phrases (write them in lowercase). Each group has a
  `weight` per match and a `cap`.
- `SHORTENERS`, `OFF_PLATFORM`, `RISKY_TLDS`: lists of link types to watch.
- `POINTS`: how much each link signal is worth.

The thresholds (`normal: 60`, `strict: 40`) are in [src/detector/index.js](src/detector/index.js).
After changing rules, run `npm test` and `npm run demo` to check that normal chat is still allowed.

## Testing

```bash
npm test
```

The tests use Node's built-in test runner and a pretend group
([src/fake-group.js](src/fake-group.js)), so they need no WhatsApp account. They cover:

- the detector: real scam examples, normal chat, trusted domains, forwarded messages
- the handler: delete and remove, admins left alone, bot isn't an admin, private chats ignored,
  repeat spammers, captions and edited messages

## Project structure

```
.
├── src/
│   ├── index.js           # live bot: WhatsApp connection, reconnects, group cache
│   ├── handler.js         # decides per message: allow, or delete + remove
│   ├── text.js            # gets text from messages (captions, polls, wrappers)
│   ├── detector/
│   │   ├── index.js       # scoring and thresholds
│   │   └── rules.js       # scam keywords, link lists and points
│   ├── demo.js            # pretend-group demo (npm run demo)
│   └── fake-group.js      # pretend WhatsApp group for the demo and tests
├── test/
│   ├── detector.test.js
│   └── handler.test.js
├── .env.example           # sample settings
└── package.json
```

## Troubleshooting

| Problem | Fix |
|---|---|
| No QR code appears | Make sure you're on Node.js 20+ (`node -v`). Delete `auth/` and run `npm start` again. |
| *"This device was logged out"* | The device was removed in WhatsApp. Delete `auth/` and run `npm start` to scan again. |
| *"Found a scam in a group where I am not an admin"* | Make the bot's number a group admin. |
| A scam got through | Try `MODE=strict`, or add its phrases to `KEYWORD_GROUPS` in `rules.js`. |
| A normal message was removed | Add the website to `TRUSTED_DOMAINS`, or remove the phrase from `rules.js`. |
| *"Connection closed … Reconnecting"* | Usually a brief network drop. The bot retries on its own, waiting up to 60 s. |

---

**Disclaimer:** This project isn't affiliated with or endorsed by WhatsApp or Meta. You use it at
your own risk, and you are responsible for the number you link and the groups you moderate.
