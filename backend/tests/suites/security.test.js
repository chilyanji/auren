/**
 * Suite — Security hardening (Phase 12c)
 *
 * Each test is an attack attempt, or a property an attack relies on, and
 * checks the app refuses it:
 *   CSRF (Origin check, no url-encoded bodies), NoSQL-operator and
 *   prototype keys, body size, JWT algorithm confusion, cookie flags,
 *   rate limits, trust proxy, health disclosure, production config checks.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import rateLimit from 'express-rate-limit';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, resetFactories } from '../helpers/factory.js';
import { signIn, browserAgent, STOREFRONT_ORIGIN } from '../helpers/auth.js';
import app from '../../src/app.js';
import { env } from '../../src/config/env.js';
import Brand   from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import Cart    from '../../src/models/Cart.js';
import User    from '../../src/models/User.js';
import { findUnsafeKey } from '../../src/middleware/sanitizeBody.js';
import { loginAccountLimitOptions, couponLimitOptions } from '../../src/middleware/rateLimits.js';
import { healthData } from '../../src/routes/health.routes.js';

const EVIL = 'https://evil.example';

async function seedProduct() {
  const brand = await Brand.create(buildBrand());
  return Product.create(buildProduct(brand._id, brand.name));
}

/** Signed-in agent that sends NO Origin by default (a non-browser client with a stolen-cookie jar). */
async function cookieOnlyAgent() {
  const agent = supertest.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name: 'Victim', email: `victim${Date.now()}@test.com`, password: 'VictimPass1', phone: '9000000002',
  });
  expect(res.status).toBe(201);
  return agent;
}

