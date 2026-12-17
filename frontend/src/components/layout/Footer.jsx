import { Link } from 'react-router-dom';
import { Truck, ShieldCheck, RotateCcw } from 'lucide-react';

import { footerNav } from '../../data/navigation.js';
import { site } from '../../config/site.js';
import { policy } from '../../config/policies.js';
import NewsletterForm from './NewsletterForm.jsx';
import './Footer.css';

const assurances = [
  { icon: ShieldCheck, title: '100% authentic', body: 'Sourced from authorised distributors only.', to: '/authenticity' },
  { icon: Truck,       title: 'Surface shipping', body: 'Fragrances ship by road for safe, compliant delivery.', to: '/shipping' },
  { icon: RotateCcw,   title: `${policy.returnWindowDays}-day returns`, body: 'Unopened, factory-sealed items only.', to: '/returns' },
];

/* Text links rather than icons: current lucide-react no longer ships
   brand marks, and wordmarks are clearer at small sizes anyway. */
const socials = [
  { label: 'Instagram', href: site.social.instagram },
  { label: 'Facebook',  href: site.social.facebook },
  { label: 'YouTube',   href: site.social.youtube },
];

export default function Footer() {
  return (
    <footer className="ft-root">
      <div className="ft-assurance">
        <div className="container ft-assurance-grid">
          {assurances.map(({ icon: Icon, title, body, to }) => (
            <Link to={to} className="ft-assurance-item" key={title}>
              <Icon size={22} strokeWidth={1.3} aria-hidden="true" />
              <div>
                <p className="ft-assurance-title">{title}</p>
                <p className="ft-assurance-body">{body}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="container ft-main">
        <div className="ft-brand">
          <p className="nav-logo">{site.name}</p>
          <p className="ft-tagline">{site.tagline}</p>

          {/* Hidden until it is connected to a real list — see site.newsletterEnabled. */}
          {site.newsletterEnabled && <NewsletterForm />}

          <div className="ft-social">
            {socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener">
                {s.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </div>

        <nav className="ft-links" aria-label="Footer">
          {footerNav.map((group) => (
            <div key={group.title}>
              <p className="u-eyebrow ft-links-title">{group.title}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="ft-link">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="ft-legal">
        <div className="container ft-legal-row">
          <p>
            &copy; {new Date().getFullYear()} {site.legal.entityName}
            {site.legal.entityName !== site.name && <> (trading as {site.name})</>}
          </p>
          <p>
            {site.address} &middot; {site.email} &middot;{' '}
            <Link to="/contact#grievance" className="ft-link">Grievance redressal</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
