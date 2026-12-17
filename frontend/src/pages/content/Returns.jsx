import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { site } from '../../config/site.js';
import { commerce, policy, range } from '../../config/policies.js';
import { formatPrice } from '../../utils/format.js';

const mailto = (subject) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

const sections = [
  {
    id: 'eligible',
    title: 'What you can return',
    body: (
      <>
        <p>
          You can return a full-size bottle within{' '}
          <strong>{policy.returnWindowDays} days of delivery</strong> if it is:
        </p>
        <ul>
          <li>unopened, with the factory seal or cellophane intact;</li>
          <li>unused, in its original box with all its parts; and</li>
          <li>not a sample, discovery vial or opened gift set.</li>
        </ul>
        <p>
          Fragrance is a personal-care product, so once a seal is broken we cannot
          resell it. If you are unsure about a scent, a{' '}
          <Link to="/shop/samples">discovery vial</Link> is the low-risk way to try it.
        </p>
      </>
    ),
  },
  {
    id: 'not-eligible',
    title: 'What we cannot accept',
    body: (
      <ul>
        <li>Opened or used bottles, or bottles with a broken seal.</li>
        <li>Samples, discovery vials and testers.</li>
        <li>Items returned without their original packaging.</li>
        <li>Requests made after the {policy.returnWindowDays}-day window.</li>
      </ul>
    ),
  },
  {
    id: 'damaged',
    title: 'Damaged, leaking or wrong items',
    body: (
      <>
        <p>
          These are always our responsibility, whatever the seal or the product type.
        </p>
        <Note>
          Report them within <strong>{policy.damageReportHours} hours</strong> of
          delivery, with photos (an unboxing video helps) and your order number. We will
          send a replacement or give you a full refund, including shipping and any
          cash-on-delivery fee. Return pickup is free.
        </Note>
      </>
    ),
  },
  {
    id: 'how',
    title: 'How to request a return',
    body: (
      <ol className="cp-steps">
        <li>
          Email <a href={mailto('Return request')}>{site.email}</a> with your order number,
          the item, and the reason. Photos are needed for damaged or wrong items.
        </li>
        <li>
          We reply within one working day and, if the return is accepted, arrange a pickup.
          Where reverse pickup is not available at your PIN code, we will share an address
          to send it to.
        </li>
        <li>
          Pack the item securely in its original box. Fragrance must travel by surface, so
          please do not send it by air.
        </li>
      </ol>
    ),
  },
  {
    id: 'refunds',
    title: 'Refunds',
    body: (
      <>
        <p>
          We inspect returned items within {policy.inspectionDays} working days of receiving
          them. Once a refund is approved:
        </p>
        <ul>
          <li>
            <strong>Online payments</strong> are refunded to the original payment method.
            Banks usually take {range(policy.refundDays)} working days to show it.
          </li>
          <li>
            <strong>Cash-on-delivery orders</strong> are refunded by bank transfer or UPI to
            an account you give us.
          </li>
        </ul>
        <p>
          For change-of-mind returns,{' '}
          {policy.returnPickupFee > 0
            ? <>a reverse-pickup charge of {formatPrice(policy.returnPickupFee)} is deducted, and the original shipping and cash-on-delivery fees are not refunded.</>
            : <>pickup is free, but the original shipping and cash-on-delivery fees are not refunded.</>}{' '}
          None of these are deducted when the item was damaged, leaking or wrong.
        </p>
      </>
    ),
  },
  {
    id: 'cancel',
    title: 'Cancelling an order',
    body: (
      <>
        <p>
          You can cancel an order yourself from{' '}
          <Link to="/account/orders">My orders</Link> until it ships. Prepaid orders are
          refunded in full to the original payment method; the stock and any coupon you
          used are released straight away.
        </p>
        <p>
          Once an order has shipped it can no longer be cancelled, but an unopened item can
          still be returned within {policy.returnWindowDays} days of delivery.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your statutory rights',
    body: (
      <p>
        This policy is in addition to your rights under the Consumer Protection Act, 2019
        and does not limit them. If you are not satisfied with how a return was handled,
        you can contact our <Link to="/contact#grievance">grievance officer</Link>.
      </p>
    ),
  },
];

export default function Returns() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Returns & refunds"
      intro={`Unopened, sealed bottles can be returned within ${policy.returnWindowDays} days of delivery. Damaged, leaking or wrong items are always on us.`}
      description={`Return unopened, factory-sealed fragrance within ${policy.returnWindowDays} days. Damaged or wrong items replaced or refunded in full. Free shipping over ${formatPrice(commerce.freeShippingAbove)}.`}
      sections={sections}
    />
  );
}
