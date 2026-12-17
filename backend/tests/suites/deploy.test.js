/**
 * Suite — Deployment (Phase 13)
 *
 *   - Configuration parsing for the new variables
 *   - The production app serving the built shop: SPA fallback, caching,
 *     security headers (CSP, referrer policy), absolute share image
 *   - Client IP from an edge header (CLIENT_IP_HEADER)
 *   - Health checks are never rate limited
 *   - Product photos stored in MongoDB (UPLOAD_STORAGE=mongo) and on disk
 *   - Index creation on a fresh database
 *   - The create-admin, ensure-indexes and seed scripts
 *
 * Production behaviour is tested in a child process started with
 * NODE_ENV=production, because env.js reads its settings once at import.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';

import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { signInAdmin } from '../helpers/auth.js';
import app from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { ensureIndexes } from '../../src/config/db.js';
import { UPLOADS } from '../../src/config/uploads.js';
import { clientIp } from '../../src/middleware/clientIp.js';
import { shopCsp, absoluteShareImages } from '../../src/middleware/frontend.js';
import Product from '../../src/models/Product.js';
import User from '../../src/models/User.js';

const BACKEND = path.resolve('.');
const STRONG_SECRET = crypto.randomBytes(48).toString('hex');

/* A real 1x1 PNG: passes the magic-byte check in utils/imageSignature.js. */
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/* import() needs a URL. A plain path works on Linux but not on Windows,
   where "D:\..." reads as a URL with the scheme "d:". */
const importable = (...parts) => JSON.stringify(pathToFileURL(path.join(BACKEND, ...parts)).href);

/** Child-process env: nothing from the parent except what Node needs. */
const baseEnv = (vars) => ({
  PATH: process.env.PATH,
  SYSTEMROOT: process.env.SYSTEMROOT,
  ...vars,
});

/* ================================================================== */
describe('Configuration (child process)', () => {
  const load = (vars) => {
    const r = spawnSync(process.execPath, [
      '--input-type=module', '-e',
      `const { env } = await import(${importable('src', 'config', 'env.js')});
       console.log(JSON.stringify({
         ip: env.clientIpHeader, up: env.uploadStorage, fe: env.serveFrontend,
         dist: env.frontendDist, csp: env.cspMode, idx: env.ensureIndexesOnStart,
         co: env.clientOrigins, site: env.siteUrl }));`,
    ], {
      env: baseEnv({ MONGO_URI: 'mongodb://x', JWT_SECRET: STRONG_SECRET, ...vars }),
      encoding: 'utf8',
      cwd: path.join(BACKEND, 'tests'),          // away from backend/.env
    });
    const lines = r.stdout.trim().split('\n');
    return { code: r.status, cfg: JSON.parse(lines[lines.length - 1]), err: r.stderr };
  };

  it('production defaults: serve the shop, disk storage, enforce CSP, build indexes', () => {
    const { cfg } = load({ NODE_ENV: 'production' });
    expect(cfg).toMatchObject({ ip: '', up: 'disk', fe: true, csp: 'enforce', idx: true });
    expect(cfg.dist).toBe(path.resolve(BACKEND, '..', 'frontend', 'dist'));
  });

  it('development does not serve the shop (Vite does)', () => {
    expect(load({ NODE_ENV: 'development' }).cfg.fe).toBe(false);
  });

  it('reads the Render settings', () => {
    const { cfg } = load({
      NODE_ENV: 'production',
      CLIENT_IP_HEADER: 'CF-Connecting-IP',
      UPLOAD_STORAGE: 'mongo',
      CSP_MODE: 'report-only',
      SERVE_FRONTEND: 'false',
      ENSURE_INDEXES_ON_START: 'no',
      FRONTEND_DIST: 'public-build',
    });
    expect(cfg).toMatchObject({ ip: 'cf-connecting-ip', up: 'mongo', csp: 'report-only', fe: false, idx: false });
    expect(cfg.dist).toBe(path.resolve(BACKEND, 'public-build'));
  });

  it('on Render, the service URL is the default shop address', () => {
    const { cfg } = load({ NODE_ENV: 'production', RENDER_EXTERNAL_URL: 'https://sillage-x1.onrender.com' });
    expect(cfg.co).toEqual(['https://sillage-x1.onrender.com']);
    expect(cfg.site).toBe('https://sillage-x1.onrender.com');
  });

  it('CLIENT_URL and SITE_URL, when set, win over the Render URL (custom domain)', () => {
    const { cfg } = load({
      NODE_ENV: 'production',
      RENDER_EXTERNAL_URL: 'https://sillage-x1.onrender.com',
      CLIENT_URL: 'https://www.shop.example, https://sillage-x1.onrender.com/',
      SITE_URL: 'https://www.shop.example/',
    });
    expect(cfg.co).toEqual(['https://www.shop.example', 'https://sillage-x1.onrender.com']);
    expect(cfg.site).toBe('https://www.shop.example');
  });

  it('warns in production when no shop address is known at all', () => {
    expect(load({ NODE_ENV: 'production' }).err).toMatch(/CLIENT_URL is not set/);
    expect(load({ NODE_ENV: 'production', CLIENT_URL: 'https://a.example' }).err).not.toMatch(/CLIENT_URL is not set/);
  });

  it('rejects malformed values with a warning instead of guessing', () => {
    const r = load({
      NODE_ENV: 'production',
      CLIENT_IP_HEADER: 'X-Real-IP: 1.2.3.4',
      UPLOAD_STORAGE: 's3',
      CSP_MODE: 'loose',
    });
    expect(r.cfg).toMatchObject({ ip: '', up: 'disk', csp: 'enforce' });
    expect(r.err).toMatch(/CLIENT_IP_HEADER/);
    expect(r.err).toMatch(/UPLOAD_STORAGE/);
    expect(r.err).toMatch(/CSP_MODE/);
  });
});

