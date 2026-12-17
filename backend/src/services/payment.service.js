import crypto from 'node:crypto';

import Order from '../models/Order.js';
import WebhookEvent from '../models/WebhookEvent.js';
import ApiError from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { getRazorpay, isPaymentConfigured, toPaise } from '../config/razorpay.js';
import { releaseStock } from './inventory.service.js';
import { releaseCoupon } from './coupon.service.js';

/* ------------------------------------------------------------------
   Signature verification

   Comparison is constant-time. A plain === returns as soon as two bytes
   differ, so comparison time leaks how many leading bytes an attacker
   guessed correctly — and a forged signature is a free order.

   timingSafeEqual throws on length mismatch, so lengths are checked
   first; that check is safe to short-circuit because the length of a
   hex SHA-256 digest is public knowledge.
   ------------------------------------------------------------------ */
function safeEqual(a, b) {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const hmacHex = (payload, secret) =>
  crypto.createHmac('sha256', secret).update(payload).digest('hex');

/** Browser callback: HMAC over "<order_id>|<payment_id>" with the key secret. */
export function verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  if (!isPaymentConfigured()) return false;
  const expected = hmacHex(`${razorpayOrderId}|${razorpayPaymentId}`, env.razorpay.keySecret);
  return safeEqual(expected, signature);
}

/**
 * Webhook: HMAC over the EXACT RAW BODY with the webhook secret.
 *
 * It must be the raw bytes. Re-serialising the parsed JSON changes key
 * order and whitespace, and the digest no longer matches — this is the
 * single most common reason webhook verification "mysteriously" fails.
 */
export function verifyWebhookSignature({ rawBody, signature }) {
  if (!env.razorpay.webhookSecret) return false;
  if (!Buffer.isBuffer(rawBody) && typeof rawBody !== 'string') return false;
  const expected = hmacHex(rawBody, env.razorpay.webhookSecret);
  return safeEqual(expected, signature);
}

/* ------------------------------------------------------------------
   Gateway order creation
   ------------------------------------------------------------------ */

/**
 * Creates (or returns) the Razorpay order for one of our orders.
 *
 * Idempotent: if this order already carries a gateway id, that one is
 * reused. A customer who refreshes the checkout page must not generate
 * a second payable order against the same stock reservation.
 */
export async function createGatewayOrder(order) {
  if (!isPaymentConfigured()) {
    throw new ApiError(503, 'Online payment is not configured on this server');
  }
  if (order.payment.method !== 'razorpay') {
    throw ApiError.badRequest('This order is not an online payment order');
  }
  if (order.payment.status === 'paid') {
    throw ApiError.conflict('This order has already been paid');
  }
  if (order.status === 'cancelled') {
    throw ApiError.conflict('This order was cancelled');
  }

  if (order.payment.razorpayOrderId) {
    return {
      razorpayOrderId: order.payment.razorpayOrderId,
      amount: toPaise(order.amounts.total),
      currency: 'INR',
      keyId: env.razorpay.keyId,
      reused: true,
    };
  }

  const rzp = getRazorpay();
  const gatewayOrder = await rzp.orders.create({
    amount: toPaise(order.amounts.total),
    currency: 'INR',
    // Our own order number, so a gateway dashboard row maps back to us.
    receipt: order.orderNumber,
    notes: { orderNumber: order.orderNumber, userId: String(order.user) },
  });

  order.payment.razorpayOrderId = gatewayOrder.id;
  await order.save();

  return {
    razorpayOrderId: gatewayOrder.id,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency,
    keyId: env.razorpay.keyId,
    reused: false,
  };
}

/* ------------------------------------------------------------------
   Settlement
   ------------------------------------------------------------------ */

/**
 * Marks an order paid. Safe to call twice — the webhook and the browser
 * callback routinely race, and whichever arrives second must be a no-op.
 */
export async function markPaid(order, { paymentId, signature = null, source }) {
  if (order.payment.status === 'paid') return { changed: false, order };

  order.payment.status = 'paid';
  order.payment.razorpayPaymentId = paymentId;
  if (signature) order.payment.razorpaySignature = signature;
  order.payment.paidAt = new Date();
  order.payment.failureReason = null;

  if (order.status === 'pending') {
    order.pushStatus('confirmed', `Payment received (${source})`);
  }

  await order.save();
  return { changed: true, order };
}

/** Records a failed attempt. Stock stays reserved so the customer can retry. */
export async function markFailed(order, { paymentId = null, reason = 'Payment failed', source }) {
  if (order.payment.status === 'paid') return { changed: false, order };

  order.payment.status = 'failed';
  if (paymentId) order.payment.razorpayPaymentId = paymentId;
  order.payment.failureReason = reason;
  order.statusHistory.push({ status: order.status, at: new Date(), note: `${reason} (${source})` });

  await order.save();
  return { changed: true, order };
}

