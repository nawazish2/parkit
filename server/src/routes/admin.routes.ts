import { Router } from 'express';
import { getAdminStats, getAllLots, updateLotStatus, getAllUsers } from '../controllers/admin.controller';
import { verifyToken } from '../middleware/verifyToken';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { updateLotStatusSchema } from '../validators/schemas';

const router = Router();

router.use(verifyToken, requireRole(['admin']));

router.get('/stats', getAdminStats);
router.get('/lots', getAllLots);
router.put('/lots/:id/status', validate(updateLotStatusSchema), updateLotStatus);
router.get('/users', getAllUsers);

export default router;
