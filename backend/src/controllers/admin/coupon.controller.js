import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import Coupon from '../../models/Coupon.js';
import Order from '../../models/Order.js';

const FIELDS = [
  'code', 'description', 'type', 'value', 'maxDiscount', 'minSubtotal',
  'startsAt', 'expiresAt', 'usageLimit', 'perUserLimit',
  'firstOrderOnly', 'appliesTo', 'isActive',
];

/** GET /api/admin/coupons */
export const listCoupons = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();

  /* usedCount on the coupon is the authoritative counter, but orders
     are where the money is — surfacing both makes a drift obvious. */
  const redeemed = await Order.aggregate([
    { $match: { 'coupon.code': { $ne: null }, status: { $ne: 'cancelled' } } },
    { $group: { _id: '$coupon.code', orders: { $sum: 1 }, discount: { $sum: '$coupon.discount' } } },
  ]);
  const byCode = new Map(redeemed.map((r) => [r._id, r]));

  const now = new Date();

  sendSuccess(res, {
    data: coupons.map((c) => ({
      ...c,
      _id: String(c._id),
      ordersUsing: byCode.get(c.code)?.orders ?? 0,
      totalDiscountGiven: byCode.get(c.code)?.discount ?? 0,
      state: !c.isActive ? 'disabled'
        : (c.expiresAt && now > c.expiresAt) ? 'expired'
        : (c.startsAt && now < c.startsAt) ? 'scheduled'
        : (c.usageLimit > 0 && c.usedCount >= c.usageLimit) ? 'exhausted'
        : 'active',
    })),
  });
});

/** POST /api/admin/coupons */
export const createCoupon = asyncHandler(async (req, res) => {
  const existing = await Coupon.exists({ code: String(req.body.code).toUpperCase() });
  if (existing) throw ApiError.conflict('A coupon with that code already exists');

  const coupon = new Coupon();
  for (const f of FIELDS) if (req.body[f] !== undefined) coupon[f] = req.body[f];
  await coupon.save();

  sendSuccess(res, { status: 201, message: 'Coupon created', data: { coupon } });
});

/** PATCH /api/admin/coupons/:id */
export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found');

  for (const f of FIELDS) if (req.body[f] !== undefined) coupon[f] = req.body[f];

  /* usedCount is deliberately NOT writable. It is maintained by
     placement and cancellation; letting an admin set it by hand would
     silently reopen an exhausted coupon. */
  await coupon.save();

  sendSuccess(res, { message: 'Coupon updated', data: { coupon } });
});

/** DELETE /api/admin/coupons/:id */
export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found');

  const used = await Order.exists({ 'coupon.code': coupon.code });
  if (used) {
    // Past orders reference the code; disable instead so reports stay intact.
    coupon.isActive = false;
    await coupon.save();
    return sendSuccess(res, {
      message: 'This coupon has been used on orders, so it was disabled rather than deleted',
      data: { disabled: true, coupon },
    });
  }

  await coupon.deleteOne();
  return sendSuccess(res, { message: 'Coupon deleted', data: { disabled: false } });
});
