import { Op } from 'sequelize';
import { sequelize, isSqliteDialect } from '../config/db';
import { env } from '../config/env';
import { Booking, ALLOWED_TRANSITIONS, BookingStatus } from '../models/Booking';
import { Slot } from '../models/Slot';
import { ParkingLot } from '../models/ParkingLot';
import { Payment } from '../models/Payment';
import { broadcastBayUpdate, broadcastOwnerEvent } from '../socket';
import { bookingTransitionsTotal } from '../lib/metrics';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';

// Per-slot in-process serialization mutex (guarantees strict serialization on SQLite and avoids redundant DB lock contention on a single node)
const slotLocks = new Map<number, Promise<void>>();

async function withSlotLock<T>(slotId: number, fn: () => Promise<T>): Promise<T> {
  const prev = slotLocks.get(slotId) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  slotLocks.set(slotId, prev.then(() => next));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (slotLocks.get(slotId) === next) {
      slotLocks.delete(slotId);
    }
  }
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
    throw new ConflictError(`Invalid booking state transition from ${from} to ${to}`);
  }
}

export function computeCancellationRefund(booking: Booking, now = new Date()): number {
  if (booking.status === 'HELD') return 0;
  const msBeforeStart = new Date(booking.startTime).getTime() - now.getTime();
  const hoursBeforeStart = msBeforeStart / (1000 * 60 * 60);
  const paid = Number(booking.totalAmount);
  if (hoursBeforeStart >= 2) return Number(paid.toFixed(2)); // 100% refund
  if (hoursBeforeStart > 0) return Number((paid * 0.5).toFixed(2)); // 50% refund
  return 0; // Non-refundable after start
}

export async function createHeldBooking(
  userId: number,
  input: {
    lotId: number;
    slotId: number;
    startTime: string;
    endTime: string;
    vehicleType: string;
    licensePlate: string;
    idempotencyKey?: string;
  }
) {
  const start = new Date(input.startTime);
  const end = new Date(input.endTime);
  const now = new Date();

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new BadRequestError('Invalid startTime or endTime');
  }
  if (end <= start) {
    throw new BadRequestError('End time must be after start time');
  }
  // Allow 5-minute clock skew for "book now"
  if (start.getTime() < now.getTime() - 5 * 60 * 1000) {
    throw new BadRequestError('Start time cannot be in the past');
  }
  const durationHours = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60)));
  if (durationHours > 72) {
    throw new BadRequestError('Maximum single booking duration is 72 hours');
  }

  // Idempotent retry check before acquiring slot lock
  if (input.idempotencyKey) {
    const existing = await Booking.findOne({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.userId !== userId) {
        throw new ForbiddenError('Idempotency key belongs to another account');
      }
      return existing;
    }
  }

  const created = await withSlotLock(input.slotId, async () => {
    return sequelize.transaction(async (t) => {
      const slot = await Slot.findOne({
        where: { id: input.slotId },
        ...(isSqliteDialect ? {} : { lock: t.LOCK.UPDATE }),
        transaction: t,
      });

      if (!slot) throw new NotFoundError('Parking bay not found');
      if (slot.lotId !== input.lotId) {
        throw new BadRequestError('Bay does not belong to the specified parking lot');
      }
      if (slot.status !== 'ACTIVE') {
        throw new ConflictError('This bay is currently under maintenance');
      }

      const lot = await ParkingLot.findByPk(slot.lotId, { transaction: t });
      if (!lot || lot.status !== 'approved') {
        throw new NotFoundError('Parking lot is not available for booking');
      }

      // Expire stale holds on this slot inside the same transaction
      await Booking.update(
        { status: 'EXPIRED' },
        {
          where: {
            slotId: slot.id,
            status: 'HELD',
            holdExpiresAt: { [Op.lte]: now },
          },
          transaction: t,
        }
      );

      // Core time-interval overlap check: existing.start < reqEnd AND existing.end > reqStart
      const conflict = await Booking.findOne({
        where: {
          slotId: slot.id,
          startTime: { [Op.lt]: end },
          endTime: { [Op.gt]: start },
          [Op.or]: [
            { status: { [Op.in]: ['CONFIRMED', 'CHECKED_IN'] } },
            { status: 'HELD', holdExpiresAt: { [Op.gt]: now } },
          ],
        },
        transaction: t,
      });

      if (conflict) {
        bookingTransitionsTotal.inc({ outcome: 'conflict' });
        throw new ConflictError(
          conflict.status === 'HELD'
            ? 'Bay is temporarily held by another driver in checkout'
            : 'Bay is already booked for the selected time window'
        );
      }

      const unitPrice = Number(lot.pricePerHour) * Number(slot.priceMultiplier);
      const totalAmount = Number((durationHours * unitPrice).toFixed(2));
      const holdExpiresAt = new Date(now.getTime() + env.HOLD_TTL_MINUTES * 60 * 1000);

      const booking = await Booking.create(
        {
          userId,
          lotId: lot.id,
          slotId: slot.id,
          startTime: start,
          endTime: end,
          totalAmount,
          status: 'HELD',
          holdExpiresAt,
          idempotencyKey: input.idempotencyKey || null,
          vehicleType: input.vehicleType,
          licensePlate: input.licensePlate.trim().toUpperCase(),
        },
        { transaction: t }
      );

      bookingTransitionsTotal.inc({ outcome: 'held' });
      return { booking, lot, slot };
    });
  });

  broadcastBayUpdate({
    lotId: created.lot.id,
    slotId: created.slot.id,
    state: 'HELD',
    holdExpiresAt: created.booking.holdExpiresAt?.toISOString() ?? null,
  });

  broadcastOwnerEvent(created.lot.ownerId, 'bookingCreated', {
    bookingId: created.booking.id,
    lotName: created.lot.name,
    slotNumber: created.slot.slotNumber,
    amount: Number(created.booking.totalAmount),
    status: created.booking.status,
  });

  return created.booking;
}

