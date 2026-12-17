import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { commerce, policy, range } from '../../config/policies.js';
import { formatPrice } from '../../utils/format.js';

const sections = [
  {
    id: 'where',
    title: 'Where we deliver',
    body: (
      <>
        <p>
          We deliver across India. When you choose a delivery address at checkout,
          we check its PIN code and show the payment options available for it.
          We do not ship outside India at the moment.
        </p>
      </>
    ),
  },
  {
    id: 'times',
    title: 'Dispatch and delivery times',
    body: (
      <>
        <div className="cp-table-wrap">
          <table>
            <caption>Times are in working days (Monday to Saturday, excluding public holidays).</caption>
            <thead>
              <tr><th scope="col">Stage</th><th scope="col">Time</th></tr>
            </thead>
            <tbody>
              <tr><td>Packed and handed to the courier</td><td>{range(policy.dispatchDays)} days after your order is confirmed</td></tr>
              <tr><td>Delivery to metro cities</td><td>{range(commerce.deliveryDays.metro)} days after dispatch</td></tr>
              <tr><td>Delivery to the rest of India</td><td>{range(commerce.deliveryDays.nonMetro)} days after dispatch</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Remote PIN codes can take longer. Checkout shows an estimate for your address
          before you pay.
        </p>
      </>
    ),
  },
  {
    id: 'surface',
    title: 'Why fragrance travels by road',
    body: (
      <>
        <p>
          Most perfume is alcohol-based, which makes it a flammable liquid under
          dangerous-goods rules (UN 1266, Class 3). Airlines restrict it, so couriers
          carry it by surface transport. That is why we cannot offer express or
          next-day delivery on fragrance, and why every parcel is packed for a
          longer journey.
        </p>
      </>
    ),
  },
  {
    id: 'fees',
    title: 'Shipping charges',
    body: (
      <>
        <ul>
          <li>
            <strong>Free</strong> on orders of {formatPrice(commerce.freeShippingAbove)} or more.
          </li>
          <li>
            A flat <strong>{formatPrice(commerce.shippingFee)}</strong> on smaller orders.
          </li>
        </ul>
        <p>
          The free-shipping threshold is measured on what you pay for products after
          any coupon. If a coupon brings your order below{' '}
          {formatPrice(commerce.freeShippingAbove)}, the shipping charge applies. All
          prices include GST.
        </p>
      </>
    ),
  },
  {
    id: 'cod',
    title: 'Cash on delivery',
    body: (
      <>
        <p>
          Cash on delivery is available on orders up to{' '}
          {formatPrice(commerce.codMaxOrderValue)} (after discounts), for a fee of{' '}
          {formatPrice(commerce.codFee)}. Larger orders must be paid online.
        </p>
        <p>
          Some PIN codes do not support cash on delivery; checkout only offers it where
          the courier does. Please keep the exact amount ready, as the delivery agent may
          not carry change.
        </p>
      </>
    ),
  },
  {
    id: 'tracking',
    title: 'Tracking your order',
    body: (
      <p>
        Sign in and open <Link to="/account/orders">My orders</Link>. Once your parcel
        has shipped, the order page shows the courier and the tracking number.
      </p>
    ),
  },
  {
    id: 'damaged',
    title: 'If a parcel arrives damaged',
    body: (
      <>
        <p>
          If the outer box is crushed, wet, or smells strongly of perfume, you may refuse
          the delivery. If you accept it, please record a video while you open it.
        </p>
        <Note>
          Tell us within <strong>{policy.damageReportHours} hours</strong> of delivery,
          with photos or the video and your order number. We will replace the item or
          refund it in full, including shipping. See{' '}
          <Link to="/returns#damaged">damaged, leaking or wrong items</Link>.
        </Note>
      </>
    ),
  },
  {
    id: 'missed',
    title: 'Missed deliveries',
    body: (
      <p>
        The courier makes up to {policy.deliveryAttempts} delivery attempts. After that,
        the parcel comes back to us and we will contact you to arrange a re-delivery or a
        refund. Cash-on-delivery orders that are not accepted are cancelled.
      </p>
    ),
  },
];

export default function Shipping() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Shipping & delivery"
      intro="What delivery costs, how long it takes, and why fragrance cannot fly."
      description={`Free shipping over ${formatPrice(commerce.freeShippingAbove)}. Surface delivery across India in ${range(commerce.deliveryDays.metro)} working days to metros, ${range(commerce.deliveryDays.nonMetro)} elsewhere. Cash on delivery available.`}
      sections={sections}
    />
  );
}
