import config from './src/config/env.js'; // loads .env and validates it first
import http from 'http';
import { Server } from 'socket.io';
import app from './src/app.js';
import connectDatabase from './src/config/database.js';
import attachChat from './src/realtime/chatServer.js';
import { bus } from './src/events/activityBus.js';

const server = http.createServer(app);
attachChat(new Server(server)); // Socket.IO rides on the same HTTP server

await connectDatabase();
server.listen(config.port, () => {
  console.log(`[server] listening on http://localhost:${config.port}`);
  bus.emit('server.ready', config.port);
});
