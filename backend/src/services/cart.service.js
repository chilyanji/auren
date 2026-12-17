import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { evaluateCoupon } from './coupon.service.js';
import { SHIPPING, MAX_QTY_PER_LINE, CART_ISSUE } from '../config/commerce.js';

export async function getOrCreateCart(userId) {
  return Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, items: [], couponCode: null } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );
}

/**
 * The single pricing routine. Both the persisted cart and the guest
 * preview go through it, so a guest and a member never see different
 * numbers for the same basket.
 */
export async function priceItems(rawItems = []) {
  if (!rawItems.length) {
    return { lines: [], issues: [], corrections: { remove: [], clamp: [], reprice: [] } };
  }

  const ids = rawItems.map((i) => i.product ?? i.productId).filter(Boolean);
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = [];
  const issues = [];
  const remove = [];
  const clamp = [];
  const reprice = [];

  for (const item of rawItems) {
    const sku = String(item.sku).toUpperCase();
    const product = byId.get(String(item.product ?? item.productId));
    const variant = product?.variants?.find((v) => v.sku === sku);

    if (!product || product.status !== 'published' || !variant || !variant.isActive) {
      issues.push({ sku, type: CART_ISSUE.UNAVAILABLE,
        message: 'This item is no longer available and was removed.' });
      remove.push(sku);
      continue;
    }

    if (variant.stock === 0) {
      issues.push({ sku, type: CART_ISSUE.OUT_OF_STOCK,
        message: `${product.name} ${variant.volumeMl} ml is sold out.` });
      remove.push(sku);
      continue;
    }

    const wanted = Math.max(1, Number(item.quantity) || 1);
    const allowed = Math.min(wanted, variant.stock, MAX_QTY_PER_LINE);
    if (allowed !== wanted) {
      issues.push({ sku, type: CART_ISSUE.QUANTITY_REDUCED,
        message: `Only ${allowed} left of ${product.name} ${variant.volumeMl} ml.` });
      clamp.push({ sku, quantity: allowed });
    }

    if (item.priceAtAdd != null && variant.price !== item.priceAtAdd) {
      issues.push({
        sku,
        type: CART_ISSUE.PRICE_CHANGED,
        message: variant.price < item.priceAtAdd
          ? `Good news — ${product.name} is now cheaper.`
          : `The price of ${product.name} has changed.`,
        from: item.priceAtAdd,
        to: variant.price,
      });
      /* Re-anchor once reported. Without this the notice repeats on every
         view and placeOrder() — which treats price_changed as blocking —
         rejects checkout forever after any admin price edit. */
      reprice.push({ sku, price: variant.price });
    }

    const primary = product.images?.find((i) => i.isPrimary) ?? product.images?.[0] ?? null;

    lines.push({
      lineId: item._id ? String(item._id) : sku,
      productId: String(product._id),
      slug: product.slug,
      name: product.name,
      brand: product.brandName,
      family: product.family,
      concentration: product.concentration,
      image: primary,
      sku: variant.sku,
      volumeMl: variant.volumeMl,
      packType: variant.packType,
      price: variant.price,            // authoritative — from the product, always
      mrp: variant.mrp,
      quantity: allowed,
      stock: variant.stock,
      lineTotal: variant.price * allowed,
      lineMrpTotal: variant.mrp * allowed,
      shippingClass: product.shippingClass,
    });
  }

  return { lines, issues, corrections: { remove, clamp, reprice } };
}

/**
 * Free shipping is assessed on the amount actually payable for goods,
 * i.e. AFTER any coupon. Assessing it on the pre-discount subtotal would
 * let a coupon buy free shipping it did not qualify for.
 */
export function totalsFor(lines, { couponCode = null, couponDiscount = 0 } = {}) {
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.lineMrpTotal, 0);
  const itemCount = lines.reduce((s, l) => s + l.quantity, 0);

  const payableGoods = Math.max(0, subtotal - couponDiscount);

  const shipping = payableGoods === 0 || payableGoods >= SHIPPING.freeAboveSubtotal
    ? 0
    : SHIPPING.standardFee;

  return {
    couponCode,
    itemCount,
    subtotal,
    productDiscount: mrpTotal - subtotal,
    couponDiscount,
    shipping,
    freeShippingThreshold: SHIPPING.freeAboveSubtotal,
    amountToFreeShipping: shipping > 0 ? SHIPPING.freeAboveSubtotal - payableGoods : 0,
    total: payableGoods + shipping,
  };
}

/** Signed-in cart. Corrections are persisted so checkout cannot read a stale quantity. */
export async function buildCartView(cart) {
  const { lines, issues, corrections } = await priceItems(cart?.items ?? []);

  if (corrections.remove.length || corrections.clamp.length || corrections.reprice.length) {
    cart.items = cart.items.filter((i) => !corrections.remove.includes(i.sku));
    for (const c of corrections.clamp) {
      const line = cart.items.find((i) => i.sku === c.sku);
      if (line) line.quantity = c.quantity;
    }
    // The customer is shown the new price in THIS view; the next one is clean.
    for (const r of corrections.reprice) {
      const line = cart.items.find((i) => i.sku === r.sku);
      if (line) line.priceAtAdd = r.price;
    }
    await cart.save();
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  let couponCode = cart?.couponCode ?? null;
  let couponDiscount = 0;

  /* A coupon applied earlier can stop qualifying — the cart may have
     dropped below the minimum, or the eligible items may have gone. Drop
     it and say so rather than silently charging a different total. */
  if (couponCode) {
    try {
      const result = await evaluateCoupon({
        code: couponCode, lines, subtotal, userId: cart.user,
      });
      couponDiscount = result.discount;
    } catch (err) {
      issues.push({ sku: null, type: 'coupon_removed', message: `Coupon removed: ${err.message}` });
      couponCode = null;
      cart.couponCode = null;
      await cart.save();
    }
  }

  return {
    ...totalsFor(lines, { couponCode, couponDiscount }),
    lines,
    issues,
    guest: false,
  };
}

/** Guest cart. Nothing is stored — corrections go back for the client to apply. */
export async function buildGuestCartView(rawItems = []) {
  const { lines, issues, corrections } = await priceItems(rawItems);
  return { ...totalsFor(lines), lines, issues, corrections, guest: true };
}

export async function resolveVariant(productId, sku) {
  const product = await Product.findOne({ _id: productId, status: 'published' }).lean();
  if (!product) return { product: null, variant: null };
  const variant = product.variants.find(
    (v) => v.sku === String(sku).toUpperCase() && v.isActive,
  );
  return { product, variant: variant ?? null };
}
