import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/* ------------------------------------------------------------------
   Rate limits added in Phase 12c. The OPTION OBJECTS are exported so
   the security test suite can mount each limiter on a throw-away app
   and prove it trips; in the real app every limiter is skipped when
   NODE_ENV === 'test', because the integration suite makes hundreds of
   requests from one address in seconds.
   ------------------------------------------------------------------ */

const skipInTests = () => env.nodeEnv === 'test';

const json = (message) => ({ success: false, message });

/**
 * Failed sign-ins per ACCOUNT, whatever IP they come from.
 *
 * The existing per-IP limiter stops one machine guessing; this stops a
 * botnet spreading guesses for one email across many IPs. Trade-off: an
 * attacker can lock a known email out for up to an hour by failing on
 * purpose. 20/hour keeps that costly while a real customer who mistypes
 * a few times is never affected.
 */
export const loginAccountLimitOptions = {
  windowMs: 60 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,             // only failures count
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `acct:${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: json('Too many failed sign-in attempts for this account. Try again in an hour, or reset your password.'),
};

/**
 * Invalid coupon codes per signed-in customer. Valid codes do not count,
 * so applying and removing a real coupon is never blocked.
 */
export const couponLimitOptions = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Route sits behind protect(), so req.user is always present.
  keyGenerator: (req) => `coupon:${String(req.user?._id ?? 'anon')}`,
  message: json('Too many invalid coupon codes. Please wait a few minutes and try again.'),
};

export const loginAccountLimiter = rateLimit({ ...loginAccountLimitOptions, skip: skipInTests });
export const couponLimiter = rateLimit({ ...couponLimitOptions, skip: skipInTests });
