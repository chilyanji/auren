import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/* Keys without a safe default. Missing any of these is a configuration
   error, not a runtime condition — so we exit rather than limp along. */
const REQUIRED = ['MONGO_URI', 'JWT_SECRET'];

const missing = REQUIRED.filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error('\n[config] Missing required environment variables:');
  missing.forEach((k) => console.error(`  - ${k}`));
  console.error('\nCheck backend/.env exists, has no BOM, and defines these.\n');
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';

/* ---- JWT secret strength (Phase 12c) ----
   Anyone who knows the secret can mint an admin token. A short or
   example secret is tolerated in development (with a warning) but
   refused in production. */
const GENERATE_HINT = '  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"';
const KNOWN_PLACEHOLDERS = ['replace_with_a_long_random_string', 'secret', 'changeme', 'your_jwt_secret'];
const jwtSecretWeak = process.env.JWT_SECRET.length < 32
  || KNOWN_PLACEHOLDERS.includes(process.env.JWT_SECRET.trim().toLowerCase());

if (jwtSecretWeak && isProd) {
  console.error('\n[config] JWT_SECRET is too weak for production (needs 32+ random characters).');
  console.error(`Generate one with:\n${GENERATE_HINT}\n`);
  process.exit(1);
}
if (jwtSecretWeak) {
  console.warn('[config] JWT_SECRET is short or a placeholder. Fine for development only. Generate one with:');
  console.warn(GENERATE_HINT);
}

/* ---- trust proxy (Phase 12c) ----
   Express derives req.ip — which every rate limiter keys on — from
   X-Forwarded-For only if told how many proxies sit in front of it.
   Trusting a proxy that is not there lets any client choose its own IP
   with a header and walk past every limit.
     TRUST_PROXY=false  nothing in front (development, direct VPS)
     TRUST_PROXY=1      one reverse proxy / platform router (typical PaaS)
   Default: 1 in production, false otherwise. */
function parseTrustProxy(raw) {
  if (raw == null || raw.trim() === '') return isProd ? 1 : false;
  const v = raw.trim().toLowerCase();
  if (v === 'false' || v === '0') return false;
  if (v === 'true') return 1;                 // never "trust everything"
  if (/^\d+$/.test(v)) return Number(v);
  return raw.trim();                          // e.g. 'loopback', a subnet list
}

/* ---- Auth cookie SameSite (Phase 12c) ----
   'lax' (default) is right when the shop and the API share a site —
   www.sillage.in and api.sillage.in count as the same site. Use 'none'
   only if they live on unrelated domains; it requires HTTPS, and the
   Origin check in middleware/originCheck.js is then the CSRF defence. */
function parseSameSite(raw) {
  const v = (raw ?? 'lax').trim().toLowerCase();
  if (!['lax', 'strict', 'none'].includes(v)) {
    console.warn(`[config] COOKIE_SAMESITE="${raw}" is not lax|strict|none — using lax.`);
    return 'lax';
  }
  if (v === 'none' && !isProd) {
    // Browsers drop SameSite=None cookies that are not Secure, and
    // development runs on plain http.
    console.warn('[config] COOKIE_SAMESITE=none needs HTTPS — using lax in development.');
    return 'lax';
  }
  return v;
}

/* ---- Phase 13: deployment ---- */

/** 'true'/'false'/'1'/'0'/'yes'/'no' -> boolean; anything else -> fallback. */
function parseBool(raw, fallback) {
  if (raw == null || raw.trim() === '') return fallback;
  const v = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(v)) return true;
  if (['false', '0', 'no', 'off'].includes(v)) return false;
  console.warn(`[config] "${raw}" is not true/false — using ${fallback}.`);
  return fallback;
}

function parseChoice(name, allowed, fallback) {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const v = raw.trim().toLowerCase();
  if (allowed.includes(v)) return v;
  console.warn(`[config] ${name}="${raw}" is not ${allowed.join('|')} — using ${fallback}.`);
  return fallback;
}

