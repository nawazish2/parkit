import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import * as lotService from '../services/lot.service';

export const createLot = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lot = await lotService.createParkingLot(req.user!.id, req.body);
    res.status(201).json(lot);
  } catch (err) {
    next(err);
  }
};

export const getApprovedLots = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const query = (req.validated?.query ?? { page: 1, limit: 20 }) as Parameters<
      typeof lotService.searchApprovedLots
    >[0];
    const result = await lotService.searchApprovedLots(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

export const getLotById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const lot = await lotService.getPublicLotById(id, req.user);
    res.status(200).json(lot);
  } catch (err) {
    next(err);
  }
};
