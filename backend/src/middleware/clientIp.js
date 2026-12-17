import net from 'node:net';

/**
 * Phase 13: take the visitor's IP from a header the hosting edge sets.
 *
 * Every rate limiter keys on req.ip. Behind a platform proxy, Express
 * builds req.ip from X-Forwarded-For, and the right "trust proxy" value
 * depends on how that proxy treats the header:
 *
 *   - Nginx you configure yourself replaces it: TRUST_PROXY=1 is correct
 *     and this middleware is not needed.
 *   - Render keeps whatever the visitor sent and appends to it. No
 *     TRUST_PROXY value is right there: too low and every visitor shares
 *     the proxy's address (one bucket for the whole shop), too high and
 *     visitors choose their own address with a fake header.
 *
 * Render's edge is Cloudflare, which sets CF-Connecting-IP to the real
 * address on every request. CLIENT_IP_HEADER=cf-connecting-ip makes that
 * the value of req.ip.
 *
 * If the header is missing or is not a valid IP, req.ip keeps the value
 * Express computed, so a wrong setting degrades instead of breaking.
 */
export function clientIp({ header } = {}) {
  if (!header) return (req, res, next) => next();

  let reported = false;

  return function clientIpFromHeader(req, res, next) {
    const raw = req.get(header);
    // A single address is expected; take the first if a list arrives.
    const candidate = raw ? raw.split(',')[0].trim() : '';
    const valid = net.isIP(candidate) !== 0;

    if (valid) {
      /* req.ip is a getter on Express's request prototype. An own
         property on this request object takes precedence over it. */
      Object.defineProperty(req, 'ip', {
        value: candidate,
        configurable: true,
        enumerable: true,
        writable: false,
      });
    }

    // One line in the host's log tells you whether the setting works.
    if (!reported && req.path !== '/api/health') {
      reported = true;
      console.log(valid
        ? `[client-ip] using the ${header} header`
        : `[client-ip] ${header} header ${raw ? 'is not a valid IP' : 'is missing'}; `
          + 'falling back to TRUST_PROXY');
    }

    next();
  };
}
