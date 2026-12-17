import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import Brand from '../../models/Brand.js';
import Category from '../../models/Category.js';
import Product from '../../models/Product.js';

/* ------------------------------ brands ------------------------------ */

export const listBrands = asyncHandler(async (req, res) => {
  const brands = await Brand.find().sort({ sortOrder: 1, name: 1 }).lean();

  const counts = await Product.aggregate([
    { $group: { _id: '$brand', count: { $sum: 1 } } },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.count]));

  sendSuccess(res, {
    data: brands.map((b) => ({ ...b, _id: String(b._id), productCount: byId.get(String(b._id)) ?? 0 })),
  });
});

export const createBrand = asyncHandler(async (req, res) => {
  const brand = new Brand();
  for (const f of ['name', 'description', 'logoUrl', 'countryOfOrigin', 'isActive', 'sortOrder']) {
    if (req.body[f] !== undefined) brand[f] = req.body[f];
  }
  await brand.save();
  sendSuccess(res, { status: 201, message: 'Brand created', data: { brand } });
});

/**
 * PATCH /api/admin/brands/:id
 *
 * ISSUE 11.4 FROM THE DOCUMENTATION. brandName is denormalised onto every
 * product so listings can filter and sort without a $lookup. A rename
 * must therefore be backfilled, or the catalogue goes inconsistent:
 * products keep the old name, the brand facet splits in two, and the
 * brand filter stops matching.
 */
export const updateBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) throw ApiError.notFound('Brand not found');

  const previousName = brand.name;

  for (const f of ['name', 'description', 'logoUrl', 'countryOfOrigin', 'isActive', 'sortOrder']) {
    if (req.body[f] !== undefined) brand[f] = req.body[f];
  }
  await brand.save();

  let backfilled = 0;
  if (brand.name !== previousName) {
    const result = await Product.updateMany(
      { brand: brand._id },
      { $set: { brandName: brand.name } },
    );
    backfilled = result.modifiedCount ?? 0;
  }

  sendSuccess(res, {
    message: backfilled
      ? `Brand updated. ${backfilled} product${backfilled === 1 ? '' : 's'} renamed.`
      : 'Brand updated',
    data: { brand, backfilled },
  });
});

export const deleteBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) throw ApiError.notFound('Brand not found');

  const inUse = await Product.countDocuments({ brand: brand._id });
  if (inUse > 0) {
    throw ApiError.conflict(
      `${inUse} product${inUse === 1 ? '' : 's'} still use this brand. Reassign or archive them first.`,
    );
  }

  await brand.deleteOne();
  sendSuccess(res, { message: 'Brand deleted', data: null });
});

/* ---------------------------- categories ---------------------------- */

export const listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  sendSuccess(res, { data: categories.map((c) => ({ ...c, _id: String(c._id) })) });
});

const CATEGORY_FIELDS = [
  'name', 'kind', 'value', 'description', 'imageUrl',
  'isActive', 'sortOrder', 'showInNav',
];

export const createCategory = asyncHandler(async (req, res) => {
  const category = new Category();
  for (const f of CATEGORY_FIELDS) if (req.body[f] !== undefined) category[f] = req.body[f];
  await category.save();
  sendSuccess(res, { status: 201, message: 'Category created', data: { category } });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  for (const f of CATEGORY_FIELDS) if (req.body[f] !== undefined) category[f] = req.body[f];
  await category.save();
  sendSuccess(res, { message: 'Category updated', data: { category } });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  await category.deleteOne();
  sendSuccess(res, { message: 'Category deleted', data: null });
});
