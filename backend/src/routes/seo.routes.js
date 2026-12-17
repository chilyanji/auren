import { Router } from 'express';

import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildSitemapXml, buildRobotsTxt } from '../services/seo.service.js';

/* Mounted at the ROOT, not under /api: crawlers only look for
   /robots.txt and /sitemap.xml at the top of the site. In development
   the Vite dev server proxies both paths here (see vite.config.js). */
const router = Router();

/* Crawlers fetch the sitemap far more often than the catalogue changes.
   A short in-memory cache keeps that from becoming a database query per
   hit, and caps what a scripted flood of requests can cost. */
const SITEMAP_TTL_MS = 10 * 60 * 1000;
let cached = { xml: null, at: 0 };

/** Tests and the admin can force a rebuild. */
export const resetSitemapCache = () => { cached = { xml: null, at: 0 }; };

router.get('/robots.txt', (req, res) => {
  res.type('text/plain')
    .set('Cache-Control', 'public, max-age=3600')
    .send(buildRobotsTxt({ siteUrl: env.siteUrl, allowIndexing: env.isProd }));
});

router.get('/sitemap.xml', asyncHandler(async (req, res) => {
  if (!cached.xml || Date.now() - cached.at > SITEMAP_TTL_MS) {
    cached = { xml: await buildSitemapXml({ siteUrl: env.siteUrl }), at: Date.now() };
  }
  res.type('application/xml')
    .set('Cache-Control', 'public, max-age=600')
    .send(cached.xml);
}));

export default router;
