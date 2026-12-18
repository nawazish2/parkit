import crypto from 'crypto';
import Razorpay from 'razorpay';
import { Op } from 'sequelize';
import { sequelize } from '../config/db';
import { env } from '../config/env';
import { Booking } from '../models/Booking';
import { ParkingLot } from '../models/ParkingLot';
import { Slot } from '../models/Slot';
import { Payment } from '../models/Payment';
import { generatePassCode, signGatePass } from '../lib/qrSigner';
import { broadcastBayUpdate, broadcastOwnerEvent } from '../socket';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';

function hmacHex(secret: string, body: string): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function hasLiveRazorpay(): boolean {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('demo')
  );
}

export async function createPaymentOrder(userId: number, bookingId: number) {
  const booking = await Booking.findByPk(bookingId);
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) {
    throw new ForbiddenError('You can only pay for your own bookings');
  }
  if (booking.status !== 'HELD') {
    throw new ConflictError(`Booking cannot be paid in status ${booking.status}`);
  }
  if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
    booking.status = 'EXPIRED';
    await booking.save();
    throw new ConflictError('Checkout hold expired. Please select a bay again.');
  }

  const amountPaise = Math.round(Number(booking.totalAmount) * 100);

  if (hasLiveRazorpay()) {
    const razorpay = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID!,
      key_secret: env.RAZORPAY_KEY_SECRET!,
    });
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `pkt_${booking.id}_${Date.now()}`,
    });

    await Payment.create({
      bookingId: booking.id,
      provider: 'razorpay',
      providerOrderId: order.id,
      amountPaise,
      currency: 'INR',
      kind: 'initial',
      status: 'created',
    });

    return { order, key_id: env.RAZORPAY_KEY_ID!, mode: 'razorpay' as const };
  }

  if (!env.ALLOW_MOCK_PAYMENTS) {
    throw new BadRequestError('Payment gateway is not configured');
  }

  // Server-issued mock order stored in DB + signed server-side — never trusts client prefixes!
  const mockOrderId = `order_mock_${crypto.randomBytes(10).toString('hex')}`;
  const mockPaymentId = `pay_mock_${crypto.randomBytes(10).toString('hex')}`;
  const mockSignature = hmacHex(env.QR_SIGNING_SECRET, `${mockOrderId}|${mockPaymentId}`);

  await Payment.create({
    bookingId: booking.id,
    provider: 'mock',
    providerOrderId: mockOrderId,
    amountPaise,
    currency: 'INR',
    kind: 'initial',
    status: 'created',
  });

  return {
    order: {
      id: mockOrderId,
      entity: 'order',
      amount: amountPaise,
      currency: 'INR',
      receipt: `pkt_${booking.id}`,
      status: 'created',
    },
    key_id: 'mock_signed_mode',
    mode: 'mock' as const,
    mockCheckoutToken: {
      razorpay_order_id: mockOrderId,
      razorpay_payment_id: mockPaymentId,
      razorpay_signature: mockSignature,
    },
  };
}

async function finalizeInitialBookingConfirmation(
  bookingId: number,
  providerOrderId: string,
  providerPaymentId: string
) {
  const result = await sequelize.transaction(async (t) => {
    const payment = await Payment.findOne({
      where: { providerOrderId, bookingId, kind: 'initial' },
      transaction: t,
    });
    if (!payment) throw new NotFoundError('Payment order not found');

    const booking = await Booking.findByPk(bookingId, {
      include: [
        { model: ParkingLot, as: 'lot' },
        { model: Slot, as: 'slot' },
      ],
      transaction: t,
    });
    if (!booking || !booking.lot || !booking.slot) throw new NotFoundError('Booking not found');

    const { lot, slot } = booking;

    if (payment.status === 'captured' && booking.status !== 'HELD') {
      return { booking, lot, slot, alreadyConfirmed: true };
    }

    if (booking.status !== 'HELD') {
      throw new ConflictError(`Booking cannot be confirmed from status ${booking.status}`);
    }

    payment.status = 'captured';
    payment.providerPaymentId = providerPaymentId;
    await payment.save({ transaction: t });

    const passCode = booking.passCode || generatePassCode(booking.id);
    const qrToken = signGatePass({
      bookingId: booking.id,
      passCode,
      lotId: booking.lotId,
      slotId: booking.slotId,
      slotNumber: slot.slotNumber,
      licensePlate: booking.licensePlate,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
    });

    booking.status = 'CONFIRMED';
    booking.holdExpiresAt = null;
    booking.passCode = passCode;
    booking.qrToken = qrToken;
    await booking.save({ transaction: t });

    return { booking, lot, slot, alreadyConfirmed: false };
  });

  if (!result.alreadyConfirmed) {
    broadcastBayUpdate({
      lotId: result.lot.id,
      slotId: result.slot.id,
      state: 'OCCUPIED',
      holdExpiresAt: null,
    });
    broadcastOwnerEvent(result.lot.ownerId, 'bookingConfirmed', {
      bookingId: result.booking.id,
      lotName: result.lot.name,
      slotNumber: result.slot.slotNumber,
      amount: Number(result.booking.totalAmount),
      passCode: result.booking.passCode,
    });
  }

  return result.booking;
}

