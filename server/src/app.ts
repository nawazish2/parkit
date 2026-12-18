import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import crypto from 'crypto';
import { env } from './config/env';
import { checkDBHealth } from './config/db';
import { logger } from './lib/logger';
import { metricsMiddleware, metricsRegistry } from './lib/metrics';
import { errorHandler } from './errors/AppError';
import { razorpayWebhook } from './controllers/payment.controller';

import authRoutes from './routes/auth.routes';
import lotRoutes from './routes/lot.routes';
import slotRoutes from './routes/slot.routes';
import bookingRoutes from './routes/booking.routes';
import paymentRoutes from './routes/payment.routes';
import gateRoutes from './routes/gate.routes';
import ownerRoutes from './routes/owner.routes';
import adminRoutes from './routes/admin.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(metricsMiddleware);

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => (req.headers['x-request-id'] as string) || crypto.randomUUID(),
      })
    );
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      limit: env.NODE_ENV === 'test' ? 5000 : 180,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { code: 'RATE_LIMITED', message: 'Rate limit exceeded. Slow down briefly.' },
    })
  );

  // Razorpay webhook MUST receive raw body for exact HMAC verification
  app.post(
    '/api/payment/webhook',
    express.raw({ type: 'application/json', limit: '64kb' }),
    razorpayWebhook
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '16kb' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/lots', lotRoutes);
  app.use('/api/slots', slotRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payment', paymentRoutes);
  app.use('/api/gate', gateRoutes);
  app.use('/api/owner', ownerRoutes);
  app.use('/api/admin', adminRoutes);

  const healthHandler = async (_req: Request, res: Response) => {
    const dbOk = await checkDBHealth();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      db: dbOk ? 'connected' : 'unreachable',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  const metricsHandler = async (_req: Request, res: Response) => {
    res.set('Content-Type', metricsRegistry.contentType);
    res.end(await metricsRegistry.metrics());
  };
  app.get('/metrics', metricsHandler);
  app.get('/api/metrics', metricsHandler);

  app.get('/', (_req: Request, res: Response) => {
    res.json({ name: 'ParkIt API', version: '2.0.0', status: 'running' });
  });

  app.use(errorHandler);

  return app;
}
