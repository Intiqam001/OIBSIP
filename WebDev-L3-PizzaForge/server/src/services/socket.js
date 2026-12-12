import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

let io = null;

/**
 * Real-time layer (WebSockets via Socket.IO).
 * Each logged-in user joins room "user:<id>", admins join room "admins".
 * Order status changes are pushed instantly; the client also polls as a fallback.
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.clientUrl, credentials: true } });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('unauthorized'));
      socket.data.user = jwt.verify(token, env.jwtSecret);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'admin') socket.join('admins');
  });

  return io;
}

// Mongoose documents are converted to plain JSON before sending
const plain = (p) => (p && typeof p.toJSON === 'function' ? p.toJSON() : p);

export function emitToUser(userId, event, payload) {
  io?.to(`user:${String(userId)}`).emit(event, plain(payload));
}

export function emitToAdmins(event, payload) {
  io?.to('admins').emit(event, plain(payload));
}
