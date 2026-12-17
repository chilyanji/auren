/**
 * Runs ONCE in the main Vitest process, before any test worker starts.
 *
 * Workers are spawned after this returns, so they inherit every
 * process.env value set here. src/config/env.js loads dotenv, but dotenv
 * never overwrites a variable that is already set — so these values win
 * over anything in backend/.env, and the suite can never touch Atlas or
 * your real Razorpay account.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;

export async function setup() {
  mongod = await MongoMemoryServer.create();

  process.env.NODE_ENV = 'test';          // also disables the auth rate limiters
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-secret-must-be-at-least-32-chars-long!!';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.SITE_URL = 'https://shop.test.example';   // sitemap/robots absolute URLs
  // The CSRF allow-list. Fixed here so a CLIENT_URL in backend/.env cannot
  // change which Origin the suite must send (see tests/helpers/auth.js).
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.TRUST_PROXY = 'false';
  process.env.COOKIE_SAMESITE = 'lax';

  // Fake gateway credentials — only used to compute/verify HMACs locally.
  // No request ever reaches Razorpay from the suite.
  process.env.RAZORPAY_KEY_ID = 'rzp_test_suite_key';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_suite_key_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_suite_webhook_secret';
}

export async function teardown() {
  if (mongod) await mongod.stop();
}
