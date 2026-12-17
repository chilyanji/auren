import Product from '../models/Product.js';
import { buildMatch } from './productQuery.js';

/**
 * Counts for every sidebar group, each computed with its OWN filter removed
 * so the numbers answer "what would I get if I checked this instead?".
 *
 * One $facet pipeline rather than five queries. The base $match carries the
 * scope and the text search (which must be in the first stage); each branch
 * re-applies the remaining user filters itself.
 */
export async function buildFacets(filters, scope) {
  const base = buildMatch(
    { ...filters, brand: [], family: [], concentration: [], gender: [], size: [],
      minPrice: null, maxPrice: null, sample: false, inStock: false },
    scope,
  );

  const branch = (excludeKey, groupStages) => [
    { $match: buildMatch(filters, scope, { exclude: excludeKey, includeText: false }) },
    ...groupStages,
  ];

  const countBy = (field) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }, { $sort: { _id: 1 } }];

  const [result] = await Product.aggregate([
    { $match: base },
    {
      $facet: {
        brand:         branch('brand',         countBy('brandName')),
        family:        branch('family',        countBy('family')),
        concentration: branch('concentration', countBy('concentration')),
        gender:        branch('gender',        countBy('gender')),
        size: branch('size', [
          { $unwind: '$variants' },
          { $match: { 'variants.packType': 'bottle', 'variants.isActive': true } },
          /* A product with two 50 ml variants must count once, so group by
             (product, size) first, then collapse to size. */
          { $group: { _id: { p: '$_id', ml: '$variants.volumeMl' } } },
          { $group: { _id: '$_id.ml', count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
      },
    },
  ]);

  // [{ _id, count }] -> { [value]: count }
  const toMap = (arr = []) =>
    Object.fromEntries(arr.filter((e) => e._id != null).map((e) => [String(e._id), e.count]));

  return {
    brand: toMap(result?.brand),
    family: toMap(result?.family),
    concentration: toMap(result?.concentration),
    gender: toMap(result?.gender),
    size: toMap(result?.size),
  };
}