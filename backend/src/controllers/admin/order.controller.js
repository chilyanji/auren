import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import Order from '../../models/Order.js';
import { serializeOrder, serializeOrderSummary } from '../../serializers/order.serializer.js';
import { advanceOrder, cancelOrder } from '../../services/order.service.js';
import { refundOrder } from '../../services/payment.service.js';
import { ORDER_TRANSITIONS } from '../../config/commerce.js';

const findOrder = async (orderNumber) => {
  const order = await Order.findOne({ orderNumber: String(orderNumber).toUpperCase() })
    .populate('user', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found');
  return order;
};

/** GET /api/admin/orders */
export const listOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter['payment.status'] = req.query.paymentStatus;
  if (req.query.paymentMethod) filter['payment.method'] = req.query.paymentMethod;
  if (req.query.q) {
    const q = String(req.query.q).trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { orderNumber: rx },
      { 'shippingAddress.fullName': rx },
      { 'shippingAddress.phone': rx },
      { 'shippingAddress.pincode': rx },
    ];
  }
  if (req.query.from || req.query.to) {
    filter.placedAt = {};
    if (req.query.from) filter.placedAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.placedAt.$lte = new Date(req.query.to);
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ placedAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('user', 'name email').lean(),
    Order.countDocuments(filter),
  ]);

  sendSuccess(res, {
    data: orders.map((o) => ({
      ...serializeOrderSummary(o),
      customer: o.user ? { name: o.user.name, email: o.user.email } : null,
      city: o.shippingAddress?.city ?? null,
    })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/** GET /api/admin/orders/:orderNumber */
export const getOrder = asyncHandler(async (req, res) => {
  const order = await findOrder(req.params.orderNumber);

  sendSuccess(res, {
    data: {
      order: serializeOrder(order),
      customer: order.user
        ? { name: order.user.name, email: order.user.email, phone: order.user.phone }
        : null,
      /* Tell the UI which buttons to render instead of letting it guess
         the state machine — the server owns the rules. */
      allowedTransitions: ORDER_TRANSITIONS[order.status] ?? [],
      // Gateway ids are admin-only; the customer serializer omits them.
      gateway: {
        razorpayOrderId: order.payment.razorpayOrderId,
        razorpayPaymentId: order.payment.razorpayPaymentId,
      },
    },
  });
});

/** PATCH /api/admin/orders/:orderNumber/status   { to, note? } */
export const updateStatus = asyncHandler(async (req, res) => {
  const order = await findOrder(req.params.orderNumber);
  await advanceOrder({ order, to: req.body.to, note: req.body.note ?? '' });
  sendSuccess(res, { message: `Order marked ${req.body.to}`, data: { order: serializeOrder(order) } });
});

/** PATCH /api/admin/orders/:orderNumber/shipment   { carrier, trackingNumber } */
export const updateShipment = asyncHandler(async (req, res) => {
  const order = await findOrder(req.params.orderNumber);

  if (req.body.carrier !== undefined) order.shipment.carrier = req.body.carrier;
  if (req.body.trackingNumber !== undefined) order.shipment.trackingNumber = req.body.trackingNumber;

  order.statusHistory.push({
    status: order.status, at: new Date(),
    note: `Tracking: ${order.shipment.carrier} ${order.shipment.trackingNumber}`.trim(),
  });

  await order.save();
  sendSuccess(res, { message: 'Tracking updated', data: { order: serializeOrder(order) } });
});

/** POST /api/admin/orders/:orderNumber/cancel   { reason } */
export const adminCancel = asyncHandler(async (req, res) => {
  const order = await findOrder(req.params.orderNumber);
  await cancelOrder({ order, reason: req.body.reason ?? 'Cancelled by store', byAdmin: true });
  sendSuccess(res, { message: 'Order cancelled', data: { order: serializeOrder(order) } });
});

/** POST /api/admin/orders/:orderNumber/refund   { amount?, reason? } */
export const adminRefund = asyncHandler(async (req, res) => {
  const order = await findOrder(req.params.orderNumber);

  const result = await refundOrder(order, {
    amount: req.body.amount ?? null,
    reason: req.body.reason ?? 'Refunded by store',
  });

  if (!result.refunded) throw ApiError.conflict(`Refund not issued: ${result.reason}`);

  sendSuccess(res, { message: 'Refund initiated', data: { order: serializeOrder(order) } });
});
