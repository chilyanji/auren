import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { site, isPlaceholder } from '../../config/site.js';
import { policy } from '../../config/policies.js';

const mailto = (address, subject) =>
  `mailto:${address}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;

const tel = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

const officer = site.legal.grievanceOfficer;

const sections = [
  {
    id: 'before',
    title: 'Before you write',
    body: (
      <ul>
        <li>
          <strong>Where is my order?</strong> <Link to="/account/orders">My orders</Link>{' '}
          shows its status and, once shipped, the tracking number.
        </li>
        <li>
          <strong>Cancelling?</strong> You can cancel from the order page until it ships.
        </li>
        <li>
          <strong>Returning something?</strong> Our <Link to="/returns">returns policy</Link>{' '}
          explains what can come back and how.
        </li>
        <li>
          <strong>Delivery times and charges</strong> are on{' '}
          <Link to="/shipping">shipping &amp; delivery</Link>.
        </li>
      </ul>
    ),
  },
  {
    id: 'reach',
    title: 'Reach us',
    body: (
      <>
        <div className="cp-cards">
          <div className="cp-card">
            <h3>Email</h3>
            <p><a className="cp-card-value" href={mailto(site.email, 'Customer query')}>{site.email}</a></p>
            <p>Include your order number if your question is about an order.</p>
          </div>

          {!isPlaceholder(site.phone) && (
            <div className="cp-card">
              <h3>Phone</h3>
              <p><a className="cp-card-value" href={tel(site.phone)}>{site.phone}</a></p>
              <p>{site.supportHours}</p>
            </div>
          )}

          {site.whatsapp && (
            <div className="cp-card">
              <h3>WhatsApp</h3>
              <p>
                <a className="cp-card-value" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer noopener">
                  Message us<span className="sr-only"> on WhatsApp (opens in a new tab)</span>
                </a>
              </p>
              <p>{site.supportHours}</p>
            </div>
          )}
        </div>
        <p>
          We answer messages during {site.supportHours.charAt(0).toLowerCase() + site.supportHours.slice(1)}, usually
          within one working day.
        </p>
      </>
    ),
  },
  {
    id: 'business',
    title: 'Business details',
    body: (
      <dl className="cp-facts">
        <dt>Legal name</dt>          <dd>{site.legal.entityName}</dd>
        <dt>Trading as</dt>          <dd>{site.name}</dd>
        <dt>Registered address</dt>  <dd>{site.legal.registeredAddress}</dd>
        <dt>GSTIN</dt>               <dd>{site.legal.gstin}</dd>
        <dt>Customer care</dt>       <dd>{site.email}</dd>
      </dl>
    ),
  },
  {
    id: 'grievance',
    title: 'Grievance redressal',
    body: (
      <>
        <p>
          If a problem has not been resolved to your satisfaction, write to our grievance
          officer. This also covers requests about your personal data under the Digital
          Personal Data Protection Act, 2023; see our{' '}
          <Link to="/privacy#rights">privacy policy</Link>.
        </p>
        <dl className="cp-facts">
          <dt>Name</dt>        <dd>{officer.name}</dd>
          <dt>Designation</dt> <dd>{officer.designation}</dd>
          <dt>Email</dt>
          <dd>
            {isPlaceholder(officer.email)
              ? officer.email
              : <a href={mailto(officer.email, 'Grievance')}>{officer.email}</a>}
          </dd>
          <dt>Phone</dt>
          <dd>{isPlaceholder(officer.phone) ? officer.phone : <a href={tel(officer.phone)}>{officer.phone}</a>}</dd>
          <dt>Address</dt>     <dd>{site.legal.registeredAddress}</dd>
        </dl>
        <Note>
          We acknowledge every complaint within <strong>{policy.grievanceAckHours} hours</strong>{' '}
          and resolve it within <strong>{policy.grievanceResolveText}</strong> of receiving
          it, as the Consumer Protection (E-Commerce) Rules, 2020 require.
        </Note>
        <p>
          If you are still not satisfied, you can call the National Consumer Helpline on
          1915 or file a complaint at{' '}
          <a href="https://consumerhelpline.gov.in" target="_blank" rel="noreferrer noopener">
            consumerhelpline.gov.in<span className="sr-only"> (opens in a new tab)</span>
          </a>.
        </p>
      </>
    ),
  },
];

export default function Contact() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Contact us"
      intro="Questions about an order, a fragrance or a return: we are happy to help."
      description={`Contact ${site.name} customer care by email${isPlaceholder(site.phone) ? '' : ' or phone'}. Grievance officer details and business information.`}
      sections={sections}
    />
  );
}
