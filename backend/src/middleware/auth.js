import jwt from 'jsonwebtoken';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { env } from '../config/env.js';
import User from '../models/User.js';

/* Phase 12c: accept only the algorithm we sign with. Pinning it closes the
   whole class of "algorithm confusion" attacks, whatever library defaults
   are in force. */
const JWT_VERIFY = { algorithms: ['HS256'] };

/** Cookie first, Authorization header as a fallback for API clients. */
function extractToken(req) {
  if (req.cookies?.token) return req.cookies.token;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Please sign in to continue');

  // jwt.verify throws JsonWebTokenError / TokenExpiredError,
  // both already mapped to 401 by the Phase 5 error handler.
  const payload = jwt.verify(token, env.jwtSecret, JWT_VERIFY);

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('This account no longer exists');
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');
  if (user.changedPasswordAfter(payload.iat)) {
    throw ApiError.unauthorized('Password was changed. Please sign in again.');
  }

  req.user = user;
  next();
});

/**
 * Role comes from the DATABASE, never from the token payload.
 * A demoted admin's unexpired token still claims role:'admin' — trusting
 * it would leave a window where a revoked admin keeps full access.
 */
export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return next(ApiError.forbidden('Administrator access required'));
  next();
};

/** Attaches req.user when a valid token is present, but never rejects.
    Used in Phase 9 so a guest cart and a signed-in cart share one route. */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.jwtSecret, JWT_VERIFY);
    const user = await User.findById(payload.sub);
    if (user?.isActive && !user.changedPasswordAfter(payload.iat)) req.user = user;
  } catch {
    // A bad token is treated as "no token" here, not as an error.
  }
  next();
});