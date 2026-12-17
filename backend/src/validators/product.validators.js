import { query, param } from 'express-validator';
import { GENDERS, CONCENTRATIONS, FAMILIES } from '../models/enums.js';
import { MAX_LIMIT } from '../utils/productQuery.js';

const SORTS = ['popular', 'newest', 'price_asc', 'price_desc', 'rating', 'discount', 'relevance'];

/** Every CSV member must be a known enum value — a typo is a 422, not a silent empty page. */
const csvIn = (field, allowed) =>
  query(field).optional().custom((value) => {
    const bad = String(value).split(',').map((s) => s.trim()).filter(Boolean)
      .filter((v) => !allowed.includes(v));
    if (bad.length) throw new Error(`Unknown ${field}: ${bad.join(', ')}`);
    return true;
  });

export const listProductRules = [
  query('q').optional().trim().isLength({ max: 80 }).withMessage('Search term is too long'),
  csvIn('family', FAMILIES),
  csvIn('concentration', CONCENTRATIONS),
  csvIn('gender', GENDERS),
  query('size').optional().matches(/^\d+(,\d+)*$/).withMessage('size must be comma-separated numbers'),
  query('minPrice').optional().isInt({ min: 0 }).withMessage('minPrice must be a positive number'),
  query('maxPrice').optional().isInt({ min: 0 }).withMessage('maxPrice must be a positive number'),
  query('sort').optional().isIn(SORTS).withMessage(`sort must be one of: ${SORTS.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or greater'),
  query('limit').optional().isInt({ min: 1, max: MAX_LIMIT }).withMessage(`limit must be 1 to ${MAX_LIMIT}`),
  // brand is free text (it is a name, not an enum) — length-capped only.
  query('brand').optional().isLength({ max: 200 }),
];

export const slugRule = [
  param('slug').trim().matches(/^[a-z0-9-]+$/).withMessage('Invalid product slug'),
];