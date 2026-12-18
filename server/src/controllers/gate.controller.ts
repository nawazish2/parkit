import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import * as gateService from '../services/gate.service';

export const verifyPass = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await gateService.inspectGatePass(req.body.qrToken, req.user!);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const checkIn = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await gateService.gateCheckIn(req.body.qrToken, req.user!);
    res.status(200).json({ message: 'Vehicle checked in', pass: result });
  } catch (err) {
    next(err);
  }
};

export const checkOut = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await gateService.gateCheckOut(req.body.qrToken, req.user!);
    res.status(200).json({ message: 'Vehicle checked out and bay released', pass: result });
  } catch (err) {
    next(err);
  }
};
