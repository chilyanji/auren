import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import Wishlist from '../models/Wishlist.js';
import Product from '../models/Product.js';
import { serializeProductCard } from '../serializers/product.serializer.js';

const getOrCreate = (userId) =>
  Wishlist.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, products: [] } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );

/** GET /api/wishlist */
export const getWishlist = asyncHandler(async (req, res) => {
  const list = await getOrCreate(req.user._id);

  const products = await Product.find({
    _id: { $in: list.products },
    status: 'published',
  }).lean();

  /* Preserve the user's own ordering — $in returns natural order, which
     is not the order they saved things in. */
  const order = new Map(list.products.map((id, i) => [String(id), i]));
  products.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));

  sendSuccess(res, {
    data: {
      products: products.map(serializeProductCard),
      productIds: list.products.map(String),
    },
  });
});

/** POST /api/wishlist/:productId */
export const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  const exists = await Product.exists({ _id: productId, status: 'published' });
  if (!exists) throw ApiError.notFound('Fragrance not found');

  /* $addToSet is atomic and idempotent — adding twice is a no-op, with no
     read-modify-write race between two tabs. */
  const list = await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $addToSet: { products: productId } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );

  sendSuccess(res, {
    message: 'Saved to wishlist',
    data: { productIds: list.products.map(String) },
  });
});

/** DELETE /api/wishlist/:productId */
export const removeFromWishlist = asyncHandler(async (req, res) => {
  const list = await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $pull: { products: req.params.productId } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );

  sendSuccess(res, {
    message: 'Removed from wishlist',
    data: { productIds: list.products.map(String) },
  });
});