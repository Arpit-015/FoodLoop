import { Server } from 'socket.io';
import { env } from './env.js';
import { verifyAuthToken } from '../utils/jwt.js';
import User from '../models/User.js';

let ioInstance = null;

export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrls,
      credentials: true
    }
  });

  ioInstance.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!rawToken) {
        return next(new Error('Authentication required for real-time updates'));
      }

      const decoded = verifyAuthToken(rawToken);
      const user = await User.findById(decoded.sub).select('_id role isActive verificationStatus');
      if (!user || !user.isActive) {
        return next(new Error('Invalid or inactive user account'));
      }

      socket.user = {
        id: user._id.toString(),
        role: user.role,
        verificationStatus: user.verificationStatus
      };
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      socket.join(`role:${socket.user.role}`);
    }

    socket.on('disconnect', () => {
      // Rooms are cleaned up automatically by Socket.IO
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

export function emitToRole(role, event, payload) {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
}
