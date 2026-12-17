/**
 * Suite — Cart HTTP API
 *
 * Routes (src/routes/cart.routes.js):
 *   POST   /api/cart/preview        public — prices a guest cart, stores nothing
 *   GET    /api/cart
 *   POST   /api/cart/items          { productId, sku, quantity }   -> 201
 *   PATCH  /api/cart/items/:sku     { quantity }
 *   DELETE /api/cart/items/:sku
 *   DELETE /api/cart
 *   POST   /api/cart/merge          { items: [...] }
 *
 * Responses are { success, data: <cart view> } with data.lines, data.issues,
 * data.subtotal, data.total ...
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, resetFactories } from '../helpers/factory.js';
import { signIn, anonAgent } from '../helpers/auth.js';
import Brand   from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import { MAX_QTY_PER_LINE } from '../../src/config/commerce.js';

async function seedProduct(overrides = {}) {
  const brand = await Brand.create(buildBrand());
  return Product.create(buildProduct(brand._id, brand.name, overrides));
}

const add = (agent, product, quantity = 1, sku = product.variants[0].sku) =>
  agent.post('/api/cart/items').send({ productId: String(product._id), sku, quantity });

describe('Cart API', () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
  });

  it('requires a session', async () => {
    const res = await anonAgent().get('/api/cart');
    expect(res.status).toBe(401);
  });

  it('returns an empty cart for a new customer', async () => {
    const { agent } = await signIn();
    const res = await agent.get('/api/cart');

    expect(res.status).toBe(200);
    expect(res.body.data.lines).toEqual([]);
    expect(res.body.data.total).toBe(0);
  });

  it('adds an item and prices it from the database', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    const res = await add(agent, product, 2);

    expect(res.status).toBe(201);
    expect(res.body.data.lines).toHaveLength(1);
    expect(res.body.data.lines[0].quantity).toBe(2);
    expect(res.body.data.subtotal).toBe(2 * product.variants[0].price);
  });

  it('ignores a price sent by the client', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    const res = await agent.post('/api/cart/items').send({
      productId: String(product._id), sku: product.variants[0].sku, quantity: 1, price: 1,
    });
    expect(res.body.data.lines[0].price).toBe(product.variants[0].price);
  });

  it('adding the same SKU again increases quantity instead of duplicating', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    await add(agent, product, 1);
    const res = await add(agent, product, 2);

    expect(res.body.data.lines).toHaveLength(1);
    expect(res.body.data.lines[0].quantity).toBe(3);
  });

  it('rejects a quantity above the per-line maximum', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    const res = await add(agent, product, MAX_QTY_PER_LINE + 1);
    expect(res.status).toBe(422);
  });

  it('rejects a sold-out size with 409', async () => {
    const product = await seedProduct({
      variants: [{ sku: 'GONE-50', volumeMl: 50, packType: 'bottle',
        mrp: 2000, price: 1500, stock: 0, isActive: true }],
    });
    const { agent } = await signIn();

    const res = await add(agent, product, 1, 'GONE-50');
    expect(res.status).toBe(409);
  });

  it('updates a quantity with PATCH /items/:sku', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();
    const sku = product.variants[0].sku;

    await add(agent, product, 1);
    const res = await agent.patch(`/api/cart/items/${sku}`).send({ quantity: 4 });

    expect(res.status).toBe(200);
    expect(res.body.data.lines[0].quantity).toBe(4);
  });

  it('refuses an update above available stock', async () => {
    const product = await seedProduct();            // second variant has stock 5
    const { agent } = await signIn();
    const sku = product.variants[1].sku;

    await add(agent, product, 1, sku);
    // MAX_QTY_PER_LINE is 5, so lower the stock below it to hit the stock check.
    await Product.updateOne({ _id: product._id, 'variants.sku': sku }, { $set: { 'variants.$.stock': 2 } });

    const res = await agent.patch(`/api/cart/items/${sku}`).send({ quantity: 3 });
    expect(res.status).toBe(409);
  });

  it('removes a line with DELETE /items/:sku', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    await add(agent, product, 1);
    const res = await agent.delete(`/api/cart/items/${product.variants[0].sku}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lines).toHaveLength(0);
  });

  it('404s when removing a line that is not in the cart', async () => {
    const { agent } = await signIn();
    const res = await agent.delete('/api/cart/items/NOT-THERE');
    expect(res.status).toBe(404);
  });

  it('clears the cart with DELETE /api/cart', async () => {
    const product = await seedProduct();
    const { agent } = await signIn();

    await add(agent, product, 1);
    await add(agent, product, 1, product.variants[1].sku);

    expect((await agent.delete('/api/cart')).status).toBe(200);
    expect((await agent.get('/api/cart')).body.data.lines).toHaveLength(0);
  });

  it('merges a guest cart and skips sold-out lines', async () => {
    const product = await seedProduct({
      variants: [
        { sku: 'OK-50',   volumeMl: 50,  packType: 'bottle', mrp: 2000, price: 1500, stock: 10, isActive: true },
        { sku: 'GONE-100', volumeMl: 100, packType: 'bottle', mrp: 3500, price: 2800, stock: 0,  isActive: true },
      ],
    });
    const { agent } = await signIn();

    const res = await agent.post('/api/cart/merge').send({
      items: [
        { productId: String(product._id), sku: 'OK-50', quantity: 2 },
        { productId: String(product._id), sku: 'GONE-100', quantity: 1 },
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.lines.map((l) => l.sku)).toEqual(['OK-50']);
    expect(res.body.data.lines[0].quantity).toBe(2);
  });

  it('prices a guest cart via /preview without a session or a stored cart', async () => {
    const product = await seedProduct();
    const res = await anonAgent().post('/api/cart/preview').send({
      items: [{ productId: String(product._id), sku: product.variants[0].sku, quantity: 1 }],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.guest).toBe(true);
    expect(res.body.data.subtotal).toBe(product.variants[0].price);
  });
});
