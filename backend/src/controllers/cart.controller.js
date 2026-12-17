import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import { MAX_QTY_PER_LINE, MAX_LINES_PER_CART } from '../config/commerce.js';
import { getOrCreateCart, buildCartView, buildGuestCartView, resolveVariant } from '../services/cart.service.js';

/** GET /api/cart */
export const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  sendSuccess(res, { data: await buildCartView(cart) });
});

/** POST /api/cart/items  { productId, sku, quantity } */
export const addItem = asyncHandler(async (req, res) => {
  const { productId, sku, quantity = 1 } = req.body;

  const { product, variant } = await resolveVariant(productId, sku);
  if (!product) throw ApiError.notFound('Fragrance not found');
  if (!variant) throw ApiError.notFound('That size is not available');
  if (variant.stock === 0) throw ApiError.conflict('That size is sold out');

  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find((i) => i.sku === variant.sku);

  if (existing) {
    // Adding the same SKU again increases quantity; it never duplicates the line.
    const next = Math.min(existing.quantity + quantity, variant.stock, MAX_QTY_PER_LINE);
    if (next === existing.quantity) {
      throw ApiError.conflict(
        existing.quantity >= MAX_QTY_PER_LINE
          ? `Maximum ${MAX_QTY_PER_LINE} per item`
          : `Only ${variant.stock} in stock`,
      );
    }
    existing.quantity = next;
    existing.priceAtAdd = variant.price;     // re-anchor on an explicit add
  } else {
    if (cart.items.length >= MAX_LINES_PER_CART) {
      throw ApiError.conflict(`A cart can hold at most ${MAX_LINES_PER_CART} different items`);
    }
    cart.items.push({
      product: product._id,
      sku: variant.sku,
      quantity: Math.min(quantity, variant.stock, MAX_QTY_PER_LINE),
      priceAtAdd: variant.price,
    });
  }

  await cart.save();
  sendSuccess(res, { status: 201, message: 'Added to cart', data: await buildCartView(cart) });
});
export const previewCart = asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items.slice(0, MAX_LINES_PER_CART) : [];
  sendSuccess(res, { data: await buildGuestCartView(items) });
});
/** PATCH /api/cart/items/:sku  { quantity } */
export const updateItem = asyncHandler(async (req, res) => {
  const sku = String(req.params.sku).toUpperCase();
  const { quantity } = req.body;

  const cart = await getOrCreateCart(req.user._id);
  const line = cart.items.find((i) => i.sku === sku);
  if (!line) throw ApiError.notFound('That item is not in your cart');

  const { variant } = await resolveVariant(line.product, sku);
  if (!variant) throw ApiError.conflict('That size is no longer available');
  if (quantity > variant.stock) throw ApiError.conflict(`Only ${variant.stock} in stock`);

  line.quantity = quantity;
  await cart.save();

  sendSuccess(res, { message: 'Cart updated', data: await buildCartView(cart) });
});

/** DELETE /api/cart/items/:sku */
export const removeItem = asyncHandler(async (req, res) => {
  const sku = String(req.params.sku).toUpperCase();

  const cart = await getOrCreateCart(req.user._id);
  const before = cart.items.length;
  cart.items = cart.items.filter((i) => i.sku !== sku);

  if (cart.items.length === before) throw ApiError.notFound('That item is not in your cart');

  await cart.save();
  sendSuccess(res, { message: 'Removed from cart', data: await buildCartView(cart) });
});

/** DELETE /api/cart */
export const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  cart.couponCode = null;
  await cart.save();
  sendSuccess(res, { message: 'Cart cleared', data: await buildCartView(cart) });
});

/**
 * POST /api/cart/merge  { items: [{ productId, sku, quantity }] }
 *
 * Called once, right after sign-in, with whatever the guest built in
 * localStorage. Every line is re-validated — the payload is client data,
 * not a trusted cart.
 */
export const mergeGuestCart = asyncHandler(async (req, res) => {
  const incoming = Array.isArray(req.body.items) ? req.body.items.slice(0, MAX_LINES_PER_CART) : [];

  const cart = await getOrCreateCart(req.user._id);
  const skipped = [];

  for (const raw of incoming) {
    const { product, variant } = await resolveVariant(raw.productId, raw.sku);
    if (!product || !variant || variant.stock === 0) {
      skipped.push(raw.sku);
      continue;
    }

    const want = Math.max(1, Math.min(Number(raw.quantity) || 1, MAX_QTY_PER_LINE));
    const existing = cart.items.find((i) => i.sku === variant.sku);

    if (existing) {
      // Take the larger, not the sum — merging twice must not double the quantity.
      existing.quantity = Math.min(Math.max(existing.quantity, want), variant.stock, MAX_QTY_PER_LINE);
    } else if (cart.items.length < MAX_LINES_PER_CART) {
      cart.items.push({
        product: product._id,
        sku: variant.sku,
        quantity: Math.min(want, variant.stock),
        priceAtAdd: variant.price,
      });
    }
  }

  await cart.save();
  sendSuccess(res, {
    message: 'Cart merged',
    data: { ...(await buildCartView(cart)), skipped },
  });
});