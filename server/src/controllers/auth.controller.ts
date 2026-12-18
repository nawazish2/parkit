import { NextFunction, Request, Response } from 'express';
import { AuthRequest } from '../middleware/verifyToken';
import { env } from '../config/env';
import * as authService from '../services/auth.service';

const REFRESH_COOKIE = 'parkit_rt';

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    expires: expiresAt,
    path: '/api/auth',
  });
}

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.registerUser(req.body);
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    res.status(201).json({ token: result.token, user: result.user });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.loginUser(req.body);
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    res.status(200).json({ token: result.token, user: result.user });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken;
    const result = await authService.rotateRefreshToken(raw);
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    res.status(200).json({ token: result.token, user: result.user });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const raw = req.cookies?.[REFRESH_COOKIE];
    await authService.revokeRefreshToken(raw);
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    res.status(200).json({ message: 'Logged out' });
  } catch (err) {
    next(err);
  }
};

export const getProfile = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const profile = await authService.getUserProfile(req.user!.id);
    res.status(200).json(profile);
  } catch (err) {
    next(err);
  }
};

export const updateVehicles = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await authService.updateUserVehicles(req.user!.id, req.body.vehicles);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
