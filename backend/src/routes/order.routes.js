import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  createOrder, listOrders, getOrder, cancelMyOrder,
} from '../controllers/order.controller.js';
import {
  createOrderRules, orderNumberRule, listOrderRules, cancelOrderRules,
} from '../validators/order.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);

/* Placement reserves stock and consumes a coupon allowance. A double
   submit from an impatient click would create two real orders, so this
   route gets its own tight limit on top of the global one. */
const placeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a moment.' },
});

router.post('/', placeLimiter, createOrderRules, validate, createOrder);
router.get('/', listOrderRules, validate, listOrders);
router.get('/:orderNumber', orderNumberRule, validate, getOrder);
router.post('/:orderNumber/cancel', cancelOrderRules, validate, cancelMyOrder);

export default router;
