import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import Product from '../models/Product.js';
import { serializeProduct, serializeProductCard } from '../serializers/product.serializer.js';
import { parseProductQuery, buildMatch, buildSort, scopeFor } from '../utils/productQuery.js';
import { buildFacets } from '../utils/productFacets.js';
import { CATEGORY_SCOPES } from '../config/catalog.js';

/** GET /api/products  and  GET /api/products/category/:categorySlug */
export const listProducts = asyncHandler(async (req, res) => {
  const { categorySlug } = req.params;

  if (categorySlug && !CATEGORY_SCOPES[categorySlug]) {
    throw ApiError.notFound(`Unknown category "${categorySlug}"`);
  }

  const filters = parseProductQuery(req.query);
  const scope = scopeFor(categorySlug);
  const match = buildMatch(filters, scope);

  const hasText = Boolean(filters.q);
  const projection = hasText ? { score: { $meta: 'textScore' } } : {};
  const sort = buildSort(hasText && filters.sort === 'popular' ? 'relevance' : filters.sort, hasText);

  const skip = (filters.page - 1) * filters.limit;

  /* Three independent reads — run them together rather than in series.
     countDocuments respects the filter; estimatedDocumentCount would be
     faster but ignores it, so it is wrong here. */
  const [docs, total, facets] = await Promise.all([
    Product.find(match, projection).sort(sort).skip(skip).limit(filters.limit).lean(),
    Product.countDocuments(match),
    buildFacets(filters, scope),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / filters.limit));

  sendSuccess(res, {
    data: docs.map(serializeProductCard),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
      sort: filters.sort,
      category: scope ? { slug: categorySlug, title: scope.title } : null,
      facets,
    },
  });
});

/** GET /api/products/homepage — one call for every homepage rail. */
export const homepage = asyncHandler(async (req, res) => {
  const published = { status: 'published' };

  const [featured, newArrivals, bestSellers] = await Promise.all([
    Product.find({ ...published, isFeatured: true }).sort({ ratingCount: -1, _id: -1 }).limit(4).lean(),
    Product.find({ ...published, isNewArrival: true }).sort({ createdAt: -1, _id: -1 }).limit(4).lean(),
    Product.find({ ...published, isBestSeller: true }).sort({ ratingCount: -1, _id: -1 }).limit(4).lean(),
  ]);

  sendSuccess(res, {
    data: {
      featured: featured.map(serializeProductCard),
      newArrivals: newArrivals.map(serializeProductCard),
      bestSellers: bestSellers.map(serializeProductCard),
    },
  });
});

/** GET /api/products/filters — distinct values for building the sidebar. */
export const filterOptions = asyncHandler(async (req, res) => {
  const [brands, sizes] = await Promise.all([
    Product.distinct('brandName', { status: 'published' }),
    Product.distinct('variants.volumeMl', { status: 'published', 'variants.packType': 'bottle' }),
  ]);

  sendSuccess(res, {
    data: {
      brands: brands.sort(),
      sizes: sizes.filter(Number.isFinite).sort((a, b) => a - b),
    },
  });
});

/** GET /api/products/:slug */
export const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, status: 'published' }).lean();
  if (!product) throw ApiError.notFound('Fragrance not found');

  sendSuccess(res, { data: { product: serializeProduct(product) } });
});

/** GET /api/products/:slug/related */
export const getRelated = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, status: 'published' })
    .select('_id family brand')
    .lean();
  if (!product) throw ApiError.notFound('Fragrance not found');

  /* Same family OR same house, never the product itself.
     $ne on _id must be inside the top-level filter, not the $or. */
  const docs = await Product.find({
    status: 'published',
    _id: { $ne: product._id },
    $or: [{ family: product.family }, { brand: product.brand }],
  })
    .sort({ ratingCount: -1, _id: -1 })
    .limit(4)
    .lean();

  sendSuccess(res, { data: docs.map(serializeProductCard) });
});