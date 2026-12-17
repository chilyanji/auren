import { connectDB, disconnectDB } from '../config/db.js';
import { expireAbandonedOrders } from '../services/payment.service.js';

/**
 * Releases stock held by online orders that were never paid.
 *
 * Run from cron / Task Scheduler:   npm run expire-orders
 * Default window is 30 minutes; override with the first argument.
 */
const minutes = Number(process.argv[2]) || 30;

(async () => {
  await connectDB();
  const result = await expireAbandonedOrders({ olderThanMinutes: minutes });
  console.log(`[expire] window=${minutes}min scanned=${result.scanned} released=${result.released}`);
  await disconnectDB();
  process.exit(0);
})().catch(async (err) => {
  console.error('[expire] failed:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
