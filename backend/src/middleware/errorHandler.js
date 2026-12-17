import ApiError from '../utils/ApiError.js';
import { env } from '../config/env.js';

/** Reached only when no route matched. Hands a 404 to the handler below. */
export function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler.
 *
 * The four-argument signature is NOT optional. Express identifies an error
 * handler by function arity, so removing the unused `next` — which some
 * linters will suggest — silently turns this into ordinary middleware that
 * never runs. Keep all four parameters.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let error = err;

  if (!(error instanceof ApiError)) {
    // --- Mongoose: malformed ObjectId in a route param
    if (error.name === 'CastError') {
      error = ApiError.badRequest(`Invalid value for "${error.path}"`);

    // --- Mongoose: schema validation
    } else if (error.name === 'ValidationError') {
      const details = Object.values(error.errors).map((e) => ({
        field: e.path,
        message: e.message,
      }));
      error = ApiError.unprocessable('Validation failed', details);

    // --- MongoDB: unique index violation
    } else if (error.code === 11000) {
      const field = Object.keys(error.keyPattern ?? {})[0] ?? 'value';
      error = ApiError.conflict(`That ${field} is already registered`);

    // --- JWT
    } else if (error.name === 'JsonWebTokenError') {
      error = ApiError.unauthorized('Invalid token');
    } else if (error.name === 'TokenExpiredError') {
      error = ApiError.unauthorized('Session expired. Please sign in again.');

    // --- express.json() on a malformed body
    } else if (error.type === 'entity.parse.failed') {
      error = ApiError.badRequest('Malformed JSON in request body');

    // --- Anything else is a bug. Never leak its message in production.
    } else {
      const status = Number(error.statusCode) || 500;
      error = new ApiError(
        status,
        status >= 500 && env.isProd ? 'Something went wrong' : error.message,
      );
      error.isOperational = false;
    }
  }

  if (error.statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`);
    console.error(err.stack ?? err);
  }

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.details ? { details: error.details } : {}),
    ...(env.isProd ? {} : { stack: err.stack }),
  });
}