describe('Security (Phase 12c)', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  /* ================================================================ */
  describe('CSRF: Origin check on state-changing requests', () => {
    it('blocks a signed-in write from another site, and nothing changes', async () => {
      const product = await seedProduct();
      const { agent, user } = await signIn();

      const res = await agent.post('/api/cart/items')
        .set('Origin', EVIL)
        .send({ productId: String(product._id), sku: product.variants[0].sku, quantity: 1 });

      expect(res.status).toBe(403);
      const cart = await Cart.findOne({ user: user._id }).lean();
      expect(cart?.items ?? []).toHaveLength(0);
    });

    it('blocks a cross-site order cancellation (the classic CSRF target)', async () => {
      const { agent } = await signIn();
      const res = await agent.post('/api/orders/SLG-26-000001/cancel').set('Origin', EVIL).send({});
      expect(res.status).toBe(403);             // refused before it can even look the order up
    });

    it('blocks sandboxed / file:// pages ("Origin: null")', async () => {
      const { agent } = await signIn();
      const res = await agent.delete('/api/cart').set('Origin', 'null');
      expect(res.status).toBe(403);
    });

    it('blocks login CSRF (signing a victim into the attacker\'s account)', async () => {
      const res = await supertest(app).post('/api/auth/login')
        .set('Origin', EVIL).send({ email: 'a@test.com', password: 'whatever1' });
      expect(res.status).toBe(403);
    });

    it('falls back to Referer when Origin is absent', async () => {
      const agent = await cookieOnlyAgent();
      const bad = await agent.delete('/api/cart').set('Referer', `${EVIL}/page`);
      const good = await agent.delete('/api/cart').set('Referer', `${STOREFRONT_ORIGIN}/cart`);
      expect(bad.status).toBe(403);
      expect(good.status).toBe(200);
    });

    it('blocks a cookie-carrying write with neither Origin nor Referer', async () => {
      const agent = await cookieOnlyAgent();
      const res = await agent.delete('/api/cart');
      expect(res.status).toBe(403);
    });

    it('allows the storefront itself', async () => {
      const { agent } = await signIn();          // browserAgent: sends the storefront Origin
      expect((await agent.delete('/api/cart')).status).toBe(200);
    });

    it('allows reads from anywhere (GET is not state-changing)', async () => {
      const { agent } = await signIn();
      expect((await agent.get('/api/cart').set('Origin', EVIL)).status).toBe(200);
    });

    it('allows cookie-less API clients (no ambient authority to abuse)', async () => {
      const product = await seedProduct();
      const res = await supertest(app).post('/api/cart/preview')
        .send({ items: [{ productId: String(product._id), sku: product.variants[0].sku, quantity: 1 }] });
      expect(res.status).toBe(200);
    });

    it('exempts the Razorpay webhook (server-to-server, HMAC-verified)', async () => {
      const body = JSON.stringify({ event: 'payment.authorized', payload: {} });
      const signature = crypto.createHmac('sha256', env.razorpay.webhookSecret).update(body).digest('hex');
      const res = await supertest(app).post('/api/payments/webhook')
        .set('Origin', EVIL)
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', signature)
        .set('X-Razorpay-Event-Id', 'evt_csrf_exempt')
        .send(body);
      expect(res.status).not.toBe(403);
      expect(res.status).toBe(200);
    });
  });

  /* ================================================================ */
  describe('Request bodies', () => {
    it('no longer parses HTML-form (url-encoded) bodies', async () => {
      await User.create({ name: 'Form', email: 'form@test.com', password: 'FormPass123' });
      const res = await browserAgent().post('/api/auth/login')
        .type('form').send('email=form%40test.com&password=FormPass123');
      expect(res.status).toBe(422);              // body never parsed, so validation fails
    });

    it('rejects a "$operator" in place of a value (NoSQL injection)', async () => {
      const res = await browserAgent().post('/api/auth/login')
        .send({ email: { $ne: null }, password: { $ne: null } });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Unsupported field name: "email\.\$ne"/);
    });

    it('rejects operators nested inside arrays', async () => {
      const res = await browserAgent().post('/api/cart/preview')
        .send({ items: [{ productId: { $gt: '' }, sku: 'X', quantity: 1 }] });
      expect(res.status).toBe(400);
    });

    it('rejects __proto__ keys (prototype pollution)', async () => {
      const res = await browserAgent().post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email":"a@test.com","password":"Password1","__proto__":{"role":"admin"}}');
      expect(res.status).toBe(400);
      expect({}.role).toBeUndefined();
    });

    it('findUnsafeKey() reports the exact path', () => {
      expect(findUnsafeKey({ a: { b: [{ ok: 1 }, { $where: 'x' }] } })).toBe('a.b.1.$where');
      expect(findUnsafeKey({ constructor: { prototype: {} } })).toBe('constructor');
      expect(findUnsafeKey({ email: 'x@y.z', items: [{ sku: 'A' }] })).toBeNull();
    });

    it('refuses bodies over 100 kB', async () => {
      const res = await browserAgent().post('/api/auth/login')
        .send({ email: 'a@test.com', password: 'x'.repeat(110 * 1024) });
      expect(res.status).toBe(413);
    });

    it('a write with no body is answered properly, never a 500 crash', async () => {
      const { agent } = await signIn();
      const res = await agent.post('/api/orders/SLG-26-999999/cancel');   // no body at all
      expect(res.status).toBe(404);              // reached the handler, found no such order
    });

    it('caps password length at sign-in', async () => {
      const res = await browserAgent().post('/api/auth/login')
        .send({ email: 'a@test.com', password: 'x'.repeat(201) });
      expect(res.status).toBe(422);
    });
  });

  /* ================================================================ */
  describe('Session tokens', () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

    it('accepts a correctly signed HS256 token', async () => {
      const { user } = await signIn();
      const token = jwt.sign({ sub: user._id, role: 'customer' }, env.jwtSecret, { algorithm: 'HS256' });
      const res = await supertest(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });

    it('rejects an unsigned token (alg: none)', async () => {
      const { user } = await signIn();
      const now = Math.floor(Date.now() / 1000);
      const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: user._id, role: 'admin', iat: now })}.`;
      const res = await supertest(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
    });

    it('rejects a token signed with a different algorithm, even with the right secret', async () => {
      const { user } = await signIn();
      const token = jwt.sign({ sub: user._id, role: 'customer' }, env.jwtSecret, { algorithm: 'HS512' });
      const res = await supertest(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
    });

    it('sets the session cookie HttpOnly, SameSite=Lax, site-wide', async () => {
      const res = await browserAgent().post('/api/auth/register').send({
        name: 'Cookie', email: 'cookie@test.com', password: 'CookiePass1', phone: '9000000003',
      });
      const cookie = res.headers['set-cookie'].find((c) => c.startsWith('token='));
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//);
    });
  });

  /* ================================================================ */
  describe('Rate limits (each mounted on a throw-away app)', () => {
    it('per-account login limit trips even when every attempt comes from a new IP', async () => {
      const mini = express();
      mini.set('trust proxy', true);             // let the test pretend to be many IPs
      mini.use(express.json());
      mini.post('/login', rateLimit(loginAccountLimitOptions), (req, res) => res.status(401).end());
      const limit = loginAccountLimitOptions.limit;

      for (let i = 0; i < limit; i += 1) {
        const r = await supertest(mini).post('/login').set('X-Forwarded-For', `10.0.${i}.1`)
          .send({ email: 'Target@Test.com' });
        expect(r.status).toBe(401);
      }
      const blocked = await supertest(mini).post('/login').set('X-Forwarded-For', '10.9.9.9')
        .send({ email: ' target@test.com ' });     // case/space variations share the bucket
      expect(blocked.status).toBe(429);

      const other = await supertest(mini).post('/login').send({ email: 'someone@else.com' });
      expect(other.status).toBe(401);              // other accounts are unaffected
    });

    it('per-account login limit ignores successful sign-ins', async () => {
      const mini = express();
      mini.use(express.json());
      mini.post('/login', rateLimit(loginAccountLimitOptions), (req, res) => res.status(200).end());
      for (let i = 0; i < loginAccountLimitOptions.limit + 5; i += 1) {
        expect((await supertest(mini).post('/login').send({ email: 'a@b.c' })).status).toBe(200);
      }
    });

    it('coupon limit trips on invalid codes, per customer', async () => {
      const mini = express();
      mini.use((req, res, next) => { req.user = { _id: req.get('X-User') }; next(); });
      mini.post('/coupon', rateLimit(couponLimitOptions), (req, res) => res.status(400).end());

      for (let i = 0; i < couponLimitOptions.limit; i += 1) {
        expect((await supertest(mini).post('/coupon').set('X-User', 'u1')).status).toBe(400);
      }
      expect((await supertest(mini).post('/coupon').set('X-User', 'u1')).status).toBe(429);
      expect((await supertest(mini).post('/coupon').set('X-User', 'u2')).status).toBe(400);
    });

    it('the real routes have the new limiters wired in', async () => {
      const auth = fs.readFileSync(path.resolve('src/routes/auth.routes.js'), 'utf8');
      const cart = fs.readFileSync(path.resolve('src/routes/cart.routes.js'), 'utf8');
      expect(auth).toMatch(/router\.post\('\/login',[^\n]*loginAccountLimiter/);
      expect(cart).toMatch(/router\.post\('\/coupon', couponLimiter/);
    });
  });

  /* ================================================================ */
  describe('Infrastructure', () => {
    it('does not trust X-Forwarded-For unless TRUST_PROXY says so', async () => {
      expect(app.get('trust proxy')).toBe(false);
      const mini = express();
      mini.set('trust proxy', env.trustProxy);
      mini.get('/ip', (req, res) => res.json({ ip: req.ip }));
      const res = await supertest(mini).get('/ip').set('X-Forwarded-For', '6.6.6.6');
      expect(res.body.ip).not.toBe('6.6.6.6');
    });

    it('the deliberate-failure /boom route is gone', async () => {
      expect((await supertest(app).get('/api/health/boom')).status).toBe(404);
    });

    it('health hides version details in production', () => {
      expect(healthData({ dbUp: true, isProd: true })).toEqual({ status: 'ok', database: 'up' });
      expect(healthData({ dbUp: true, isProd: false })).toHaveProperty('node');
    });

    it('API responses are same-origin only; product images are shareable', async () => {
      const api = await supertest(app).get('/api/health');
      expect(api.headers['cross-origin-resource-policy']).toBe('same-origin');
      expect(api.headers['x-content-type-options']).toBe('nosniff');
      expect(api.headers['x-powered-by']).toBeUndefined();

      const dir = path.resolve('uploads');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, '__corp-test.txt');
      fs.writeFileSync(file, 'x');
      try {
        const img = await supertest(app).get('/uploads/__corp-test.txt');
        expect(img.status).toBe(200);
        expect(img.headers['cross-origin-resource-policy']).toBe('cross-origin');
      } finally {
        fs.unlinkSync(file);
      }
    });
  });

  /* ================================================================ */
  describe('Configuration checks (run in a child process)', () => {
    /** Imports env.js with the given variables and returns { code, out }. */
    const loadEnv = (vars, print = 'JSON.stringify({ t: env.trustProxy, s: env.cookieSameSite })') => {
      const r = spawnSync(process.execPath, [
        '--input-type=module', '-e',
        // A file:// URL: import() rejects a plain Windows path ("D:\...").
        `const { env } = await import(${JSON.stringify(pathToFileURL(path.resolve('src/config/env.js')).href)}); console.log(${print});`,
      ], {
        env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, MONGO_URI: 'mongodb://x', ...vars },
        encoding: 'utf8',
        cwd: path.resolve('tests'),               // away from backend/.env, so only `vars` apply
      });
      // stderr first, so the printed JSON (stdout) is always the last line.
      return { code: r.status, out: `${r.stderr}${r.stdout}` };
    };
    const strong = crypto.randomBytes(48).toString('hex');

    it('refuses to start in production with a weak JWT secret', () => {
      const r = loadEnv({ NODE_ENV: 'production', JWT_SECRET: 'short' });
      expect(r.code).toBe(1);
      expect(r.out).toMatch(/too weak for production/);
    });

    it('refuses the .env.example placeholder in production', () => {
      const r = loadEnv({ NODE_ENV: 'production', JWT_SECRET: 'replace_with_a_long_random_string' });
      expect(r.code).toBe(1);
    });

    it('starts in production with a strong secret: trust proxy 1, SameSite lax', () => {
      const r = loadEnv({ NODE_ENV: 'production', JWT_SECRET: strong });
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out.trim().split('\n').pop())).toEqual({ t: 1, s: 'lax' });
    });

    it('parses TRUST_PROXY values', () => {
      const t = (v) => JSON.parse(loadEnv({ JWT_SECRET: strong, TRUST_PROXY: v }).out.trim().split('\n').pop()).t;
      expect(t('false')).toBe(false);
      expect(t('2')).toBe(2);
      expect(t('true')).toBe(1);                 // never "trust every hop"
      expect(t('loopback')).toBe('loopback');
    });

    it('falls back to SameSite=lax for "none" in development (needs HTTPS)', () => {
      const r = loadEnv({ JWT_SECRET: strong, COOKIE_SAMESITE: 'none' });
      expect(JSON.parse(r.out.trim().split('\n').pop()).s).toBe('lax');
    });
  });
});
