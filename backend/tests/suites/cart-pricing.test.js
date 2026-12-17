/**
 * Suite 2 — Cart Pricing (server-authoritative)
 *
 * Coverage:
 *   - priceItems: correct line totals, MRP vs price, shipping threshold
 *   - Unavailable / out-of-stock / quantity-clamped / price-changed issues
 *   - Sample excluded from headline priceFrom
 *   - Shipping: free above ₹1499, ₹99 below
 *   - totalsFor: productDiscount, amountToFreeShipping
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, buildProductWithSample, resetFactories } from '../helpers/factory.js';
import Brand from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import { priceItems, totalsFor } from '../../src/services/cart.service.js';
import { SHIPPING } from '../../src/config/commerce.js';

describe('Cart Pricing', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  /* ----------------------------------------------------------------
     priceItems
     ---------------------------------------------------------------- */
  describe('priceItems()', () => {
    it('computes line totals from the product, never from the input', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProduct(brand._id, brand.name);
      const product = await Product.create(data);
      const v = product.variants[0]; // 50ml, price=1500

      const { lines } = await priceItems([
        { product: product._id, sku: v.sku, quantity: 2, priceAtAdd: 9999 },
      ]);

      expect(lines).toHaveLength(1);
      expect(lines[0].price).toBe(1500);       // from DB, not 9999
      expect(lines[0].lineTotal).toBe(3000);    // 1500 × 2
      expect(lines[0].lineMrpTotal).toBe(4000); // 2000 × 2
    });

    it('marks an unpublished product as unavailable', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProduct(brand._id, brand.name, { status: 'draft' });
      const product = await Product.create(data);

      const { lines, issues, corrections } = await priceItems([
        { product: product._id, sku: product.variants[0].sku, quantity: 1 },
      ]);

      expect(lines).toHaveLength(0);
      expect(issues[0].type).toBe('unavailable');
      expect(corrections.remove).toContain(product.variants[0].sku);
    });

    it('marks an out-of-stock variant and removes it', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProduct(brand._id, brand.name, {
        variants: [{
          sku: 'OOS-50', volumeMl: 50, packType: 'bottle',
          mrp: 2000, price: 1500, stock: 0, isActive: true,
        }],
      });
      const product = await Product.create(data);

      const { lines, issues } = await priceItems([
        { product: product._id, sku: 'OOS-50', quantity: 1 },
      ]);

      expect(lines).toHaveLength(0);
      expect(issues[0].type).toBe('out_of_stock');
    });

    it('clamps quantity when requested exceeds stock', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProduct(brand._id, brand.name, {
        variants: [{
          sku: 'LOW-50', volumeMl: 50, packType: 'bottle',
          mrp: 2000, price: 1500, stock: 2, isActive: true,
        }],
      });
      const product = await Product.create(data);

      const { lines, issues, corrections } = await priceItems([
        { product: product._id, sku: 'LOW-50', quantity: 5 },
      ]);

      expect(lines[0].quantity).toBe(2);
      expect(issues[0].type).toBe('quantity_reduced');
      expect(corrections.clamp[0]).toEqual({ sku: 'LOW-50', quantity: 2 });
    });

    it('detects a price change since addedAt', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProduct(brand._id, brand.name);
      const product = await Product.create(data);
      const v = product.variants[0]; // price = 1500

      const { issues } = await priceItems([
        { product: product._id, sku: v.sku, quantity: 1, priceAtAdd: 1700 },
      ]);

      const priceIssue = issues.find((i) => i.type === 'price_changed');
      expect(priceIssue).toBeDefined();
      expect(priceIssue.from).toBe(1700);
      expect(priceIssue.to).toBe(1500);
    });

    it('returns empty arrays for empty input', async () => {
      const result = await priceItems([]);
      expect(result.lines).toEqual([]);
      expect(result.issues).toEqual([]);
    });
  });

  /* ----------------------------------------------------------------
     totalsFor
     ---------------------------------------------------------------- */
  describe('totalsFor()', () => {
    it('gives free shipping at or above the threshold', () => {
      const lines = [{ lineTotal: 1500, lineMrpTotal: 2000, quantity: 1 }];
      const totals = totalsFor(lines);

      expect(totals.shipping).toBe(0);
      expect(totals.amountToFreeShipping).toBe(0);
      expect(totals.total).toBe(1500);
    });

    it('charges ₹99 shipping below the threshold', () => {
      const lines = [{ lineTotal: 500, lineMrpTotal: 700, quantity: 1 }];
      const totals = totalsFor(lines);

      expect(totals.shipping).toBe(SHIPPING.standardFee);
      expect(totals.amountToFreeShipping).toBe(SHIPPING.freeAboveSubtotal - 500);
      expect(totals.total).toBe(500 + SHIPPING.standardFee);
    });

    it('computes productDiscount = mrpTotal - subtotal', () => {
      const lines = [
        { lineTotal: 1500, lineMrpTotal: 2000, quantity: 1 },
        { lineTotal: 2800, lineMrpTotal: 3500, quantity: 1 },
      ];
      const totals = totalsFor(lines);

      expect(totals.subtotal).toBe(4300);
      expect(totals.productDiscount).toBe(5500 - 4300);
    });

    it('applies coupon discount and re-evaluates shipping', () => {
      // 1500 subtotal → free shipping normally.
      // But with ₹200 coupon → payable goods = 1300 → below 1499 → ₹99 shipping
      const lines = [{ lineTotal: 1500, lineMrpTotal: 2000, quantity: 1 }];
      const totals = totalsFor(lines, { couponCode: 'TEST', couponDiscount: 200 });

      expect(totals.couponDiscount).toBe(200);
      expect(totals.shipping).toBe(SHIPPING.standardFee);
      expect(totals.total).toBe(1300 + SHIPPING.standardFee);
    });
  });

  /* ----------------------------------------------------------------
     priceFrom excludes samples
     ---------------------------------------------------------------- */
  describe('Product derived fields', () => {
    it('priceFrom ignores sample variants', async () => {
      const brand = await Brand.create(buildBrand());
      const data = buildProductWithSample(brand._id, brand.name);
      const product = await Product.create(data);

      // The sample is 149, the bottle is 1500. priceFrom should be 1500.
      expect(product.priceFrom).toBe(1500);
      expect(product.hasSample).toBe(true);
    });
  });
});
