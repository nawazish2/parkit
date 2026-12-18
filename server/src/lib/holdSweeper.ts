import { Op } from 'sequelize';
import { Booking } from '../models/Booking';
import { broadcastBayUpdate } from '../socket';
import { logger } from './logger';
import { bookingTransitionsTotal } from './metrics';

/**
 * Transitions expired HELD bookings to EXPIRED and broadcasts bay release events.
 * Safe to invoke on an interval, from a BullMQ worker, or directly in tests.
 */
export async function sweepExpiredHolds(now = new Date()): Promise<number> {
  const expiredHolds = await Booking.findAll({
    where: {
      status: 'HELD',
      holdExpiresAt: { [Op.lte]: now },
    },
  });

  if (expiredHolds.length === 0) return 0;

  let count = 0;
  for (const booking of expiredHolds) {
    const [updated] = await Booking.update(
      { status: 'EXPIRED' },
      { where: { id: booking.id, status: 'HELD' } }
    );
    if (updated > 0) {
      count++;
      bookingTransitionsTotal.inc({ outcome: 'expired' });
      broadcastBayUpdate({
        lotId: booking.lotId,
        slotId: booking.slotId,
        state: 'FREE',
        holdExpiresAt: null,
      });
    }
  }

  if (count > 0) {
    logger.info({ expiredCount: count }, 'Swept expired checkout holds');
  }
  return count;
}

let sweeperInterval: NodeJS.Timeout | null = null;

export function startHoldSweeper(intervalMs = 15_000): void {
  if (sweeperInterval) return;
  sweeperInterval = setInterval(() => {
    sweepExpiredHolds().catch((err) => logger.error({ err }, 'Hold sweeper tick failed'));
  }, intervalMs);
  sweeperInterval.unref();
}

export function stopHoldSweeper(): void {
  if (sweeperInterval) {
    clearInterval(sweeperInterval);
    sweeperInterval = null;
  }
}
