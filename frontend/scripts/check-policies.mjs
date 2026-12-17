/**
 * Fails (exit 1) if the numbers customers read on the content pages
 * (frontend/src/config/policies.js) differ from the numbers the server
 * charges by (backend/src/config/commerce.js).
 *
 *   node scripts/check-policies.mjs          (run from frontend/)
 */
import { commerce as shown } from '../src/config/policies.js';
import {
  SHIPPING, COD, SERVICEABILITY, MAX_QTY_PER_LINE,
} from '../../backend/src/config/commerce.js';

const pairs = [
  ['free shipping above',  shown.freeShippingAbove,        SHIPPING.freeAboveSubtotal],
  ['shipping fee',         shown.shippingFee,              SHIPPING.standardFee],
  ['COD fee',              shown.codFee,                   COD.fee],
  ['COD maximum',          shown.codMaxOrderValue,         COD.maxOrderValue],
  ['max qty per item',     shown.maxQtyPerLine,            MAX_QTY_PER_LINE],
  ['metro delivery days',  shown.deliveryDays.metro,       SERVICEABILITY.metroDays],
  ['other delivery days',  shown.deliveryDays.nonMetro,    SERVICEABILITY.nonMetroDays],
];

let bad = 0;
for (const [label, a, b] of pairs) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (!same) bad += 1;
  console.log(`${same ? '  [OK]  ' : '  [DIFF]'} ${label.padEnd(20)} pages: ${JSON.stringify(a).padEnd(8)} server: ${JSON.stringify(b)}`);
}
if (bad) {
  console.log(`\n${bad} value(s) differ. Update frontend/src/config/policies.js to match backend/src/config/commerce.js.`);
  process.exit(1);
}
