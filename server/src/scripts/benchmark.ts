process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = process.env.BENCH_DATABASE_URL || 'sqlite::memory:';
process.env.ALLOW_MOCK_PAYMENTS = 'true';

import http from 'http';
import { performance } from 'perf_hooks';
import { createApp } from '../app';
import { connectDB, sequelize } from '../config/db';
import { seedDatabase } from '../config/seed';
import { Booking } from '../models/Booking';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function timedFetch(url: string, init?: RequestInit): Promise<{ status: number; ms: number; body: unknown }> {
  const t0 = performance.now();
  const res = await fetch(url, init);
  const text = await res.text();
  const ms = performance.now() - t0;
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Plain text response
  }
  return { status: res.status, ms, body };
}

async function main() {
  await connectDB({ force: true });
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 5055;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Authenticate driver & owner
  const driverLogin = await timedFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'driver@demo.com', password: 'demo1234' }),
  });
  const driverToken = (driverLogin.body as { token: string }).token;

  const ownerLogin = await timedFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@demo.com', password: 'demo1234' }),
  });
  const ownerToken = (ownerLogin.body as { token: string }).token;

  const lotsRes = await timedFetch(`${baseUrl}/api/lots`);
  const lotsPayload = lotsRes.body as { items?: Array<{ id: number }>; lots?: Array<{ id: number }> };
  const lotId = (lotsPayload.items || lotsPayload.lots || [])[0].id;
  const slotsRes = await timedFetch(`${baseUrl}/api/slots/lot/${lotId}`);
  const slotId = (slotsRes.body as Array<{ id: number }>)[0].id;

  // Scenario 1: 50-way simultaneous single-bay contention burst
  const burstStart = new Date(Date.now() + 260 * 3600_000).toISOString();
  const burstEnd = new Date(Date.now() + 262 * 3600_000).toISOString();
  const tBurst0 = performance.now();
  const burstResults = await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      timedFetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${driverToken}`,
        },
        body: JSON.stringify({
          lotId,
          slotId,
          startTime: burstStart,
          endTime: burstEnd,
          vehicleType: 'Sedan',
          licensePlate: `DL1CRACE${String(i).padStart(2, '0')}`,
        }),
      })
    )
  );
  const burstTotalMs = performance.now() - tBurst0;
  const createdCount = burstResults.filter((r) => r.status === 201).length;
  const conflictCount = burstResults.filter((r) => r.status === 409).length;
  const errorCount = burstResults.filter((r) => r.status >= 500).length;
  const burstLat = burstResults.map((r) => r.ms).sort((a, b) => a - b);

  // Scenario 2: 200 concurrent geospatial search + floor plan reads (10 workers x 20 requests)
  const readLat: number[] = [];
  let readFailures = 0;
  const tRead0 = performance.now();
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      for (let i = 0; i < 20; i++) {
        const url =
          i % 2 === 0
            ? `${baseUrl}/api/lots?city=Delhi&lat=28.6315&lng=77.2167`
            : `${baseUrl}/api/slots/lot/${lotId}?startTime=${encodeURIComponent(burstStart)}&endTime=${encodeURIComponent(burstEnd)}`;
        const r = await timedFetch(url);
        if (r.status !== 200) readFailures++;
        readLat.push(r.ms);
      }
    })
  );
  const readTotalMs = performance.now() - tRead0;
  readLat.sort((a, b) => a - b);

  // Scenario 3: 100 HMAC-SHA256 QR gate pass verifications (10 workers x 10 requests)
  const sampleBooking = await Booking.findOne({ where: { status: 'CONFIRMED' } });
  const qrLat: number[] = [];
  let qrFailures = 0;
  const tQr0 = performance.now();
  if (sampleBooking?.qrToken) {
    await Promise.all(
      Array.from({ length: 10 }, async () => {
        for (let i = 0; i < 10; i++) {
          const r = await timedFetch(`${baseUrl}/api/gate/verify`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${ownerToken}`,
            },
            body: JSON.stringify({ qrToken: sampleBooking.qrToken }),
          });
          if (r.status !== 200) qrFailures++;
          qrLat.push(r.ms);
        }
      })
    );
  }
  const qrTotalMs = performance.now() - tQr0;
  qrLat.sort((a, b) => a - b);

  const summary = {
    dialect: sequelize.getDialect(),
    node: process.version,
    contention50Way: {
      created201: createdCount,
      conflict409: conflictCount,
      errors5xx: errorCount,
      doubleBookings: Math.max(0, createdCount - 1),
      p50Ms: percentile(burstLat, 50),
      p95Ms: percentile(burstLat, 95),
      p99Ms: percentile(burstLat, 99),
      totalWallMs: Number(burstTotalMs.toFixed(1)),
    },
    reads200Concurrent: {
      requests: readLat.length,
      failures: readFailures,
      rps: Number(((readLat.length / readTotalMs) * 1000).toFixed(1)),
      p50Ms: percentile(readLat, 50),
      p95Ms: percentile(readLat, 95),
      p99Ms: percentile(readLat, 99),
    },
    qrVerify100Concurrent: {
      requests: qrLat.length,
      failures: qrFailures,
      rps: Number(((qrLat.length / qrTotalMs) * 1000).toFixed(1)),
      p50Ms: percentile(qrLat, 50),
      p95Ms: percentile(qrLat, 95),
      p99Ms: percentile(qrLat, 99),
    },
  };

  console.log(JSON.stringify(summary, null, 2));

  server.close();
  await sequelize.close();

  if (createdCount !== 1 || conflictCount !== 49 || errorCount !== 0 || readFailures !== 0 || qrFailures !== 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
