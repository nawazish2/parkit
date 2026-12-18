import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../errors/AppError';

export interface AuthUser {
  id: number;
  role: 'driver' | 'owner' | 'admin';
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  validated?: {
    body?: unknown;
    query?: unknown;
    params?: unknown;
  };
}

export const verifyToken = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Authentication token missing'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new UnauthorizedError('Authentication token missing'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUser;
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch {
    // Always return 401 (never 403) on invalid/expired JWT so client refresh/logout triggers reliably
    next(new UnauthorizedError('Access token is invalid or expired'));
  }
};

export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUser;
      req.user = { id: decoded.id, role: decoded.role };
    } catch {
      // Ignore invalid token for public endpoints
    }
  }
  next();
};
