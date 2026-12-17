import { Link } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo.js';

export default function NotFound() {
  /* An SPA answers every URL with HTTP 200, so without noindex a mistyped
     link would be indexed as a real page (a "soft 404"). */
  useSeo({ title: 'Page not found', noindex: true });

  return (
    /* Rendered outside PublicLayout, so it supplies its own <main> landmark. */
    <main id="main-content" className="container section" style={{ textAlign: 'center', paddingBlock: 'var(--sp-24)' }}>
      <p className="u-display" style={{ fontSize: 'var(--fs-4xl)', color: 'var(--c-muted-light)' }}>
        404
      </p>
      <h1 style={{ marginTop: 'var(--sp-4)' }}>This page has evaporated</h1>
      <p className="u-muted" style={{ marginTop: 'var(--sp-4)' }}>
        The link may be old, or the fragrance may have been discontinued.
      </p>
      <div style={{ display: 'flex', gap: 'var(--sp-3)', justifyContent: 'center', marginTop: 'var(--sp-8)' }}>
        <Link to="/" className="btn btn--primary">Home</Link>
        <Link to="/shop" className="btn btn--outline">Shop all</Link>
      </div>
    </main>
  );
}