export async function verifyInitialPayment(
  userId: number,
  input: {
    bookingId: number;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }
) {
  const payment = await Payment.findOne({
    where: { providerOrderId: input.razorpay_order_id, bookingId: input.bookingId, kind: 'initial' },
  });
  if (!payment) {
    throw new BadRequestError('Unrecognized payment order ID');
  }

  const booking = await Booking.findByPk(input.bookingId);
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) {
    throw new ForbiddenError('You can only verify your own bookings');
  }

  // Strict HMAC verification for BOTH Razorpay and server-issued mock orders
  const secret =
    payment.provider === 'razorpay' ? env.RAZORPAY_KEY_SECRET! : env.QR_SIGNING_SECRET;

  if (payment.provider === 'mock' && !env.ALLOW_MOCK_PAYMENTS) {
    throw new ForbiddenError('Mock payments are disabled');
  }

  const expectedSig = hmacHex(secret, `${input.razorpay_order_id}|${input.razorpay_payment_id}`);
  if (!constantTimeHexEqual(expectedSig, input.razorpay_signature)) {
    throw new BadRequestError('Invalid payment signature');
  }

  return finalizeInitialBookingConfirmation(
    input.bookingId,
    input.razorpay_order_id,
    input.razorpay_payment_id
  );
}

export async function createExtensionOrder(
  userId: number,
  bookingId: number,
  additionalHours: number
) {
  const booking = await Booking.findByPk(bookingId, {
    include: [
      { model: ParkingLot, as: 'lot' },
      { model: Slot, as: 'slot' },
    ],
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.userId !== userId) {
    throw new ForbiddenError('You can only extend your own bookings');
  }
  if (booking.status !== 'CONFIRMED' && booking.status !== 'CHECKED_IN') {
    throw new ConflictError('Only confirmed or checked-in bookings can be extended');
  }

  const newEnd = new Date(booking.endTime.getTime() + additionalHours * 60 * 60 * 1000);
  const now = new Date();

  // Check if extending conflicts with another reservation on the same bay
  const conflict = await Booking.findOne({
    where: {
      id: { [Op.ne]: booking.id },
      slotId: booking.slotId,
      startTime: { [Op.lt]: newEnd },
      endTime: { [Op.gt]: booking.endTime },
      [Op.or]: [
        { status: { [Op.in]: ['CONFIRMED', 'CHECKED_IN'] } },
        { status: 'HELD', holdExpiresAt: { [Op.gt]: now } },
      ],
    },
  });
  if (conflict) {
    throw new ConflictError('Cannot extend: another driver has reserved this bay right after your window');
  }

  if (!booking.lot || !booking.slot) throw new NotFoundError('Booking associations missing');
  const { lot, slot } = booking;
  const extendCost = Number((additionalHours * Number(lot.pricePerHour) * Number(slot.priceMultiplier)).toFixed(2));
  const amountPaise = Math.round(extendCost * 100);

  if (hasLiveRazorpay()) {
    const razorpay = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID!,
      key_secret: env.RAZORPAY_KEY_SECRET!,
    });
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `pkt_ext_${booking.id}_${Date.now()}`,
    });
    await Payment.create({
      bookingId: booking.id,
      provider: 'razorpay',
      providerOrderId: order.id,
      amountPaise,
      currency: 'INR',
      kind: 'extension',
      additionalHours,
      status: 'created',
    });
    return { order, key_id: env.RAZORPAY_KEY_ID!, mode: 'razorpay' as const };
  }

  if (!env.ALLOW_MOCK_PAYMENTS) {
    throw new BadRequestError('Payment gateway is not configured');
  }

  const mockOrderId = `order_mock_ext_${crypto.randomBytes(8).toString('hex')}`;
  const mockPaymentId = `pay_mock_ext_${crypto.randomBytes(8).toString('hex')}`;
  const mockSignature = hmacHex(env.QR_SIGNING_SECRET, `${mockOrderId}|${mockPaymentId}`);

  await Payment.create({
    bookingId: booking.id,
    provider: 'mock',
    providerOrderId: mockOrderId,
    amountPaise,
    currency: 'INR',
    kind: 'extension',
    additionalHours,
    status: 'created',
  });

  return {
    order: {
      id: mockOrderId,
      entity: 'order',
      amount: amountPaise,
      currency: 'INR',
      receipt: `pkt_ext_${booking.id}`,
      status: 'created',
    },
    key_id: 'mock_signed_mode',
    mode: 'mock' as const,
    mockCheckoutToken: {
      razorpay_order_id: mockOrderId,
      razorpay_payment_id: mockPaymentId,
      razorpay_signature: mockSignature,
    },
  };
}

