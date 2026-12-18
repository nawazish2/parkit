import { Server as SocketIOServer, Socket } from 'socket.io';
import http from 'http';
import jwt from 'jsonwebtoken';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { websocketConnectionsGauge } from '../lib/metrics';
import { AuthUser } from '../middleware/verifyToken';

let ioInstance: SocketIOServer | null = null;
let pubClient: Redis | null = null;
let subClient: Redis | null = null;

interface AuthedSocket extends Socket {
  user?: AuthUser;
}

export const initSocket = async (server: http.Server): Promise<SocketIOServer> => {
  ioInstance = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Optional horizontal scaling via Redis Pub/Sub adapter when REDIS_URL is configured
  if (env.REDIS_URL) {
    try {
      pubClient = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 });
      subClient = pubClient.duplicate();
      ioInstance.adapter(createAdapter(pubClient, subClient));
      logger.info('Socket.io Redis Pub/Sub adapter attached');
    } catch (err) {
      logger.warn({ err }, 'Failed to attach Redis adapter — continuing in single-node mode');
    }
  }

  // Authenticate socket handshake when a JWT is provided (guests may still observe public lot bay states)
  ioInstance.use((socket: AuthedSocket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      (typeof socket.handshake.headers.authorization === 'string' &&
      socket.handshake.headers.authorization.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7)
        : undefined);

    if (token) {
      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUser;
        socket.user = { id: decoded.id, role: decoded.role };
      } catch {
        // Invalid token: allow connection as unauthenticated guest, never grant owner room access
      }
    }
    next();
  });

  ioInstance.on('connection', (socket: AuthedSocket) => {
    websocketConnectionsGauge.inc();
    socket.on('disconnect', () => {
      websocketConnectionsGauge.dec();
    });

    // Public room: anonymous bay availability state changes only
    socket.on('joinLot', (lotId: string | number) => {
      const id = Number(lotId);
      if (!Number.isInteger(id) || id <= 0) return;
      socket.join(`lot_${id}`);
    });

    socket.on('leaveLot', (lotId: string | number) => {
      const id = Number(lotId);
      if (!Number.isInteger(id) || id <= 0) return;
      socket.leave(`lot_${id}`);
    });

    // Private room: owner revenue & booking alerts — strictly authenticated
    socket.on('joinOwnerRoom', () => {
      if (!socket.user || (socket.user.role !== 'owner' && socket.user.role !== 'admin')) {
        socket.emit('error', { code: 'FORBIDDEN', message: 'Owner authentication required' });
        return;
      }
      socket.join(`owner_${socket.user.id}`);
    });
  });

  return ioInstance;
};

export const closeSocket = async (): Promise<void> => {
  if (ioInstance) {
    ioInstance.close();
    ioInstance = null;
  }
  if (pubClient) {
    pubClient.disconnect();
    pubClient = null;
  }
  if (subClient) {
    subClient.disconnect();
    subClient = null;
  }
};

export interface BayUpdatePayload {
  lotId: number;
  slotId: number;
  state: 'FREE' | 'HELD' | 'OCCUPIED' | 'MAINTENANCE';
  holdExpiresAt?: string | null;
}

export const broadcastBayUpdate = (payload: BayUpdatePayload): void => {
  if (!ioInstance) return;
  ioInstance.to(`lot_${payload.lotId}`).emit('bayUpdate', payload);
  // Keep backward-compatible slotUpdate event name for older listeners
  ioInstance.to(`lot_${payload.lotId}`).emit('slotUpdate', {
    slotId: payload.slotId,
    isAvailable: payload.state === 'FREE',
    state: payload.state,
    holdExpiresAt: payload.holdExpiresAt ?? null,
  });
};

export const broadcastOwnerEvent = (
  ownerId: number,
  event: 'bookingCreated' | 'bookingConfirmed' | 'gateCheckIn' | 'gateCheckOut',
  data: Record<string, unknown>
): void => {
  if (!ioInstance) return;
  ioInstance.to(`owner_${ownerId}`).emit(event, data);
};
