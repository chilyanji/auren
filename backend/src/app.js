import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import seoRoutes from './routes/seo.routes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { requireTrustedOrigin } from './middleware/originCheck.js';
import { rejectUnsafeKeys } from './middleware/sanitizeBody.js';
import { clientIp } from './middleware/clientIp.js';
import { serveFrontend } from './middleware/frontend.js';
import { serveUploads } from './services/uploadStorage.js';

/** Signed server-to-server; verified by HMAC, carries no cookie. */
const WEBHOOK_PATH = '/api/payments/webhook';

const app = express();

app.disable('x-powered-by');
/* Phase 12c: from TRUST_PROXY (see config/env.js). Trusting a proxy that
   is not there lets any client pick its own IP and dodge rate limits. */
app.set('trust proxy', env.trustProxy);
/* Phase 13: on hosts whose proxy keeps a visitor-supplied X-Forwarded-For
   (Render), take the IP from the header the edge sets instead
   (CLIENT_IP_HEADER). No-op when the variable is empty. */
app.use(clientIp({ header: env.clientIpHeader }));

/* ---------- Security & parsing ---------- */
/* Helmet defaults, including Cross-Origin-Resource-Policy: same-origin
   for API responses. Product images opt out below, on /uploads only. */
app.use(helmet());

app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,              // required for the JWT cookie in Phase 7
  }),
);

/* JSON only. Phase 12c removed express.urlencoded(): an ordinary HTML
   <form> on another site can send url-encoded bodies without any CORS
   check, which made cross-site form posts possible. Nothing in this API
   needs them. 100 kB is ample for the largest admin product payload.

   The Razorpay webhook signature is an HMAC over the EXACT raw bytes.
   express.json() consumes the stream, so the raw buffer is captured on
   the way past — scoped to the webhook path. */
app.use(express.json({
  limit: '100kb',
  verify: (req, res, buf) => {
    if (req.originalUrl.startsWith(WEBHOOK_PATH)) req.rawBody = buf;
  },
}));
/* Express 5 leaves req.body undefined when a request has no JSON body,
   and a handler reading req.body.reason then crashes with a 500. An empty
   object restores the Express 4 behaviour every controller was written for. */
app.use((req, res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
app.use(cookieParser());
app.use(compression());

if (!env.isProd) app.use(morgan('dev'));

/* ---------- Uploaded product photos ----------
   Phase 13: from disk or from MongoDB, per UPLOAD_STORAGE. Same URLs,
   same headers either way — see services/uploadStorage.js. */
app.use('/uploads', serveUploads);

/* ---------- Rate limiting ---------- */
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isProd ? 300 : 2000,   // a hot-reloading frontend is chatty
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please try again shortly.' },
    /* Phase 13: the host's health checks arrive every few seconds from
       one internal address. Counting them would eventually answer 429,
       and the host would restart a perfectly healthy server. */
    skip: (req) => req.method === 'GET' && req.path === '/health',
  }),
);

/* ---------- Request hygiene (Phase 12c) ---------- */
// CSRF: state-changing requests must come from the storefront's own origin.
app.use('/api', requireTrustedOrigin({
  allowedOrigins: env.clientOrigins,
  exemptPaths: [WEBHOOK_PATH],
}));
// No "$operator" or "__proto__" keys anywhere in a JSON body.
app.use('/api', rejectUnsafeKeys);

/* ---------- Routes ---------- */
app.use('/api', apiRoutes);

/* /robots.txt and /sitemap.xml live at the site root, outside /api. */
app.use(seoRoutes);

/* ---------- The shop itself (Phase 13) ----------
   In production this server also serves the built React app, so shop,
   admin and API share one address. SERVE_FRONTEND=false turns it off. */
if (env.serveFrontend) {
  const shop = serveFrontend({ distDir: env.frontendDist, siteUrl: env.siteUrl, cspMode: env.cspMode });
  if (shop) app.use(shop);
  else console.warn(`[frontend] ${env.frontendDist}/index.html not found — run "npm run build" in frontend/. Serving the API only.`);
}

/* ---------- Tail: order matters ---------- */
app.use(notFound);      // pathless, so it works on Express 4 and 5
app.use(errorHandler);  // must be registered last

export default app;
