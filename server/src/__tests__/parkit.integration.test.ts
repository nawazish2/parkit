import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { createApp } from '../app';
import { connectDB, sequelize } from '../config/db';
import { getMigrationStatus } from '../db/migrator';
import { seedDatabase } from '../config/seed';
import { env } from '../config/env';
import { Booking } from '../models/Booking';
import { ParkingLot } from '../models/ParkingLot';
import { Slot } from '../models/Slot';
import { Payment } from '../models/Payment';
import { sweepExpiredHolds } from '../lib/holdSweeper';

import '../models/User';
import '../models/RefreshToken';
import '../models/ParkingLot';
import '../models/Slot';
import '../models/Booking';
import '../models/Payment';

const app = createApp();

let driverToken = '';
let ownerToken = '';
let adminToken = '';
let approvedLot1Id = 0;
let approvedLot2Id = 0;
let pendingLotId = 0;
let lot1Slots: Slot[] = [];

beforeAll(async () => {
  await connectDB({ force: true });
  await seedDatabase();

  const [driverRes, ownerRes, adminRes] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'driver@demo.com', password: 'demo1234' }),
    request(app).post('/api/auth/login').send({ email: 'owner@demo.com', password: 'demo1234' }),
    request(app).post('/api/auth/login').send({ email: 'admin@demo.com', password: 'demo1234' }),
  ]);

  driverToken = driverRes.body.token;
  ownerToken = ownerRes.body.token;
  adminToken = adminRes.body.token;

  const approvedLots = await ParkingLot.findAll({
    where: { status: 'approved' },
    order: [['id', 'ASC']],
  });
  approvedLot1Id = approvedLots[0].id;
  approvedLot2Id = approvedLots[1].id;

  const pendingLot = await ParkingLot.findOne({ where: { status: 'pending' } });
  pendingLotId = pendingLot!.id;

  lot1Slots = await Slot.findAll({
    where: { lotId: approvedLot1Id, status: 'ACTIVE' },
    order: [['id', 'ASC']],
  });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Security & Auth Hardening', () => {
  it('blocks direct admin registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect(res.status).toBe(400);
  });

  it('rejects CORS prefix spoofing origins', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://parkit-kappa.vercel.app.attacker.com');
    expect(res.status).toBe(403);
  });

  it('returns 401 (not 403) for invalid JWTs so client refresh/logout works', async () => {
    const res = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', 'Bearer totally.invalid.token');
    expect(res.status).toBe(401);
  });

  it('rotates refresh tokens and revokes them on logout', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'driver@demo.com', password: 'demo1234' });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();

    const refreshRes = await request(app).post('/api/auth/refresh').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();

    // Old rotated cookie must now be rejected
    const replayRes = await request(app).post('/api/auth/refresh').set('Cookie', cookies);
    expect(replayRes.status).toBe(401);

    // Logout revokes the new cookie
    const newCookies = refreshRes.headers['set-cookie'];
    await request(app).post('/api/auth/logout').set('Cookie', newCookies).expect(200);
    const afterLogout = await request(app).post('/api/auth/refresh').set('Cookie', newCookies);
    expect(afterLogout.status).toBe(401);
  });
});

