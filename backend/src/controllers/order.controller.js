import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import Order from '../models/Order.js';
import { placeOrder, cancelOrder } from '../services/order.service.js';
import { serializeOrder, serializeOrderSummary } from '../serializers/order.serializer.js';
import { CUSTOMER_CANCELLABLE } from '../config/commerce.js';
import { isPaymentConfigured } from '../config/razorpay.js';

/** POST /api/orders   { addressId, paymentMethod, customerNote? } */
export const createOrder = asyncHandler(async (req, res) => {
  const { addressId, paymentMethod, customerNote } = req.body;

  if (paymentMethod === 'razorpay' && !isPaymentConfigured()) {
    throw new ApiError(503, 'Online payment is not configured. Please choose cash on delivery.');
  }

  const order = await placeOrder({
    user: req.user,
    addressId,
    paymentMethod,
    customerNote: customerNote ?? '',
  });

  sendSuccess(res, {
    status: 201,
    message: 'Order placed',
    data: {
      order: serializeOrder(order),
      /* The client's next step. COD is done; an online order must now
         call POST /api/payments/order/:orderNumber to open checkout. */
      nextStep: order.payment.method === 'razorpay' ? 'payment' : 'done',
    },
  });
});

/** GET /api/orders */
export const listOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 10));

  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ placedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);

  sendSuccess(res, {
    data: orders.map(serializeOrderSummary),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/** GET /api/orders/:orderNumber */
export const getOrder = asyncHandler(async (req, res) => {
  /* Scoped to the signed-in user: an order number is guessable, so
     ownership must be part of the query, not checked afterwards. */
  const order = await Order.findOne({
    orderNumber: req.params.orderNumber.toUpperCase(),
    user: req.user._id,
  });

  if (!order) throw ApiError.notFound('Order not found');

  sendSuccess(res, {
    data: {
      order: serializeOrder(order),
      canCancel: CUSTOMER_CANCELLABLE.includes(order.status),
    },
  });
});

/** POST /api/orders/:orderNumber/cancel   { reason? } */
export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({
    orderNumber: req.params.orderNumber.toUpperCase(),
    user: req.user._id,
  });

  if (!order) throw ApiError.notFound('Order not found');

  await cancelOrder({ order, reason: req.body.reason ?? '', byAdmin: false });

  sendSuccess(res, { message: 'Order cancelled', data: { order: serializeOrder(order) } });
});
