// Event-driven core: the app EMITS facts ("a note was created"), listeners decide what to do.
import { EventEmitter } from 'node:events';

class ActivityBus extends EventEmitter {}
export const bus = new ActivityBus();

// Rolling activity feed (newest first), shown to admins at GET /api/admin/activity
export const activity = [];
const remember = (type, text) => {
  activity.unshift({ type, text, at: new Date().toISOString() });
  if (activity.length > 100) activity.pop();
  console.log(`[event] ${type} - ${text}`);
};

bus.once('server.ready', (port) => remember('server.ready', `API is up on port ${port}`));
bus.on('user.signup', (u) => remember('user.signup', `${u.username} registered as ${u.role}`));
bus.on('user.login', (u) => remember('user.login', `${u.username} logged in`));
bus.on('auth.failed', ({ email }) => remember('auth.failed', `failed login for ${email}`));
bus.on('note.created', ({ user, note }) => remember('note.created', `${user.username} created "${note.title}"`));
bus.on('note.deleted', ({ user, note }) => remember('note.deleted', `${user.username} deleted "${note.title}"`));
bus.on('admin.roleChanged', ({ admin, target }) => remember('admin.roleChanged', `${admin.username} made ${target.username} a ${target.role}`));
bus.on('admin.userDeleted', ({ admin, target }) => remember('admin.userDeleted', `${admin.username} deleted user ${target.username}`));
bus.on('chat.joined', ({ username, room }) => remember('chat.joined', `${username} joined #${room}`));

// Chat lines are printed like the lab sheet's Fig 3 but kept out of the feed
bus.on('chat.message', (m) => console.log(`[${m.room}] ${m.username}: ${m.text}`));
