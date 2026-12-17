/* Explicit shaping, because .lean() skips virtuals, getters and the
   schema's toJSON transform. It also means the API never leaks a field
   added to the schema later without someone deciding to expose it. */

const variant = (v) => ({
  sku: v.sku,
  volumeMl: v.volumeMl,
  packType: v.packType,
  mrp: v.mrp,
  price: v.price,
  stock: v.stock,
  isActive: v.isActive,
});

/** Listing payload. Omits description, notes and compliance —
    roughly a third of the bytes, and the card renders none of it. */
export const serializeProductCard = (p) => ({
  _id: String(p._id),
  slug: p.slug,
  name: p.name,
  brand: p.brandName,
  concentration: p.concentration,
  family: p.family,
  gender: p.gender,
  images: p.images ?? [],
  variants: (p.variants ?? []).map(variant),
  priceFrom: p.priceFrom,
  mrpFrom: p.mrpFrom,
  discountPercent: p.discountPercent,
  inStock: p.inStock,
  hasSample: p.hasSample,
  ratingAvg: p.ratingAvg,
  ratingCount: p.ratingCount,
  isNewArrival: p.isNewArrival,
  isFeatured: p.isFeatured,
  isBestSeller: p.isBestSeller,
});

/** Full payload for the product detail page. */
export const serializeProduct = (p) => ({
  ...serializeProductCard(p),
  brandId: p.brand ? String(p.brand) : null,
  notes: {
    top: p.notes?.top ?? [],
    heart: p.notes?.heart ?? [],
    base: p.notes?.base ?? [],
  },
  performance: p.performance ?? { longevity: 'moderate', sillage: 'moderate' },
  season: p.season ?? [],
  occasion: p.occasion ?? [],
  shortDescription: p.shortDescription ?? '',
  description: p.description ?? '',
  compliance: p.compliance ?? {},
  shippingClass: p.shippingClass,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

/** Admin payload: the detail payload plus fields only the admin edits.
    Without status the edit form fell back to its 'draft' default, so
    saving any published product took it off the shop. */
export const serializeAdminProduct = (p) => ({
  ...serializeProduct(p),
  status: p.status,
});