import { site } from '../../config/site.js';
import { commerce } from '../../config/policies.js';
import { formatPrice } from '../../utils/format.js';
import './AnnouncementBar.css';

/* Every line here is a promise shown on every page, so each one must be
   true of how orders are actually handled:
   - free shipping comes from the same value the server charges by
     (it applies to cash-on-delivery orders too, not just prepaid);
   - the free vial is a packing-desk practice the system cannot see, so it
     only appears when site.freeVialWithEveryOrder is switched on.
   On narrow screens only the FIRST message is shown. */
const messages = [
  `Free shipping on orders above ${formatPrice(commerce.freeShippingAbove)}`,
  site.freeVialWithEveryOrder && 'Complimentary 2 ml discovery vial with every order',
  'Authenticity guaranteed — sourced from authorised distributors',
].filter(Boolean);

export default function AnnouncementBar() {
  return (
    <div className="ab-root">
      <div className="ab-track">
        {messages.map((m) => (
          <span key={m} className="ab-item">{m}</span>
        ))}
      </div>
    </div>
  );
}
