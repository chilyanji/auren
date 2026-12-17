/**
 * Suite 3 — Stock Reservation (atomic decrement, saga compensation)
 *
 * Coverage:
 *   - decrementVariant: takes stock, rejects oversell
 *   - incrementVariant: returns stock
 *   - refreshStockFlags: updates inStock / hasSample
 *   - reserveStock: all-or-nothing — compensates on partial failure
 *   - Concurrent decrement race: only one wins the last unit
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, resetFactories } from '../helpers/factory.js';
import Brand from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import {
  decrementVariant,
  incrementVariant,
  refreshStockFlags,
  reserveStock,
  releaseStock,
} from '../../src/services/inventory.service.js';

describe('Stock / Inventory', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  /* ----------------------------------------------------------------
     decrementVariant
     ---------------------------------------------------------------- */
  describe('decrementVariant()', () => {
    it('takes the requested quantity', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name));
      const sku = p.variants[0].sku; // stock = 10

      const ok = await decrementVariant({ productId: p._id, sku, quantity: 3 });
      expect(ok).toBe(true);

      const updated = await Product.findById(p._id).lean();
      expect(updated.variants.find((v) => v.sku === sku).stock).toBe(7);
    });

    it('rejects when stock is insufficient (oversell guard)', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name, {
        variants: [{
          sku: 'FEW-50', volumeMl: 50, packType: 'bottle',
          mrp: 2000, price: 1500, stock: 1, isActive: true,
        }],
      }));

      const ok = await decrementVariant({ productId: p._id, sku: 'FEW-50', quantity: 2 });
      expect(ok).toBe(false);

      // Stock unchanged
      const check = await Product.findById(p._id).lean();
      expect(check.variants[0].stock).toBe(1);
    });
  });

  /* ----------------------------------------------------------------
     refreshStockFlags
     ---------------------------------------------------------------- */
  describe('refreshStockFlags()', () => {
    it('sets inStock=false when last bottle sells', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name, {
        variants: [{
          sku: 'LAST-50', volumeMl: 50, packType: 'bottle',
          mrp: 2000, price: 1500, stock: 1, isActive: true,
        }],
      }));
      expect(p.inStock).toBe(true);

      await decrementVariant({ productId: p._id, sku: 'LAST-50', quantity: 1 });
      await refreshStockFlags(p._id);

      const updated = await Product.findById(p._id).lean();
      expect(updated.inStock).toBe(false);
    });
  });

  /* ----------------------------------------------------------------
     reserveStock — all-or-nothing
     ---------------------------------------------------------------- */
  describe('reserveStock()', () => {
    it('reserves all items when stock is sufficient', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name));

      const result = await reserveStock([
        { productId: p._id, sku: p.variants[0].sku, quantity: 2 },
        { productId: p._id, sku: p.variants[1].sku, quantity: 1 },
      ]);

      expect(result.ok).toBe(true);

      const check = await Product.findById(p._id).lean();
      expect(check.variants[0].stock).toBe(8);  // 10 - 2
      expect(check.variants[1].stock).toBe(4);  // 5 - 1
    });

    it('compensates everything when a later line fails', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name, {
        variants: [
          { sku: 'A-50', volumeMl: 50, packType: 'bottle', mrp: 2000, price: 1500, stock: 10, isActive: true },
          { sku: 'B-100', volumeMl: 100, packType: 'bottle', mrp: 3500, price: 2800, stock: 0, isActive: true },
        ],
      }));

      const result = await reserveStock([
        { productId: p._id, sku: 'A-50', quantity: 3 },   // succeeds
        { productId: p._id, sku: 'B-100', quantity: 1 },  // fails (stock=0)
      ]);

      expect(result.ok).toBe(false);
      expect(result.failedSku).toBe('B-100');

      // A-50 stock was given back
      const check = await Product.findById(p._id).lean();
      expect(check.variants.find((v) => v.sku === 'A-50').stock).toBe(10);
    });
  });

  /* ----------------------------------------------------------------
     releaseStock
     ---------------------------------------------------------------- */
  describe('releaseStock()', () => {
    it('gives stock back', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name));
      const sku = p.variants[0].sku;

      await decrementVariant({ productId: p._id, sku, quantity: 3 });
      await releaseStock([{ productId: p._id, sku, quantity: 3 }]);

      const check = await Product.findById(p._id).lean();
      expect(check.variants.find((v) => v.sku === sku).stock).toBe(10);
    });
  });

  /* ----------------------------------------------------------------
     Concurrency: two buyers fight for the last bottle
     ---------------------------------------------------------------- */
  describe('Concurrent oversell protection', () => {
    it('only one of two concurrent requests wins the last unit', async () => {
      const brand = await Brand.create(buildBrand());
      const p = await Product.create(buildProduct(brand._id, brand.name, {
        variants: [{
          sku: 'RACE-50', volumeMl: 50, packType: 'bottle',
          mrp: 2000, price: 1500, stock: 1, isActive: true,
        }],
      }));

      // Fire two decrements concurrently
      const [r1, r2] = await Promise.all([
        decrementVariant({ productId: p._id, sku: 'RACE-50', quantity: 1 }),
        decrementVariant({ productId: p._id, sku: 'RACE-50', quantity: 1 }),
      ]);

      // Exactly one succeeds
      const wins = [r1, r2].filter(Boolean).length;
      expect(wins).toBe(1);

      // Stock is exactly 0, never negative
      const check = await Product.findById(p._id).lean();
      expect(check.variants[0].stock).toBe(0);
    });
  });
});
