import { sequelize } from '../config/db';
import { Booking } from '../models/Booking';
import { ParkingLot } from '../models/ParkingLot';
import { Slot } from '../models/Slot';
import { User } from '../models/User';
import { verifyGatePassToken } from '../lib/qrSigner';
import { assertTransition } from './booking.service';
import { broadcastBayUpdate, broadcastOwnerEvent } from '../socket';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/AppError';

async function loadPassContext(
  qrToken: string,
  operator: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const payload = verifyGatePassToken(qrToken);
  const booking = await Booking.findByPk(payload.bookingId, {
    include: [
      { model: ParkingLot, as: 'lot' },
      { model: Slot, as: 'slot' },
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
    ],
  });
  if (!booking || !booking.lot || !booking.slot) {
    throw new NotFoundError('Booking referenced by QR pass was not found');
  }

  const { lot, slot } = booking;

  if (operator.role !== 'admin' && lot.ownerId !== operator.id) {
    throw new ForbiddenError('This QR pass belongs to a different parking operator');
  }

  return { payload, booking, lot, slot };
}

export async function inspectGatePass(
  qrToken: string,
  operator: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const { payload, booking, lot, slot } = await loadPassContext(qrToken, operator);
  const now = new Date();
  const overstayMinutes =
    now > booking.endTime
      ? Math.ceil((now.getTime() - booking.endTime.getTime()) / (1000 * 60))
      : 0;

  return {
    valid: true,
    passCode: booking.passCode || payload.passCode,
    bookingId: booking.id,
    status: booking.status,
    lotName: lot.name,
    lotCode: lot.code,
    slotNumber: slot.slotNumber,
    licensePlate: booking.licensePlate,
    driverName: booking.user?.name || 'Driver',
    startTime: booking.startTime,
    endTime: booking.endTime,
    checkedInAt: booking.checkedInAt,
    checkedOutAt: booking.checkedOutAt,
    totalAmount: Number(booking.totalAmount),
    overstayMinutes,
    recommendedAction:
      booking.status === 'CONFIRMED'
        ? 'CHECK_IN'
        : booking.status === 'CHECKED_IN'
        ? 'CHECK_OUT'
        : 'NONE',
  };
}

export async function gateCheckIn(
  qrToken: string,
  operator: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const { booking, lot, slot } = await loadPassContext(qrToken, operator);

  const now = new Date();
  const earliestAllowed = new Date(booking.startTime.getTime() - 30 * 60 * 1000);
  if (now < earliestAllowed) {
    throw new BadRequestError('Too early to check in (gate opens 30 minutes before start time)');
  }

  assertTransition(booking.status, 'CHECKED_IN');

  await sequelize.transaction(async (t) => {
    booking.status = 'CHECKED_IN';
    booking.checkedInAt = now;
    await booking.save({ transaction: t });
  });

  broadcastOwnerEvent(lot.ownerId, 'gateCheckIn', {
    bookingId: booking.id,
    slotNumber: slot.slotNumber,
    licensePlate: booking.licensePlate,
    checkedInAt: now.toISOString(),
  });

  return inspectGatePass(qrToken, operator);
}

export async function gateCheckOut(
  qrToken: string,
  operator: { id: number; role: 'driver' | 'owner' | 'admin' }
) {
  const { booking, lot, slot } = await loadPassContext(qrToken, operator);
  assertTransition(booking.status, 'COMPLETED');

  const now = new Date();
  const overstayMinutes =
    now > booking.endTime
      ? Math.ceil((now.getTime() - booking.endTime.getTime()) / (1000 * 60))
      : 0;
  const overstayFee =
    overstayMinutes > 15
      ? Number((Math.ceil(overstayMinutes / 60) * Number(lot.pricePerHour)).toFixed(2))
      : 0;

  await sequelize.transaction(async (t) => {
    booking.status = 'COMPLETED';
    if (!booking.checkedInAt) booking.checkedInAt = booking.startTime;
    booking.checkedOutAt = now;
    if (overstayFee > 0) {
      booking.totalAmount = Number((Number(booking.totalAmount) + overstayFee).toFixed(2));
    }
    await booking.save({ transaction: t });
  });

  broadcastBayUpdate({
    lotId: lot.id,
    slotId: slot.id,
    state: 'FREE',
    holdExpiresAt: null,
  });

  broadcastOwnerEvent(lot.ownerId, 'gateCheckOut', {
    bookingId: booking.id,
    slotNumber: slot.slotNumber,
    licensePlate: booking.licensePlate,
    checkedOutAt: now.toISOString(),
    overstayFee,
  });

  const dwellMinutes = booking.checkedInAt
    ? Math.max(1, Math.round((now.getTime() - booking.checkedInAt.getTime()) / 60000))
    : 0;

  return {
    ...(await inspectGatePass(qrToken, operator)),
    dwellMinutes,
    overstayFee,
  };
}
