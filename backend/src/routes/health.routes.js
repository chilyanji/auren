import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { env } from '../config/env.js';
import { isDbUp } from '../config/db.js';

const router = Router();

/* Used by uptime monitors and load balancers, so it stays public.
   Phase 12c: in production it reports only what a monitor needs. The
   Node version, environment and uptime help an attacker pick exploits
   and time attacks, and are shown in development only.

   The deliberate-failure /boom route from Phase 5 has been removed. */
/** Pure, so the production shape can be tested without restarting the app. */
export function healthData({ dbUp, isProd }) {
  return {
    status: dbUp ? 'ok' : 'degraded',
    database: dbUp ? 'up' : 'down',
    ...(isProd ? {} : {
      env: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      node: process.version,
      timestamp: new Date().toISOString(),
    }),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const dbUp = isDbUp();
    // 503 lets a load balancer take an instance without a database out of rotation.
    sendSuccess(res, { data: healthData({ dbUp, isProd: env.isProd }), status: dbUp ? 200 : 503 });
  }),
);

export default router;
