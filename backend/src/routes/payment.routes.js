import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  startPayment, verifyPayment, reportFailure, razorpayWebhook, serviceability,
} from '../controllers/payment.controller.js';
import {
  startPaymentRules, verifyPaymentRules, failureRules, serviceabilityRules,
} from '../validators/payment.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';

const router = Router();

/* ---- Public ---- */

/* The webhook is called by Razorpay, not a browser. It must NOT sit
   behind protect(), and it must be reachable before any auth middleware.
   Its authentication is the HMAC over the raw body. */
router.post('/webhook', razorpayWebhook);

router.get('/serviceability/:pincode', serviceabilityRules, validate, serviceability);

/* ---- Customer ---- */
router.use(protect);

const payLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many payment attempts. Please wait a moment.' },
});

router.post('/order/:orderNumber', payLimiter, startPaymentRules, validate, startPayment);
router.post('/verify', payLimiter, verifyPaymentRules, validate, verifyPayment);
router.post('/failed', failureRules, validate, reportFailure);

export default router;
