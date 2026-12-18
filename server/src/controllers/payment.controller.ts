import { NextFunction, Request, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import * as paymentService from '../services/payment.service';

export const createOrder = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await paymentService.createPaymentOrder(req.user!.id, req.body.bookingId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const verifyPayment = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const booking = await paymentService.verifyInitialPayment(req.user!.id, req.body);
    res.status(200).json({ message: 'Payment verified and booking confirmed', booking });
  } catch (err) {
    next(err);
  }
};

export const createExtensionOrder = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await paymentService.createExtensionOrder(
      req.user!.id,
      req.body.bookingId,
      req.body.additionalHours
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const verifyExtensionPayment = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const booking = await paymentService.verifyExtensionPayment(req.user!.id, req.body);
    res.status(200).json({ message: 'Booking extended successfully', booking });
  } catch (err) {
    next(err);
  }
};

export const razorpayWebhook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const sig = req.headers['x-razorpay-signature'] as string | undefined;
    const result = await paymentService.processRazorpayWebhook(rawBody, sig);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
