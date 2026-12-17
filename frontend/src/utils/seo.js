import { site, isPlaceholder } from '../config/site.js';
import { CONCENTRATION_LABEL, labelFor } from './labels.js';

/* ------------------------------------------------------------------
   Pure helpers for page titles, absolute URLs and JSON-LD.
   No DOM access here — the Seo hook does that — so these are easy to
   reason about and safe to unit-test.
   ------------------------------------------------------------------ */

/** "Product name | Sillage", or the site default when no title is given. */
export const pageTitle = (title) => (title ? `${title} | ${site.name}` : site.defaultTitle);

/**
 * Absolute URL for a path or URL. Returns null for data: URIs (the
 * generated placeholder bottles) — a crawler cannot fetch those, and
 * Open Graph / JSON-LD require a real image URL.
 */
export function absoluteUrl(pathOrUrl) {
  if (!pathOrUrl || String(pathOrUrl).startsWith('data:')) return null;
  try {
    return new URL(pathOrUrl, `${site.url}/`).href;
  } catch {
    return null;
  }
}

/** Trims to a search-snippet length on a word boundary. */
export function snippet(text, max = 155) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : max).replace(/[,.;:\s]+$/, '')}…`;
}

/** Listing descriptions per category slug (matches CATEGORY_MAP). */
export const CATEGORY_DESCRIPTIONS = {
  women: 'Fragrance for her: niche and luxury perfume from the houses we carry, with discovery vials on most scents.',
  men: 'Fragrance for him: woody, fresh, aromatic and amber perfume from niche and luxury houses.',
  unisex: 'Unisex fragrance that wears on anyone, from niche and luxury houses.',
  attars: 'Attars and alcohol-free perfume oils: concentrated, long-wearing and traditional.',
  'gift-sets': 'Fragrance gift sets from niche and luxury houses, boxed and ready to give.',
  samples: 'Discovery sets and sample vials, so you can wear a scent for a day before buying the bottle.',
  sale: 'Fragrance on sale: niche and luxury perfume at reduced prices while stock lasts.',
};
export const SHOP_DESCRIPTION =
  'Shop niche and luxury fragrance, attars and perfume oils. Filter by family, notes, concentration and size.';

/* ---------------- JSON-LD builders ---------------- */

/** Organization — on the home page. Placeholder contact details are left out. */
export function organizationJsonLd() {
  const sameAs = Object.values(site.social)
    // A bare "https://instagram.com/" is not a profile — skip until filled in.
    .filter((u) => {
      try { return new URL(u).pathname.replace(/\//g, '') !== ''; } catch { return false; }
    });

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.name,
    url: `${site.url}/`,
    ...(isPlaceholder(site.email) ? {} : { email: site.email }),
    ...(isPlaceholder(site.phone) ? {} : { telephone: site.phone }),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** WebSite — gives search engines the preferred site name. */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    url: `${site.url}/`,
  };
}

/** BreadcrumbList from the same trail the <Breadcrumbs> component renders. */
export function breadcrumbJsonLd(trail, currentPath) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      item: absoluteUrl(item.to ?? currentPath),
    })),
  };
}

/**
 * Product with one Offer per purchasable bottle.
 *
 * Deliberately NO aggregateRating: there is no review system yet, so any
 * rating is not backed by reviews a shopper can read. Search engines
 * treat unverifiable ratings as spam, and showing them breaches
 * consumer-protection rules on fake reviews.
 */
export function productJsonLd(product, { url, bottles }) {
  const images = (product.images ?? [])
    .map((img) => absoluteUrl(img.url))
    .filter(Boolean);

  const offers = bottles.map((v) => ({
    '@type': 'Offer',
    sku: v.sku,
    price: String(v.price),
    priceCurrency: 'INR',
    availability: v.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    url,
  }));

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${product.name} ${labelFor(CONCENTRATION_LABEL, product.concentration, '')}`.trim(),
    brand: { '@type': 'Brand', name: product.brand },
    description: snippet(product.shortDescription || product.description, 300),
    url,
    ...(images.length ? { image: images } : {}),
    ...(bottles[0] ? { sku: bottles[0].sku } : {}),
    ...(product.compliance?.countryOfOrigin
      ? { countryOfOrigin: product.compliance.countryOfOrigin } : {}),
    ...(offers.length ? { offers } : {}),
  };
}
