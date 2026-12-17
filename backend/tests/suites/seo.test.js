/**
 * Suite — sitemap.xml & robots.txt (Phase 12b)
 *
 * SITE_URL is fixed by tests/globalSetup.js, so absolute URLs are
 * predictable. NODE_ENV is 'test', so the live /robots.txt is the
 * non-production "Disallow: /" version; the production body is checked
 * through the builder directly.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, resetFactories } from '../helpers/factory.js';
import { anonAgent } from '../helpers/auth.js';
import Brand   from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import { resetSitemapCache } from '../../src/routes/seo.routes.js';
import {
  buildRobotsTxt, xmlEscape, STATIC_PATHS, DISALLOWED_PATHS,
} from '../../src/services/seo.service.js';
import { CATEGORY_SCOPES } from '../../src/config/catalog.js';

const SITE = 'https://shop.test.example';

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

describe('SEO routes', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
    resetSitemapCache();
  });

  describe('GET /sitemap.xml', () => {
    it('is served as XML from the site root (not /api)', async () => {
      const res = await anonAgent().get('/sitemap.xml');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/xml/);
      expect(res.text).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
      expect(res.text).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    });

    it('lists static pages and every category with absolute URLs', async () => {
      const urls = locs((await anonAgent().get('/sitemap.xml')).text);

      for (const { path } of STATIC_PATHS) expect(urls).toContain(SITE + path);
      for (const slug of Object.keys(CATEGORY_SCOPES)) expect(urls).toContain(`${SITE}/shop/${slug}`);
      expect(urls.every((u) => u.startsWith(`${SITE}/`))).toBe(true);
    });

    it('lists published products only, with a lastmod date', async () => {
      const brand = await Brand.create(buildBrand());
      const live  = await Product.create(buildProduct(brand._id, brand.name));
      const draft = await Product.create(buildProduct(brand._id, brand.name, { status: 'draft' }));

      const xml = (await anonAgent().get('/sitemap.xml')).text;
      const urls = locs(xml);

      expect(urls).toContain(`${SITE}/product/${live.slug}`);
      expect(urls).not.toContain(`${SITE}/product/${draft.slug}`);
      expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    });

    it('never lists private areas', async () => {
      const urls = locs((await anonAgent().get('/sitemap.xml')).text);
      for (const p of ['/admin', '/account', '/cart', '/checkout', '/login']) {
        expect(urls.some((u) => u.startsWith(SITE + p))).toBe(false);
      }
    });

    it('caches between requests until reset', async () => {
      const brand = await Brand.create(buildBrand());
      const first = (await anonAgent().get('/sitemap.xml')).text;

      const added = await Product.create(buildProduct(brand._id, brand.name));
      expect((await anonAgent().get('/sitemap.xml')).text).toBe(first);   // served from cache

      resetSitemapCache();
      expect((await anonAgent().get('/sitemap.xml')).text).toContain(`/product/${added.slug}`);
    });
  });

  describe('GET /robots.txt', () => {
    it('blocks everything outside production', async () => {
      const res = await anonAgent().get('/robots.txt');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/plain/);
      expect(res.text).toMatch(/^User-agent: \*\nDisallow: \/$/m);
      expect(res.text).not.toContain('Sitemap:');
    });

    it('in production, allows the shop, blocks private areas and points to the sitemap', () => {
      const body = buildRobotsTxt({ siteUrl: SITE, allowIndexing: true });
      for (const p of DISALLOWED_PATHS) expect(body).toContain(`Disallow: ${p}\n`);
      expect(body).not.toMatch(/^Disallow: \/$/m);
      expect(body).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    });
  });

  it('xmlEscape() escapes all five XML special characters', () => {
    expect(xmlEscape(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });

  it('the /api 404 handler still applies to unknown paths', async () => {
    const res = await anonAgent().get('/api/does-not-exist');
    expect(res.status).toBe(404);
  });
});
