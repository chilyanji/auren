import { body } from 'express-validator';

/* Length is what makes a password strong. Composition rules mostly push
   people toward "Password1!" — one letter and one digit is the floor,
   and the 8-character minimum does the real work. */
const passwordRule = (field = 'password') =>
  body(field)
    .isLength({ min: 8, max: 72 })     // bcrypt truncates past 72 bytes
    .withMessage('Password must be 8 to 72 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number');

export const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required')
    .isLength({ max: 80 }).withMessage('Name is too long'),
  body('email').trim().isEmail().withMessage('Enter a valid email')
    .normalizeEmail({ gmail_remove_dots: false }),
  passwordRule(),
  body('phone').optional({ values: 'falsy' })
    .matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit Indian mobile number'),
];

export const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email')
    .normalizeEmail({ gmail_remove_dots: false }),
  // Capped so a multi-megabyte "password" never reaches bcrypt (Phase 12c).
  body('password').notEmpty().withMessage('Password is required')
    .isLength({ max: 200 }).withMessage('Password is too long'),
];

export const updateProfileRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty')
    .isLength({ max: 80 }),
  body('phone').optional({ values: 'falsy' })
    .matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit Indian mobile number'),
];

export const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required')
    .isLength({ max: 200 }).withMessage('Password is too long'),
  passwordRule('newPassword'),
];