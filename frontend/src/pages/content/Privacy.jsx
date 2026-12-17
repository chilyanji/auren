import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { site } from '../../config/site.js';
import { policy } from '../../config/policies.js';

/* Written to describe what this codebase actually does. If you add
   analytics, a newsletter, a chat widget, reviews or any other service
   that receives personal data, update the relevant section here first.
   Have a lawyer review this page before launch. */

const officer = site.legal.grievanceOfficer;

const sections = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <p>
        {site.name} is operated by {site.legal.entityName}, {site.legal.registeredAddress}.
        We decide why and how your personal data is processed for this website, which makes
        us the &ldquo;data fiduciary&rdquo; under the Digital Personal Data Protection Act,
        2023 (DPDP Act).
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <>
        <h3>When you create an account</h3>
        <p>
          Your name, email address and, if you give it, your mobile number. Your password is
          stored only as a one-way hash; we cannot read it.
        </p>
        <h3>When you order</h3>
        <p>
          Delivery addresses (name, phone number, address and PIN code), what you ordered,
          the amounts, any note you add, and the payment method and status. For online
          payments we keep the reference numbers our payment provider gives us.
        </p>
        <h3>What we never see</h3>
        <p>
          Card, UPI and net-banking details are entered on Razorpay&rsquo;s secure checkout
          and go directly to Razorpay. They never pass through or get stored on our servers.
        </p>
        <h3>Technical data</h3>
        <p>
          Like any website, our servers receive your IP address and basic request details.
          We use them to keep the site secure, for example to block repeated failed
          sign-in attempts, and to fix faults.
        </p>
      </>
    ),
  },
  {
    id: 'why',
    title: 'Why we use it',
    body: (
      <ul>
        <li>To create and run your account and keep it secure.</li>
        <li>To take, deliver, track, cancel and refund your orders, and to answer your questions.</li>
        <li>To prevent fraud and misuse of the site.</li>
        <li>To meet our legal obligations, including tax and accounting records.</li>
      </ul>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <>
        <p>We keep this to the minimum the shop needs:</p>
        <ul>
          <li>
            <strong>One sign-in cookie</strong> keeps you signed in. It is essential, cannot
            be read by scripts on the page, and is deleted when you sign out or it expires.
          </li>
          <li>
            <strong>Your cart</strong>, if you shop without signing in, is kept in your
            browser&rsquo;s local storage on your own device. It is merged into your account
            when you sign in.
          </li>
        </ul>
        <p>
          We do not use advertising or analytics cookies, and we do not track you across
          other websites. When you pay online, Razorpay&rsquo;s checkout may set its own
          cookies, which are covered by Razorpay&rsquo;s privacy policy.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who we share it with',
    body: (
      <>
        <p>We share only what each service needs to do its job:</p>
        <ul>
          <li><strong>Razorpay</strong>: to process online payments and refunds.</li>
          <li><strong>Courier partners</strong>: your name, phone number and delivery address, to deliver your order.</li>
          <li><strong>MongoDB Atlas</strong>: hosts our database, under contract, on our instructions.</li>
          <li><strong>Our web-hosting provider</strong>: runs the servers this site is served from.</li>
          <li>
            <strong>Google Fonts</strong>: our pages load typefaces from Google&rsquo;s
            servers, so your browser sends Google your IP address when a page loads.
          </li>
          <li><strong>Authorities</strong>: where Indian law requires us to.</li>
        </ul>
        <p>We do not sell your personal data, and we do not share it for advertising.</p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <ul>
        <li>Account details: while your account is open. Ask us to delete it at any time.</li>
        <li>
          Orders and invoices: for as long as Indian tax and accounting law requires us to
          keep them (up to eight years), even if you delete your account.
        </li>
        <li>Technical logs: for short periods only, for security and troubleshooting.</li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: (
      <>
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li>ask for a summary of the personal data we hold about you and how we use it;</li>
          <li>ask us to correct, complete or update it;</li>
          <li>ask us to erase it, unless the law requires us to keep it;</li>
          <li>withdraw consent you have given, for the future;</li>
          <li>nominate someone to exercise these rights if you die or become unable to; and</li>
          <li>have a complaint about your data heard by our grievance officer.</li>
        </ul>
        <p>
          You can update your name, phone number and addresses yourself in{' '}
          <Link to="/account">My account</Link>. For anything else, write to{' '}
          <a href={`mailto:${site.email}?subject=${encodeURIComponent('Personal data request')}`}>{site.email}</a>{' '}
          or to our <Link to="/contact#grievance">grievance officer</Link>. We may ask you to
          confirm your identity first. We acknowledge requests within{' '}
          {policy.grievanceAckHours} hours and resolve them within {policy.grievanceResolveText}.
        </p>
        <p>
          If you are not satisfied with our response, you can complain to the Data
          Protection Board of India.
        </p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'How we protect it',
    body: (
      <p>
        Passwords are hashed, the site is served over HTTPS, the sign-in cookie cannot be read
        by page scripts, and access to customer data is limited to the people who need it to
        run the shop. No system is perfectly secure; if a breach affects your data, we will
        tell you and the authorities as the law requires.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        This shop is for adults. We do not knowingly create accounts for, or collect data
        from, anyone under 18. If you believe a child has given us personal data, contact us
        and we will delete it.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes and contact',
    body: (
      <>
        <p>
          When we change this policy we update the date at the top of this page. Questions:{' '}
          {officer.name}, {officer.designation}, at the details on our{' '}
          <Link to="/contact#grievance">contact page</Link>.
        </p>
        <Note>
          The DPDP Act and the DPDP Rules, 2025 are coming into force in stages, with most
          obligations applying from May 2027. Until then, the Information Technology Act,
          2000 and its rules also apply. This policy is written to meet both.
        </Note>
      </>
    ),
  },
];

export default function Privacy() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Privacy policy"
      intro="What personal data we collect, why, who we share it with, and the rights you have over it."
      description={`How ${site.name} collects, uses and protects personal data, and your rights under India's Digital Personal Data Protection Act, 2023.`}
      updated={site.legal.policiesUpdated}
      sections={sections}
    />
  );
}
