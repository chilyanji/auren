import { CATEGORY_SCOPES } from '../config/catalog.js';

export const MAX_LIMIT = 48;
export const DEFAULT_LIMIT = 12;

const csv = (value) =>
  typeof value === 'string'
    ? value.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Mirrors the Phase 4 URL contract exactly. */
export function parseProductQuery(query) {
  const page = Math.max(1, Math.floor(num(query.page) ?? 1));
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(num(query.limit) ?? DEFAULT_LIMIT)));

  return {
    q: (query.q ?? '').trim(),
    brand: csv(query.brand),
    family: csv(query.family),
    concentration: csv(query.concentration),
    gender: csv(query.gender),
    size: csv(query.size).map(Number).filter(Number.isFinite),
    minPrice: num(query.minPrice),
    maxPrice: num(query.maxPrice),
    sample: query.sample === '1',
    inStock: query.inStock === '1',
    sort: query.sort ?? 'popular',
    page,
    limit,
  };
}

/** Implicit scope from the route category, not user-removable. */
export const scopeFor = (slug) => (slug ? CATEGORY_SCOPES[slug] ?? null : null);

/**
 * Builds the Mongo filter.
 * @param exclude  Omit this one user filter — used for honest facet counts.
 */
export function buildMatch(filters, scope = null, { exclude = null, includeText = true } = {}) {
  const match = { status: 'published' };
  const on = (key) => key !== exclude;

  /* --- Category scope (always applied) --- */
  if (scope?.gender)        match.gender = scope.gender;
  if (scope?.concentration) match.concentration = scope.concentration;
  if (scope?.onSale)        match.discountPercent = { $gt: 0 };
  if (scope?.packType)      match['variants.packType'] = { $in: scope.packType };

  /* --- Text search ---
     $text must live in the FIRST $match of an aggregation pipeline,
     which is why the facet builder below puts it in the base stage. */
  if (includeText && filters.q) match.$text = { $search: filters.q };

  /* --- User filters. $in inside a group = OR; separate keys = AND. --- */
  if (on('brand')         && filters.brand.length)         match.brandName     = { $in: filters.brand };
  if (on('family')        && filters.family.length)        match.family        = { $in: filters.family };
  if (on('concentration') && filters.concentration.length) match.concentration = { $in: filters.concentration };
  if (on('gender')        && filters.gender.length)        match.gender        = { $in: filters.gender };

  if (on('size') && filters.size.length) {
    /* $elemMatch keeps both conditions on the SAME array element.
       Without it, { 'variants.volumeMl': 50, 'variants.packType': 'bottle' }
       matches a product with a 50 ml sample and a separate 100 ml bottle. */
    match.variants = {
      ...(match.variants ?? {}),
      $elemMatch: { volumeMl: { $in: filters.size }, packType: 'bottle', isActive: true },
    };
  }

  if (on('price') && (filters.minPrice !== null || filters.maxPrice !== null)) {
    match.priceFrom = {};
    if (filters.minPrice !== null) match.priceFrom.$gte = filters.minPrice;
    if (filters.maxPrice !== null) match.priceFrom.$lte = filters.maxPrice;
  }

  if (on('sample')  && filters.sample)  match.hasSample = true;
  if (on('inStock') && filters.inStock) match.inStock = true;

  return match;
}

/* Every sort ends with _id. Without a unique tiebreaker, documents sharing
   a sort value have no defined order between queries — the same product can
   appear on page 1 and page 2, and another can vanish entirely. */
const SORTS = {
  popular:    { ratingCount: -1, _id: -1 },
  newest:     { createdAt: -1, _id: -1 },
  price_asc:  { priceFrom: 1, _id: 1 },
  price_desc: { priceFrom: -1, _id: -1 },
  rating:     { ratingAvg: -1, ratingCount: -1, _id: -1 },
  discount:   { discountPercent: -1, _id: -1 },
};

export function buildSort(sort, hasText) {
  if (sort === 'relevance' && hasText) return { score: { $meta: 'textScore' }, _id: -1 };
  return SORTS[sort] ?? SORTS.popular;
}