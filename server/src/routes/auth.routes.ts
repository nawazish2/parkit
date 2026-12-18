import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, refresh, logout, getProfile, updateVehicles } from '../controllers/auth.controller';
import { verifyToken } from '../middleware/verifyToken';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema, updateVehiclesSchema } from '../validators/schemas';
import { env } from '../config/env';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again shortly.' },
});

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/profile', verifyToken, getProfile);
router.put('/profile/vehicles', verifyToken, validate(updateVehiclesSchema), updateVehicles);

export default router;
