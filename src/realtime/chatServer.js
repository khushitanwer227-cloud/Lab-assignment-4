import ChatMessage from '../models/ChatMessage.js';
import { bus } from '../events/activityBus.js';
import { tokenFromHeaders, verifyToken } from '../auth/tokens.js';

const safeRoom = (r) => (/^[\w-]{1,30}$/.test(String(r || '')) ? String(r) : 'general');

export default function attachChat(io) {
  // Handshake auth: no valid JWT, no socket
  io.use((socket, next) => {
    const raw = socket.handshake.auth?.token || tokenFromHeaders(socket.handshake.headers);
    try {
      socket.data.user = verifyToken(raw);
      next();
    } catch {
      next(new Error('Authentication error: missing or invalid token'));
    }
  });

  // Tell everyone in a room who is online right now
  const sharePresence = async (room) => {
    const sockets = await io.in(room).fetchSockets();
    io.to(room).emit('presence', { room, users: [...new Set(sockets.map((s) => s.data.user.username))] });
  };

  io.on('connection', (socket) => {
    const { username } = socket.data.user;
    console.log(`User connected: ${socket.id}`);

    socket.on('room:join', async (name) => {
      const room = safeRoom(name);
      socket.join(room);
      console.log(`${socket.id} joined room ${room}`);
      bus.emit('chat.joined', { username, room });

      const recent = await ChatMessage.find({ room }).sort({ createdAt: -1 }).limit(20).lean();
      socket.emit('chat:history', { room, messages: recent.reverse() });
      socket.to(room).emit('chat:system', { room, text: `${username} joined` });
      sharePresence(room);
    });

    socket.on('room:leave', (name) => {
      const room = safeRoom(name);
      socket.leave(room);
      socket.to(room).emit('chat:system', { room, text: `${username} left` });
      sharePresence(room);
    });

    socket.on('chat:send', async ({ room: name, text } = {}) => {
      const room = safeRoom(name);
      const clean = String(text || '').trim().slice(0, 500);
      if (!clean) return;
      if (!socket.rooms.has(room)) return socket.emit('chat:system', { room, text: 'Join the room first' });

      const saved = await ChatMessage.create({ room, username, text: clean });
      const msg = { room, username, text: clean, createdAt: saved.createdAt };
      io.to(room).emit('chat:message', msg);
      bus.emit('chat.message', msg);
    });

    socket.on('chat:typing', ({ room: name, typing } = {}) => {
      const room = safeRoom(name);
      if (socket.rooms.has(room)) socket.to(room).emit('chat:typing', { room, username, typing: !!typing });
    });

    socket.on('disconnecting', () => {
      const rooms = [...socket.rooms].filter((r) => r !== socket.id);
      setImmediate(() => rooms.forEach(sharePresence)); // after the socket has really left
    });
    socket.on('disconnect', () => console.log(`User disconnected: ${socket.id}`));
  });
}
