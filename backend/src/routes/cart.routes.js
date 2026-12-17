import { Router } from 'express';
import {
  getCart, addItem, updateItem, removeItem, clearCart, mergeGuestCart, previewCart,
} from '../controllers/cart.controller.js';
import { applyCoupon, removeCoupon } from '../controllers/couponCart.controller.js';
import {
  addItemRules, updateItemRules, skuParamRule, mergeRules,
} from '../validators/cart.validators.js';
import { couponRule } from '../validators/address.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { couponLimiter } from '../middleware/rateLimits.js';

const router = Router();

// Public: prices a guest cart without persisting it.
router.post('/preview', mergeRules, validate, previewCart);

// Everything below requires a session.
router.use(protect);

router.get('/', getCart);
router.post('/items', addItemRules, validate, addItem);
router.patch('/items/:sku', updateItemRules, validate, updateItem);
router.delete('/items/:sku', skuParamRule, validate, removeItem);
router.delete('/', clearCart);
router.post('/merge', mergeRules, validate, mergeGuestCart);

// Coupons live on the cart, not on the order — the customer needs to
// see the discounted total before committing to a payment method.
// couponLimiter (Phase 12c): invalid codes per customer, so codes cannot be guessed.
router.post('/coupon', couponLimiter, couponRule, validate, applyCoupon);
router.delete('/coupon', removeCoupon);

export default router;
