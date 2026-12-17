import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB, ensureIndexes } from './config/db.js';

let server;

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error('[fatal] Database connection failed:', err.message);
    process.exit(1);
  }

  /* Phase 13: a new database has no indexes, and with autoIndex off in
     production nothing else would create them. See config/db.js. */
  if (env.ensureIndexesOnStart) {
    const started = Date.now();
    const { models, failed } = await ensureIndexes();
    if (failed.length) {
      for (const f of failed) console.error(`[db] index build failed for ${f.model}: ${f.error}`);
    } else {
      console.log(`[db] indexes checked for ${models} models in ${Date.now() - started} ms`);
    }
  }

  server = app.listen(env.port, () => {
    console.log('');
    console.log(`  API      http://localhost:${env.port}/api`);
    console.log(`  Health   http://localhost:${env.port}/api/health`);
    if (env.serveFrontend) console.log(`  Shop     ${env.siteUrl}`);
    console.log(`  Env      ${env.nodeEnv}`);
    console.log(`  Uploads  ${env.uploadStorage}`);
    console.log('');
  });
}

start();

/**
 * Stop accepting new connections, let in-flight requests finish, then exit.
 * Killing the process immediately can abort a half-written order.
 */
function shutdown(signal) {
  console.log(`\n[server] ${signal} received, shutting down...`);

  const force = setTimeout(() => {
    console.error('[server] Forced exit after 10s timeout');
    process.exit(1);
  }, 10_000);
  force.unref();

  const done = async () => {
    await disconnectDB().catch(() => {});
    console.log('[server] Closed cleanly');
    process.exit(0);
  };

  if (server) server.close(done);
  else done();
}

// SIGINT is Ctrl+C and works on Windows. SIGTERM is not natively raised by
// Windows — it matters on the Linux host you deploy to.
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[fatal] Unhandled promise rejection:', reason);
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  console.error('[fatal] Uncaught exception:', err);
  // The process is in an unknown state here — exit, do not try to recover.
  process.exit(1);
});