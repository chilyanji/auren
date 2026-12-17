import { Router } from 'express';
import {
  listProducts, homepage, filterOptions, getProductBySlug, getRelated,
} from '../controllers/product.controller.js';
import { listProductRules, slugRule } from '../validators/product.validators.js';
import { validate } from '../middleware/validate.js';

const router = Router();

/* Literal paths BEFORE the :slug route. Registered after it, a request for
   /products/homepage would match :slug and 404 looking for a product
   called "homepage". */
router.get('/homepage', homepage);
router.get('/filters', filterOptions);

router.get('/', listProductRules, validate, listProducts);
router.get('/category/:categorySlug', listProductRules, validate, listProducts);

router.get('/:slug', slugRule, validate, getProductBySlug);
router.get('/:slug/related', slugRule, validate, getRelated);

export default router;