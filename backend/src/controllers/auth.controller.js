import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import User from '../models/User.js';
import { signToken, sendAuthCookie, clearAuthCookie } from '../utils/token.js';

/* A valid bcrypt hash of a throwaway string. Compared against when the
   email does not exist, so a wrong email and a wrong password take the
   same time. Without this, response latency tells an attacker which
   addresses are registered. */
const DUMMY_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMye1VdLLQ0vQ4zBNmFbE5j1Rk0QJ8kDGZS';

/** POST /api/auth/register */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  // Explicit check for a clean 409; the unique index is the real guarantee.
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({ name, email, password, phone });

  sendAuthCookie(res, signToken(user));
  sendSuccess(res, { status: 201, message: 'Account created', data: { user } });
});

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);     // constant-ish time
    throw ApiError.unauthorized('Invalid email or password');
  }

  const ok = await user.comparePassword(password);
  // One message for both failures — never reveal which half was wrong.
  if (!ok) throw ApiError.unauthorized('Invalid email or password');

  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');

  // updateOne avoids re-running the save hooks for a timestamp.
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  sendAuthCookie(res, signToken(user));

  user.password = undefined;
  sendSuccess(res, { message: 'Signed in', data: { user } });
});

/** POST /api/auth/logout */
export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  sendSuccess(res, { message: 'Signed out', data: null });
});

/** GET /api/auth/me */
export const me = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: { user: req.user } });
});

/** PATCH /api/auth/me */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;

  // Whitelist. Never spread req.body onto a document — that is how
  // someone sets role:'admin' on their own account.
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;

  await req.user.save();
  sendSuccess(res, { message: 'Profile updated', data: { user: req.user } });
});

/** POST /api/auth/change-password */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.unauthorized('Current password is incorrect');
  }

  user.password = newPassword;        // pre('save') hashes and stamps passwordChangedAt
  await user.save();

  // Old tokens are now invalid; issue a fresh one so this session survives.
  sendAuthCookie(res, signToken(user));
  sendSuccess(res, { message: 'Password updated', data: null });
});