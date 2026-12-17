import { body, param } from 'express-validator';

const INDIAN_MOBILE = /^[6-9]\d{9}$/;
const PINCODE = /^\d{6}$/;

export const addAddressRules = [
  body('label').optional().trim().isLength({ max: 24 }),
  body('fullName').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
  body('phone').trim().matches(INDIAN_MOBILE).withMessage('Enter a valid 10-digit mobile number'),
  body('line1').trim().notEmpty().withMessage('Address line 1 is required').isLength({ max: 120 }),
  body('line2').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
  body('city').trim().notEmpty().withMessage('City is required').isLength({ max: 60 }),
  body('state').trim().notEmpty().withMessage('State is required').isLength({ max: 60 }),
  body('pincode').trim().matches(PINCODE).withMessage('Pincode must be 6 digits'),
  body('isDefault').optional().isBoolean(),
];

/* Same rules, but every field optional — a PATCH may send one field. */
export const updateAddressRules = [
  param('addressId').isMongoId().withMessage('Invalid address'),
  body('label').optional().trim().isLength({ max: 24 }),
  body('fullName').optional().trim().notEmpty().isLength({ max: 80 }),
  body('phone').optional().trim().matches(INDIAN_MOBILE).withMessage('Enter a valid 10-digit mobile number'),
  body('line1').optional().trim().notEmpty().isLength({ max: 120 }),
  body('line2').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
  body('city').optional().trim().notEmpty().isLength({ max: 60 }),
  body('state').optional().trim().notEmpty().isLength({ max: 60 }),
  body('pincode').optional().trim().matches(PINCODE).withMessage('Pincode must be 6 digits'),
  body('isDefault').optional().isBoolean(),
];

export const addressIdRule = [
  param('addressId').isMongoId().withMessage('Invalid address'),
];

export const couponRule = [
  body('code').trim().isLength({ min: 3, max: 32 })
    .matches(/^[A-Za-z0-9_-]+$/).withMessage('Invalid coupon code'),
];
