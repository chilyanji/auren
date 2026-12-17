import { body, param } from 'express-validator';
import { MAX_QTY_PER_LINE } from '../config/commerce.js';

const SKU = /^[A-Za-z0-9-]{3,32}$/;

export const addItemRules = [
  body('productId').isMongoId().withMessage('Invalid product'),
  body('sku').trim().matches(SKU).withMessage('Invalid SKU'),
  body('quantity').optional().isInt({ min: 1, max: MAX_QTY_PER_LINE })
    .withMessage(`Quantity must be 1 to ${MAX_QTY_PER_LINE}`),
];

export const updateItemRules = [
  param('sku').trim().matches(SKU).withMessage('Invalid SKU'),
  body('quantity').isInt({ min: 1, max: MAX_QTY_PER_LINE })
    .withMessage(`Quantity must be 1 to ${MAX_QTY_PER_LINE}`),
];

export const skuParamRule = [
  param('sku').trim().matches(SKU).withMessage('Invalid SKU'),
];

export const mergeRules = [
  body('items').isArray({ max: 50 }).withMessage('items must be an array'),
  body('items.*.productId').isMongoId().withMessage('Invalid product in guest cart'),
  body('items.*.sku').trim().matches(SKU).withMessage('Invalid SKU in guest cart'),
  body('items.*.quantity').optional().isInt({ min: 1, max: MAX_QTY_PER_LINE }),
];

export const productIdParamRule = [
  param('productId').isMongoId().withMessage('Invalid product'),
];