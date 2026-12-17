import { Truck } from 'lucide-react';
import { formatPrice } from '../../utils/format.js';
import './FreeShippingBar.css';

export default function FreeShippingBar({ subtotal, threshold, remaining }) {
  if (!threshold || subtotal <= 0) return null;

  const qualified = remaining <= 0;
  const pct = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div className={`fsb-root${qualified ? ' is-done' : ''}`}>
      <p className="fsb-text">
        <Truck size={15} strokeWidth={1.5} />
        {qualified
          ? 'Free shipping unlocked'
          : <>Add <strong>{formatPrice(remaining)}</strong> more for free shipping</>}
      </p>
      <div
        className="fsb-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress toward free shipping"
      >
        <span className="fsb-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
