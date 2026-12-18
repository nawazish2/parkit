import { Router } from 'express';
import { createLot, getApprovedLots, getLotById } from '../controllers/lot.controller';
import { optionalAuth, verifyToken } from '../middleware/verifyToken';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { createLotSchema, searchLotsSchema } from '../validators/schemas';

const router = Router();

router.get('/', validate(searchLotsSchema), getApprovedLots);
router.get('/:id', optionalAuth, getLotById);
router.post('/', verifyToken, requireRole(['owner', 'admin']), validate(createLotSchema), createLot);

export default router;
