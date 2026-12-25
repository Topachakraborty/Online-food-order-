import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import User from '../models/User.js';

let socketServer;

const customerRoom = (userId) => `customer:${userId}`;

export function initializeSocketServer(httpServer) {
  if (socketServer) return socketServer;

  socketServer = new Server(httpServer, {
    cors: { origin: true, credentials: true },
  });

  socketServer.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('Authentication token is required.'));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload.id) return next(new Error('Invalid authentication token.'));

      const user = await User.findById(payload.id).select('_id');
      if (!user) return next(new Error('Account no longer exists.'));

      socket.data.userId = user._id.toString();
      return next();
    } catch {
      return next(new Error('Invalid or expired authentication token.'));
    }
  });

  socketServer.on('connection', (socket) => {
    socket.join(customerRoom(socket.data.userId));
  });

  return socketServer;
}

export function emitOrderStatusUpdated(order) {
  if (!socketServer || !order?.user) return;

  socketServer.to(customerRoom(order.user.toString())).emit('order:status-updated', {
    orderId: order._id.toString(),
    status: order.status,
    updatedAt: order.updatedAt,
  });
}

export function closeSocketServer() {
  if (!socketServer) return Promise.resolve();

  const currentServer = socketServer;
  socketServer = undefined;
  return new Promise((resolve) => currentServer.close(resolve));
}
