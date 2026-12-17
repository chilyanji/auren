import ApiError from '../utils/ApiError.js';

/* ------------------------------------------------------------------
   CSRF defence (Phase 12c)

   The session lives in a cookie, and browsers attach cookies to requests
   that OTHER websites trigger. Without a check, a page on any site could
   submit a hidden form that places or cancels an order as the signed-in
   shopper, or changes order statuses as a signed-in admin.

   Browsers stamp every cross-site POST/PUT/PATCH/DELETE with an Origin
   header that page scripts cannot forge, so the rule is:

     safe method (GET/HEAD/OPTIONS) ........................ allow
     exempt path (Razorpay webhook — HMAC-verified) ......... allow
     Origin present ............ must be in the allow-list, else 403
     no Origin, Referer present  its origin must be allowed, else 403
     neither header, but the session cookie is attached ......... 403
     neither header, no cookie (curl, server-to-server) ...... allow

   The last line is safe because CSRF needs the victim's cookie; a
   request without it carries no one's authority.
   ------------------------------------------------------------------ */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * @param {object}   opts
 * @param {string[]} opts.allowedOrigins  e.g. ['https://www.sillage.in']
 * @param {string[]} [opts.exemptPaths]   path prefixes that skip the check
 * @param {string}   [opts.cookieName]    the session cookie
 */
export function requireTrustedOrigin({ allowedOrigins, exemptPaths = [], cookieName = 'token' }) {
  const allowed = new Set(allowedOrigins.map((o) => o.replace(/\/+$/, '')));

  return function originCheck(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();
    if (exemptPaths.some((p) => req.originalUrl.startsWith(p))) return next();

    const origin = req.get('origin');
    if (origin) {
      // "null" is sent by sandboxed frames and file:// pages — never trusted.
      return allowed.has(origin)
        ? next()
        : next(ApiError.forbidden('Request blocked: untrusted origin'));
    }

    const referer = req.get('referer');
    if (referer) {
      return allowed.has(originOf(referer))
        ? next()
        : next(ApiError.forbidden('Request blocked: untrusted origin'));
    }

    if (req.cookies?.[cookieName]) {
      return next(ApiError.forbidden('Request blocked: missing origin'));
    }
    return next();
  };
}
