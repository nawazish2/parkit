import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import * as bookingService from '../services/booking.service';

export const createBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;

    const booking = await bookingService.createHeldBooking(req.user!.id, {
      ...req.body,
      idempotencyKey,
    });
    res.status(201).json(booking);
  } catch (err) {
    next(err);
  }
};

export const getUserBookings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const result = await bookingService.getUserBookingsPaginated(req.user!.id, page, limit);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const booking = await bookingService.cancelBookingById(id, req.user!);
    res.status(200).json({ message: 'Booking cancelled successfully', booking });
  } catch (err) {
    next(err);
  }
};

export const completeBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const booking = await bookingService.completeBookingById(id, req.user!);
    res.status(200).json({ message: 'Booking marked as completed', booking });
  } catch (err) {
    next(err);
  }
};