/* ================================================================== */
describe('Shop served by the production app (child process)', () => {
  let dist;
  const children = [];

  /** Starts app.js in production mode on a free port. */
  const startProd = (vars = {}) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [
      '--input-type=module', '-e',
      `const { default: app } = await import(${importable('src', 'app.js')});
       const s = app.listen(0, '127.0.0.1', () => console.log('PORT=' + s.address().port));`,
    ], {
      env: baseEnv({
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb://127.0.0.1:1/never-connected',
        JWT_SECRET: STRONG_SECRET,
        SITE_URL: 'https://shop.example.test',
        CLIENT_URL: 'https://shop.example.test',
        FRONTEND_DIST: dist,
        ...vars,
      }),
      cwd: path.join(BACKEND, 'tests'),
    });
    children.push(child);
    let out = '';
    const timer = setTimeout(() => reject(new Error(`app did not start:\n${out}`)), 15_000);
    const onData = (d) => {
      out += d;
      const m = out.match(/PORT=(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve({ base: `http://127.0.0.1:${m[1]}`, output: () => out });
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.once('exit', (code) => reject(new Error(`app exited with ${code}:\n${out}`)));
  });

  let shop;

  beforeAll(async () => {
    dist = fs.mkdtempSync(path.join(os.tmpdir(), 'sillage-dist-'));
    fs.mkdirSync(path.join(dist, 'assets'));
    fs.writeFileSync(path.join(dist, 'index.html'),
      '<!doctype html><html><head>'
      + '<meta property="og:image" content="/og-default.jpg" />'
      + '<title>Test shop</title></head><body><div id="root"></div>'
      + '<script type="module" src="/assets/index-abc123.js"></script></body></html>');
    fs.writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("shop")');
    fs.writeFileSync(path.join(dist, 'og-default.jpg'), PNG_1PX);
    shop = await startProd();
  });

  afterAll(() => {
    for (const c of children) c.kill();
    fs.rmSync(dist, { recursive: true, force: true });
  });

  const get = (base, p, init) => fetch(`${base}${p}`, { redirect: 'manual', ...init });

  it('serves index.html at / with no-cache and an absolute share image', async () => {
    const res = await get(shop.base, '/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(res.headers.get('cache-control')).toBe('no-cache');
    const html = await res.text();
    expect(html).toContain('content="https://shop.example.test/og-default.jpg"');
  });

  it('answers client-side routes with the app (React Router takes over)', async () => {
    for (const p of ['/shop', '/shop/men', '/product/orris-co-saffron-oud', '/admin/products/new', '/order/SLG-26-000001', '/no-such-page']) {
      const res = await get(shop.base, p);
      expect(res.status, p).toBe(200);
      expect(await res.text(), p).toContain('<div id="root">');
    }
  });

  it('caches hashed build files for a year and other files for an hour', async () => {
    const js = await get(shop.base, '/assets/index-abc123.js');
    expect(js.status).toBe(200);
    expect(js.headers.get('content-type')).toMatch(/javascript/);
    expect(js.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');

    const img = await get(shop.base, '/og-default.jpg');
    expect(img.status).toBe(200);
    expect(img.headers.get('cache-control')).toBe('public, max-age=3600');
  });

  it('a missing build file is a 404, never HTML', async () => {
    for (const p of ['/assets/index-old999.js', '/favicon.ico', '/wp-login.php']) {
      const res = await get(shop.base, p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get('content-type'), p).not.toMatch(/text\/html/);
    }
  });

  it('/index.html gets the same treatment as /', async () => {
    const res = await get(shop.base, '/index.html');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(await res.text()).toContain('https://shop.example.test/og-default.jpg');
  });

  it('an unknown /api path is still the API 404 (JSON)', async () => {
    const res = await get(shop.base, '/api/no-such-thing');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/json/);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");  // helmet's API default
  });

  it('pages carry the shop CSP, a referrer policy that keeps Origin, and popup-friendly COOP', async () => {
    const res = await get(shop.base, '/checkout');
    const csp = res.headers.get('content-security-policy');
    expect(csp).toContain("script-src 'self' https://*.razorpay.com");
    expect(csp).toContain("frame-src https://*.razorpay.com");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain('upgrade-insecure-requests');       // SITE_URL is https
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(res.headers.get('content-security-policy-report-only')).toBeNull();
    // The CSRF check's Referer fallback needs a policy that keeps it; helmet's API default is "no-referrer".
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('strict-transport-security')).toMatch(/max-age=/);
  });

  it('robots.txt and sitemap.xml still come from the backend', async () => {
    const res = await get(shop.base, '/robots.txt');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Sitemap: https://shop.example.test/sitemap.xml');
  });

  it('health is never rate limited and reports a missing database as 503', async () => {
    const res = await get(shop.base, '/api/health');
    expect(res.status).toBe(503);
    expect(res.headers.get('ratelimit-limit')).toBeNull();
    expect(await res.json()).toMatchObject({ data: { status: 'degraded', database: 'down' } });
  });

  it('CSP_MODE=report-only reports instead of blocking', async () => {
    const s = await startProd({ CSP_MODE: 'report-only' });
    const res = await get(s.base, '/');
    expect(res.headers.get('content-security-policy')).toBeNull();
    expect(res.headers.get('content-security-policy-report-only')).toContain("script-src 'self'");
  });

  it('CSP_MODE=off sends no policy on pages', async () => {
    const s = await startProd({ CSP_MODE: 'off' });
    const res = await get(s.base, '/');
    expect(res.headers.get('content-security-policy')).toBeNull();
    expect(res.headers.get('content-security-policy-report-only')).toBeNull();
  });

  it('SERVE_FRONTEND=false serves the API only', async () => {
    const s = await startProd({ SERVE_FRONTEND: 'false' });
    expect((await get(s.base, '/')).status).toBe(404);
    expect((await get(s.base, '/robots.txt')).status).toBe(200);
  });

  it('a missing build is reported, and the API keeps working', async () => {
    const s = await startProd({ FRONTEND_DIST: path.join(dist, 'nope') });
    expect((await get(s.base, '/')).status).toBe(404);
    expect((await get(s.base, '/api/health')).status).toBe(503);
    expect(s.output()).toMatch(/index\.html not found/);
  });
});

