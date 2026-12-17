import Product from '../models/Product.js';

/**
 * Recomputes the derived stock flags after a raw update query.
 *
 * ISSUE 11.1 FROM THE DOCUMENTATION. Mongoose document middleware runs
 * on save() only, so the atomic $inc below does NOT fire the
 * pre('validate') hook that maintains inStock / hasSample. Without this
 * call, a product that just sold its last bottle keeps inStock: true and
 * stays in an in-stock-filtered listing.
 *
 * Only writes when a flag actually changed, so it is cheap to call often.
 */
export async function refreshStockFlags(productId, session = null) {
  const product = await Product.findById(productId)
    .select('variants inStock hasSample')
    .session(session)
    .lean();

  if (!product) return;

  const active = product.variants.filter((v) => v.isActive);
  const inStock = active.some((v) => v.stock > 0);
  const hasSample = active.some((v) => v.packType === 'sample' && v.stock > 0);

  if (product.inStock === inStock && product.hasSample === hasSample) return;

  await Product.updateOne(
    { _id: productId },
    { $set: { inStock, hasSample } },
    { session },
  );
}

/**
 * Atomically takes `quantity` off one variant.
 *
 * The $gte guard inside the FILTER is the oversell protection: two
 * concurrent requests for the last bottle both match on read, but only
 * one matches the guarded update. The loser gets modifiedCount 0 — not
 * a negative stock value.
 *
 * @returns true if the stock was taken.
 */
export async function decrementVariant({ productId, sku, quantity }, session = null) {
  const result = await Product.updateOne(
    {
      _id: productId,
      variants: { $elemMatch: { sku, isActive: true, stock: { $gte: quantity } } },
    },
    { $inc: { 'variants.$.stock': -quantity } },
    { session },
  );
  return result.modifiedCount === 1;
}

/** Returns stock to a variant. Used on cancellation and on compensation. */
export async function incrementVariant({ productId, sku, quantity }, session = null) {
  await Product.updateOne(
    { _id: productId, 'variants.sku': sku },
    { $inc: { 'variants.$.stock': quantity } },
    { session },
  );
}

/**
 * Reserves every line, or none of them.
 *
 * Without a transaction this is a saga: each line is taken individually,
 * and on the first failure every line already taken is given back. The
 * compensation is deterministic because each step is a single atomic
 * operation on one document.
 *
 * @returns { ok: true } | { ok: false, failedSku }
 */
export async function reserveStock(items, session = null) {
  const taken = [];

  for (const item of items) {
    const ok = await decrementVariant(item, session);
    if (!ok) {
      // Roll back what this call already took.
      for (const done of taken) await incrementVariant(done, session);
      for (const done of taken) await refreshStockFlags(done.productId, session);
      return { ok: false, failedSku: item.sku };
    }
    taken.push(item);
  }

  // Derived flags are refreshed after the whole set succeeds.
  for (const item of taken) await refreshStockFlags(item.productId, session);
  return { ok: true };
}

/** Gives back every line of a cancelled order. */
export async function releaseStock(items, session = null) {
  for (const item of items) await incrementVariant(item, session);
  for (const item of items) await refreshStockFlags(item.productId, session);
}
