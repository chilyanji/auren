import crypto from 'node:crypto';

import ApiError from '../utils/ApiError.js';
import { UPLOADS } from '../config/uploads.js';
import { detectImageType, readDimensions, ALLOWED_DESCRIPTION } from '../utils/imageSignature.js';
import { getStorage } from './uploadStorage.js';

/* A generated name, never the client's. An uploaded filename is
   attacker-controlled: "../../src/app.js", a 300-character name, a
   NUL byte, or a second extension like "evil.php.jpg" are all things
   a browser or a filesystem will happily hand you. */
const STORED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/**
 * Validates one buffer and writes it under a generated name.
 * Phase 13: written through the configured storage (disk or MongoDB);
 * see services/uploadStorage.js.
 * @returns { url, filename, mime, bytes, width, height }
 */
export async function storeImage(file) {
  const type = detectImageType(file.buffer);
  if (!type) {
    throw ApiError.badRequest(
      `"${file.originalname}" is not a valid image. Allowed formats: ${ALLOWED_DESCRIPTION}.`,
    );
  }

  const filename = `${crypto.randomUUID()}.${type.ext}`;
  await getStorage().save(filename, file.buffer, type.mime);

  const { width, height } = readDimensions(file.buffer, type.ext);

  return {
    url: `${UPLOADS.urlPrefix}/${filename}`,
    filename,
    mime: type.mime,
    bytes: file.buffer.length,
    width,
    height,
  };
}

/**
 * Deletes one stored image.
 *
 * Two guards against path traversal, deliberately belt-and-braces:
 * the name must match the generated-name pattern here, and the disk
 * driver also checks the resolved path stays inside the uploads folder.
 */
export async function deleteImage(filename) {
  if (!STORED_NAME.test(String(filename))) {
    throw ApiError.badRequest('Not a stored image filename');
  }

  const { deleted } = await getStorage().remove(filename);
  // Already gone is success from the caller's point of view.
  return deleted ? { deleted: true } : { deleted: false, reason: 'not found' };
}

/** Extracts the stored filename from a /uploads/... URL, or null. */
export function filenameFromUrl(url) {
  const name = String(url ?? '').split('/').pop();
  return STORED_NAME.test(name) ? name : null;
}
