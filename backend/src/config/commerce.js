/* Money is in whole rupees throughout. No floats, no paise —
   Indian pricing is integral, and float arithmetic on currency
   accumulates error you will find during reconciliation, not before. */

export const MAX_QTY_PER_LINE = 5;
export const MAX_LINES_PER_CART = 20;

export const SHIPPING = {
  freeAboveSubtotal: 1499,
  standardFee: 99,
};

export const CART_ISSUE = {
  UNAVAILABLE: 'unavailable',
  OUT_OF_STOCK: 'out_of_stock',
  QUANTITY_REDUCED: 'quantity_reduced',
  PRICE_CHANGED: 'price_changed',
};

/* ------------------------------------------------------------------
   Orders
   ------------------------------------------------------------------ */

export const PAYMENT_METHODS = ['razorpay', 'cod'];
export const PAYMENT_STATUS = ['pending', 'paid', 'failed', 'refunded'];

export const ORDER_STATUS = [
  'pending',     // created, payment not yet settled
  'confirmed',   // paid, or COD accepted
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

/* Forward transitions only. An admin moving an order backwards is a
   data-correction problem, not a workflow, and is handled separately. */
export const ORDER_TRANSITIONS = {
  pending:   ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed:    ['shipped', 'cancelled'],
  shipped:   ['delivered'],
  delivered: ['returned'],
  cancelled: [],
  returned:  [],
};

/** A customer may cancel only while the parcel has not left. */
export const CUSTOMER_CANCELLABLE = ['pending', 'confirmed', 'packed'];

/** Statuses after which stock must NOT be returned automatically. */
export const STOCK_HELD_STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'delivered'];

export const COD = {
  enabled: true,
  fee: 49,
  maxOrderValue: 15000,   // high-value orders must be prepaid
  minOrderValue: 0,
};

export const COUPON_TYPES = ['percentage', 'fixed'];

/* ------------------------------------------------------------------
   Delivery serviceability.

   ILLUSTRATIVE VALUES. Replace with your courier's real pincode feed
   before launch — COD availability in particular is the carrier's
   decision, not ours.
   ------------------------------------------------------------------ */
export const SERVICEABILITY = {
  metroDays: [3, 5],        // surface transport, metro pincodes
  nonMetroDays: [5, 7],
  blockedPrefixes: [],      // we do not deliver here at all
  codBlockedPrefixes: [],   // delivery yes, cash on delivery no
};
