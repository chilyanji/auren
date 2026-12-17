import { Link } from 'react-router-dom';

/**
 * Stand-in for pages not yet built, so every route in the nav resolves
 * instead of 404-ing while we work through the phases.
 */
export default function PagePlaceholder({ title, phase }) {
  return (
    <div className="container section" style={{ textAlign: 'center' }}>
      <p className="u-eyebrow">{phase}</p>
      <h1 style={{ marginTop: 'var(--sp-4)' }}>{title}</h1>
      <p className="u-muted" style={{ marginTop: 'var(--sp-4)' }}>
        This page is scheduled for {phase}.
      </p>
      <Link to="/" className="btn btn--outline" style={{ marginTop: 'var(--sp-8)' }}>
        Back to home
      </Link>
    </div>
  );
}