export async function getUserBookingsPaginated(userId: number, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const { rows, count } = await Booking.findAndCountAll({
    where: { userId },
    include: [
      { model: ParkingLot, as: 'lot' },
      { model: Slot, as: 'slot' },
    ],
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });

  return {
    items: rows.map((b) => ({
      ...b.toJSON(),
      totalAmount: Number(b.totalAmount),
      refundAmount: Number(b.refundAmount),
      lot: b.lot ? b.lot.toPublicJSON() : undefined,
    })),
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.max(1, Math.ceil(count / limit)),
    },
  };
}

export async function cancelBookingById(
  bookingId: number,
  requester: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const result = await sequelize.transaction(async (t) => {
    const booking = await Booking.findByPk(bookingId, { transaction: t });
    if (!booking) throw new NotFoundError('Booking not found');

    const lot = await ParkingLot.findByPk(booking.lotId, { transaction: t });
    const isDriver = booking.userId === requester.id;
    const isLotOwner = lot && lot.ownerId === requester.id;
    const isAdmin = requester.role === 'admin';

    if (!isDriver && !isLotOwner && !isAdmin) {
      throw new ForbiddenError('Not authorized to cancel this booking');
    }

    assertTransition(booking.status, 'CANCELLED');

    const refundAmount = computeCancellationRefund(booking);
    booking.status = 'CANCELLED';
    booking.refundAmount = refundAmount;
    booking.holdExpiresAt = null;
    await booking.save({ transaction: t });

    if (refundAmount > 0) {
      await Payment.update(
        { status: 'refunded' },
        { where: { bookingId: booking.id, status: 'captured' }, transaction: t }
      );
    }

    return { booking, lot };
  });

  broadcastBayUpdate({
    lotId: result.booking.lotId,
    slotId: result.booking.slotId,
    state: 'FREE',
    holdExpiresAt: null,
  });

  return result.booking;
}

export async function completeBookingById(
  bookingId: number,
  requester: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const result = await sequelize.transaction(async (t) => {
    const booking = await Booking.findByPk(bookingId, { transaction: t });
    if (!booking) throw new NotFoundError('Booking not found');

    const lot = await ParkingLot.findByPk(booking.lotId, { transaction: t });
    if (!lot) throw new NotFoundError('Parking lot not found');

    if (lot.ownerId !== requester.id && requester.role !== 'admin') {
      throw new ForbiddenError('Only the lot owner or admin can complete a booking');
    }

    assertTransition(booking.status, 'COMPLETED');

    const now = new Date();
    booking.status = 'COMPLETED';
    if (!booking.checkedInAt) booking.checkedInAt = booking.startTime;
    booking.checkedOutAt = now;
    await booking.save({ transaction: t });

    return { booking, lot };
  });

  broadcastBayUpdate({
    lotId: result.booking.lotId,
    slotId: result.booking.slotId,
    state: 'FREE',
    holdExpiresAt: null,
  });

  return result.booking;
}
