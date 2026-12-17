import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X as CloseIcon, ShoppingBag } from 'lucide-react';

import CartLine from './CartLine.jsx';
import CartIssues from './CartIssues.jsx';
import FreeShippingBar from './FreeShippingBar.jsx';
import Spinner from '../common/Spinner.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useModalFocus } from '../../hooks/useModalFocus.js';
import { formatPrice } from '../../utils/format.js';
import './CartDrawer.css';

/** Mounted once in PublicLayout — never per page. */
export default function CartDrawer() {
  const {
    lines, issues, itemCount, subtotal, productDiscount, shipping, total,
    freeShippingThreshold, amountToFreeShipping,
    loading, busy, drawerOpen, closeCart, updateItem, removeItem,
  } = useCart();

  const panelRef = useRef(null);

  // Escape closes, but only while open.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeCart(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, closeCart]);

  // Freeze background scroll while open.
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  // Focus in on open, Tab stays inside while open, focus returns on close.
  useModalFocus(drawerOpen, panelRef);

  return (
    <>
      <div
        className={`cd-scrim${drawerOpen ? ' is-open' : ''}`}
        onClick={closeCart}
        aria-hidden="true"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        className={`cd-root${drawerOpen ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        /* inert, not aria-hidden: a closed drawer must also leave the tab
           order, or keyboard users tab through an invisible cart. */
        inert={!drawerOpen}
      >
        <header className="cd-head">
          <h2 className="cd-title">
            Your cart{itemCount > 0 && <span className="cd-count">{itemCount}</span>}
          </h2>
          <button type="button" className="cd-close" onClick={closeCart} aria-label="Close cart">
            <CloseIcon size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </header>

        <div className="cd-body">
          {loading && <Spinner label="Loading your cart" />}

          {!loading && lines.length === 0 && (
            <div className="cd-empty">
              <ShoppingBag size={28} strokeWidth={1.2} />
              <p>Your cart is empty</p>
              <Link to="/shop" className="btn btn--outline" onClick={closeCart}>
                Browse fragrance
              </Link>
            </div>
          )}

          {!loading && lines.length > 0 && (
            <>
              <CartIssues issues={issues} />
              <FreeShippingBar
                subtotal={subtotal}
                threshold={freeShippingThreshold}
                remaining={amountToFreeShipping}
              />
              {lines.map((line) => (
                <CartLine
                  key={line.sku}
                  line={line}
                  onUpdate={updateItem}
                  onRemove={removeItem}
                  busy={busy}
                  compact
                />
              ))}
            </>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="cd-foot">
            <dl className="cd-totals">
              <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
              {productDiscount > 0 && (
                <div className="is-save"><dt>You save</dt><dd>&minus;{formatPrice(productDiscount)}</dd></div>
              )}
              <div><dt>Shipping</dt><dd>{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd></div>
              <div className="is-total"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
            </dl>

            <Link to="/checkout" className="btn btn--primary btn--block" onClick={closeCart}>
              Checkout
            </Link>
            <Link to="/cart" className="cd-view" onClick={closeCart}>
              View full cart
            </Link>
          </footer>
        )}
      </aside>
    </>
  );
}
