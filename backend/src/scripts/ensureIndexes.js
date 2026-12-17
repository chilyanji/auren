import mongoose from 'mongoose';

import { connectDB, disconnectDB, ensureIndexes } from '../config/db.js';
import '../models/all.js';

/**
 * Phase 13: builds any missing MongoDB index on the target database.
 *
 * The server already does this on start (ENSURE_INDEXES_ON_START, on by
 * default). Run it by hand when that is turned off, or to check a
 * database without starting the server:
 *
 *     npm run ensure-indexes
 *
 * It only adds indexes; it never drops one.
 */
(async () => {
  await connectDB();
  console.log(`[indexes] database "${mongoose.connection.name}" on ${mongoose.connection.host}`);

  const { models, failed } = await ensureIndexes();
  for (const f of failed) console.error(`[indexes] FAILED ${f.model}: ${f.error}`);
  console.log(`[indexes] ${models - failed.length}/${models} models OK`);

  await disconnectDB();
  process.exit(failed.length ? 1 : 0);
})().catch(async (err) => {
  console.error('[indexes] failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
