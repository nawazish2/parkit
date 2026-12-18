import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
import { NextFunction, Request, Response } from 'express';

export const metricsRegistry = new Registry();

if (process.env.NODE_ENV !== 'test') {
  collectDefaultMetrics({ register: metricsRegistry, prefix: 'parkit_' });
}

export const httpRequestsTotal = new Counter({
  name: 'parkit_http_requests_total',
  help: 'Total HTTP requests served by ParkIt API',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new Histogram({
  name: 'parkit_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [metricsRegistry],
});

export const bookingTransitionsTotal = new Counter({
  name: 'parkit_booking_transitions_total',
  help: 'Booking finite state machine transitions and contention outcomes',
  labelNames: ['outcome'] as const,
  registers: [metricsRegistry],
});

export const websocketConnectionsGauge = new Gauge({
  name: 'parkit_websocket_connections',
  help: 'Currently connected Socket.io clients',
  registers: [metricsRegistry],
});

function normalizeRoute(req: Request): string {
  const path = (req.baseUrl || '') + (req.route?.path || req.path || '/');
  return path.replace(/\/\d+/g, '/:id').replace(/\/[0-9a-f-]{36}/gi, '/:uuid');
}

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.path === '/api/metrics' || req.path === '/metrics') {
    next();
    return;
  }

  const endTimer = httpRequestDurationSeconds.startTimer();
  res.on('finish', () => {
    const route = normalizeRoute(req);
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };
    httpRequestsTotal.inc(labels);
    endTimer(labels);
  });

  next();
}