/* ================================================================== */
describe('Pure helpers', () => {
  it('shopCsp adds upgrade-insecure-requests only for https', () => {
    expect(shopCsp({ https: true }).directives).toHaveProperty('upgradeInsecureRequests');
    expect(shopCsp({ https: false }).directives).not.toHaveProperty('upgradeInsecureRequests');
    const { scriptSrc } = shopCsp({ https: true }).directives;
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it('absoluteShareImages rewrites only root-relative og/twitter images', () => {
    const html = '<meta property="og:image" content="/a.jpg" />'
      + '<meta name="twitter:image" content="/b.jpg" />'
      + '<meta property="og:image" content="//cdn.example/c.jpg" />'
      + '<link rel="icon" href="/favicon.svg" />';
    const out = absoluteShareImages(html, 'https://s.example');
    expect(out).toContain('content="https://s.example/a.jpg"');
    expect(out).toContain('content="https://s.example/b.jpg"');
    expect(out).toContain('content="//cdn.example/c.jpg"');
    expect(out).toContain('href="/favicon.svg"');
    expect(absoluteShareImages(html, '')).toBe(html);
  });

  it('works on the real frontend/index.html', () => {
    const file = path.resolve(BACKEND, '..', 'frontend', 'index.html');
    if (!fs.existsSync(file)) return;   // backend-only checkout
    const out = absoluteShareImages(fs.readFileSync(file, 'utf8'), 'https://s.example');
    expect(out).toMatch(/property="og:image"\s+content="https:\/\/s\.example\/og-default\.jpg"/);
  });
});

/* ================================================================== */
describe('Client IP from an edge header', () => {
  const ipApp = (header, { trust = 1 } = {}) => {
    const a = express();
    a.set('trust proxy', trust);
    a.use(clientIp({ header }));
    a.get('/ip', (req, res) => res.json({ ip: req.ip }));
    return a;
  };

  it('uses the header when it holds a valid address', async () => {
    const r = await supertest(ipApp('cf-connecting-ip')).get('/ip').set('CF-Connecting-IP', '203.0.113.9');
    expect(r.body.ip).toBe('203.0.113.9');
    const v6 = await supertest(ipApp('cf-connecting-ip')).get('/ip').set('CF-Connecting-IP', '2001:db8::1');
    expect(v6.body.ip).toBe('2001:db8::1');
  });

  it('a forged X-Forwarded-For does not change it', async () => {
    const r = await supertest(ipApp('cf-connecting-ip'))
      .get('/ip').set('CF-Connecting-IP', '203.0.113.9').set('X-Forwarded-For', '1.2.3.4, 203.0.113.9');
    expect(r.body.ip).toBe('203.0.113.9');
  });

  it('takes the first address of a list', async () => {
    const r = await supertest(ipApp('true-client-ip')).get('/ip').set('True-Client-IP', '198.51.100.7, 10.0.0.1');
    expect(r.body.ip).toBe('198.51.100.7');
  });

  it('falls back to Express when the header is missing or invalid', async () => {
    const missing = await supertest(ipApp('cf-connecting-ip')).get('/ip').set('X-Forwarded-For', '198.51.100.20');
    expect(missing.body.ip).toBe('198.51.100.20');      // trust proxy 1
    const junk = await supertest(ipApp('cf-connecting-ip')).get('/ip')
      .set('CF-Connecting-IP', 'not-an-ip').set('X-Forwarded-For', '198.51.100.21');
    expect(junk.body.ip).toBe('198.51.100.21');
  });

  it('does nothing when no header is configured', async () => {
    const r = await supertest(ipApp('', { trust: false })).get('/ip').set('CF-Connecting-IP', '203.0.113.9');
    expect(r.body.ip).not.toBe('203.0.113.9');
  });

  it('rate limits per visitor, not per proxy', async () => {
    const a = express();
    a.set('trust proxy', 1);
    a.use(clientIp({ header: 'cf-connecting-ip' }));
    a.use(rateLimit({ windowMs: 60_000, limit: 1, standardHeaders: true, legacyHeaders: false }));
    a.get('/x', (req, res) => res.send('ok'));
    const as = (ip, xff) => supertest(a).get('/x').set('CF-Connecting-IP', ip).set('X-Forwarded-For', xff);

    expect((await as('203.0.113.1', '9.9.9.9')).status).toBe(200);
    expect((await as('203.0.113.1', '8.8.8.8')).status).toBe(429);   // forged XFF changes nothing
    expect((await as('203.0.113.2', '9.9.9.9')).status).toBe(200);   // another visitor, own bucket
  });
});

/* ================================================================== */
describe('Product photos', () => {
  let admin;
  const savedStorage = env.uploadStorage;

  beforeAll(async () => {
    await connectTestDb();
    await clearTestDb();
    ({ agent: admin } = await signInAdmin(User));
  });

  afterEach(() => { env.uploadStorage = savedStorage; });

  afterAll(async () => {
    env.uploadStorage = savedStorage;
    await clearTestDb();
  });

  const upload = () => admin.post('/api/admin/uploads/images')
    .attach('images', PNG_1PX, { filename: 'bottle.png', contentType: 'image/png' });

  it('health checks are not counted by the API rate limiter', async () => {
    const health = await supertest(app).get('/api/health');
    expect(health.headers['ratelimit-limit']).toBeUndefined();
    const products = await supertest(app).get('/api/products');
    expect(products.headers['ratelimit-limit']).toBeDefined();
  });

  it('UPLOAD_STORAGE=mongo: upload, serve, cache, list, delete', async () => {
    env.uploadStorage = 'mongo';

    const up = await upload();
    expect(up.status).toBe(201);
    const [img] = up.body.data.images;
    expect(img.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    expect(img).toMatchObject({ mime: 'image/png', width: 1, height: 1 });

    // In GridFS, not on disk.
    const files = mongoose.connection.db.collection('uploads.files');
    expect(await files.countDocuments({ filename: img.filename })).toBe(1);
    expect(fs.existsSync(path.join(UPLOADS.dir, img.filename))).toBe(false);

    const res = await supertest(app).get(img.url).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('public, max-age=604800');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.compare(res.body, PNG_1PX)).toBe(0);

    const again = await supertest(app).get(img.url).set('If-None-Match', res.headers.etag);
    expect(again.status).toBe(304);

    const head = await supertest(app).head(img.url);
    expect(head.status).toBe(200);
    expect(head.headers['content-length']).toBe(String(PNG_1PX.length));

    const orphans = await admin.get('/api/admin/uploads/orphans');
    expect(orphans.status).toBe(200);
    expect(orphans.body.data.orphans.map((o) => o.filename)).toContain(img.filename);

    const del = await admin.delete(`/api/admin/uploads/images/${img.filename}`);
    expect(del.status).toBe(200);
    expect(await files.countDocuments({ filename: img.filename })).toBe(0);
    expect((await supertest(app).get(img.url)).status).toBe(404);
  });

  it('UPLOAD_STORAGE=mongo refuses names it did not generate, and writes', async () => {
    env.uploadStorage = 'mongo';
    expect((await supertest(app).get('/uploads/../../src/app.js')).status).toBe(404);
    expect((await supertest(app).get('/uploads/notes.txt')).status).toBe(404);
    expect((await supertest(app).post('/uploads/x.png')).status).toBe(405);
  });

  it('UPLOAD_STORAGE=disk still works the same way', async () => {
    env.uploadStorage = 'disk';
    const up = await upload();
    expect(up.status).toBe(201);
    const [img] = up.body.data.images;
    const onDisk = path.join(UPLOADS.dir, img.filename);
    try {
      expect(fs.existsSync(onDisk)).toBe(true);
      const res = await supertest(app).get(img.url);
      expect(res.status).toBe(200);
      expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
      const orphans = await admin.get('/api/admin/uploads/orphans');
      expect(orphans.body.data.orphans.map((o) => o.filename)).toContain(img.filename);
      expect((await admin.delete(`/api/admin/uploads/images/${img.filename}`)).status).toBe(200);
      expect(fs.existsSync(onDisk)).toBe(false);
    } finally {
      fs.rmSync(onDisk, { force: true });
    }
  });

  it('an image attached to a product cannot be deleted, whichever storage', async () => {
    env.uploadStorage = 'mongo';
    const [img] = (await upload()).body.data.images;
    await Product.collection.insertOne({ name: 'x', images: [{ url: img.url }] });
    const del = await admin.delete(`/api/admin/uploads/images/${img.filename}`);
    expect(del.status).toBe(409);
    expect((await supertest(app).get(img.url)).status).toBe(200);
  });
});

/* ================================================================== */
describe('Indexes on a fresh database', () => {
  beforeAll(connectTestDb);

  it('ensureIndexes() rebuilds what a new database lacks', async () => {
    await Product.createCollection().catch(() => {});
    await Product.collection.dropIndexes();
    const before = (await Product.collection.indexes()).map((i) => i.name);
    expect(before).not.toContain('product_search');

    const { failed } = await ensureIndexes();
    expect(failed).toEqual([]);
    const after = await Product.collection.indexes();
    expect(after.map((i) => i.name)).toContain('product_search');
    expect(after.find((i) => i.key['variants.sku'] === 1)?.unique).toBe(true);
  });

  it('models/all.js imports every model file', () => {
    const dir = path.join(BACKEND, 'src', 'models');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !['all.js', 'enums.js'].includes(f));
    const listed = fs.readFileSync(path.join(dir, 'all.js'), 'utf8');
    for (const f of files) expect(listed, f).toContain(`import './${f}';`);
  });
});

/* ================================================================== */
describe('Setup scripts (child process)', () => {
  /* Their own database, so seeding cannot touch the other suites' data. */
  const uri = process.env.MONGO_URI.replace(/\/?(\?|$)/, '/sillage-scripts-test$1');
  let db;

  const run = (script, args = [], vars = {}) => spawnSync(process.execPath, [
    path.join(BACKEND, 'src', 'scripts', script), ...args,
  ], {
    env: baseEnv({ NODE_ENV: 'test', MONGO_URI: uri, JWT_SECRET: STRONG_SECRET, ...vars }),
    encoding: 'utf8',
    cwd: path.join(BACKEND, 'tests'),
    timeout: 60_000,
  });

  beforeAll(async () => {
    await connectTestDb();
    db = mongoose.connection.client.db('sillage-scripts-test');
    await db.dropDatabase();
  });

  afterAll(async () => {
    await db.dropDatabase();
    await disconnectTestDb();
  });

  const findUser = (email) => db.collection('users').findOne({ email });

  it('create-admin creates an admin with a hashed password', async () => {
    const r = run('createAdmin.js', ['--email', 'Owner@Example.com', '--name', 'Shop Owner'], { ADMIN_PASSWORD: 'Owner12345' });
    expect(r.status, r.stderr + r.stdout).toBe(0);
    const u = await findUser('owner@example.com');
    expect(u).toMatchObject({ name: 'Shop Owner', role: 'admin', isActive: true });
    expect(await bcrypt.compare('Owner12345', u.password)).toBe(true);
  });

  it('create-admin on an existing account resets the password and promotes it', async () => {
    await db.collection('users').updateOne({ email: 'owner@example.com' }, { $set: { role: 'customer' } });
    const r = run('createAdmin.js', ['--email', 'owner@example.com'], { ADMIN_PASSWORD: 'NewOwner999' });
    expect(r.status, r.stderr + r.stdout).toBe(0);
    const u = await findUser('owner@example.com');
    expect(u.role).toBe('admin');
    expect(u.name).toBe('Shop Owner');                    // kept when --name is omitted
    expect(await bcrypt.compare('NewOwner999', u.password)).toBe(true);
    expect(u.passwordChangedAt).toBeInstanceOf(Date);     // old sessions stop working
  });

  it('--remove-seed-users deletes the published demo accounts only', async () => {
    await db.collection('users').insertMany([
      { name: 'Store Admin', email: 'admin@sillage.in', password: 'x', role: 'admin' },
      { name: 'Test Buyer', email: 'buyer@sillage.in', password: 'x', role: 'customer' },
    ]);
    const r = run('createAdmin.js', ['--email', 'owner@example.com', '--remove-seed-users'], { ADMIN_PASSWORD: 'NewOwner999' });
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(r.stdout).toMatch(/removed 2 demo account/);
    expect(await findUser('admin@sillage.in')).toBeNull();
    expect(await findUser('buyer@sillage.in')).toBeNull();
    expect(await findUser('owner@example.com')).not.toBeNull();
  });

  it('create-admin refuses a weak password, a bad email, and a missing password', () => {
    const weak = run('createAdmin.js', ['--email', 'a@b.co'], { ADMIN_PASSWORD: 'short1' });
    expect(weak.status).toBe(1);
    expect(weak.stderr).toMatch(/8 to 72 characters/);

    const bad = run('createAdmin.js', ['--email', 'not-an-email'], { ADMIN_PASSWORD: 'Owner12345' });
    expect(bad.status).toBe(1);

    const none = run('createAdmin.js', ['--email', 'a@b.co']);   // no TTY under spawnSync
    expect(none.status).toBe(1);
    expect(none.stderr).toMatch(/ADMIN_PASSWORD/);
  });

  it('ensure-indexes builds the search index on an empty database', async () => {
    const r = run('ensureIndexes.js');
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(r.stdout).toMatch(/11\/11 models OK/);
    const names = (await db.collection('products').indexes()).map((i) => i.name);
    expect(names).toContain('product_search');
  });

  it('seed refuses a database that already has orders', async () => {
    await db.collection('orders').insertOne({ orderNumber: 'SLG-LIVE-1' });
    const r = run('seed.js');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/Refusing: "sillage-scripts-test" already has 1 order/);
    expect(await db.collection('orders').countDocuments()).toBe(1);   // untouched
  });

  it('seed -- --force still works on a development database', async () => {
    const r = run('seed.js', ['--force']);
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(await db.collection('orders').countDocuments()).toBe(0);
    expect(await db.collection('products').countDocuments()).toBeGreaterThan(0);
  });
});
