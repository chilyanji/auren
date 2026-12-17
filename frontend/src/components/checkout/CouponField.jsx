import { useState } from 'react';
import { Tag, X as CloseIcon } from 'lucide-react';
import { formatPrice } from '../../utils/format.js';
import { useCart } from '../../context/CartContext.jsx';
import './Checkout.css';

/** Used on both the cart page and the checkout summary. */
export default function CouponField() {
  const { couponCode, couponDiscount, applyCoupon, removeCoupon, busy } = useCart();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await applyCoupon(code.trim());
    if (result.ok) { setCode(''); setOpen(false); }
    else setError(result.message);
  };

  if (couponCode) {
    return (
      <div className="cf-applied">
        <Tag size={15} strokeWidth={1.6} />
        <div>
          <p className="cf-code">{couponCode}</p>
          <p className="cf-saved">You saved {formatPrice(couponDiscount)}</p>
        </div>
        <button type="button" onClick={removeCoupon} disabled={busy} aria-label="Remove coupon">
          <CloseIcon size={15} strokeWidth={1.8} />
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" className="cf-toggle" onClick={() => setOpen(true)}>
        <Tag size={14} strokeWidth={1.6} /> Have a coupon code?
      </button>
    );
  }

  return (
    <form className="cf-form" onSubmit={submit}>
      <label htmlFor="coupon" className="sr-only">Coupon code</label>
      <input
        id="coupon"
        className="cf-input"
        value={code}
        onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }}
        placeholder="Enter code"
        autoComplete="off"
        autoFocus
      />
      <button type="submit" className="btn btn--outline cf-apply" disabled={busy || !code.trim()}>
        Apply
      </button>
      {error && <p className="cf-error" role="alert">{error}</p>}
    </form>
  );
}
