import { body, param, query } from 'express-validator';
import { PAYMENT_METHODS, ORDER_STATUS } from '../config/commerce.js';

export const createOrderRules = [
  body('addressId').isMongoId().withMessage('Choose a delivery address'),
  body('paymentMethod').isIn(PAYMENT_METHODS)
    .withMessage(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`),
  body('customerNote').optional().trim().isLength({ max: 300 })
    .withMessage('Note is too long'),
];

export const orderNumberRule = [
  param('orderNumber').trim().matches(/^SLG-\d{2}-\d{6}$/i)
    .withMessage('Invalid order number'),
];

export const listOrderRules = [
  query('status').optional().isIn(ORDER_STATUS).withMessage('Unknown status'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 20 }),
];

export const cancelOrderRules = [
  ...orderNumberRule,
  body('reason').optional().trim().isLength({ max: 200 }),
];