describe('Time-Interval Booking Engine & Concurrency', () => {
  it('blocks lotId vs slotId mismatch price manipulation', async () => {
    const start = new Date(Date.now() + 2 * 3600_000).toISOString();
    const end = new Date(Date.now() + 4 * 3600_000).toISOString();

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot2Id, // cheaper lot
        slotId: lot1Slots[0].id, // belongs to lot 1!
        startTime: start,
        endTime: end,
        vehicleType: 'Sedan',
        licensePlate: 'DL3CAF5555',
      });
    expect(res.status).toBe(400);
  });

  it('blocks booking unapproved pending lots', async () => {
    const pendingSlot = await Slot.findOne({ where: { lotId: pendingLotId } });
    const start = new Date(Date.now() + 2 * 3600_000).toISOString();
    const end = new Date(Date.now() + 4 * 3600_000).toISOString();

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: pendingLotId,
        slotId: pendingSlot!.id,
        startTime: start,
        endTime: end,
        vehicleType: 'Sedan',
        licensePlate: 'DL3CAF5555',
      });
    expect(res.status).toBe(404);
  });

  it('allows two non-overlapping bookings on the SAME bay on the same day', async () => {
    const slotId = lot1Slots[2].id;
    const base = Date.now() + 48 * 3600_000;

    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: new Date(base).toISOString(),
        endTime: new Date(base + 2 * 3600_000).toISOString(),
        vehicleType: 'Sedan',
        licensePlate: 'DL3CAF1001',
      });
    expect(first.status).toBe(201);
    expect(first.body.status).toBe('HELD');

    const second = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: new Date(base + 3 * 3600_000).toISOString(),
        endTime: new Date(base + 5 * 3600_000).toISOString(),
        vehicleType: 'Sedan',
        licensePlate: 'DL3CAF1002',
      });
    expect(second.status).toBe(201);
  });

  it('serializes 20 concurrent booking requests for the same bay: exactly 1 succeeds (201) and 19 conflict (409)', async () => {
    const slotId = lot1Slots[3].id;
    const start = new Date(Date.now() + 72 * 3600_000).toISOString();
    const end = new Date(Date.now() + 74 * 3600_000).toISOString();

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${driverToken}`)
          .send({
            lotId: approvedLot1Id,
            slotId,
            startTime: start,
            endTime: end,
            vehicleType: 'Sedan',
            licensePlate: `DL3CRACE${String(i).padStart(2, '0')}`,
          })
      )
    );

    const created = results.filter((r) => r.status === 201);
    const conflicted = results.filter((r) => r.status === 409);

    expect(created.length).toBe(1);
    expect(conflicted.length).toBe(19);
  });

  it('respects Idempotency-Key retries and sweeps expired checkout holds', async () => {
    const slotId = lot1Slots[4].id;
    const start = new Date(Date.now() + 96 * 3600_000).toISOString();
    const end = new Date(Date.now() + 98 * 3600_000).toISOString();
    const key = `idem-${Date.now()}`;

    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .set('Idempotency-Key', key)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: start,
        endTime: end,
        vehicleType: 'SUV',
        licensePlate: 'DL3CIDEM1',
      });
    expect(first.status).toBe(201);

    const retry = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .set('Idempotency-Key', key)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: start,
        endTime: end,
        vehicleType: 'SUV',
        licensePlate: 'DL3CIDEM1',
      });
    expect(retry.status).toBe(201);
    expect(retry.body.id).toBe(first.body.id);

    // Expire the hold and run sweeper -> bay becomes bookable again
    await Booking.update(
      { holdExpiresAt: new Date(Date.now() - 10_000) },
      { where: { id: first.body.id } }
    );
    const swept = await sweepExpiredHolds();
    expect(swept).toBeGreaterThanOrEqual(1);

    const rebook = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: start,
        endTime: end,
        vehicleType: 'Sedan',
        licensePlate: 'DL3CNEW01',
      });
    expect(rebook.status).toBe(201);
  });
});

describe('Payment Security, Webhooks, Gate QR Check-in/out & Revenue Integrity', () => {
  it('blocks the forged order_demo_ payment bypass', async () => {
    const slotId = lot1Slots[5].id;
    const start = new Date(Date.now() + 10 * 60_000).toISOString();
    const end = new Date(Date.now() + 130 * 60_000).toISOString();

    const book = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: start,
        endTime: end,
        vehicleType: 'Sedan',
        licensePlate: 'DL3CHACK1',
      });
    expect(book.status).toBe(201);

    const bypass = await request(app)
      .post('/api/payment/verify')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        bookingId: book.body.id,
        razorpay_order_id: 'order_demo_forged_12345',
        razorpay_payment_id: 'pay_demo_fake',
        razorpay_signature: '00000000000000000000000000000000',
      });
    expect(bypass.status).toBe(400);

    // Confirm via genuine signed webhook instead of client callback
    const orderRes = await request(app)
      .post('/api/payment/order')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: book.body.id });
    expect(orderRes.status).toBe(200);
    const orderId = orderRes.body.order.id;

    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_wh_${Date.now()}`,
            order_id: orderId,
          },
        },
      },
    });

    const badWebhook = await request(app)
      .post('/api/payment/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_sig')
      .send(webhookPayload);
    expect(badWebhook.status).toBe(400);

    const goodSig = crypto
      .createHmac('sha256', env.QR_SIGNING_SECRET)
      .update(webhookPayload)
      .digest('hex');

    const goodWebhook = await request(app)
      .post('/api/payment/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', goodSig)
      .send(webhookPayload);
    expect(goodWebhook.status).toBe(200);

    const confirmed = await Booking.findByPk(book.body.id);
    expect(confirmed!.status).toBe('CONFIRMED');
    expect(confirmed!.qrToken).toMatch(/^PKT\./);

    // Owner stats BEFORE check-out
    const statsBefore = await request(app)
      .get('/api/owner/stats')
      .set('Authorization', `Bearer ${ownerToken}`);
    const revenueBefore = statsBefore.body.revenue;

    // Tampered QR token must fail gate check-in
    const tampered = await request(app)
      .post('/api/gate/check-in')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ qrToken: `${confirmed!.qrToken}tampered` });
    expect(tampered.status).toBe(400);

    // Genuine QR check-in -> CHECKED_IN
    const checkInRes = await request(app)
      .post('/api/gate/check-in')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ qrToken: confirmed!.qrToken });
    expect(checkInRes.status).toBe(200);
    expect(checkInRes.body.pass.status).toBe('CHECKED_IN');

    // Genuine QR check-out -> COMPLETED (and revenue MUST NOT DROP!)
    const checkOutRes = await request(app)
      .post('/api/gate/check-out')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ qrToken: confirmed!.qrToken });
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.pass.status).toBe('COMPLETED');

    const statsAfter = await request(app)
      .get('/api/owner/stats')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(statsAfter.body.revenue).toBe(revenueBefore);
  });

  it('allows lot owner to cancel a booking and records policy refund', async () => {
    const slotId = lot1Slots[7].id;
    const start = new Date(Date.now() + 120 * 3600_000).toISOString();
    const end = new Date(Date.now() + 122 * 3600_000).toISOString();

    const book = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        lotId: approvedLot1Id,
        slotId,
        startTime: start,
        endTime: end,
        vehicleType: 'Sedan',
        licensePlate: 'DL3CCANC1',
      });
    const order = await request(app)
      .post('/api/payment/order')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: book.body.id });
    await request(app)
      .post('/api/payment/verify')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ bookingId: book.body.id, ...order.body.mockCheckoutToken })
      .expect(200);

    const cancelRes = await request(app)
      .put(`/api/bookings/${book.body.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');
    expect(Number(cancelRes.body.booking.refundAmount)).toBe(Number(book.body.totalAmount));

    const payment = await Payment.findOne({ where: { bookingId: book.body.id } });
    expect(payment!.status).toBe('refunded');

    // Admin health check confirms DB connectivity
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.db).toBe('connected');

    // Admin can approve pending lot
    const approveRes = await request(app)
      .put(`/api/admin/lots/${pendingLotId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.lot.status).toBe('approved');
  });
});

