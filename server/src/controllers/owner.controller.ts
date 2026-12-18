import { NextFunction, Response } from 'express';
import { Op } from 'sequelize';
import { sequelize } from '../config/db';
import { ParkingLot } from '../models/ParkingLot';
import { Booking } from '../models/Booking';
import { Slot } from '../models/Slot';
import { User } from '../models/User';
import { AuthRequest } from '../middleware/verifyToken';

const REVENUE_STATUSES = ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] as const;

export const getOwnerStats = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const ownerId = req.user!.id;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;

    const lots = await ParkingLot.findAll({
      where: { ownerId },
      order: [['createdAt', 'DESC']],
    });
    const lotIds = lots.map((l) => l.id);

    if (lotIds.length === 0) {
      res.status(200).json({
        revenue: 0,
        totalBookings: 0,
        occupancyRate: 0,
        totalSlots: 0,
        occupiedSlots: 0,
        activeSessions: 0,
        activeHolds: 0,
        avgDwellMinutes: 0,
        chartData: [],
        recentBookings: { items: [], pagination: { page, limit, total: 0, totalPages: 1 } },
        lots: [],
      });
      return;
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const revRow = (await Booking.findOne({
      attributes: [
        [sequelize.fn('SUM', sequelize.col('totalAmount')), 'totalRevenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'settledCount'],
      ],
      where: {
        lotId: { [Op.in]: lotIds },
        status: { [Op.in]: [...REVENUE_STATUSES] },
      },
      raw: true,
    })) as unknown as { totalRevenue?: string | null } | null;

    const revenue = Number(parseFloat(revRow?.totalRevenue || '0').toFixed(2));
    const totalBookings = await Booking.count({ where: { lotId: { [Op.in]: lotIds } } });

    const totalSlots = await Slot.count({ where: { lotId: { [Op.in]: lotIds } } });

    // Real-time occupancy: bays currently booked or actively held right now
    const currentBusy = await Booking.findAll({
      where: {
        lotId: { [Op.in]: lotIds },
        startTime: { [Op.lte]: now },
        endTime: { [Op.gt]: now },
        [Op.or]: [
          { status: { [Op.in]: ['CONFIRMED', 'CHECKED_IN'] } },
          { status: 'HELD', holdExpiresAt: { [Op.gt]: now } },
        ],
      },
      attributes: ['slotId', 'status'],
      raw: true,
    });

    const occupiedSlotSet = new Set(currentBusy.map((b) => b.slotId));
    const occupiedSlots = occupiedSlotSet.size;
    const occupancyRate = totalSlots > 0 ? Math.round((occupiedSlots / totalSlots) * 100) : 0;

    const activeSessions = await Booking.count({
      where: { lotId: { [Op.in]: lotIds }, status: 'CHECKED_IN' },
    });
    const activeHolds = await Booking.count({
      where: {
        lotId: { [Op.in]: lotIds },
        status: 'HELD',
        holdExpiresAt: { [Op.gt]: now },
      },
    });

    // Average dwell time from completed sessions with check-in/out timestamps
    const completedSessions = await Booking.findAll({
      where: {
        lotId: { [Op.in]: lotIds },
        status: 'COMPLETED',
        checkedInAt: { [Op.ne]: null },
        checkedOutAt: { [Op.ne]: null },
      },
      attributes: ['checkedInAt', 'checkedOutAt'],
      limit: 500,
      raw: true,
    });

    let avgDwellMinutes = 0;
    if (completedSessions.length > 0) {
      const totalMins = completedSessions.reduce((acc, s) => {
        const diff =
          (new Date(s.checkedOutAt!).getTime() - new Date(s.checkedInAt!).getTime()) / 60000;
        return acc + Math.max(1, diff);
      }, 0);
      avgDwellMinutes = Math.round(totalMins / completedSessions.length);
    }

    // 7-day revenue series (scoped strictly to the last 7 days, never full history!)
    const recentSettled = await Booking.findAll({
      where: {
        lotId: { [Op.in]: lotIds },
        status: { [Op.in]: [...REVENUE_STATUSES] },
        createdAt: { [Op.gte]: sevenDaysAgo },
      },
      attributes: ['totalAmount', 'createdAt'],
      raw: true,
    });

    const chartMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      chartMap[d.toISOString().split('T')[0]] = 0;
    }
    for (const row of recentSettled) {
      const key = new Date(row.createdAt).toISOString().split('T')[0];
      if (chartMap[key] !== undefined) {
        chartMap[key] = Number((chartMap[key] + Number(row.totalAmount)).toFixed(2));
      }
    }
    const chartData = Object.entries(chartMap).map(([date, rev]) => ({
      date,
      revenue: rev,
    }));

    // Paginated recent bookings ledger (excludes raw qrToken from list payload)
    const bookingWhere: Record<string, any> = { lotId: { [Op.in]: lotIds } };
    if (statusFilter && statusFilter !== 'all') {
      bookingWhere.status = statusFilter;
    }

    const { rows: ledgerRows, count: ledgerTotal } = await Booking.findAndCountAll({
      where: bookingWhere,
      attributes: [
        'id',
        'userId',
        'lotId',
        'slotId',
        'startTime',
        'endTime',
        'totalAmount',
        'refundAmount',
        'status',
        'holdExpiresAt',
        'checkedInAt',
        'checkedOutAt',
        'passCode',
        'qrToken',
        'vehicleType',
        'licensePlate',
        'createdAt',
      ],
      include: [
        { model: ParkingLot, as: 'lot', attributes: ['id', 'code', 'name', 'city'] },
        { model: Slot, as: 'slot', attributes: ['id', 'slotNumber', 'floor', 'slotType'] },
        { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    res.status(200).json({
      revenue,
      totalBookings,
      occupancyRate,
      totalSlots,
      occupiedSlots,
      activeSessions,
      activeHolds,
      avgDwellMinutes,
      chartData,
      recentBookings: {
        items: ledgerRows.map((b) => ({
          ...b.toJSON(),
          totalAmount: Number(b.totalAmount),
          refundAmount: Number(b.refundAmount),
        })),
        pagination: {
          page,
          limit,
          total: ledgerTotal,
          totalPages: Math.max(1, Math.ceil(ledgerTotal / limit)),
        },
      },
      lots: lots.map((l) => l.toPublicJSON()),
    });
  } catch (err) {
    next(err);
  }
};
