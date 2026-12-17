import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  register, login, logout, me, updateProfile, changePassword,
} from '../controllers/auth.controller.js';
import {
  registerRules, loginRules, updateProfileRules, changePasswordRules,
} from '../validators/auth.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { loginAccountLimiter } from '../middleware/rateLimits.js';
import { env } from '../config/env.js';

const router = Router();

/* The integration suite registers dozens of accounts from 127.0.0.1 in a
   few seconds. Limiters are skipped ONLY when NODE_ENV is exactly 'test'
   (set by tests/globalSetup.js) — development and production keep them. */
const skipInTests = () => env.nodeEnv === 'test';

/* The global /api limit of 300 per 15 min is useless against credential
   stuffing. skipSuccessfulRequests means a legitimate user who signs in
   correctly never burns through their allowance. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  skip: skipInTests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  skip: skipInTests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many accounts created from this address.' },
});

router.post('/register', registerLimiter, registerRules, validate, register);
/* Two limits on sign-in: per IP (above) and, since Phase 12c, per account,
   so guesses spread across many IPs still hit a ceiling. */
router.post('/login',    loginLimiter, loginAccountLimiter, loginRules, validate, login);
router.post('/logout',   logout);

router.get('/me',    protect, me);
router.patch('/me',  protect, updateProfileRules, validate, updateProfile);
router.post('/change-password', protect, changePasswordRules, validate, changePassword);

export default router;