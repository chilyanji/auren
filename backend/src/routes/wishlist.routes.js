import { Router } from 'express';
import {
  getWishlist, addToWishlist, removeFromWishlist,
} from '../controllers/wishlist.controller.js';
import { productIdParamRule } from '../validators/cart.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);

router.get('/', getWishlist);
router.post('/:productId', productIdParamRule, validate, addToWishlist);
router.delete('/:productId', productIdParamRule, validate, removeFromWishlist);

export default router;