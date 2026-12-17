import { body, param, query } from 'express-validator';
import {
  GENDERS, CONCENTRATIONS, FAMILIES, PACK_TYPES,
  LONGEVITIES, SILLAGES, SEASONS, OCCASIONS,
  PRODUCT_STATUS, SHIPPING_CLASS,
} from '../models/enums.js';
import {
  ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS, COUPON_TYPES,
} from '../config/commerce.js';

export const mongoIdRule = [param('id').isMongoId().withMessage('Invalid id')];

export const orderNumberRule = [
  param('orderNumber').trim().matches(/^SLG-\d{2}-\d{6}$/i).withMessage('Invalid order number'),
];

/* ----------------------------- products ----------------------------- */

const variantRules = (prefix) => [
  body(`${prefix}.*.sku`).trim().matches(/^[A-Za-z0-9-]{3,32}$/).withMessage('Invalid SKU'),
  body(`${prefix}.*.volumeMl`).isInt({ min: 0, max: 5000 }).withMessage('Volume must be 0-5000 ml'),
  body(`${prefix}.*.packType`).optional().isIn(PACK_TYPES),
  body(`${prefix}.*.mrp`).isInt({ min: 0 }).withMessage('MRP must be a positive whole number'),
  body(`${prefix}.*.price`).isInt({ min: 0 }).withMessage('Price must be a positive whole number'),
  body(`${prefix}.*.stock`).isInt({ min: 0 }).withMessage('Stock cannot be negative'),
  body(`${prefix}.*.isActive`).optional().isBoolean(),
];

export const createProductRules = [
  body('brandId').isMongoId().withMessage('Choose a brand'),
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 120 }),
  body('gender').isIn(GENDERS),
  body('concentration').isIn(CONCENTRATIONS),
  body('family').isIn(FAMILIES),
  body('variants').isArray({ min: 1 }).withMessage('Add at least one variant'),
  ...variantRules('variants'),
  body('performance.longevity').optional().isIn(LONGEVITIES),
  body('performance.sillage').optional().isIn(SILLAGES),
  body('season.*').optional().isIn(SEASONS),
  body('occasion.*').optional().isIn(OCCASIONS),
  body('shortDescription').optional().trim().isLength({ max: 200 }),
  body('shippingClass').optional().isIn(SHIPPING_CLASS),
  body('status').optional().isIn(PRODUCT_STATUS),
  body('ratingAvg').optional().isFloat({ min: 0, max: 5 }),
  body('ratingCount').optional().isInt({ min: 0 }),
];

/* Everything optional for a PATCH — the editor may send one field. */
export const updateProductRules = [
  ...mongoIdRule,
  body('brandId').optional().isMongoId(),
  body('name').optional().trim().notEmpty().isLength({ max: 120 }),
  body('gender').optional().isIn(GENDERS),
  body('concentration').optional().isIn(CONCENTRATIONS),
  body('family').optional().isIn(FAMILIES),
  body('variants').optional().isArray({ min: 1 }).withMessage('A product needs at least one variant'),
  ...variantRules('variants'),
  body('performance.longevity').optional().isIn(LONGEVITIES),
  body('performance.sillage').optional().isIn(SILLAGES),
  body('shortDescription').optional().trim().isLength({ max: 200 }),
  body('shippingClass').optional().isIn(SHIPPING_CLASS),
  body('status').optional().isIn(PRODUCT_STATUS),
];

export const listProductRules = [
  query('status').optional().isIn(PRODUCT_STATUS),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('q').optional().trim().isLength({ max: 80 }),
];

export const stockRules = [
  ...mongoIdRule,
  body('sku').trim().matches(/^[A-Za-z0-9-]{3,32}$/).withMessage('Invalid SKU'),
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be 0-100000'),
  body('reason').isIn(['restock', 'correction', 'damage', 'return', 'theft', 'other'])
    .withMessage('Choose a reason'),
  body('note').optional().trim().isLength({ max: 200 }),
];

/* ------------------------------ orders ------------------------------ */

export const listOrderRules = [
  query('status').optional().isIn(ORDER_STATUS),
  query('paymentStatus').optional().isIn(PAYMENT_STATUS),
  query('paymentMethod').optional().isIn(PAYMENT_METHODS),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];

export const statusRules = [
  ...orderNumberRule,
  body('to').isIn(ORDER_STATUS).withMessage('Unknown status'),
  body('note').optional().trim().isLength({ max: 200 }),
];

export const shipmentRules = [
  ...orderNumberRule,
  body('carrier').optional().trim().isLength({ max: 60 }),
  body('trackingNumber').optional().trim().isLength({ max: 60 }),
];

export const refundRules = [
  ...orderNumberRule,
  body('amount').optional().isInt({ min: 1 }),
  body('reason').optional().trim().isLength({ max: 200 }),
];

/* ----------------------------- customers ---------------------------- */

export const customerActiveRules = [
  ...mongoIdRule,
  body('isActive').isBoolean().withMessage('isActive must be true or false'),
];

/* ------------------------------ catalog ----------------------------- */

export const brandRules = [
  body('name').trim().notEmpty().withMessage('Brand name is required').isLength({ max: 80 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('countryOfOrigin').optional().trim().isLength({ max: 60 }),
  body('sortOrder').optional().isInt(),
  body('isActive').optional().isBoolean(),
];

export const categoryRules = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ max: 80 }),
  body('kind').isIn(['gender', 'family', 'concentration', 'special', 'manual']),
  body('value').optional({ values: 'null' }).trim().isLength({ max: 40 }),
  body('sortOrder').optional().isInt(),
  body('isActive').optional().isBoolean(),
  body('showInNav').optional().isBoolean(),
];

/* ------------------------------ coupons ----------------------------- */

export const couponRules = [
  body('code').trim().matches(/^[A-Za-z0-9_-]{3,32}$/).withMessage('Code must be 3-32 letters, digits, - or _'),
  body('type').isIn(COUPON_TYPES),
  body('value').isInt({ min: 0 }).withMessage('Value must be a positive whole number'),
  body('maxDiscount').optional().isInt({ min: 0 }),
  body('minSubtotal').optional().isInt({ min: 0 }),
  body('usageLimit').optional().isInt({ min: 0 }),
  body('perUserLimit').optional().isInt({ min: 0 }),
  body('startsAt').optional().isISO8601(),
  body('expiresAt').optional({ values: 'null' }).isISO8601(),
  body('firstOrderOnly').optional().isBoolean(),
  body('isActive').optional().isBoolean(),
  body('appliesTo.families.*').optional().isIn(FAMILIES),
  body('appliesTo.products.*').optional().isMongoId(),
];

export const updateCouponRules = [
  ...mongoIdRule,
  body('code').optional().trim().matches(/^[A-Za-z0-9_-]{3,32}$/),
  body('type').optional().isIn(COUPON_TYPES),
  body('value').optional().isInt({ min: 0 }),
  body('maxDiscount').optional().isInt({ min: 0 }),
  body('minSubtotal').optional().isInt({ min: 0 }),
  body('usageLimit').optional().isInt({ min: 0 }),
  body('perUserLimit').optional().isInt({ min: 0 }),
  body('expiresAt').optional({ values: 'null' }).isISO8601(),
  body('isActive').optional().isBoolean(),
];
