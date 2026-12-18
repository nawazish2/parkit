import { NextFunction, Response } from 'express';
import { AnyZodObject } from 'zod';
import { AuthRequest } from './verifyToken';

export const validate =
  (schema: AnyZodObject) =>
  (req: AuthRequest, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    if (parsed.body !== undefined) req.body = parsed.body;
    // Express 5 exposes req.query as a read-only getter
    req.validated = parsed;
    next();
  };
