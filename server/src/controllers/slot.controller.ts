import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import { Slot } from '../models/Slot';
import { ParkingLot } from '../models/ParkingLot';
import { broadcastBayUpdate } from '../socket';
import * as lotService from '../services/lot.service';
import { ForbiddenError, NotFoundError } from '../errors/AppError';

export const getSlotsByLotId = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lotId = Number(req.params.lotId);
    const startTime = typeof req.query.startTime === 'string' ? req.query.startTime : undefined;
    const endTime = typeof req.query.endTime === 'string' ? req.query.endTime : undefined;
    const slots = await lotService.getLotSlotsForWindow(lotId, startTime, endTime, req.user);
    res.status(200).json(slots);
  } catch (err) {
    next(err);
  }
};

export const updateSlotStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: 'ACTIVE' | 'MAINTENANCE' };

    const slot = await Slot.findByPk(id, {
      include: [{ model: ParkingLot, as: 'lot' }],
    });
    if (!slot || !slot.lot) throw new NotFoundError('Parking bay not found');

    const lot = slot.lot;
    if (req.user?.role !== 'admin' && lot.ownerId !== req.user?.id) {
      throw new ForbiddenError('Not authorized to modify this bay');
    }

    slot.status = status;
    await slot.save();

    broadcastBayUpdate({
      lotId: lot.id,
      slotId: slot.id,
      state: status === 'MAINTENANCE' ? 'MAINTENANCE' : 'FREE',
      holdExpiresAt: null,
    });

    res.status(200).json(slot);
  } catch (err) {
    next(err);
  }
};