/* ------------------------------------------------------------------
   Refunds
   ------------------------------------------------------------------ */

/**
 * Initiates a gateway refund. Called from cancellation when an order
 * was already paid. Never throws into the cancellation path — a refund
 * that fails must not prevent the cancellation and the stock return;
 * it is recorded for manual follow-up instead.
 */
export async function refundOrder(order, { amount = null, reason = '' } = {}) {
  if (order.payment.method !== 'razorpay') return { refunded: false, reason: 'not an online order' };
  if (order.payment.status !== 'paid') return { refunded: false, reason: 'not paid' };
  if (!order.payment.razorpayPaymentId) return { refunded: false, reason: 'no payment id' };
  if (!isPaymentConfigured()) return { refunded: false, reason: 'gateway not configured' };

  try {
    const rzp = getRazorpay();
    await rzp.payments.refund(order.payment.razorpayPaymentId, {
      amount: toPaise(amount ?? order.amounts.total),
      speed: 'normal',
      notes: { orderNumber: order.orderNumber, reason },
    });

    order.payment.status = 'refunded';
    order.statusHistory.push({ status: order.status, at: new Date(), note: 'Refund initiated' });
    await order.save();

    return { refunded: true };
  } catch (err) {
    console.error(`[payment] refund failed for ${order.orderNumber}:`, err.message);
    order.statusHistory.push({
      status: order.status, at: new Date(),
      note: `Refund FAILED — needs manual action: ${err.message}`,
    });
    await order.save();
    return { refunded: false, reason: err.message };
  }
}

/* ------------------------------------------------------------------
   Webhook dispatch
   ------------------------------------------------------------------ */

const findOrderByGatewayId = (razorpayOrderId) =>
  Order.findOne({ 'payment.razorpayOrderId': razorpayOrderId });

/**
 * Handles one verified webhook event.
 *
 * The event id is inserted into WebhookEvent FIRST. A duplicate delivery
 * hits the unique index and returns immediately, so the handler below
 * can be written as if it runs exactly once.
 */
export async function handleWebhookEvent({ eventId, event, payload }) {
  try {
    await WebhookEvent.create({
      eventId,
      event,
      paymentId: payload?.payment?.entity?.id ?? null,
      orderId: payload?.payment?.entity?.order_id ?? null,
      payload,
    });
  } catch (err) {
    if (err?.code === 11000) return { duplicate: true, event };
    throw err;
  }

  const entity = payload?.payment?.entity ?? null;
  if (!entity) return { ignored: true, event };

  const order = await findOrderByGatewayId(entity.order_id);
  if (!order) {
    console.warn(`[webhook] no order for gateway id ${entity.order_id}`);
    return { ignored: true, event, reason: 'unknown order' };
  }

  switch (event) {
    case 'payment.captured':
      await markPaid(order, { paymentId: entity.id, source: 'webhook' });
      return { handled: true, event, orderNumber: order.orderNumber };

    case 'payment.failed':
      await markFailed(order, {
        paymentId: entity.id,
        reason: entity.error_description || 'Payment failed at gateway',
        source: 'webhook',
      });
      return { handled: true, event, orderNumber: order.orderNumber };

    case 'refund.processed':
      if (order.payment.status !== 'refunded') {
        order.payment.status = 'refunded';
        order.statusHistory.push({ status: order.status, at: new Date(), note: 'Refund processed' });
        await order.save();
      }
      return { handled: true, event, orderNumber: order.orderNumber };

    default:
      return { ignored: true, event };
  }
}

/* ------------------------------------------------------------------
   Abandoned checkout cleanup
   ------------------------------------------------------------------ */

/**
 * Releases stock held by orders that were never paid.
 *
 * A customer who opens checkout and closes the tab leaves stock
 * reserved against a pending order forever. Run this on a schedule
 * (npm run expire-orders) or from a cron job.
 */
export async function expireAbandonedOrders({ olderThanMinutes = 30 } = {}) {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);

  const stale = await Order.find({
    status: 'pending',
    'payment.method': 'razorpay',
    'payment.status': { $in: ['pending', 'failed'] },
    stockReserved: true,
    placedAt: { $lt: cutoff },
  });

  let released = 0;
  for (const order of stale) {
    await releaseStock(order.items.map((i) => ({
      productId: i.product, sku: i.sku, quantity: i.quantity,
    })));
    await releaseCoupon(order.coupon?.code);

    order.stockReserved = false;
    order.cancelledAt = new Date();
    order.cancellationReason = 'Payment not completed';
    order.pushStatus('cancelled', 'Expired — payment not completed');
    await order.save();
    released += 1;
  }

  return { scanned: stale.length, released };
}
