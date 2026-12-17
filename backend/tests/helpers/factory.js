/**
 * Test data factories — deterministic, minimal, composable.
 *
 * Every factory returns a plain object ready for Model.create().
 * Override any field by spreading into the call.
 */
import mongoose from 'mongoose';

const oid = () => new mongoose.Types.ObjectId();

/* ------------------------------------------------------------------ */
/*  Brand                                                              */
/* ------------------------------------------------------------------ */
let brandSeq = 0;
export function buildBrand(overrides = {}) {
  brandSeq += 1;
  return {
    name: `Test Brand ${brandSeq}`,
    description: 'A test brand',
    isActive: true,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/*  Product                                                            */
/* ------------------------------------------------------------------ */
let prodSeq = 0;
export function buildProduct(brandId, brandName, overrides = {}) {
  prodSeq += 1;
  const id = oid();
  return {
    _id: id,
    name: `Test Perfume ${prodSeq}`,
    brand: brandId,
    brandName,
    gender: 'unisex',
    concentration: 'edp',
    family: 'woody',
    status: 'published',
    variants: [
      {
        sku: `TP${prodSeq}-50`,
        volumeMl: 50,
        packType: 'bottle',
        mrp: 2000,
        price: 1500,
        stock: 10,
        isActive: true,
      },
      {
        sku: `TP${prodSeq}-100`,
        volumeMl: 100,
        packType: 'bottle',
        mrp: 3500,
        price: 2800,
        stock: 5,
        isActive: true,
      },
    ],
    images: [{ url: '/uploads/test.jpg', alt: 'test', isPrimary: true }],
    shippingClass: 'flammable_liquid',
    ...overrides,
  };
}

/** Convenience: product with a sample variant. */
export function buildProductWithSample(brandId, brandName, overrides = {}) {
  prodSeq += 1;
  return buildProduct(brandId, brandName, {
    variants: [
      {
        sku: `TPS${prodSeq}-50`,
        volumeMl: 50,
        packType: 'bottle',
        mrp: 2000,
        price: 1500,
        stock: 10,
        isActive: true,
      },
      {
        sku: `TPS${prodSeq}-5`,
        volumeMl: 5,
        packType: 'sample',
        mrp: 199,
        price: 149,
        stock: 20,
        isActive: true,
      },
    ],
    ...overrides,
  });
}

/* ------------------------------------------------------------------ */
/*  User                                                               */
/* ------------------------------------------------------------------ */
let userSeq = 0;
export function buildUser(overrides = {}) {
  userSeq += 1;
  return {
    name: `Test User ${userSeq}`,
    email: `user${userSeq}@test.com`,
    password: 'TestPass123',
    phone: `900000000${userSeq}`,
    role: 'customer',
    addresses: [
      {
        label: 'Home',
        fullName: `Test User ${userSeq}`,
        phone: `900000000${userSeq}`,
        line1: '123 Test Lane',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
        country: 'India',
        isDefault: true,
      },
    ],
    ...overrides,
  };
}

export function buildAdmin(overrides = {}) {
  return buildUser({ role: 'admin', ...overrides });
}

/* ------------------------------------------------------------------ */
/*  Coupon                                                             */
/* ------------------------------------------------------------------ */
let couponSeq = 0;
export function buildCoupon(overrides = {}) {
  couponSeq += 1;
  return {
    code: `TEST${couponSeq}`,
    description: 'Test coupon',
    type: 'percentage',
    value: 10,
    maxDiscount: 500,
    minSubtotal: 0,
    isActive: true,
    usageLimit: 0,
    usedCount: 0,
    perUserLimit: 0,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/*  Reset sequence counters (call in beforeEach)                       */
/* ------------------------------------------------------------------ */
export function resetFactories() {
  brandSeq = 0;
  prodSeq = 0;
  userSeq = 0;
  couponSeq = 0;
}
