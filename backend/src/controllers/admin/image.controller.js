import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import Product from '../../models/Product.js';
import { UPLOADS } from '../../config/uploads.js';
import { storeImage, deleteImage, filenameFromUrl } from '../../services/image.service.js';
import { getStorage } from '../../services/uploadStorage.js';

/** POST /api/admin/uploads/images — multipart, field "images". */
export const upload = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw ApiError.badRequest('Choose at least one image');

  const stored = [];
  try {
    for (const file of req.files) {
      stored.push(await storeImage(file));
    }
  } catch (err) {
    /* One bad file in a batch must not leave the good ones orphaned on
       disk with nothing referencing them. Compensate, then rethrow. */
    for (const s of stored) await deleteImage(s.filename).catch(() => {});
    throw err;
  }

  sendSuccess(res, {
    status: 201,
    message: `${stored.length} image${stored.length === 1 ? '' : 's'} uploaded`,
    data: { images: stored },
  });
});

/** DELETE /api/admin/uploads/images/:filename */
export const remove = asyncHandler(async (req, res) => {
  const { filename } = req.params;

  /* Refuse to orphan a product. Removing the image from the product
     first is the admin's job; this is the guard that makes the order
     of operations impossible to get wrong. */
  const inUse = await Product.exists({ 'images.url': `${UPLOADS.urlPrefix}/${filename}` });
  if (inUse) {
    throw ApiError.conflict('This image is still attached to a product. Remove it there first.');
  }

  const result = await deleteImage(filename);
  sendSuccess(res, { message: result.deleted ? 'Image deleted' : 'Image was already gone', data: null });
});

/**
 * GET /api/admin/uploads/orphans
 * Files on disk that no product references. Uploading then cancelling
 * leaves these behind; this is how you find them without guessing.
 */
export const orphans = asyncHandler(async (req, res) => {
  // Phase 13: listed through the configured storage (disk or MongoDB).
  const files = await getStorage().list();

  const referenced = new Set();
  const products = await Product.find({}, 'images.url').lean();
  for (const p of products) {
    for (const img of p.images ?? []) {
      const name = filenameFromUrl(img.url);
      if (name) referenced.add(name);
    }
  }

  const stray = files
    .filter((f) => !referenced.has(f.filename))
    .map((f) => ({ ...f, url: `${UPLOADS.urlPrefix}/${f.filename}` }));

  sendSuccess(res, {
    data: {
      orphans: stray.sort((a, b) => b.modifiedAt - a.modifiedAt),
      totalBytes: stray.reduce((s, f) => s + f.bytes, 0),
      referencedCount: referenced.size,
    },
  });
});
