import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import { collections } from './db.js';
import { COOKIE_NAME, verifyToken } from './lib/auth.js';
import { ObjectId } from 'mongodb';
import { logger } from './lib/logger.js';

let io: Server | null = null;

const cookieValue = (header: string | undefined, name: string) =>
  header
    ?.split(';')
    .map((c) => c.trim().split('='))
    .find(([k]) => k === name)?.[1];

/**
 * Live updates over WebSockets. Each signed-in user joins `user:<id>`;
 * cafe vendors also join `cafe:<name>` so new orders appear instantly on their board.
 */
export function initRealtime(server: HttpServer) {
  io = new Server(server, {
    cors: { origin: env.CLIENT_ORIGIN.split(','), credentials: true },
    path: '/socket.io',
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ??
        cookieValue(socket.handshake.headers.cookie, COOKIE_NAME);
      if (!token) return next(new Error('unauthorized'));
      const { sub } = verifyToken(decodeURIComponent(token));
      const user = await collections.users().findOne({ _id: new ObjectId(sub) }, { projection: { role: 1, cafeName: 1, department: 1 } });
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user._id.toHexString()}`);
    if (user.role === 'cafe' && user.cafeName) socket.join(`cafe:${user.cafeName}`);
    if (user.role === 'admin' && user.department) socket.join(`dept:${user.department}`);
  });

  logger.info('Realtime (Socket.IO) ready');
}

export function emitTo(room: string, event: string, payload: unknown) {
  io?.to(room).emit(event, payload);
}
