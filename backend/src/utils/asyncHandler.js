/**
 * Forwards a rejected promise to Express's error pipeline.
 *
 * Without this on Express 4, `throw` inside an async handler produces an
 * unhandled rejection and the request hangs until the client times out —
 * no response, no log, no stack. Express 5 does this itself; the wrapper
 * stays because it costs nothing and makes the intent explicit.
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);