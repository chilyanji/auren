import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import Order from '../models/Order.js';
import { serializeOrder } from '../serializers/order.serializer.js';
import { checkServiceability } from '../services/serviceability.service.js';
import {
  createGatewayOrder, verifyCheckoutSignature, verifyWebhookSignature,
  markPaid, markFailed, handleWebhookEvent,
} from '../services/payment.service.js';
import { isPaymentConfigured } from '../config/razorpay.js';

const ownOrder = (orderNumber, userId) =>
  Order.findOne({ orderNumber: String(orderNumber).toUpperCase(), user: userId });

/** POST /api/payments/order/:orderNumber — creates or reuses the gateway order. */
export const startPayment = asyncHandler(async (req, res) => {
  const order = await ownOrder(req.params.orderNumber, req.user._id);
  if (!order) throw ApiError.notFound('Order not found');

  const gateway = await createGatewayOrder(order);

  sendSuccess(res, {
    data: {
      ...gateway,
      orderNumber: order.orderNumber,
      // Prefill for the Razorpay checkout widget.
      prefill: {
        name: order.shippingAddress.fullName,
        contact: order.shippingAddress.phone,
        email: req.user.email,
      },
    },
  });
});

/**
 * POST /api/payments/verify
 * { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 *
 * The browser calls this from Razorpay's success handler. The signature
 * is cryptographic proof the gateway issued it, so this path is
 * trustworthy — but the customer may close the tab before it fires,
 * which is exactly why the webhook exists as the backstop.
 */
export const verifyPayment = asyncHandler(async (req, res) => {
  const {
    orderNumber,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: signature,
  } = req.body;

  const order = await ownOrder(orderNumber, req.user._id);
  if (!order) throw ApiError.notFound('Order not found');

  // The ids must belong to THIS order, or a valid signature from some
  // other order could be replayed against it.
  if (order.payment.razorpayOrderId !== razorpayOrderId) {
    throw ApiError.badRequest('Payment does not belong to this order');
  }

  const ok = verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature });

  if (!ok) {
    await markFailed(order, {
      paymentId: razorpayPaymentId,
      reason: 'Signature verification failed',
      source: 'client',
    });
    throw ApiError.badRequest('Payment could not be verified');
  }

  await markPaid(order, { paymentId: razorpayPaymentId, signature, source: 'client' });

  sendSuccess(res, { message: 'Payment verified', data: { order: serializeOrder(order) } });
});

/** POST /api/payments/failed  { orderNumber, reason? } — browser reported a dismissal. */
export const reportFailure = asyncHandler(async (req, res) => {
  const order = await ownOrder(req.body.orderNumber, req.user._id);
  if (!order) throw ApiError.notFound('Order not found');

  await markFailed(order, {
    reason: String(req.body.reason ?? 'Payment cancelled by customer').slice(0, 200),
    source: 'client',
  });

  sendSuccess(res, { message: 'Recorded', data: { order: serializeOrder(order) } });
});

/**
 * POST /api/payments/webhook — called by Razorpay, not by a browser.
 *
 * No session, no CSRF token; the HMAC over the raw body is the only
 * authentication, and it is sufficient.
 *
 * Always answer 200 once the signature checks out. A non-2xx makes
 * Razorpay retry, and retrying a handler that already succeeded is
 * noise at best. Verification failure is the one case that returns 400.
 */
export const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature');
  const eventId = req.get('x-razorpay-event-id');

  const ok = verifyWebhookSignature({ rawBody: req.rawBody, signature });
  if (!ok) {
    console.warn('[webhook] signature verification failed');
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }

  const body = req.body ?? {};

  try {
    const result = await handleWebhookEvent({
      eventId: eventId || `${body.event}:${body?.payload?.payment?.entity?.id ?? Date.now()}`,
      event: body.event,
      payload: body.payload,
    });
    console.log('[webhook]', JSON.stringify(result));
  } catch (err) {
    // Log and still return 200 — a retry would hit the same bug.
    console.error('[webhook] handler error:', err);
  }

  return res.status(200).json({ success: true });
});

/** GET /api/payments/serviceability/:pincode?subtotal=&mode= — public. */
export const serviceability = asyncHandler(async (req, res) => {
  const result = checkServiceability({
    pincode: req.params.pincode,
    subtotal: Number(req.query.subtotal) || 0,
    mode: req.query.mode === 'air' ? 'air' : 'surface',
  });

  sendSuccess(res, { data: { ...result, onlinePaymentAvailable: isPaymentConfigured() } });
});