describe('Migrations, Refresh Token Family Reuse Detection & Prometheus Metrics', () => {
  it('tracks schema versions via Umzug migrations with zero pending migrations', async () => {
    const status = await getMigrationStatus(sequelize);
    expect(status.executed).toContain('001_initial_schema');
    expect(status.executed).toContain('002_refresh_token_family');
    expect(status.pending).toHaveLength(0);
  });

  it('revokes entire token family when a rotated refresh token is replayed', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'driver@demo.com', password: 'demo1234' });
    expect(loginRes.status).toBe(200);
    const firstCookies = loginRes.headers['set-cookie'] as unknown as string[];

    // Legitimate rotation -> issues token #2 and revokes token #1
    const rot1 = await request(app).post('/api/auth/refresh').set('Cookie', firstCookies);
    expect(rot1.status).toBe(200);
    const secondCookies = rot1.headers['set-cookie'] as unknown as string[];

    // Attacker replays revoked token #1 -> detected! Entire family revoked!
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', firstCookies);
    expect(replay.status).toBe(401);

    // Even the legitimate successor token #2 must now be rejected
    const successorAttempt = await request(app).post('/api/auth/refresh').set('Cookie', secondCookies);
    expect(successorAttempt.status).toBe(401);
  });

  it('exposes /api/health and Prometheus exposition metrics at /api/metrics', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const metrics = await request(app).get('/api/metrics');
    expect(metrics.status).toBe(200);
    expect(metrics.headers['content-type']).toContain('text/plain');
    expect(metrics.text).toContain('parkit_http_requests_total');
    expect(metrics.text).toContain('parkit_booking_transitions_total');
  });
});
