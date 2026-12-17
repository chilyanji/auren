import { connectDB, disconnectDB } from '../config/db.js';
import Product from '../models/Product.js';
import { filenameFromUrl } from '../services/image.service.js';
import { getStorage } from '../services/uploadStorage.js';

/**
 * Deletes uploaded images that no product references.
 *
 * An admin who uploads three photos and then abandons the form leaves
 * them on disk forever. Run periodically:
 *
 *     npm run clean-uploads            # dry run, lists what it would delete
 *     npm run clean-uploads -- --apply # actually deletes
 *     npm run clean-uploads -- --apply --older-than 60   # minutes
 *
 * Phase 13: works on whichever storage UPLOAD_STORAGE selects (disk or
 * MongoDB). For the live shop's images, run it with the live MONGO_URI
 * and UPLOAD_STORAGE=mongo set in the terminal.
 */
const apply = process.argv.includes('--apply');
const olderIdx = process.argv.indexOf('--older-than');
const olderThanMinutes = olderIdx > -1 ? Number(process.argv[olderIdx + 1]) || 60 : 60;

(async () => {
  await connectDB();

  const referenced = new Set();
  const products = await Product.find({}, 'images.url').lean();
  for (const p of products) {
    for (const img of p.images ?? []) {
      const name = filenameFromUrl(img.url);
      if (name) referenced.add(name);
    }
  }

  const storage = getStorage();
  const files = await storage.list();
  console.log(`[clean] storage: ${storage.name}, ${files.length} file(s)`);

  const cutoff = Date.now() - olderThanMinutes * 60 * 1000;
  let bytes = 0;
  let count = 0;

  for (const file of files) {
    if (referenced.has(file.filename)) continue;

    /* The grace window matters: an admin may be mid-form with images
       uploaded but not yet saved. Deleting those would be worse than
       leaving a few stray files. */
    if (new Date(file.modifiedAt).getTime() > cutoff) continue;

    count += 1;
    bytes += file.bytes;
    console.log(`${apply ? 'deleting' : 'would delete'}  ${file.filename}  ${(file.bytes / 1024).toFixed(0)} KB`);
    if (apply) await storage.remove(file.filename);
  }

  console.log(
    `[clean] ${apply ? 'deleted' : 'found'} ${count} orphan(s), `
    + `${(bytes / 1024 / 1024).toFixed(2)} MB, referenced=${referenced.size}, `
    + `grace=${olderThanMinutes}min${apply ? '' : '  (dry run — pass --apply)'}`,
  );

  await disconnectDB();
  process.exit(0);
})().catch(async (err) => {
  console.error('[clean] failed:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
