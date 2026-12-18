import { Router } from 'express';
import {
  createOrder,
  verifyPayment,
  createExtensionOrder,
  verifyExtensionPayment,
} from '../controllers/payment.controller';
import { verifyToken } from '../middleware/verifyToken';
import { validate } from '../middleware/validate';
import {
  createExtensionOrderSchema,
  createPaymentOrderSchema,
  verifyExtensionPaymentSchema,
  verifyPaymentSchema,
} from '../validators/schemas';

const router = Router();

router.use(verifyToken);

router.post('/order', validate(createPaymentOrderSchema), createOrder);
router.post('/verify', validate(verifyPaymentSchema), verifyPayment);
router.post('/extend-order', validate(createExtensionOrderSchema), createExtensionOrder);
router.post('/verify-extend', validate(verifyExtensionPaymentSchema), verifyExtensionPayment);

export default router;
