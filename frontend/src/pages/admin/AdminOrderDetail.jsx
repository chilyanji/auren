import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

import Spinner from '../../components/common/Spinner.jsx';
import { adminService } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_TONE, PAYMENT_TONE } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

export default function AdminOrderDetail() {
  const { orderNumber } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');

  const load = useCallback(async () => {
    const d = await adminService.orders.get(orderNumber);
    setData(d);
    setCarrier(d.order.shipment?.carrier ?? '');
    setTracking(d.order.shipment?.trackingNumber ?? '');
  }, [orderNumber]);

  useEffect(() => {
    let cancelled = false;
    load()
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  const run = async (fn, successMsg) => {
    setBusy(true);
    try {
      await fn();
      await load();
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err.message ?? 'That did not work');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner full label="Loading order" />;
  if (!data) return <div className="ad-alert">Order not found.</div>;

  const { order, customer, allowedTransitions, gateway } = data;

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1 className="dt-mono">{order.orderNumber}</h1>
          <p>
            Placed {new Date(order.placedAt).toLocaleString('en-IN')} ·{' '}
            <span className={`ad-pill is-${ORDER_TONE[order.status] ?? 'neutral'}`}>{order.status}</span>
          </p>
        </div>
        <div className="ad-head-actions">
          <Link to="/admin/orders" className="btn btn--ghost">Back</Link>
        </div>
      </div>

      <div className="ad-two-col">
        <div>
          <div className="ad-panel">
            <p className="ad-panel-title">Move this order forward</p>
            {allowedTransitions.length === 0 ? (
              <p className="ad-hint">This order is in a final state. No further transitions are allowed.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-3)' }}>
                {allowedTransitions.filter((t) => t !== 'cancelled').map((to) => (
                  <button
                    key={to} type="button" className="btn btn--primary" disabled={busy}
                    onClick={() => run(() => adminService.orders.status(order.orderNumber, { to }), `Marked ${to}`)}
                  >
                    Mark {to}
                  </button>
                ))}
                {allowedTransitions.includes('cancelled') && (
                  <button
                    type="button" className="btn btn--outline" disabled={busy}
                    onClick={() => {
                      const reason = window.prompt('Reason for cancelling?') ?? '';
                      if (reason === null) return;
                      run(() => adminService.orders.cancel(order.orderNumber, { reason }), 'Order cancelled');
                    }}
                  >
                    Cancel order
                  </button>
                )}
                {order.payment.status === 'paid' && (
                  <button
                    type="button" className="btn btn--outline" disabled={busy}
                    onClick={() => {
                      if (!window.confirm('Issue a full refund through the gateway?')) return;
                      run(() => adminService.orders.refund(order.orderNumber, {}), 'Refund initiated');
                    }}
                  >
                    Refund
                  </button>
                )}
              </div>
            )}
            {/* The server owns the state machine — these buttons are
                rendered FROM allowedTransitions, never hard-coded. */}
            <p className="ad-hint" style={{ marginTop: 'var(--sp-3)' }}>
              Cancelling returns stock and releases the coupon allowance.
              A paid online order is refunded through the gateway.
            </p>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Items</p>
            <div className="dt-wrap">
              <table className="dt-root">
                <thead>
                  <tr><th>Item</th><th>SKU</th><th className="is-center">Qty</th><th className="is-right">Price</th><th className="is-right">Line</th></tr>
                </thead>
                <tbody>
                  {order.items.map((i) => (
                    <tr key={i.sku}>
                      <td><Link className="dt-link" to={`/product/${i.slug}`}>{i.name}</Link><span className="dt-sub">{i.brand} · {i.volumeMl} ml</span></td>
                      <td className="dt-mono">{i.sku}</td>
                      <td className="is-center">{i.quantity}</td>
                      <td className="is-right">{formatPrice(i.price)}</td>
                      <td className="is-right">{formatPrice(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Tracking</p>
            <form
              className="ad-form"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => adminService.orders.shipment(order.orderNumber, {
                  carrier, trackingNumber: tracking,
                }), 'Tracking updated');
              }}
            >
              <div className="ad-grid-2">
                <div className="ad-field">
                  <label className="ad-label" htmlFor="o-carrier">Carrier</label>
                  <input id="o-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)}
                         placeholder="Delhivery, Bluedart…" />
                </div>
                <div className="ad-field">
                  <label className="ad-label" htmlFor="o-track">Tracking number</label>
                  <input id="o-track" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                </div>
              </div>
              <div className="ad-actions">
                <button type="submit" className="btn btn--primary" disabled={busy}>Save tracking</button>
                <span className="ad-spacer" />
                <span className="ad-hint">Shipment mode: {order.shipment.mode}</span>
              </div>
            </form>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">History</p>
            <ol style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              {order.statusHistory.map((h, i) => (
                <li key={`${h.status}-${i}`} style={{ fontSize: 'var(--fs-sm)' }}>
                  <strong style={{ textTransform: 'capitalize' }}>{h.status}</strong>
                  <span className="dt-sub">
                    {new Date(h.at).toLocaleString('en-IN')}{h.note ? ` — ${h.note}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div>
          <div className="ad-panel">
            <p className="ad-panel-title">Customer</p>
            <dl className="ad-kv">
              <dt>Name</dt><dd>{customer?.name ?? '—'}</dd>
              <dt>Email</dt><dd>{customer?.email ?? '—'}</dd>
              <dt>Phone</dt><dd>{customer?.phone || order.shippingAddress.phone}</dd>
            </dl>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Ship to</p>
            <p style={{ fontSize: 'var(--fs-sm)', lineHeight: 1.7 }}>
              <strong>{order.shippingAddress.fullName}</strong><br />
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? <>, {order.shippingAddress.line2}</> : null}<br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}<br />
              {order.shippingAddress.phone}
            </p>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Payment</p>
            <dl className="ad-kv">
              <dt>Method</dt><dd>{order.payment.method === 'cod' ? 'Cash on delivery' : 'Online'}</dd>
              <dt>Status</dt>
              <dd><span className={`ad-pill is-${PAYMENT_TONE[order.payment.status] ?? 'neutral'}`}>{order.payment.status}</span></dd>
              {gateway?.razorpayOrderId && (<><dt>Gateway order</dt><dd className="dt-mono">{gateway.razorpayOrderId}</dd></>)}
              {gateway?.razorpayPaymentId && (<><dt>Payment id</dt><dd className="dt-mono">{gateway.razorpayPaymentId}</dd></>)}
            </dl>

            <dl className="ad-kv" style={{ marginTop: 'var(--sp-4)' }}>
              <dt>Subtotal</dt><dd>{formatPrice(order.amounts.subtotal)}</dd>
              {order.amounts.couponDiscount > 0 && (<><dt>Coupon {order.coupon?.code}</dt><dd>−{formatPrice(order.amounts.couponDiscount)}</dd></>)}
              <dt>Shipping</dt><dd>{order.amounts.shipping === 0 ? 'Free' : formatPrice(order.amounts.shipping)}</dd>
              {order.amounts.codFee > 0 && (<><dt>COD fee</dt><dd>{formatPrice(order.amounts.codFee)}</dd></>)}
              <dt><strong>Total</strong></dt><dd><strong>{formatPrice(order.amounts.total)}</strong></dd>
            </dl>
          </div>

          {order.customerNote && (
            <div className="ad-panel">
              <p className="ad-panel-title">Customer note</p>
              <p style={{ fontSize: 'var(--fs-sm)' }}>{order.customerNote}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
