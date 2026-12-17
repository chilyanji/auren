import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, RotateCcw } from 'lucide-react';

import CartLine from '../components/cart/CartLine.jsx';
import CartIssues from '../components/cart/CartIssues.jsx';
import FreeShippingBar from '../components/cart/FreeShippingBar.jsx';
import CouponField from '../components/checkout/CouponField.jsx';
import Breadcrumbs from '../components/common/Breadcrumbs.jsx';
import Spinner from '../components/common/Spinner.jsx';

import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatPrice } from '../utils/format.js';
import { useSeo } from '../hooks/useSeo.js';
import './Cart.css';

export default function Cart() {
  useSeo({ title: 'Your cart', noindex: true });
  const {
    lines, issues, itemCount, subtotal, productDiscount, shipping, total,
    couponCode, couponDiscount,
    freeShippingThreshold, amountToFreeShipping,
    loading, busy, updateItem, removeItem, clearCart,
  } = useCart();

  const { isAuthenticated } = useAuth();

  if (loading) return <Spinner full label="Loading your cart" />;

  if (lines.length === 0) {
    return (
      <div className="container section ct-empty">
        <h1>Your cart is empty</h1>
        <p className="u-muted">Nothing saved yet. Discovery sets are the cheapest way to start.</p>
        <div className="ct-empty-cta">
          <Link to="/shop" className="btn btn--primary">Browse fragrance</Link>
          <Link to="/shop/samples" className="btn btn--outline">Discovery sets</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <Breadcrumbs trail={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />

      <header className="ct-head">
        <h1>Your cart</h1>
        <p className="u-muted">{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
      </header>

      <div className="ct-body">
        <div className="ct-lines">
          <CartIssues issues={issues} />

          {lines.map((line) => (
            <CartLine
              key={line.sku}
              line={line}
              onUpdate={updateItem}
              onRemove={removeItem}
              busy={busy}
            />
          ))}

          <div className="ct-actions">
            <Link to="/shop" className="btn btn--ghost">Continue shopping</Link>
            <button type="button" className="ct-clear" onClick={clearCart} disabled={busy}>
              Clear cart
            </button>
          </div>
        </div>

        {/* Sticky on desktop so the total stays visible down a long list. */}
        <aside className="ct-summary" aria-label="Order summary">
          <h2 className="ct-summary-title">Order summary</h2>

          <FreeShippingBar
            subtotal={subtotal}
            threshold={freeShippingThreshold}
            remaining={amountToFreeShipping}
          />

          <div className="ct-coupon"><CouponField /></div>

          <dl className="ct-totals">
            <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
            {productDiscount > 0 && (
              <div className="is-save"><dt>Product discount</dt><dd>&minus;{formatPrice(productDiscount)}</dd></div>
            )}
            {couponDiscount > 0 && (
              <div className="is-save"><dt>Coupon {couponCode}</dt><dd>&minus;{formatPrice(couponDiscount)}</dd></div>
            )}
            <div><dt>Shipping</dt><dd>{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd></div>
            <div className="is-total"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
          </dl>
          <p className="ct-tax">Inclusive of all taxes</p>

          <Link to="/checkout" className="btn btn--primary btn--block ct-checkout">
            Proceed to checkout
          </Link>

          {!isAuthenticated && (
            <p className="ct-signin">
              <Link to="/login">Sign in</Link> to save this cart to your account
            </p>
          )}

          <ul className="ct-assure">
            <li><ShieldCheck size={15} strokeWidth={1.4} /> Authentic, authorised distributors only</li>
            <li><Truck size={15} strokeWidth={1.4} /> Surface shipping, 3&ndash;7 working days</li>
            <li><RotateCcw size={15} strokeWidth={1.4} /> 7-day returns on sealed items</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
