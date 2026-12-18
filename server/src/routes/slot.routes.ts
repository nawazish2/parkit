import { Router } from 'express';
import { getSlotsByLotId, updateSlotStatus } from '../controllers/slot.controller';
import { optionalAuth, verifyToken } from '../middleware/verifyToken';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { updateSlotStatusSchema } from '../validators/schemas';

const router = Router();

router.get('/lot/:lotId', optionalAuth, getSlotsByLotId);
router.patch(
  '/:id/status',
  verifyToken,
  requireRole(['owner', 'admin']),
  validate(updateSlotStatusSchema),
  updateSlotStatus
);

export default router;
