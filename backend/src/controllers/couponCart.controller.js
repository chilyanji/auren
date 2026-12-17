import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import { getOrCreateCart, buildCartView, priceItems } from '../services/cart.service.js';
import { evaluateCoupon } from '../services/coupon.service.js';

/** POST /api/cart/coupon   { code } */
export const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);

  const { lines } = await priceItems(cart.items);
  if (!lines.length) throw ApiError.badRequest('Add something to your cart first');

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

  // Throws a 400 with a specific reason if the coupon does not qualify.
  await evaluateCoupon({ code: req.body.code, lines, subtotal, userId: req.user._id });

  cart.couponCode = String(req.body.code).toUpperCase().trim();
  await cart.save();

  sendSuccess(res, { message: 'Coupon applied', data: await buildCartView(cart) });
});

/** DELETE /api/cart/coupon */
export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.couponCode = null;
  await cart.save();
  sendSuccess(res, { message: 'Coupon removed', data: await buildCartView(cart) });
});
