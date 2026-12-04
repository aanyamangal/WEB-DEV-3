const EventEmitter = require("events");

const appEvents = new EventEmitter();

appEvents.on("user:registered", ({ userId, username }) => {
  console.log(`[EVENT] New user registered: ${username} (${userId})`);
});

appEvents.on("note:created", ({ noteId, owner }) => {
  console.log(`[EVENT] Note ${noteId} created by user ${owner}`);
});

appEvents.on("chat:message", ({ username, room }) => {
  console.log(`[EVENT] ${username} sent a message in ${room}`);
});

module.exports = appEvents;
