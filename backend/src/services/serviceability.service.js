import { COD, SERVICEABILITY } from '../config/commerce.js';

/* ------------------------------------------------------------------
   ILLUSTRATIVE DATA. These prefixes are a placeholder so checkout has
   something to reason about. Before launch, replace this module with
   your courier's actual serviceability feed — carriers publish pincode
   files, and COD availability in particular is their call, not ours.
   ------------------------------------------------------------------ */

const METRO_PREFIXES = ['110', '122', '201', '400', '560', '600', '700', '500', '411', '380'];

const isSixDigit = (pin) => /^\d{6}$/.test(String(pin));

/**
 * @param pincode   six-digit Indian pincode
 * @param subtotal  payable goods value, for the COD cap
 * @param mode      'surface' | 'air' — surface for alcohol-based fragrance
 */
export function checkServiceability({ pincode, subtotal = 0, mode = 'surface' }) {
  const pin = String(pincode ?? '').trim();

  if (!isSixDigit(pin)) {
    return { serviceable: false, reason: 'Enter a valid 6-digit pincode' };
  }

  if (SERVICEABILITY.blockedPrefixes.some((p) => pin.startsWith(p))) {
    return { serviceable: false, pincode: pin, reason: 'We do not deliver to this pincode yet' };
  }

  const metro = METRO_PREFIXES.some((p) => pin.startsWith(p));

  /* Surface transport is slower, and that is the normal mode for
     alcohol-based fragrance — see the shipping-class note in the docs. */
  const base = metro ? SERVICEABILITY.metroDays : SERVICEABILITY.nonMetroDays;
  const estimatedDays = mode === 'surface' ? base : Math.max(1, base[0] - 1);

  let codAvailable = COD.enabled;
  let codReason = null;

  if (!COD.enabled) {
    codReason = 'Cash on delivery is currently unavailable';
  } else if (SERVICEABILITY.codBlockedPrefixes.some((p) => pin.startsWith(p))) {
    codAvailable = false;
    codReason = 'Cash on delivery is not available at this pincode';
  } else if (subtotal > COD.maxOrderValue) {
    codAvailable = false;
    codReason = `Cash on delivery is not available above ₹${COD.maxOrderValue}`;
  }

  return {
    serviceable: true,
    pincode: pin,
    mode,
    metro,
    estimatedDays: Array.isArray(estimatedDays) ? estimatedDays : [estimatedDays, estimatedDays],
    codAvailable,
    codReason,
    codFee: codAvailable ? COD.fee : 0,
  };
}
