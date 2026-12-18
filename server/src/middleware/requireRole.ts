import { Response, NextFunction } from 'express';
import { AuthRequest } from './verifyToken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';

export const requireRole = (roles: ('driver' | 'owner' | 'admin')[]) => {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('Access denied: insufficient permissions'));
      return;
    }
    next();
  };
};