/* CLIENT_IP_HEADER: a header that the hosting edge SETS to the visitor's
   address and that a visitor cannot forge. On Render the edge is
   Cloudflare, which sets CF-Connecting-IP. Leave it empty on a VPS behind
   your own Nginx (TRUST_PROXY=1 handles that case). Only a plain header
   name is accepted. */
function parseHeaderName(raw) {
  const v = (raw ?? '').trim().toLowerCase();
  if (!v) return '';
  if (!/^[a-z0-9-]{1,64}$/.test(v)) {
    console.warn(`[config] CLIENT_IP_HEADER="${raw}" is not a header name — ignoring it.`);
    return '';
  }
  return v;
}

/* Phase 13: Render tells every web service its own address in
   RENDER_EXTERNAL_URL (https://<name>.onrender.com). Using it as the
   default means the first deploy works without typing the address, which
   is not known until the service exists. CLIENT_URL / SITE_URL, when set,
   always win (a custom domain is set that way). */
const DEFAULT_ORIGIN = process.env.RENDER_EXTERNAL_URL?.trim() || 'http://localhost:5173';

if (isProd && !process.env.CLIENT_URL && !process.env.RENDER_EXTERNAL_URL) {
  console.warn('[config] CLIENT_URL is not set: only http://localhost:5173 may send write requests. '
    + 'Set CLIENT_URL (and SITE_URL) to the shop\'s public address.');
}

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT) || 5000,

  mongoUri: process.env.MONGO_URI,

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',

  // Comma-separated so staging and production origins can be added later.
  // Also the allow-list for the CSRF Origin check — list EVERY origin the
  // storefront is served from.
  clientOrigins: (process.env.CLIENT_URL ?? DEFAULT_ORIGIN)
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),

  /* The public storefront address, used for absolute URLs in sitemap.xml
     and robots.txt. Search engines reject relative URLs there. Defaults to
     the first CLIENT_URL; set it explicitly in production
     (e.g. SITE_URL=https://www.sillage.in). No trailing slash. */
  siteUrl: (process.env.SITE_URL
    ?? (process.env.CLIENT_URL ?? DEFAULT_ORIGIN).split(',')[0])
    .trim()
    .replace(/\/+$/, ''),

  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  cookieSameSite: parseSameSite(process.env.COOKIE_SAMESITE),

  /* ---- Phase 13 ---- */
  clientIpHeader: parseHeaderName(process.env.CLIENT_IP_HEADER),

  /* Where uploaded product photos live.
       disk   backend/uploads/ — a VPS or any host with a persistent disk
       mongo  GridFS in the same database — hosts whose disk is wiped on
              every restart or deploy (Render free, most PaaS free tiers)
     Image URLs are /uploads/<name> either way. */
  uploadStorage: parseChoice('UPLOAD_STORAGE', ['disk', 'mongo'], 'disk'),

  /* One service serves the shop, the admin and the API from one origin.
     Same origin means no CORS, and the login cookie stays first-party. */
  serveFrontend: parseBool(process.env.SERVE_FRONTEND, isProd),
  frontendDist: path.resolve(BACKEND_ROOT, process.env.FRONTEND_DIST?.trim() || '../frontend/dist'),

  /* Content-Security-Policy on the shop's pages.
       enforce      block anything outside the allow-list (default)
       report-only  allow it, but log a violation in the browser console
       off          no policy (diagnosis only) */
  cspMode: parseChoice('CSP_MODE', ['enforce', 'report-only', 'off'], 'enforce'),

  /* Build any missing MongoDB index when the server starts. A new
     database has none, and the unique ones (email, SKU, order number,
     webhook event id) protect correctness. Already-built indexes cost
     nothing. Turn off only for a very large store whose index builds you
     schedule yourself. */
  ensureIndexesOnStart: parseBool(process.env.ENSURE_INDEXES_ON_START, true),

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID ?? '',
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
    /* Set in the Razorpay dashboard when you create the webhook. It is
       a DIFFERENT secret from the API key secret — using the key secret
       here is why webhook verification usually fails first time. */
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  },
};
