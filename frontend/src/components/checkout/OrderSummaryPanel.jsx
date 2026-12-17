import CouponField from './CouponField.jsx';
import { formatPrice } from '../../utils/format.js';
import { familyPlaceholder } from '../../utils/placeholder.js';
import './Checkout.css';

export default function OrderSummaryPanel({ cart, codFee = 0, children }) {
  const {
    lines, subtotal, productDiscount, couponDiscount, shipping, total,
  } = cart;

  const payable = total + codFee;

  return (
    <aside className="os-root" aria-label="Order summary">
      <h2 className="os-title">Order summary</h2>

      <ul className="os-lines">
        {lines.map((l) => (
          <li key={l.sku} className="os-line">
            <img
              src={l.image?.url ?? familyPlaceholder(l.family)}
              alt=""
              className="os-img"
              loading="lazy"
            />
            <div className="os-info">
              <p className="os-name">{l.name}</p>
              <p className="os-meta">{l.brand} · {l.volumeMl} ml · ×{l.quantity}</p>
            </div>
            <span className="os-amount">{formatPrice(l.lineTotal)}</span>
          </li>
        ))}
      </ul>

      <div className="os-coupon"><CouponField /></div>

      <dl className="os-totals">
        <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
        {productDiscount > 0 && (
          <div className="is-save"><dt>Product discount</dt><dd>&minus;{formatPrice(productDiscount)}</dd></div>
        )}
        {couponDiscount > 0 && (
          <div className="is-save"><dt>Coupon</dt><dd>&minus;{formatPrice(couponDiscount)}</dd></div>
        )}
        <div><dt>Shipping</dt><dd>{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd></div>
        {codFee > 0 && (
          <div><dt>Cash on delivery fee</dt><dd>{formatPrice(codFee)}</dd></div>
        )}
        <div className="is-total"><dt>To pay</dt><dd>{formatPrice(payable)}</dd></div>
      </dl>
      <p className="os-tax">Inclusive of all taxes</p>

      {children}
    </aside>
  );
}
