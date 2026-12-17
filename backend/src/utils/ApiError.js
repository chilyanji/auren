/**
 * An error we meant to produce — a client mistake or a known failure —
 * as opposed to a bug. The handler trusts statusCode and message on these
 * and hides everything else.
 */
export default class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details = null) { return new ApiError(400, message, details); }
  static unauthorized(message = 'Not authenticated')          { return new ApiError(401, message); }
  static forbidden(message = 'Not allowed')                   { return new ApiError(403, message); }
  static notFound(message = 'Not found')                      { return new ApiError(404, message); }
  static conflict(message = 'Conflict', details = null)       { return new ApiError(409, message, details); }
  static unprocessable(message, details = null)               { return new ApiError(422, message, details); }
  static tooMany(message = 'Too many requests')               { return new ApiError(429, message); }
  static internal(message = 'Something went wrong')           { return new ApiError(500, message); }
}