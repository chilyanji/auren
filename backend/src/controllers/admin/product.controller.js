import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import Product from '../../models/Product.js';
import Brand from '../../models/Brand.js';
import Order from '../../models/Order.js';
import StockAdjustment from '../../models/StockAdjustment.js';
import { serializeAdminProduct } from '../../serializers/product.serializer.js';
import { refreshStockFlags } from '../../services/inventory.service.js';

/* Every writable field, listed explicitly. Spreading req.body onto a
   document is how someone sets priceFrom by hand and breaks every
   price filter in the catalogue. */
const WRITABLE = [
  'name', 'gender', 'concentration', 'family', 'notes', 'performance',
  'season', 'occasion', 'shortDescription', 'description', 'images',
  'compliance', 'shippingClass', 'isFeatured', 'isNewArrival',
  'isBestSeller', 'status', 'ratingAvg', 'ratingCount',
];

function applyWritable(doc, body) {
  for (const field of WRITABLE) {
    if (body[field] !== undefined) doc[field] = body[field];
  }
}

/** GET /api/admin/products — every status, unlike the public list. */
export const listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.brand) filter.brandName = req.query.brand;
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { brandName: rx }, { slug: rx }, { 'variants.sku': rx }];
  }
  if (req.query.lowStock === '1') {
    filter.variants = { $elemMatch: { isActive: true, stock: { $lte: 5 } } };
  }

  const [docs, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  sendSuccess(res, {
    data: docs.map(serializeAdminProduct),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/** GET /api/admin/products/:id */
export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw ApiError.notFound('Product not found');
  sendSuccess(res, { data: { product: serializeAdminProduct(product) } });
});

/** POST /api/admin/products */
export const createProduct = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.body.brandId);
  if (!brand) throw ApiError.badRequest('Choose a valid brand');

  const product = new Product({
    brand: brand._id,
    brandName: brand.name,
    variants: req.body.variants ?? [],
    status: 'draft',
  });
  applyWritable(product, req.body);

  /* save(), never insertOne/updateOne — the pre('validate') hook is what
     computes slug, priceFrom, discountPercent, inStock and hasSample. */
  await product.save();

  sendSuccess(res, {
    status: 201, message: 'Product created',
    data: { product: serializeAdminProduct(product.toObject()) },
  });
});

/** PATCH /api/admin/products/:id */
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  if (req.body.brandId && String(req.body.brandId) !== String(product.brand)) {
    const brand = await Brand.findById(req.body.brandId);
    if (!brand) throw ApiError.badRequest('Choose a valid brand');
    product.brand = brand._id;
    product.brandName = brand.name;
  }

  applyWritable(product, req.body);

  /* Replacing the variant array wholesale is intentional: the editor
     sends the full set, and a partial merge would silently resurrect a
     variant the admin deleted. */
  if (Array.isArray(req.body.variants)) product.variants = req.body.variants;

  await product.save();

  sendSuccess(res, {
    message: 'Product updated',
    data: { product: serializeAdminProduct(product.toObject()) },
  });
});

/**
 * DELETE /api/admin/products/:id
 *
 * A product referenced by any order is ARCHIVED, never deleted. Orders
 * hold a snapshot, so history survives either way — but a dangling
 * product id makes "reorder" and analytics joins impossible.
 */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  const used = await Order.exists({ 'items.product': product._id });

  if (used) {
    product.status = 'archived';
    await product.save();
    return sendSuccess(res, {
      message: 'This product appears in past orders, so it was archived rather than deleted',
      data: { archived: true, product: serializeAdminProduct(product.toObject()) },
    });
  }

  await product.deleteOne();
  return sendSuccess(res, { message: 'Product deleted', data: { archived: false } });
});

/**
 * POST /api/admin/products/:id/stock
 * { sku, stock, reason, note? }   — sets an absolute value, not a delta.
 */
export const adjustStock = asyncHandler(async (req, res) => {
  const { sku, stock, reason, note = '' } = req.body;

  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  const variant = product.variants.find((v) => v.sku === String(sku).toUpperCase());
  if (!variant) throw ApiError.notFound('That SKU is not on this product');

  const before = variant.stock;
  variant.stock = stock;
  await product.save();          // the hook refreshes inStock / hasSample

  // Belt and braces: save() handles it, but keep the two paths identical.
  await refreshStockFlags(product._id);

  await StockAdjustment.create({
    product: product._id,
    sku: variant.sku,
    before,
    after: stock,
    delta: stock - before,
    reason,
    note,
    by: req.user._id,
  });

  sendSuccess(res, {
    message: `Stock for ${variant.sku} set to ${stock}`,
    data: { product: serializeAdminProduct(product.toObject()) },
  });
});

/** GET /api/admin/products/:id/stock-history */
export const stockHistory = asyncHandler(async (req, res) => {
  const history = await StockAdjustment.find({ product: req.params.id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('by', 'name email')
    .lean();

  sendSuccess(res, {
    data: history.map((h) => ({
      sku: h.sku, before: h.before, after: h.after, delta: h.delta,
      reason: h.reason, note: h.note, at: h.createdAt,
      by: h.by ? { name: h.by.name, email: h.by.email } : null,
    })),
  });
});
