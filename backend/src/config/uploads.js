import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ESM has no __dirname. On Windows this matters more than on Linux —
// hand-built paths with '/' mostly work until they suddenly don't.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS = {
  /** Absolute path on disk. Built with path.join, never string concat. */
  dir: path.join(__dirname, '..', '..', 'uploads'),

  /** Public URL prefix, matching express.static in app.js. */
  urlPrefix: '/uploads',

  maxFileBytes: 5 * 1024 * 1024,     // 5 MB
  maxFilesPerRequest: 6,
  maxImagesPerProduct: 8,
};
