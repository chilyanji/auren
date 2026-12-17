import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { site } from '../../config/site.js';
import { commerce } from '../../config/policies.js';
import { formatPrice } from '../../utils/format.js';

/* Have a lawyer review this page before launch. Nothing here can take
   away a consumer's rights under the Consumer Protection Act, 2019, and
   the text says so explicitly. */

const sections = [
  {
    id: 'about',
    title: 'About these terms',
    body: (
      <p>
        These terms apply when you use this website or buy from it. The shop is run by{' '}
        {site.legal.entityName} (&ldquo;we&rdquo;, &ldquo;us&rdquo;), trading as {site.name},{' '}
        {site.legal.registeredAddress}. By placing an order you agree to them, together with
        our <Link to="/shipping">shipping</Link>, <Link to="/returns">returns</Link> and{' '}
        <Link to="/privacy">privacy</Link> policies.
      </p>
    ),
  },
  {
    id: 'eligibility',
    title: 'Who can buy',
    body: (
      <p>
        You must be at least 18 and able to enter into a contract under the Indian Contract
        Act, 1872. We sell to consumers for personal use; we may decline orders that appear to
        be for resale, and we limit each item to {commerce.maxQtyPerLine} per order.
      </p>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    body: (
      <p>
        Keep your details accurate and your password private; you are responsible for orders
        placed from your account. We may suspend an account used for fraud, abuse or to
        interfere with the site, and will tell you why unless the law prevents it.
      </p>
    ),
  },
  {
    id: 'products',
    title: 'Products and descriptions',
    body: (
      <>
        <p>
          We describe each fragrance as accurately as we can. Photographs are illustrative, the
          colour of the liquid and the packaging can vary between batches, and descriptions of
          notes and performance are a guide: fragrance wears differently on different skin.
        </p>
        <p>
          Brand names and trademarks belong to their owners. We are an independent retailer and
          are not affiliated with or endorsed by the brands we sell unless a page says so. Every
          item is genuine; see our <Link to="/authenticity">authenticity guarantee</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'prices',
    title: 'Prices and payment',
    body: (
      <>
        <p>
          Prices are in Indian rupees and include GST. The MRP is shown alongside our price.
          Shipping and any cash-on-delivery fee are shown before you pay.
        </p>
        <p>
          Online payments are processed by Razorpay. Cash on delivery is available on orders up
          to {formatPrice(commerce.codMaxOrderValue)}, as explained on our{' '}
          <Link to="/shipping#cod">shipping page</Link>.
        </p>
        <p>
          If an item is listed at an obviously wrong price because of a technical or typing
          error, we may cancel the order before dispatch and refund any payment in full. We will
          tell you if this happens.
        </p>
      </>
    ),
  },
  {
    id: 'orders',
    title: 'Orders and cancellation',
    body: (
      <>
        <p>
          When you place an order we reserve the stock and confirm that we have received it. We
          may cancel an order, with a full refund, if an item turns out to be unavailable, the
          delivery address cannot be served, or we have reasonable grounds to suspect fraud.
        </p>
        <p>
          You can cancel an order yourself until it ships. Returns after delivery follow our{' '}
          <Link to="/returns">returns policy</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'safety',
    title: 'Using fragrance safely',
    body: (
      <Note tone="warn">
        Perfume is flammable and for external use only. Keep it away from heat, flames, eyes
        and children. Read the label before use, and patch-test if you have sensitive skin or
        allergies. Stop using any product that irritates your skin.
      </Note>
    ),
  },
  {
    id: 'use',
    title: 'Using this website',
    body: (
      <p>
        Do not misuse the site: for example, by trying to break its security, overloading it,
        scraping it automatically, or placing fraudulent orders. The design, text and
        photography on this site belong to us or our licensors and may not be copied for
        commercial use without permission.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Our responsibility to you',
    body: (
      <>
        <p>
          Nothing in these terms limits your rights under the Consumer Protection Act, 2019 or
          any other law that protects you as a consumer.
        </p>
        <p>
          Subject to that, we are not responsible for losses that were not reasonably
          foreseeable, or for delays caused by events outside our control such as natural
          disasters, strikes or courier network disruptions. Where the law allows a limit, our
          responsibility for an order is limited to the amount you paid for it.
        </p>
      </>
    ),
  },
  {
    id: 'law',
    title: 'Law and disputes',
    body: (
      <>
        <p>
          These terms are governed by the laws of India. Please contact us first; most problems
          are resolved quickly. If a complaint is not resolved, our{' '}
          <Link to="/contact#grievance">grievance officer</Link> will handle it.
        </p>
        <p>
          Subject to your right to approach a Consumer Commission or any other forum that
          consumer law gives you, the courts at {site.legal.jurisdiction} have jurisdiction.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        We may update these terms; the date at the top of this page shows the latest version.
        The terms that apply to an order are the ones in force when you placed it.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Terms of service"
      intro="The terms that apply when you use this site and buy from us."
      description={`Terms of service for ${site.name}: ordering, prices and payment, cancellations, product information and your rights as a consumer in India.`}
      updated={site.legal.policiesUpdated}
      sections={sections}
    />
  );
}
