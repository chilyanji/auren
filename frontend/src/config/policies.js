/* ------------------------------------------------------------------
   Store policies shown to customers — the content pages, the product
   page assurances and the footer all read from here, so a policy
   cannot say "7 days" in one place and "10 days" in another.

   SECTION A must match backend/src/config/commerce.js. The server is
   the authority for anything that affects a price; these copies exist
   only so static pages can quote them. test-phase12b.ps1 compares the
   two files and fails if they drift.
   ------------------------------------------------------------------ */

// A — mirrors of backend/src/config/commerce.js (SHIPPING, COD, SERVICEABILITY, MAX_QTY_PER_LINE)
export const commerce = {
  freeShippingAbove: 1499,
  shippingFee: 99,
  codFee: 49,
  codMaxOrderValue: 15000,
  maxQtyPerLine: 5,
  deliveryDays: { metro: [3, 5], nonMetro: [5, 7] },
};

// B — business decisions that live only in the policy text. REVIEW before launch.
export const policy = {
  /** Working days from order to hand-over to the courier. */
  dispatchDays: [1, 2],
  /** Days after delivery to request a return of an unopened, sealed item. */
  returnWindowDays: 7,
  /** Hours after delivery to report damage, leakage or a wrong item. */
  damageReportHours: 48,
  /** Working days for a refund to reach the customer after approval. */
  refundDays: [5, 7],
  /** Working days to inspect a returned parcel once it reaches us. */
  inspectionDays: 2,
  /** Deducted from change-of-mind refunds. 0 = free return pickup. */
  returnPickupFee: 99,
  /** Delivery attempts before a parcel is sent back to us. */
  deliveryAttempts: 3,
  /** Consumer Protection (E-Commerce) Rules, 2020 — fixed by law, not a choice. */
  grievanceAckHours: 48,
  grievanceResolveText: 'one month',
};

/** "3–5" style ranges for copy. */
export const range = ([a, b]) => (a === b ? `${a}` : `${a}–${b}`);
