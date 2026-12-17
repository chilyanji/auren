import mongoose from 'mongoose';
import { env } from './env.js';

/* Reject query fields that aren't in the schema instead of silently
   ignoring them — a typo'd filter key should return an error, not
   every document in the collection. */
mongoose.set('strictQuery', true);

let listenersBound = false;

function bindListeners() {
  if (listenersBound) return;        // nodemon restarts would stack duplicates
  listenersBound = true;

  const c = mongoose.connection;
  c.on('connected',    () => console.log(`[db] connected to "${c.name}"`));
  c.on('disconnected', () => console.warn('[db] disconnected'));
  c.on('reconnected',  () => console.log('[db] reconnected'));
  c.on('error',        (err) => console.error('[db] error:', err.message));
}

export async function connectDB() {
  bindListeners();

  await mongoose.connect(env.mongoUri, {
    // Surface Atlas problems in 10s rather than after the 30s default.
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,

    // Atlas M0 allows 500 concurrent connections across everything that
    // touches the cluster — Compass included. 10 per app instance is ample.
    maxPoolSize: 10,
    minPoolSize: 1,

    /* Mongoose builds every declared index on startup. Convenient in dev,
       dangerous in production: a background build on a large collection can
       stall writes. Build them deliberately there instead — Phase 13's
       ensureIndexes() below, run by server.js and the setup scripts. */
    autoIndex: !env.isProd,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.connection.close(false);
  console.log('[db] connection closed');
}

export const isDbUp = () => mongoose.connection.readyState === 1;

/**
 * Phase 13: creates every index declared on the loaded models that the
 * database does not have yet. A brand-new production database starts with
 * none, and several are not just for speed: the unique ones on email, SKU,
 * order number and webhook event id are what stop duplicates, and product
 * search needs its text index.
 *
 * createIndexes() only adds. It never drops an index, and an index that
 * already exists costs one quick round trip. Failures are collected rather
 * than thrown, so one bad index (e.g. duplicate data blocking a unique
 * index) is reported without stopping the others.
 *
 * @returns {{ models: number, failed: { model: string, error: string }[] }}
 */
export async function ensureIndexes() {
  const names = mongoose.modelNames();
  const failed = [];
  for (const name of names) {
    try {
      await mongoose.model(name).createIndexes();
    } catch (err) {
      failed.push({ model: name, error: err.message });
    }
  }
  return { models: names.length, failed };
}