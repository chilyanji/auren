/**
 * Suite — Order placement & cancellation (service level)
 *
 * placeOrder() is exercised directly rather than over HTTP: POST /api/orders
 * has its own 5-per-minute limiter, and the interesting behaviour lives in
 * the service anyway. The HTTP layer is covered by the cart-api suite.
 *
 * Coverage:
 *   - COD happy path: stock taken, amounts, order number, status, cart cleared
 *   - Empty cart rejected
 *   - COD rejected above COD.maxOrderValue
 *   - price_changed blocks once, then checkout succeeds (re-anchor fix)
 *   - Coupon recorded on the order and usedCount incremented
 *   - Cancellation returns stock + coupon allowance, and is not repeatable
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import {
  buildBrand, buildProduct, buildUser, buildCoupon, resetFactories,
} from '../helpers/factory.js';
import Brand   from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import User    from '../../src/models/User.js';
import Cart    from '../../src/models/Cart.js';
import Coupon  from '../../src/models/Coupon.js';
import { placeOrder, cancelOrder } from '../../src/services/order.service.js';
import { COD, SHIPPING } from '../../src/config/commerce.js';

/** Seeds a brand, one product, a user with a default address, and a cart. */
async function setup({ productOverrides = {}, cartItems, couponCode = null } = {}) {
  const brand = await Brand.create(buildBrand());
  const product = await Product.create(buildProduct(brand._id, brand.name, productOverrides));
  const user = await User.create(buildUser());
  const v = product.variants[0];

  await Cart.create({
    user: user._id,
    items: cartItems ?? [{ product: product._id, sku: v.sku, quantity: 2, priceAtAdd: v.price }],
    couponCode,
  });

  return { brand, product, user, variant: v, addressId: user.addresses[0]._id };
}

const stockOf = async (productId, sku) =>
  (await Product.findById(productId).lean()).variants.find((x) => x.sku === sku).stock;

describe('Order service', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  it('places a COD order: reserves stock, snapshots amounts, clears the cart', async () => {
    const { product, user, variant, addressId } = await setup();   // 2 x ₹1500

    const order = await placeOrder({ user, addressId, paymentMethod: 'cod' });

    expect(order.orderNumber).toMatch(/^SLG-\d{2}-\d{6}$/);
    expect(order.status).toBe('confirmed');          // COD is accepted immediately
    expect(order.stockReserved).toBe(true);

    const subtotal = 2 * variant.price;              // 3000 — above the free-shipping line
    expect(order.amounts.subtotal).toBe(subtotal);
    expect(order.amounts.shipping).toBe(subtotal >= SHIPPING.freeAboveSubtotal ? 0 : SHIPPING.standardFee);
    expect(order.amounts.codFee).toBe(COD.fee);
    expect(order.amounts.total).toBe(subtotal + order.amounts.shipping + COD.fee);

    expect(order.items[0].price).toBe(variant.price); // snapshot, not a reference
    expect(order.shippingAddress.pincode).toBe('110001');
    expect(order.shipment.mode).toBe('surface');      // flammable_liquid forces surface

    expect(await stockOf(product._id, variant.sku)).toBe(variant.stock - 2);

    const cart = await Cart.findOne({ user: user._id }).lean();
    expect(cart.items).toHaveLength(0);
  });

  it('rejects an empty cart', async () => {
    const { user, addressId } = await setup({ cartItems: [] });
    await expect(placeOrder({ user, addressId, paymentMethod: 'cod' }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  it('rejects COD above the maximum order value and takes no stock', async () => {
    const price = COD.maxOrderValue;                  // 2 bottles = 2 x the limit
    const { product, user, variant, addressId } = await setup({
      productOverrides: {
        variants: [{ sku: 'BIG-100', volumeMl: 100, packType: 'bottle',
          mrp: price, price, stock: 10, isActive: true }],
      },
    });

    await expect(placeOrder({ user, addressId, paymentMethod: 'cod' }))
      .rejects.toThrow(/cash on delivery is not available/i);
    expect(await stockOf(product._id, variant.sku)).toBe(10);
  });

  it('blocks once on a price change, then lets the customer check out', async () => {
    // priceAtAdd is lower than today's price — the admin raised it after the add.
    const brand = await Brand.create(buildBrand());
    const product = await Product.create(buildProduct(brand._id, brand.name));
    const user = await User.create(buildUser());
    const v = product.variants[0];
    await Cart.create({
      user: user._id,
      items: [{ product: product._id, sku: v.sku, quantity: 1, priceAtAdd: v.price - 100 }],
    });
    const addressId = user.addresses[0]._id;

    await expect(placeOrder({ user, addressId, paymentMethod: 'cod' }))
      .rejects.toMatchObject({ statusCode: 409 });

    // The customer has now been shown the new total — second attempt succeeds.
    const order = await placeOrder({ user, addressId, paymentMethod: 'cod' });
    expect(order.items[0].price).toBe(v.price);
  });

  it('records the coupon on the order and consumes one use', async () => {
    const coupon = await Coupon.create(buildCoupon({ type: 'fixed', value: 200, perUserLimit: 0 }));
    const { user, variant, addressId } = await setup({ couponCode: coupon.code });

    const order = await placeOrder({ user, addressId, paymentMethod: 'cod' });

    expect(order.coupon.code).toBe(coupon.code);
    expect(order.amounts.couponDiscount).toBe(200);
    expect(order.amounts.total).toBe(2 * variant.price - 200 + order.amounts.shipping + COD.fee);
    expect((await Coupon.findById(coupon._id).lean()).usedCount).toBe(1);
  });

  it('cancellation returns stock and the coupon, and cannot run twice', async () => {
    const coupon = await Coupon.create(buildCoupon({ type: 'fixed', value: 100, perUserLimit: 0 }));
    const { product, user, variant, addressId } = await setup({ couponCode: coupon.code });

    const order = await placeOrder({ user, addressId, paymentMethod: 'cod' });
    expect(await stockOf(product._id, variant.sku)).toBe(variant.stock - 2);

    await cancelOrder({ order, reason: 'Changed my mind' });

    expect(order.status).toBe('cancelled');
    expect(order.stockReserved).toBe(false);
    expect(await stockOf(product._id, variant.sku)).toBe(variant.stock);
    expect((await Coupon.findById(coupon._id).lean()).usedCount).toBe(0);

    // A retried cancel must not credit the stock a second time.
    await expect(cancelOrder({ order })).rejects.toMatchObject({ statusCode: 409 });
    expect(await stockOf(product._id, variant.sku)).toBe(variant.stock);
  });
});
