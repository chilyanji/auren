import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import AddressSelect from '../components/checkout/AddressSelect.jsx';
import PaymentMethod from '../components/checkout/PaymentMethod.jsx';
import OrderSummaryPanel from '../components/checkout/OrderSummaryPanel.jsx';
import Breadcrumbs from '../components/common/Breadcrumbs.jsx';
import Spinner from '../components/common/Spinner.jsx';

import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { addressService, orderService, paymentService } from '../services/order.service.js';
import { loadRazorpay } from '../utils/razorpay.js';
import { useSeo } from '../hooks/useSeo.js';
import '../components/checkout/Checkout.css';

export default function Checkout() {
  useSeo({ title: 'Checkout', noindex: true });
  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [method, setMethod] = useState('cod');
  const [note, setNote] = useState('');

  const [serviceability, setServiceability] = useState(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const [loading, setLoading] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [placing, setPlacing] = useState(false);

  const selected = useMemo(
    () => addresses.find((a) => a._id === selectedId) ?? null,
    [addresses, selectedId],
  );

  /* Any alcohol-based line forces the whole parcel onto surface
     transport, which changes the delivery estimate. */
  const shippingMode = cart.lines.some((l) => l.shippingClass === 'flammable_liquid')
    ? 'surface' : 'air';

  /* ---------- load the address book ---------- */
  useEffect(() => {
    let cancelled = false;

    addressService.list()
      .then((data) => {
        if (cancelled) return;
        setAddresses(data.addresses);
        const def = data.addresses.find((a) => a.isDefault) ?? data.addresses[0];
        if (def) setSelectedId(def._id);
      })
      .catch(() => { if (!cancelled) setAddresses([]); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, []);

  /* ---------- an empty cart has nothing to check out ---------- */
  useEffect(() => {
    if (!cart.loading && cart.lines.length === 0 && !placing) {
      navigate('/cart', { replace: true });
    }
  }, [cart.loading, cart.lines.length, placing, navigate]);

  /* ---------- serviceability follows the chosen pincode ---------- */
  useEffect(() => {
    if (!selected?.pincode) { setServiceability(null); return undefined; }

    let cancelled = false;
    setCheckingPin(true);

    paymentService
      .serviceability(selected.pincode, Math.max(0, cart.subtotal - cart.couponDiscount), shippingMode)
      .then((data) => {
        if (cancelled) return;
        setServiceability(data);
        /* Pick a method the customer can actually use, rather than
           leaving a disabled radio selected. */
        if (!data.codAvailable && data.onlinePaymentAvailable) setMethod('razorpay');
        else if (data.codAvailable) setMethod((m) => (m === 'razorpay' && !data.onlinePaymentAvailable ? 'cod' : m));
      })
      .catch(() => { if (!cancelled) setServiceability(null); })
      .finally(() => { if (!cancelled) setCheckingPin(false); });

    return () => { cancelled = true; };
  }, [selected?.pincode, cart.subtotal, cart.couponDiscount, shippingMode]);

  /* ---------- address actions ---------- */
  const addAddress = useCallback(async (payload) => {
    setSavingAddress(true);
    try {
      const data = await addressService.add(payload);
      setAddresses(data.addresses);
      const added = data.addresses[data.addresses.length - 1];
      setSelectedId(added._id);
      toast.success('Address saved');
    } finally {
      setSavingAddress(false);
    }
  }, []);

  const removeAddress = useCallback(async (id) => {
    setSavingAddress(true);
    try {
      const data = await addressService.remove(id);
      setAddresses(data.addresses);
      if (id === selectedId) {
        const next = data.addresses.find((a) => a.isDefault) ?? data.addresses[0];
        setSelectedId(next?._id ?? null);
      }
    } catch (err) {
      toast.error(err.message ?? 'Could not remove address');
    } finally {
      setSavingAddress(false);
    }
  }, [selectedId]);

  /* ---------- online payment ---------- */
  const payOnline = useCallback(async (order) => {
    const loaded = await loadRazorpay();
    if (!loaded) {
      toast.error('Could not load the payment window. Check your connection or ad blocker.');
      navigate(`/order/${order.orderNumber}`);
      return;
    }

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
          await cart.refresh();
          navigate(`/order/${order.orderNumber}?placed=1`, { replace: true });
        } catch (err) {
          /* The webhook is the backstop: even if this verification call
             fails, the gateway will tell the server the payment landed. */
          toast.error(err.message ?? 'We could not confirm the payment');
          navigate(`/order/${order.orderNumber}`, { replace: true });
        }
      },

      modal: {
        ondismiss: async () => {
          await paymentService.failed(order.orderNumber, 'Payment window closed').catch(() => {});
          toast('Payment cancelled. Your order is saved and can be paid from your orders page.');
          setPlacing(false);
          navigate(`/order/${order.orderNumber}`, { replace: true });
        },
      },
    });

    rzp.on('payment.failed', (resp) => {
      paymentService
        .failed(order.orderNumber, resp?.error?.description ?? 'Payment failed')
        .catch(() => {});
    });

    rzp.open();
  }, [cart, navigate]);

  /* ---------- place ---------- */
  const placeOrder = async () => {
    if (!selectedId) { toast.error('Choose a delivery address'); return; }
    setPlacing(true);

    try {
      const data = await orderService.place({
        addressId: selectedId,
        paymentMethod: method,
        customerNote: note.trim(),
      });

      if (data.nextStep === 'payment') {
        await payOnline(data.order);
        return;                       // setPlacing stays true until the modal resolves
      }

      await cart.refresh();
      navigate(`/order/${data.order.orderNumber}?placed=1`, { replace: true });
    } catch (err) {
      /* 409 means the cart moved under us — stock or price changed.
         Send them back to review rather than retrying blind. */
      if (err.status === 409) {
        toast.error(err.message);
        await cart.refresh();
        navigate('/cart');
      } else {
        toast.error(err.message ?? 'Could not place the order');
      }
      setPlacing(false);
    }
  };

  if (loading || cart.loading) return <Spinner full label="Preparing checkout" />;
  if (cart.lines.length === 0) return null;   // the effect above is redirecting

  const codFee = method === 'cod' ? (serviceability?.codFee ?? 0) : 0;
  const canPlace = Boolean(selectedId)
    && serviceability?.serviceable
    && ((method === 'cod' && serviceability.codAvailable)
     || (method === 'razorpay' && serviceability.onlinePaymentAvailable));

  return (
    <div className="container section">
      <Breadcrumbs trail={[
        { label: 'Home', to: '/' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' },
      ]} />

      <header className="ck-head">
        <h1>Checkout</h1>
        <p className="u-muted">Signed in as {user?.email}</p>
      </header>

      <div className="ck-body">
        <div className="ck-main">
          <section className="ck-step">
            <h2 className="ck-step-title"><span>1</span> Delivery address</h2>
            <AddressSelect
              addresses={addresses}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onAdd={addAddress}
              onRemove={addresses.length > 1 ? removeAddress : null}
              busy={savingAddress}
            />
          </section>

          <section className="ck-step">
            <h2 className="ck-step-title"><span>2</span> Payment</h2>
            <PaymentMethod
              value={method}
              onChange={setMethod}
              serviceability={serviceability}
              loading={checkingPin}
            />
          </section>

          <section className="ck-step">
            <h2 className="ck-step-title"><span>3</span> Anything else?</h2>
            <label htmlFor="note" className="sr-only">Delivery note</label>
            <textarea
              id="note"
              className="ck-note"
              rows={3}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Delivery instructions, gift message… (optional)"
            />
            <p className="ck-count">{note.length}/300</p>
          </section>
        </div>

        <OrderSummaryPanel cart={cart} codFee={codFee}>
          <button
            type="button"
            className="btn btn--primary btn--block ck-place"
            onClick={placeOrder}
            disabled={!canPlace || placing || cart.busy}
          >
            {placing
              ? 'Placing…'
              : method === 'cod' ? 'Place order' : 'Pay now'}
          </button>

          {!canPlace && !checkingPin && (
            <p className="ck-blocked">
              {!selectedId
                ? 'Choose a delivery address to continue'
                : !serviceability?.serviceable
                  ? 'We cannot deliver to this pincode yet'
                  : 'Choose an available payment method'}
            </p>
          )}

          <Link to="/cart" className="ck-back">Back to cart</Link>
        </OrderSummaryPanel>
      </div>
    </div>
  );
}
