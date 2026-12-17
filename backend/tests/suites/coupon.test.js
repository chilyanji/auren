/**
 * Suite — Coupon evaluation & lifecycle
 *
 * evaluateCoupon({ code, lines, subtotal, userId }) THROWS an ApiError (400)
 * for every rejection and returns { coupon, discount, eligibleSubtotal } on
 * success. `lines` are priced cart lines — the shape priceItems() produces.
 *
 * Coverage: unknown / expired / not-yet-active / minSubtotal / usage limit /
 * first-order-only / per-user limit / family scope / percentage + cap /
 * fixed / consume + release.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildCoupon, resetFactories } from '../helpers/factory.js';
import Coupon from '../../src/models/Coupon.js';
import Order  from '../../src/models/Order.js';
import {
  evaluateCoupon, consumeCoupon, releaseCoupon,
} from '../../src/services/coupon.service.js';

const DAY = 86_400_000;

/** A priced line, as priceItems() returns it. Only the fields the evaluator reads. */
const line = ({ lineTotal, family = 'woody', brand = 'Maison Test', productId } = {}) => ({
  productId: String(productId ?? new mongoose.Types.ObjectId()),
  family,
  brand,
  lineTotal,
});

const evaluate = (code, lines, userId = new mongoose.Types.ObjectId()) =>
  evaluateCoupon({
    code,
    lines,
    subtotal: lines.reduce((s, l) => s + l.lineTotal, 0),
    userId,
  });

/** Orders are only COUNTED by the evaluator — a raw insert is enough. */
const insertPastOrder = (userId, extra = {}) =>
  Order.collection.insertOne({ user: userId, status: 'delivered', ...extra });

describe('Coupon service', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  describe('evaluateCoupon() — rejections', () => {
    it('rejects an unknown code', async () => {
      await expect(evaluate('NOPE', [line({ lineTotal: 2000 })]))
        .rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/not valid/i) });
    });

    it('rejects an expired coupon', async () => {
      // startsAt must precede expiresAt or the model's own validator refuses the doc.
      const c = await Coupon.create(buildCoupon({
        startsAt: new Date(Date.now() - 10 * DAY),
        expiresAt: new Date(Date.now() - DAY),
      }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })])).rejects.toThrow(/expired/i);
    });

    it('rejects a coupon that has not started', async () => {
      const c = await Coupon.create(buildCoupon({ startsAt: new Date(Date.now() + DAY) }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })])).rejects.toThrow(/not active yet/i);
    });

    it('rejects when the subtotal is below minSubtotal, quoting the shortfall', async () => {
      const c = await Coupon.create(buildCoupon({ minSubtotal: 5000 }));
      await expect(evaluate(c.code, [line({ lineTotal: 1000 })])).rejects.toThrow(/4000 more/);
    });

    it('rejects when the global usage limit is exhausted', async () => {
      const c = await Coupon.create(buildCoupon({ usageLimit: 1, usedCount: 1 }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })])).rejects.toThrow(/fully redeemed/i);
    });

    it('rejects firstOrderOnly for a returning customer', async () => {
      const userId = new mongoose.Types.ObjectId();
      await insertPastOrder(userId);
      const c = await Coupon.create(buildCoupon({ firstOrderOnly: true }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })], userId))
        .rejects.toThrow(/first orders only/i);
    });

    it('ignores cancelled orders for firstOrderOnly', async () => {
      const userId = new mongoose.Types.ObjectId();
      await insertPastOrder(userId, { status: 'cancelled' });
      const c = await Coupon.create(buildCoupon({ firstOrderOnly: true }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })], userId)).resolves.toBeTruthy();
    });

    it('enforces perUserLimit', async () => {
      const userId = new mongoose.Types.ObjectId();
      const c = await Coupon.create(buildCoupon({ perUserLimit: 1 }));
      await insertPastOrder(userId, { coupon: { code: c.code } });
      await expect(evaluate(c.code, [line({ lineTotal: 2000 })], userId))
        .rejects.toThrow(/already used/i);
    });

    it('rejects a scoped coupon when nothing in the cart matches', async () => {
      const c = await Coupon.create(buildCoupon({ appliesTo: { families: ['citrus'] } }));
      await expect(evaluate(c.code, [line({ lineTotal: 2000, family: 'woody' })]))
        .rejects.toThrow(/does not apply/i);
    });
  });

  describe('evaluateCoupon() — discount maths', () => {
    it('caps a percentage discount at maxDiscount', async () => {
      const c = await Coupon.create(buildCoupon({ type: 'percentage', value: 50, maxDiscount: 300 }));
      const r = await evaluate(c.code, [line({ lineTotal: 2000 })]);   // 50% = 1000, capped
      expect(r.discount).toBe(300);
    });

    it('floors a percentage discount to whole rupees', async () => {
      const c = await Coupon.create(buildCoupon({ type: 'percentage', value: 15, maxDiscount: 0 }));
      const r = await evaluate(c.code, [line({ lineTotal: 999 })]);    // 149.85 -> 149
      expect(r.discount).toBe(149);
    });

    it('applies a fixed discount, never more than the eligible value', async () => {
      const c = await Coupon.create(buildCoupon({ type: 'fixed', value: 500 }));
      expect((await evaluate(c.code, [line({ lineTotal: 2000 })])).discount).toBe(500);
      expect((await evaluate(c.code, [line({ lineTotal: 300 })])).discount).toBe(300);
    });

    it('discounts only the lines inside the family scope', async () => {
      const c = await Coupon.create(buildCoupon({
        type: 'percentage', value: 10, maxDiscount: 0, appliesTo: { families: ['woody'] },
      }));
      const r = await evaluate(c.code, [
        line({ lineTotal: 2000, family: 'woody' }),
        line({ lineTotal: 3000, family: 'floral' }),
      ]);
      expect(r.eligibleSubtotal).toBe(2000);
      expect(r.discount).toBe(200);
    });

    it('accepts a lowercase code with spaces', async () => {
      const c = await Coupon.create(buildCoupon({ code: 'SAVE10' }));
      const r = await evaluate('  save10 ', [line({ lineTotal: 2000 })]);
      expect(r.coupon.code).toBe(c.code);
    });
  });

  describe('model validation', () => {
    it('refuses a percentage above 100', async () => {
      await expect(Coupon.create(buildCoupon({ type: 'percentage', value: 120 })))
        .rejects.toThrow(/cannot exceed 100/);
    });
  });

  describe('consumeCoupon() / releaseCoupon()', () => {
    it('moves usedCount up and back down, never below zero', async () => {
      const c = await Coupon.create(buildCoupon());

      await consumeCoupon(c.code);
      expect((await Coupon.findById(c._id).lean()).usedCount).toBe(1);

      await releaseCoupon(c.code);
      await releaseCoupon(c.code);                     // extra release is a no-op
      expect((await Coupon.findById(c._id).lean()).usedCount).toBe(0);
    });
  });
});
