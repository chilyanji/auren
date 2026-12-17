import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Minimal claims. Anything that can change — name, email — is read from the DB. */
export const signToken = (user) =>
  jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: env.jwtExpiresIn },   // pinned; see middleware/auth.js
  );

export const cookieOptions = () => ({
  httpOnly: true,            // JavaScript cannot read it — this is the XSS defence
  secure: env.isProd,        // HTTPS only in production
  /* Phase 12c: from COOKIE_SAMESITE, default 'lax' everywhere (it was
     'none' in production). 'lax' stops other sites' forms and scripts
     from sending this cookie. www.example.in and api.example.in count as
     the same site, so 'lax' still works when the API is on a subdomain.
     See config/env.js. */
  sameSite: env.cookieSameSite,
  maxAge: SEVEN_DAYS_MS,
  path: '/',
});

export const sendAuthCookie = (res, token) => res.cookie('token', token, cookieOptions());

export const clearAuthCookie = (res) =>
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined });