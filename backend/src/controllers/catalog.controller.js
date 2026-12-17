import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import Brand from '../models/Brand.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';

/** GET /api/brands — with a live product count per brand. */
export const listBrands = asyncHandler(async (req, res) => {
  const [brands, counts] = await Promise.all([
    Brand.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
    ]),
  ]);

  const countBy = new Map(counts.map((c) => [String(c._id), c.count]));

  sendSuccess(res, {
    data: brands.map((b) => ({
      _id: String(b._id),
      name: b.name,
      slug: b.slug,
      description: b.description,
      logoUrl: b.logoUrl,
      countryOfOrigin: b.countryOfOrigin,
      productCount: countBy.get(String(b._id)) ?? 0,
    })),
  });
});

/** GET /api/categories */
export const listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  sendSuccess(res, {
    data: categories.map((c) => ({
      _id: String(c._id),
      name: c.name,
      slug: c.slug,
      kind: c.kind,
      value: c.value,
      imageUrl: c.imageUrl,
      showInNav: c.showInNav,
    })),
  });
});