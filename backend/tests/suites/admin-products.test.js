/**
 * Suite — Admin product editing (found during Phase 13's browser check)
 *
 * The admin API used the public serializer, which has no `status`. The
 * edit form then fell back to its 'draft' default, and saving any
 * published product silently took it off the shop.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import supertest from 'supertest';

import { connectTestDb, clearTestDb, disconnectTestDb } from '../helpers/db.js';
import { buildBrand, buildProduct, resetFactories } from '../helpers/factory.js';
import { signInAdmin } from '../helpers/auth.js';
import app from '../../src/app.js';
import Brand from '../../src/models/Brand.js';
import Product from '../../src/models/Product.js';
import User from '../../src/models/User.js';

describe('Admin product editing', () => {
  let admin;
  let product;

  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);

  beforeEach(async () => {
    await clearTestDb();
    resetFactories();
    const brand = await Brand.create(buildBrand());
    product = await Product.create(buildProduct(brand._id, brand.name, { status: 'published' }));
    ({ agent: admin } = await signInAdmin(User));
  });

  it('the admin list and detail include status', async () => {
    const list = await admin.get('/api/admin/products');
    expect(list.status).toBe(200);
    expect(list.body.data[0].status).toBe('published');

    const detail = await admin.get(`/api/admin/products/${product._id}`);
    expect(detail.body.data.product.status).toBe('published');
  });

  it('saving what the edit form loaded keeps a published product published', async () => {
    const { product: loaded } = (await admin.get(`/api/admin/products/${product._id}`)).body.data;

    // What AdminProductForm sends: the loaded fields, edited, back again.
    const save = await admin.patch(`/api/admin/products/${product._id}`).send({
      name: loaded.name,
      brandId: loaded.brandId,
      status: loaded.status,
      shortDescription: 'Edited in the admin',
      variants: loaded.variants,
    });
    expect(save.status).toBe(200);
    expect(save.body.data.product.status).toBe('published');

    const pub = await supertest(app).get(`/api/products/${product.slug}`);
    expect(pub.status).toBe(200);
    expect(pub.body.data.product.shortDescription).toBe('Edited in the admin');
  });

  it('the public product API still does not expose status', async () => {
    const pub = await supertest(app).get(`/api/products/${product.slug}`);
    expect(pub.body.data.product).not.toHaveProperty('status');
  });
});
