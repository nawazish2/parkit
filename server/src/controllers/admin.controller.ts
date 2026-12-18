import { NextFunction, Response } from 'express';
import { Op } from 'sequelize';
import { sequelize } from '../config/db';
import { User } from '../models/User';
import { ParkingLot } from '../models/ParkingLot';
import { Booking } from '../models/Booking';
import { Slot } from '../models/Slot';
import { AuthRequest } from '../middleware/verifyToken';
import { NotFoundError } from '../errors/AppError';

const REVENUE_STATUSES = ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] as const;

export const getAdminStats = async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [totalUsers, driverCount, ownerCount, totalLots, approvedLots, pendingCount] =
      await Promise.all([
        User.count(),
        User.count({ where: { role: 'driver' } }),
        User.count({ where: { role: 'owner' } }),
        ParkingLot.count(),
        ParkingLot.count({ where: { status: 'approved' } }),
        ParkingLot.count({ where: { status: 'pending' } }),
      ]);

    const revenueResult = (await Booking.findOne({
      attributes: [[sequelize.fn('SUM', sequelize.col('totalAmount')), 'totalRevenue']],
      where: { status: { [Op.in]: [...REVENUE_STATUSES] } },
      raw: true,
    })) as unknown as { totalRevenue?: string | null } | null;
    const totalRevenue = Number(parseFloat(revenueResult?.totalRevenue || '0').toFixed(2));

    const [settledBookings, expiredHolds] = await Promise.all([
      Booking.count({ where: { status: { [Op.in]: [...REVENUE_STATUSES] } } }),
      Booking.count({ where: { status: 'EXPIRED' } }),
    ]);
    const holdDenominator = settledBookings + expiredHolds;
    const holdConversionRate =
      holdDenominator > 0 ? Number(((settledBookings / holdDenominator) * 100).toFixed(1)) : 100;

    const pendingLots = await ParkingLot.findAll({
      where: { status: 'pending' },
      include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'ASC']],
    });

    const pendingWithCapacity = await Promise.all(
      pendingLots.map(async (lot) => {
        const slotCount = await Slot.count({ where: { lotId: lot.id } });
        return { ...lot.toPublicJSON(), totalSlots: slotCount };
      })
    );

    res.status(200).json({
      totalUsers,
      driverCount,
      ownerCount,
      totalLots,
      approvedLots,
      pendingCount,
      totalRevenue,
      holdConversionRate,
      expiredHolds,
      pendingLots: pendingWithCapacity,
    });
  } catch (err) {
    next(err);
  }
};

export const getAllLots = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : undefined;

    const where: Record<string, any> = {};
    if (status) where.status = status;

    const { rows, count } = await ParkingLot.findAndCountAll({
      where,
      include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    const items = await Promise.all(
      rows.map(async (lot) => {
        const totalSlots = await Slot.count({ where: { lotId: lot.id } });
        return { ...lot.toPublicJSON(), totalSlots };
      })
    );

    res.status(200).json({
      items,
      pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
    });
  } catch (err) {
    next(err);
  }
};

export const updateLotStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { status, rejectionReason } = req.body as {
      status: 'approved' | 'rejected' | 'pending';
      rejectionReason?: string;
    };

    const lot = await ParkingLot.findByPk(id);
    if (!lot) throw new NotFoundError('Parking lot not found');

    lot.status = status;
    lot.rejectionReason = status === 'rejected' ? rejectionReason || 'Does not meet verification criteria' : null;
    await lot.save();

    res.status(200).json({ message: `Lot status updated to ${status}`, lot: lot.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

export const getAllUsers = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const { rows, count } = await User.findAndCountAll({
      attributes: ['id', 'name', 'email', 'role', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    res.status(200).json({
      items: rows,
      pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
    });
  } catch (err) {
    next(err);
  }
};
