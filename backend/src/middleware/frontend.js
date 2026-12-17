import fs from 'node:fs';
import path from 'node:path';

import express from 'express';
import helmet from 'helmet';

/**
 * Phase 13: serves the built React app (frontend/dist) from this server.
 *
 * Shop, admin and API then share one origin, which is what keeps the login
 * cookie first-party (SameSite=Lax works, Safari's third-party cookie
 * blocking does not apply) and removes CORS from the picture entirely.
 *
 *   /assets/*      hashed build files, cached for a year
 *   other files    favicon, og-default.jpg, ... cached for an hour
 *   page routes    index.html, never cached, so a deploy shows up at once
 *   /api, /uploads, /sitemap.xml, /robots.txt are handled earlier in app.js
 */

const RAZORPAY = 'https://*.razorpay.com';   // checkout script, its iframe and its API

/**
 * The shop's Content-Security-Policy. Pure, so tests can read it.
 *
 *   script   own bundle + Razorpay checkout. No inline script at all.
 *   style    own CSS + Google Fonts CSS. 'unsafe-inline' because
 *            react-hot-toast injects a <style> element at runtime.
 *   img      any https image (product photos may come from a CDN later),
 *            data: for small inline images, blob: for the admin's upload
 *            previews.
 *   frame    only Razorpay's checkout.
 *   frame-ancestors 'self': nobody can embed the shop to clickjack it.
 */
export function shopCsp({ https }) {
  return {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'", RAZORPAY],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      connectSrc: ["'self'", RAZORPAY],
      frameSrc: [RAZORPAY],
      formAction: ["'self'", RAZORPAY],
      frameAncestors: ["'self'"],
      // Only over HTTPS: on http://localhost it would break every asset.
      ...(https ? { upgradeInsecureRequests: [] } : {}),
    },
  };
}

/**
 * Social apps (WhatsApp, Facebook, LinkedIn) need an absolute og:image.
 * index.html ships a root-relative one; make it absolute with SITE_URL.
 */
export function absoluteShareImages(html, siteUrl) {
  if (!/^https?:\/\//.test(siteUrl)) return html;
  return html.replace(
    /(<meta\s+(?:property|name)="(?:og:image|twitter:image)"\s+content=")\/(?!\/)/g,
    `$1${siteUrl}/`,
  );
}

/**
 * @returns {import('express').Router | null} null when the build is missing.
 */
export function serveFrontend({ distDir, siteUrl, cspMode = 'enforce' }) {
  const indexFile = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexFile)) return null;

  // Read once. A new build arrives with a new deploy, which restarts the process.
  const indexHtml = absoluteShareImages(fs.readFileSync(indexFile, 'utf8'), siteUrl);
  const assetsDir = path.join(distDir, 'assets') + path.sep;

  const csp = cspMode === 'off'
    ? null
    : helmet.contentSecurityPolicy({
      ...shopCsp({ https: siteUrl.startsWith('https://') }),
      reportOnly: cspMode === 'report-only',
    });

  const router = express.Router();

  router.use((req, res, next) => {
    // An /api path that no route matched is the API's 404, not a page.
    if (req.path === '/api' || req.path.startsWith('/api/')) return next('router');

    /* helmet() in app.js set API-oriented headers. Pages need three
       different ones:
       - their own CSP (below);
       - the browser-default referrer policy. The CSRF check
         (middleware/originCheck.js) reads Origin and falls back to
         Referer. helmet's "no-referrer" removes Referer, and the Fetch
         standard lets a browser send "Origin: null" on a same-origin POST
         under it (Chrome sends the real origin anyway; not every browser
         has to). strict-origin-when-cross-origin keeps both for the shop's
         own requests and gives other sites only the bare origin;
       - same-origin-allow-popups, so a payment window opened from the
         checkout can still report back. */
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('Content-Security-Policy-Report-Only');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

    if (csp) return csp(req, res, next);
    return next();
  });

  const sendIndex = (req, res) => {
    res.set({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.send(indexHtml);
  };

  // Served only through sendIndex, so it always carries the absolute og:image.
  router.get('/index.html', sendIndex);

  router.use(express.static(distDir, {
    index: false,
    redirect: false,
    setHeaders(res, filePath) {
      res.setHeader('Cache-Control', filePath.startsWith(assetsDir)
        ? 'public, max-age=31536000, immutable'   // file name changes with content
        : 'public, max-age=3600');
    },
  }));

  // Every other GET is a client-side route: hand it to React Router.
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    /* A missing build file must 404, not return HTML: a browser still
       holding last deploy's page would otherwise try to run index.html as
       JavaScript. Slugs never contain dots (slugify strict), so a dot in
       the last segment always means a file. */
    if (req.path.startsWith('/assets/') || path.posix.extname(req.path)) return next();
    return sendIndex(req, res);
  });

  return router;
}
