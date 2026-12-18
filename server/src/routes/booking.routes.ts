import { Router } from 'express';
import { createBooking, getUserBookings, cancelBooking, completeBooking } from '../controllers/booking.controller';
import { verifyToken } from '../middleware/verifyToken';
import { validate } from '../middleware/validate';
import { createBookingSchema } from '../validators/schemas';

const router = Router();

router.use(verifyToken);

router.post('/', validate(createBookingSchema), createBooking);
router.get('/', getUserBookings);
router.put('/:id/cancel', cancelBooking);
router.put('/:id/complete', completeBooking);

export default router;
