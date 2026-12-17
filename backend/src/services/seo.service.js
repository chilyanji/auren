import Product from '../models/Product.js';
import { CATEGORY_SCOPES } from '../config/catalog.js';

/* ------------------------------------------------------------------
   sitemap.xml and robots.txt

   Both are generated rather than kept as static files, because the
   product list changes every time the catalogue does, and robots.txt
   must say "stay out" on a staging server but "come in" in production.
   ------------------------------------------------------------------ */

/** Storefront pages that exist regardless of the catalogue. */
export const STATIC_PATHS = [
  { path: '/',             changefreq: 'daily',   priority: '1.0' },
  { path: '/shop',         changefreq: 'daily',   priority: '0.9' },
  { path: '/guide',        changefreq: 'monthly', priority: '0.6' },
  { path: '/about',        changefreq: 'yearly',  priority: '0.4' },
  { path: '/authenticity', changefreq: 'yearly',  priority: '0.5' },
  { path: '/shipping',     changefreq: 'monthly', priority: '0.4' },
  { path: '/returns',      changefreq: 'monthly', priority: '0.4' },
  { path: '/contact',      changefreq: 'yearly',  priority: '0.3' },
  { path: '/privacy',      changefreq: 'yearly',  priority: '0.2' },
  { path: '/terms',        changefreq: 'yearly',  priority: '0.2' },
];

/* Private or duplicate areas. Kept in step with the frontend: each of
   these pages also renders <meta name="robots" content="noindex">. */
export const DISALLOWED_PATHS = [
  '/admin', '/account', '/order/', '/cart', '/checkout',
  '/wishlist', '/login', '/register', '/search', '/api/',
];

/** The 50,000-URL cap is the sitemap protocol's limit per file. */
const MAX_URLS = 50_000;

const XML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export const xmlEscape = (s) => String(s).replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);

/** W3C date (YYYY-MM-DD) — all the precision lastmod needs. */
const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

function urlEntry(siteUrl, { path, lastmod = null, changefreq = null, priority = null }) {
  return [
    '  <url>',
    `    <loc>${xmlEscape(siteUrl + path)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : null,
    priority ? `    <priority>${priority}</priority>` : null,
    '  </url>',
  ].filter(Boolean).join('\n');
}

/**
 * Builds the complete sitemap.
 *
 * Only PUBLISHED products are listed — a draft or archived slug in the
 * sitemap invites Google to crawl a page that renders "not found".
 */
export async function buildSitemapXml({ siteUrl }) {
  const products = await Product.find({ status: 'published' })
    .select('slug updatedAt')
    .sort({ updatedAt: -1 })
    .limit(MAX_URLS)
    .lean();

  const newest = products[0]?.updatedAt ?? null;

  const entries = [
    ...STATIC_PATHS.map((p) => ({
      ...p,
      // The home page and the catalogue change whenever a product does.
      lastmod: p.path === '/' || p.path === '/shop' ? isoDate(newest) : null,
    })),
    ...Object.keys(CATEGORY_SCOPES).map((slug) => ({
      path: `/shop/${slug}`, changefreq: 'daily', priority: '0.8',
    })),
    ...products
      .filter((p) => p.slug)
      .map((p) => ({
        path: `/product/${p.slug}`,
        lastmod: isoDate(p.updatedAt),
        changefreq: 'weekly',
        priority: '0.7',
      })),
  ].slice(0, MAX_URLS);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((e) => urlEntry(siteUrl, e)),
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * robots.txt.
 *
 * Outside production the whole site is disallowed, so a staging or
 * preview deployment that leaks a link is never indexed in place of
 * the real shop.
 */
export function buildRobotsTxt({ siteUrl, allowIndexing }) {
  if (!allowIndexing) {
    return ['# Non-production environment: nothing here should be indexed.',
      'User-agent: *', 'Disallow: /', ''].join('\n');
  }
  return [
    'User-agent: *',
    ...DISALLOWED_PATHS.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}
