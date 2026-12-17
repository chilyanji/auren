import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';

/**
 * Validates a code against a priced cart and returns the discount.
 * Pure with respect to the coupon document — nothing is incremented
 * here. usedCount moves only when an order is actually placed.
 *
 * @param lines    priced cart lines (from cart.service priceItems)
 * @param subtotal cart subtotal in rupees
 * @param userId   for per-user and first-order checks
 * @returns { coupon, discount, eligibleSubtotal }
 */
export async function evaluateCoupon({ code, lines, subtotal, userId }) {
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase().trim() });

  if (!coupon || !coupon.isActive) {
    throw ApiError.badRequest('That coupon code is not valid');
  }

  const now = new Date();
  if (coupon.startsAt && now < coupon.startsAt) {
    throw ApiError.badRequest('This coupon is not active yet');
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    throw ApiError.badRequest('This coupon has expired');
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw ApiError.badRequest('This coupon has been fully redeemed');
  }
  if (subtotal < coupon.minSubtotal) {
    throw ApiError.badRequest(
      `Add items worth ₹${coupon.minSubtotal - subtotal} more to use this coupon`,
    );
  }

  if (userId) {
    /* Cancelled orders should not consume an allowance. Counting orders
       avoids a separate redemption collection at this scale. */
    const base = { user: userId, status: { $ne: 'cancelled' } };

    if (coupon.firstOrderOnly) {
      const previous = await Order.countDocuments(base);
      if (previous > 0) throw ApiError.badRequest('This coupon is for first orders only');
    }

    if (coupon.perUserLimit > 0) {
      const used = await Order.countDocuments({ ...base, 'coupon.code': coupon.code });
      if (used >= coupon.perUserLimit) {
        throw ApiError.badRequest('You have already used this coupon');
      }
    }
  }

  /* Scope: when any appliesTo list is populated, only matching lines
     contribute to the discount base. Empty lists mean everything. */
  const { families = [], brands = [], products = [] } = coupon.appliesTo ?? {};
  const scoped = families.length || brands.length || products.length;

  const eligibleLines = scoped
    ? lines.filter((l) =>
        families.includes(l.family) ||
        brands.includes(l.brand) ||
        products.some((p) => String(p) === String(l.productId)))
    : lines;

  const eligibleSubtotal = eligibleLines.reduce((s, l) => s + l.lineTotal, 0);

  if (scoped && eligibleSubtotal === 0) {
    throw ApiError.badRequest('This coupon does not apply to anything in your cart');
  }

  let discount;
  if (coupon.type === 'percentage') {
    discount = Math.floor((eligibleSubtotal * coupon.value) / 100);
    if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  } else {
    discount = coupon.value;
  }

  // Never discount below zero, and never more than the eligible lines are worth.
  discount = Math.max(0, Math.min(discount, eligibleSubtotal));

  return { coupon, discount, eligibleSubtotal };
}

/** Called once an order is committed. Separate from evaluation on purpose. */
export async function consumeCoupon(code, session = null) {
  if (!code) return;
  await Coupon.updateOne(
    { code: String(code).toUpperCase() },
    { $inc: { usedCount: 1 } },
    { session },
  );
}

/** Reverses the increment when an order carrying a coupon is cancelled. */
export async function releaseCoupon(code, session = null) {
  if (!code) return;
  await Coupon.updateOne(
    { code: String(code).toUpperCase(), usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } },
    { session },
  );
}
