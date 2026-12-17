import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Package, Truck, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';

import OrderStatusBadge from '../../components/checkout/OrderStatusBadge.jsx';
import Breadcrumbs from '../../components/common/Breadcrumbs.jsx';
import Spinner from '../../components/common/Spinner.jsx';

import { orderService, paymentService } from '../../services/order.service.js';
import { loadRazorpay, PAYMENT_LABEL } from '../../utils/razorpay.js';
import { formatPrice } from '../../utils/format.js';
import { familyPlaceholder } from '../../utils/placeholder.js';
import { useSeo } from '../../hooks/useSeo.js';
import '../../components/checkout/Checkout.css';

export default function OrderDetail() {
  const { orderNumber } = useParams();
  useSeo({ title: `Order ${orderNumber}`, noindex: true });
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const justPlaced = params.get('placed') === '1';

  const [order, setOrder] = useState(null);
  const [canCancel, setCanCancel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await orderService.get(orderNumber);
    setOrder(data.order);
    setCanCancel(data.canCancel);
  }, [orderNumber]);

  useEffect(() => {
    let cancelled = false;
    load()
      .catch(() => { if (!cancelled) setOrder(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  const retryPayment = async () => {
    setBusy(true);
    try {
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error('Could not load the payment window');

      const session = await paymentService.start(order.orderNumber);
      const rzp = new window.Razorpay({
        key: session.keyId,
        amount: session.amount,
        currency: session.currency,
        order_id: session.razorpayOrderId,
        name: 'Sillage',
        description: `Order ${order.orderNumber}`,
        prefill: session.prefill,
        theme: { color: '#9a6b3f' },
        handler: async (response) => {
          try {
            await paymentService.verify({
              orderNumber: order.orderNumber,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await load();
            toast.success('Payment received');
          } catch (err) {
            toast.error(err.message ?? 'We could not confirm the payment');
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message ?? 'Could not start payment');
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const data = await orderService.cancel(order.orderNumber, 'Cancelled by customer');
      setOrder(data.order);
      setCanCancel(false);
      toast.success('Order cancelled');
    } catch (err) {
      toast.error(err.message ?? 'Could not cancel the order');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner full label="Loading order" />;

  if (!order) {
    return (
      <div className="container section ct-empty">
        <h1>Order not found</h1>
        <p className="u-muted">Check the order number, or open it from your orders list.</p>
        <Link to="/account/orders" className="btn btn--primary">My orders</Link>
      </div>
    );
  }

  const awaitingPayment = order.payment.method === 'razorpay'
    && order.payment.status !== 'paid'
    && order.status === 'pending';

  return (
    <div className="container section">
      <Breadcrumbs trail={[
        { label: 'Home', to: '/' },
        { label: 'My orders', to: '/account/orders' },
        { label: order.orderNumber },
      ]} />

      {justPlaced && (
        <div className="od-success" role="status">
          <CheckCircle2 size={22} strokeWidth={1.5} />
          <div>
            <h2>Thank you — your order is placed</h2>
            <p>
              {order.payment.method === 'cod'
                ? 'Pay the courier when it arrives. You can follow this order here any time.'
                : 'Payment received. You can follow this order here any time.'}
            </p>
          </div>
        </div>
      )}

      <header className="od-head">
        <div>
          <p className="u-eyebrow">{order.orderNumber}</p>
          <h1>Order details</h1>
          <p className="u-muted od-date">
            Placed {new Date(order.placedAt).toLocaleDateString('en-IN', {
              day: 'numeric', month: 'long', year: 'numeric',
            })}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      {awaitingPayment && (
        <div className="od-pay" role="status">
          <CreditCard size={18} strokeWidth={1.5} />
          <div>
            <p className="od-pay-title">This order is awaiting payment</p>
            <p className="od-pay-sub">
              Items are held for you. Unpaid orders are released after a short while.
            </p>
          </div>
          <button type="button" className="btn btn--primary" onClick={retryPayment} disabled={busy}>
            {busy ? 'Opening…' : 'Pay now'}
          </button>
        </div>
      )}

      <div className="od-body">
        <div>
          <section className="od-section">
            <h2 className="od-section-title">Items</h2>
            <ul className="od-items">
              {order.items.map((i) => (
                <li key={i.sku} className="od-item">
                  <img src={i.imageUrl || familyPlaceholder('woody')} alt="" loading="lazy" />
                  <div className="od-item-info">
                    <p className="od-item-brand">{i.brand}</p>
                    <p className="od-item-name">
                      <Link to={`/product/${i.slug}`}>{i.name}</Link>
                    </p>
                    <p className="od-item-meta">{i.volumeMl} ml · ×{i.quantity} · {i.sku}</p>
                  </div>
                  <span className="od-item-amount">{formatPrice(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="od-section">
            <h2 className="od-section-title">Progress</h2>
            <ol className="od-timeline">
              {order.statusHistory.map((h, i) => (
                <li key={`${h.status}-${i}`}>
                  <span className="od-tl-dot" aria-hidden="true" />
                  <div>
                    <p className="od-tl-status">{h.status}</p>
                    <p className="od-tl-at">
                      {new Date(h.at).toLocaleString('en-IN')}
                      {h.note && <span className="od-tl-note"> — {h.note}</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="od-aside">
          <section className="od-card">
            <h3><Package size={15} strokeWidth={1.5} /> Delivery address</h3>
            <p className="od-addr">
              <strong>{order.shippingAddress.fullName}</strong><br />
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? <>, {order.shippingAddress.line2}</> : null}<br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}<br />
              {order.shippingAddress.phone}
            </p>
          </section>

          <section className="od-card">
            <h3><Truck size={15} strokeWidth={1.5} /> Shipment</h3>
            <p className="od-addr">
              Mode: {order.shipment.mode === 'surface' ? 'Surface transport' : 'Air'}<br />
              {order.shipment.trackingNumber
                ? <>Tracking: {order.shipment.carrier} {order.shipment.trackingNumber}</>
                : 'Tracking appears here once dispatched'}
            </p>
          </section>

          <section className="od-card">
            <h3>Payment</h3>
            <dl className="od-totals">
              <div><dt>Subtotal</dt><dd>{formatPrice(order.amounts.subtotal)}</dd></div>
              {order.amounts.productDiscount > 0 && (
                <div className="is-save"><dt>Product discount</dt><dd>&minus;{formatPrice(order.amounts.productDiscount)}</dd></div>
              )}
              {order.amounts.couponDiscount > 0 && (
                <div className="is-save">
                  <dt>Coupon {order.coupon?.code}</dt>
                  <dd>&minus;{formatPrice(order.amounts.couponDiscount)}</dd>
                </div>
              )}
              <div><dt>Shipping</dt><dd>{order.amounts.shipping === 0 ? 'Free' : formatPrice(order.amounts.shipping)}</dd></div>
              {order.amounts.codFee > 0 && (
                <div><dt>COD fee</dt><dd>{formatPrice(order.amounts.codFee)}</dd></div>
              )}
              <div className="is-total"><dt>Total</dt><dd>{formatPrice(order.amounts.total)}</dd></div>
            </dl>
            <p className="od-paymeta">
              {order.payment.method === 'cod' ? 'Cash on delivery' : 'Online'}
              {' · '}{PAYMENT_LABEL[order.payment.status] ?? order.payment.status}
            </p>
          </section>

          {canCancel && (
            <button type="button" className="od-cancel" onClick={cancel} disabled={busy}>
              Cancel this order
            </button>
          )}

          <button type="button" className="btn btn--ghost" onClick={() => navigate('/shop')}>
            Continue shopping
          </button>
        </aside>
      </div>
    </div>
  );
}
