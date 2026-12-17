/**
 * Suite — Payment signatures & webhook idempotency
 *
 * The secrets come from tests/globalSetup.js through src/config/env.js, so
 * the tests compute expected HMACs from env.razorpay — the same values the
 * service uses. No request ever reaches Razorpay.
 *
 * Coverage:
 *   - verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })
 *   - verifyWebhookSignature({ rawBody, signature }) — uses the WEBHOOK secret
 *   - handleWebhookEvent: payment.captured marks the order paid exactly once
 *   - markPaid is a no-op the second time (browser callback vs webhook race)
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import {
  buildBrand, buildProduct, buildUser, resetFactories,
} from '../helpers/factory.js';
import { env } from '../../src/config/env.js';
import Brand   from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import User    from '../../src/models/User.js';
import Cart    from '../../src/models/Cart.js';
import Order   from '../../src/models/Order.js';
import WebhookEvent from '../../src/models/WebhookEvent.js';
import {
  verifyCheckoutSignature, verifyWebhookSignature, handleWebhookEvent, markPaid,
} from '../../src/services/payment.service.js';
import { placeOrder } from '../../src/services/order.service.js';

const hmac = (payload, secret) =>
  crypto.createHmac('sha256', secret).update(payload).digest('hex');

/** A pending Razorpay order with a fake gateway id attached. */
async function pendingOnlineOrder(gatewayId = 'order_TEST123') {
  const brand = await Brand.create(buildBrand());
  const product = await Product.create(buildProduct(brand._id, brand.name));
  const user = await User.create(buildUser());
  const v = product.variants[0];
  await Cart.create({
    user: user._id,
    items: [{ product: product._id, sku: v.sku, quantity: 1, priceAtAdd: v.price }],
  });

  const order = await placeOrder({
    user, addressId: user.addresses[0]._id, paymentMethod: 'razorpay',
  });
  order.payment.razorpayOrderId = gatewayId;   // what createGatewayOrder() would store
  await order.save();
  return order;
}

const capturedEvent = (eventId, gatewayId) => ({
  eventId,
  event: 'payment.captured',
  payload: { payment: { entity: { id: 'pay_TEST999', order_id: gatewayId } } },
});

describe('Payment service', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  it('test secrets are loaded (sanity check for globalSetup)', () => {
    expect(env.razorpay.keySecret).toBe('rzp_test_suite_key_secret');
    expect(env.razorpay.webhookSecret).toBe('rzp_test_suite_webhook_secret');
  });

  describe('verifyCheckoutSignature()', () => {
    const razorpayOrderId = 'order_ABC';
    const razorpayPaymentId = 'pay_XYZ';

    it('accepts the HMAC of "<order_id>|<payment_id>" with the key secret', () => {
      const signature = hmac(`${razorpayOrderId}|${razorpayPaymentId}`, env.razorpay.keySecret);
      expect(verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })).toBe(true);
    });

    it('rejects a signature for a different payment id', () => {
      const signature = hmac(`${razorpayOrderId}|pay_OTHER`, env.razorpay.keySecret);
      expect(verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })).toBe(false);
    });

    it('rejects a short / garbage signature without throwing', () => {
      expect(verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature: 'deadbeef' }))
        .toBe(false);
      expect(verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature: undefined }))
        .toBe(false);
    });
  });

  describe('verifyWebhookSignature()', () => {
    const rawBody = Buffer.from('{"event":"payment.captured","id":"evt_1"}');

    it('accepts the HMAC of the raw body with the WEBHOOK secret', () => {
      const signature = hmac(rawBody, env.razorpay.webhookSecret);
      expect(verifyWebhookSignature({ rawBody, signature })).toBe(true);
    });

    it('rejects a signature made with the API key secret (common setup mistake)', () => {
      const signature = hmac(rawBody, env.razorpay.keySecret);
      expect(verifyWebhookSignature({ rawBody, signature })).toBe(false);
    });

    it('rejects a body that was re-serialised (whitespace changed)', () => {
      const signature = hmac(rawBody, env.razorpay.webhookSecret);
      const reserialised = Buffer.from('{"event": "payment.captured", "id": "evt_1"}');
      expect(verifyWebhookSignature({ rawBody: reserialised, signature })).toBe(false);
    });
  });

  describe('handleWebhookEvent()', () => {
    it('marks the order paid and confirmed', async () => {
      const order = await pendingOnlineOrder('order_W1');
      expect(order.status).toBe('pending');

      const r = await handleWebhookEvent(capturedEvent('evt_W1', 'order_W1'));
      expect(r.handled).toBe(true);

      const saved = await Order.findById(order._id).lean();
      expect(saved.payment.status).toBe('paid');
      expect(saved.payment.razorpayPaymentId).toBe('pay_TEST999');
      expect(saved.status).toBe('confirmed');
    });

    it('ignores a duplicate delivery of the same event id', async () => {
      const order = await pendingOnlineOrder('order_W2');
      await handleWebhookEvent(capturedEvent('evt_W2', 'order_W2'));
      const historyLength = (await Order.findById(order._id).lean()).statusHistory.length;

      const again = await handleWebhookEvent(capturedEvent('evt_W2', 'order_W2'));
      expect(again.duplicate).toBe(true);

      expect(await WebhookEvent.countDocuments({ eventId: 'evt_W2' })).toBe(1);
      expect((await Order.findById(order._id).lean()).statusHistory).toHaveLength(historyLength);
    });

    it('ignores an event for an unknown gateway order', async () => {
      const r = await handleWebhookEvent(capturedEvent('evt_W3', 'order_DOES_NOT_EXIST'));
      expect(r.ignored).toBe(true);
    });
  });

  describe('markPaid()', () => {
    it('is a no-op when the order is already paid', async () => {
      const order = await pendingOnlineOrder('order_M1');
      const first = await markPaid(order, { paymentId: 'pay_1', source: 'callback' });
      const second = await markPaid(order, { paymentId: 'pay_2', source: 'webhook' });

      expect(first.changed).toBe(true);
      expect(second.changed).toBe(false);
      expect((await Order.findById(order._id).lean()).payment.razorpayPaymentId).toBe('pay_1');
    });
  });
});
