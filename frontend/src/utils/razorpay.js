const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

/**
 * Loads the Razorpay checkout script on demand.
 *
 * Deliberately not in index.html: it is a third-party script that most
 * visitors never need, and loading it on every page costs them a request
 * and parse time for nothing.
 *
 * Resolves false rather than rejecting — a blocked script (ad blocker,
 * offline, corporate proxy) is a normal condition the caller must handle,
 * not an exception.
 */
export function loadRazorpay() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);

    const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return undefined;
    }

    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
    return undefined;
  });
}

/** Human labels for the order status machine. */
export const ORDER_STATUS_LABEL = {
  pending:   'Awaiting payment',
  confirmed: 'Confirmed',
  packed:    'Packed',
  shipped:   'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned:  'Returned',
};

export const ORDER_STATUS_TONE = {
  pending:   'wait',
  confirmed: 'good',
  packed:    'good',
  shipped:   'good',
  delivered: 'good',
  cancelled: 'bad',
  returned:  'bad',
};

export const PAYMENT_LABEL = {
  pending:  'Payment pending',
  paid:     'Paid',
  failed:   'Payment failed',
  refunded: 'Refunded',
};
