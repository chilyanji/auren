import { body, param, query } from 'express-validator';

const ORDER_NUMBER = /^SLG-\d{2}-\d{6}$/i;

export const startPaymentRules = [
  param('orderNumber').trim().matches(ORDER_NUMBER).withMessage('Invalid order number'),
];

export const verifyPaymentRules = [
  body('orderNumber').trim().matches(ORDER_NUMBER).withMessage('Invalid order number'),
  // Gateway ids are ~20 characters and the signature is 64 hex; caps are generous (Phase 12c).
  body('razorpay_order_id').trim().notEmpty().withMessage('Missing gateway order id')
    .isLength({ max: 100 }).withMessage('Invalid gateway order id'),
  body('razorpay_payment_id').trim().notEmpty().withMessage('Missing payment id')
    .isLength({ max: 100 }).withMessage('Invalid payment id'),
  body('razorpay_signature').trim().notEmpty().withMessage('Missing signature')
    .isLength({ max: 128 }).withMessage('Invalid signature'),
];

export const failureRules = [
  body('orderNumber').trim().matches(ORDER_NUMBER).withMessage('Invalid order number'),
  body('reason').optional().trim().isLength({ max: 200 }),
];

export const serviceabilityRules = [
  param('pincode').trim().matches(/^\d{6}$/).withMessage('Pincode must be 6 digits'),
  query('subtotal').optional().isInt({ min: 0 }),
  query('mode').optional().isIn(['surface', 'air']),
];