export async function verifyExtensionPayment(
  userId: number,
  input: {
    bookingId: number;
    additionalHours: number;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }
) {
  const payment = await Payment.findOne({
    where: { providerOrderId: input.razorpay_order_id, bookingId: input.bookingId, kind: 'extension' },
  });
  if (!payment) throw new BadRequestError('Unrecognized extension order ID');

  const secret =
    payment.provider === 'razorpay' ? env.RAZORPAY_KEY_SECRET! : env.QR_SIGNING_SECRET;
  const expectedSig = hmacHex(secret, `${input.razorpay_order_id}|${input.razorpay_payment_id}`);
  if (!constantTimeHexEqual(expectedSig, input.razorpay_signature)) {
    throw new BadRequestError('Invalid extension payment signature');
  }

  return sequelize.transaction(async (t) => {
    const booking = await Booking.findByPk(input.bookingId, {
      include: [
        { model: ParkingLot, as: 'lot' },
        { model: Slot, as: 'slot' },
      ],
      transaction: t,
    });
    if (!booking || !booking.slot) throw new NotFoundError('Booking not found');
    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only extend your own bookings');
    }

    if (payment.status === 'captured') {
      return booking;
    }

    const hours = payment.additionalHours || input.additionalHours;
    const newEnd = new Date(booking.endTime.getTime() + hours * 60 * 60 * 1000);
    const { slot } = booking;

    payment.status = 'captured';
    payment.providerPaymentId = input.razorpay_payment_id;
    await payment.save({ transaction: t });

    booking.endTime = newEnd;
    booking.totalAmount = Number((Number(booking.totalAmount) + payment.amountPaise / 100).toFixed(2));
    booking.qrToken = signGatePass({
      bookingId: booking.id,
      passCode: booking.passCode || generatePassCode(booking.id),
      lotId: booking.lotId,
      slotId: booking.slotId,
      slotNumber: slot.slotNumber,
      licensePlate: booking.licensePlate,
      startTime: booking.startTime.toISOString(),
      endTime: newEnd.toISOString(),
    });
    await booking.save({ transaction: t });

    return booking;
  });
}

export async function processRazorpayWebhook(rawBody: Buffer, signatureHeader?: string) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_KEY_SECRET || env.QR_SIGNING_SECRET;
  if (!signatureHeader) {
    throw new BadRequestError('Missing X-Razorpay-Signature header');
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (!constantTimeHexEqual(expected, signatureHeader)) {
    throw new BadRequestError('Invalid webhook signature');
  }

  const event = JSON.parse(rawBody.toString('utf8'));
  const eventType: string = event?.event || '';

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const paymentEntity = event?.payload?.payment?.entity;
    const orderId: string | undefined =
      paymentEntity?.order_id || event?.payload?.order?.entity?.id;
    const paymentId: string = paymentEntity?.id || `webhook_${Date.now()}`;

    if (orderId) {
      const payment = await Payment.findOne({ where: { providerOrderId: orderId } });
      if (payment && payment.kind === 'initial') {
        await finalizeInitialBookingConfirmation(payment.bookingId, orderId, paymentId);
      }
    }
  }

  return { received: true, event: eventType };
}
