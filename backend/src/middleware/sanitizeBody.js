import ApiError from '../utils/ApiError.js';

/* ------------------------------------------------------------------
   Request-body key filter (Phase 12c) — defence in depth.

   Validators already check every field the controllers read, but a
   single route that forgets one would let a body such as
     { "email": { "$ne": null } }
   turn into a MongoDB operator ("NoSQL injection"), and keys like
   "__proto__" can poison objects that get merged later.

   No legitimate request to this API uses either, so they are rejected
   outright (400) rather than silently stripped — a stripped payload can
   still do something its sender did not intend.
   ------------------------------------------------------------------ */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 20;

/** Returns the first offending key path, or null. */
export function findUnsafeKey(value, path = '', depth = 0) {
  if (depth > MAX_DEPTH) return path || '(root)';     // absurd nesting is itself suspicious
  if (value === null || typeof value !== 'object') return null;

  for (const key of Object.keys(value)) {
    const here = path ? `${path}.${key}` : key;
    if (key.startsWith('$') || FORBIDDEN_KEYS.has(key)) return here;
    const nested = findUnsafeKey(value[key], here, depth + 1);
    if (nested) return nested;
  }
  return null;
}

export function rejectUnsafeKeys(req, res, next) {
  const bad = findUnsafeKey(req.body);
  if (bad) return next(ApiError.badRequest(`Unsupported field name: "${bad}"`));
  next();
}
