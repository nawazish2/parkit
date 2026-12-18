import { Router } from 'express';
import { verifyPass, checkIn, checkOut } from '../controllers/gate.controller';
import { verifyToken } from '../middleware/verifyToken';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { gateScanSchema } from '../validators/schemas';

const router = Router();

router.use(verifyToken, requireRole(['owner', 'admin']));

router.post('/verify', validate(gateScanSchema), verifyPass);
router.post('/check-in', validate(gateScanSchema), checkIn);
router.post('/check-out', validate(gateScanSchema), checkOut);

export default router;
