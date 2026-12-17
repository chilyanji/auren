import { CreditCard, Banknote, Truck, AlertTriangle } from 'lucide-react';
import { formatPrice } from '../../utils/format.js';
import './Checkout.css';

export default function PaymentMethod({ value, onChange, serviceability, loading }) {
  const codAvailable = serviceability?.codAvailable ?? false;
  const onlineAvailable = serviceability?.onlinePaymentAvailable ?? false;

  return (
    <div className="pm-root">
      {loading && <p className="u-muted">Checking delivery to this pincode…</p>}

      {serviceability && !serviceability.serviceable && (
        <div className="ck-alert" role="alert">
          <AlertTriangle size={15} strokeWidth={1.6} /> {serviceability.reason}
        </div>
      )}

      {serviceability?.serviceable && (
        <p className="pm-eta">
          <Truck size={15} strokeWidth={1.5} />
          Delivery in {serviceability.estimatedDays[0]}&ndash;{serviceability.estimatedDays[1]} working
          days by {serviceability.mode === 'surface' ? 'surface transport' : 'air'}
          {serviceability.mode === 'surface' && (
            <span className="pm-note"> — fragrance ships by road</span>
          )}
        </p>
      )}

      <ul className="pm-list" role="radiogroup" aria-label="Payment method">
        <li>
          <label className={`pm-card${value === 'razorpay' ? ' is-selected' : ''}${onlineAvailable ? '' : ' is-disabled'}`}>
            <input
              type="radio" name="payment" value="razorpay"
              checked={value === 'razorpay'}
              disabled={!onlineAvailable}
              onChange={() => onChange('razorpay')}
            />
            <span className="as-dot" aria-hidden="true" />
            <CreditCard size={18} strokeWidth={1.4} />
            <div>
              <p className="pm-title">Pay online</p>
              <p className="pm-sub">
                {onlineAvailable
                  ? 'Card, UPI, netbanking or wallet via Razorpay'
                  : 'Online payment is not configured on this server yet'}
              </p>
            </div>
          </label>
        </li>

        <li>
          <label className={`pm-card${value === 'cod' ? ' is-selected' : ''}${codAvailable ? '' : ' is-disabled'}`}>
            <input
              type="radio" name="payment" value="cod"
              checked={value === 'cod'}
              disabled={!codAvailable}
              onChange={() => onChange('cod')}
            />
            <span className="as-dot" aria-hidden="true" />
            <Banknote size={18} strokeWidth={1.4} />
            <div>
              <p className="pm-title">
                Cash on delivery
                {codAvailable && serviceability?.codFee > 0 && (
                  <span className="pm-fee">+{formatPrice(serviceability.codFee)}</span>
                )}
              </p>
              <p className="pm-sub">
                {codAvailable
                  ? 'Pay the courier when the parcel arrives'
                  : serviceability?.codReason ?? 'Not available for this order'}
              </p>
            </div>
          </label>
        </li>
      </ul>
    </div>
  );
}
