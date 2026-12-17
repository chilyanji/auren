import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import ApiError from '../utils/ApiError.js';
import { nextSequence } from '../models/Counter.js';
import { buildCartView, getOrCreateCart } from './cart.service.js';
import { evaluateCoupon, consumeCoupon, releaseCoupon } from './coupon.service.js';
import { reserveStock, releaseStock } from './inventory.service.js';
import { refundOrder } from './payment.service.js';
import {
  COD, CUSTOMER_CANCELLABLE, ORDER_TRANSITIONS, PAYMENT_METHODS,
} from '../config/commerce.js';

/** SLG-26-000123 — sequential, human-readable, collision-free. */
async function generateOrderNumber() {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`order:${year}`);
  return `SLG-${String(year).slice(-2)}-${String(seq).padStart(6, '0')}`;
}

/** Picks the address out of the user's book and snapshots it. */
function snapshotAddress(user, addressId) {
  const address = user.addresses.id(addressId);
  if (!address) throw ApiError.badRequest('That delivery address was not found');

  return {
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
  };
}

/**
 * Places an order from the user's current cart.
 *
 * Sequence matters:
 *   1. re-price the cart        (never trust what the client last saw)
 *   2. re-validate the coupon   (it may have expired since)
 *   3. reserve stock            (atomic, all-or-nothing)
 *   4. create the order         (snapshot of everything above)
 *   5. consume the coupon, clear the cart
 *
 * If step 4 throws, step 3 is compensated before the error propagates —
 * stock is never held by an order that does not exist.
 */
export async function placeOrder({ user, addressId, paymentMethod, customerNote = '' }) {
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw ApiError.badRequest('Unsupported payment method');
  }

  const shippingAddress = snapshotAddress(user, addressId);

  const cart = await getOrCreateCart(user._id);
  const view = await buildCartView(cart);

  if (!view.lines.length) throw ApiError.badRequest('Your cart is empty');

  /* Blocking issues must stop the placement. A quantity_reduced or
     price_changed notice is informational and already reflected in the
     re-priced view, but the customer should see the new total first. */
  const blocking = view.issues.filter((i) =>
    ['unavailable', 'out_of_stock', 'quantity_reduced', 'price_changed'].includes(i.type));
  if (blocking.length) {
    throw ApiError.conflict(
      'Your cart changed since you last viewed it. Please review it and try again.',
      blocking,
    );
  }

  // Re-evaluate rather than trusting the view's cached discount.
  let coupon = null;
  let couponDiscount = 0;
  if (view.couponCode) {
    const result = await evaluateCoupon({
      code: view.couponCode, lines: view.lines, subtotal: view.subtotal, userId: user._id,
    });
    coupon = result.coupon;
    couponDiscount = result.discount;
  }

  const codFee = paymentMethod === 'cod' ? COD.fee : 0;

  if (paymentMethod === 'cod') {
    if (!COD.enabled) throw ApiError.badRequest('Cash on delivery is not available');
    const goods = view.subtotal - couponDiscount;
    if (goods > COD.maxOrderValue) {
      throw ApiError.badRequest(
        `Cash on delivery is not available above ₹${COD.maxOrderValue}. Please pay online.`,
      );
    }
  }

  const total = Math.max(0, view.subtotal - couponDiscount) + view.shipping + codFee;

  const reservations = view.lines.map((l) => ({
    productId: l.productId, sku: l.sku, quantity: l.quantity,
  }));

  const reservation = await reserveStock(reservations);
  if (!reservation.ok) {
    const line = view.lines.find((l) => l.sku === reservation.failedSku);
    throw ApiError.conflict(
      `${line ? `${line.name} ${line.volumeMl} ml` : 'An item'} sold out while you were checking out.`,
    );
  }

  let order;
  try {
    order = await Order.create({
      orderNumber: await generateOrderNumber(),
      user: user._id,
      items: view.lines.map((l) => ({
        product: l.productId,
        sku: l.sku,
        name: l.name,
        brand: l.brand,
        slug: l.slug,
        imageUrl: l.image?.url ?? '',
        volumeMl: l.volumeMl,
        packType: l.packType,
        mrp: l.mrp,
        price: l.price,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
      })),
      shippingAddress,
      amounts: {
        subtotal: view.subtotal,
        productDiscount: view.productDiscount,
        couponDiscount,
        shipping: view.shipping,
        codFee,
        total,
      },
      coupon: coupon
        ? { code: coupon.code, type: coupon.type, value: coupon.value, discount: couponDiscount }
        : { code: null, type: null, value: 0, discount: 0 },
      payment: {
        method: paymentMethod,
        // COD is accepted immediately. Razorpay stays pending until 10b verifies.
        status: 'pending',
      },
      status: 'pending',
      statusHistory: [{ status: 'pending', at: new Date(), note: 'Order created' }],
      stockReserved: true,
      shipment: {
        // Any alcohol-based line forces the whole parcel onto surface transport.
        mode: view.lines.some((l) => l.shippingClass === 'flammable_liquid') ? 'surface' : 'air',
      },
      customerNote,
    });
  } catch (err) {
    // Compensate: the order does not exist, so the stock must go back.
    await releaseStock(reservations);
    throw err;
  }

  if (paymentMethod === 'cod') {
    order.pushStatus('confirmed', 'Cash on delivery accepted');
    await order.save();
  }

  await consumeCoupon(coupon?.code);

  // Empty the cart only once the order is safely persisted.
  await Cart.updateOne({ _id: cart._id }, { $set: { items: [], couponCode: null } });

  return order;
}

/** Customer-initiated cancellation. Returns stock and the coupon allowance. */
export async function cancelOrder({ order, reason = '', byAdmin = false }) {
  if (!byAdmin && !CUSTOMER_CANCELLABLE.includes(order.status)) {
    throw ApiError.conflict(`An order that is already ${order.status} cannot be cancelled here`);
  }
  if (!ORDER_TRANSITIONS[order.status].includes('cancelled')) {
    throw ApiError.conflict(`Cannot cancel an order in status "${order.status}"`);
  }

  /* stockReserved is the idempotence guard: a second cancel request,
     or a retry after a dropped response, must not credit stock twice. */
  if (order.stockReserved) {
    await releaseStock(order.items.map((i) => ({
      productId: i.product, sku: i.sku, quantity: i.quantity,
    })));
    order.stockReserved = false;
  }

  await releaseCoupon(order.coupon?.code);

  /* A refund failure must never block the cancellation or the stock
     return. refundOrder() swallows gateway errors and writes a
     "needs manual action" note into the status history instead. */
  if (order.payment.method === 'razorpay' && order.payment.status === 'paid') {
    await refundOrder(order, { reason: reason || 'Order cancelled' });
  }

  order.cancelledAt = new Date();
  order.cancellationReason = reason;
  order.pushStatus('cancelled', reason || (byAdmin ? 'Cancelled by store' : 'Cancelled by customer'));

  await order.save();
  return order;
}

/** Admin-side forward transition, validated against the state machine. */
export async function advanceOrder({ order, to, note = '' }) {
  const allowed = ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(to)) {
    throw ApiError.conflict(`Cannot move an order from "${order.status}" to "${to}"`);
  }

  if (to === 'shipped') order.shipment.shippedAt = new Date();
  if (to === 'delivered') {
    order.shipment.deliveredAt = new Date();
    if (order.payment.method === 'cod') order.payment.status = 'paid';
  }

  order.pushStatus(to, note);
  await order.save();
  return order;
}
