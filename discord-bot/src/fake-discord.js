// A tiny stand-in for discord.js objects, used by the demo and the tests.
// It records everything the bot does so it can be printed or checked.

export function createFakeServer({ botCanDelete = true } = {}) {
  const events = [];
  const guild = {
    id: 'demo-server',
    members: { me: { permissionsIn: () => ({ has: () => botCanDelete }) } },
  };
  const channel = {
    name: 'general',
    send: async (arg) => {
      const content = typeof arg === 'string' ? arg : arg.content;
      events.push({ type: 'bot', content });
      return { delete: async () => {} };
    },
  };

  const DAY = 86_400_000;
  function makeUser(name, { mod = false, joinedDaysAgo = 365 } = {}) {
    const id = `${name.toLowerCase()}-id`;
    const member = {
      permissions: { has: (p) => mod && p === 'ManageMessages' },
      joinedTimestamp: Date.now() - joinedDaysAgo * DAY,
      moderatable: !mod,
      timeout: async (ms) => events.push({ type: 'timeout', user: name, hours: ms / 3600_000 }),
    };
    return { name, id, member, author: { id, bot: false, username: name, createdTimestamp: Date.now() - joinedDaysAgo * DAY } };
  }

  function message(user, content) {
    return {
      guild, channel, content, member: user.member, author: user.author,
      delete: async () => events.push({ type: 'deleted', user: user.name, content }),
    };
  }

  return { guild, channel, events, makeUser, message };
}
