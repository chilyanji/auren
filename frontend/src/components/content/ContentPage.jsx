import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import Breadcrumbs from '../common/Breadcrumbs.jsx';
import Seo from '../common/Seo.jsx';
import './ContentPage.css';

/**
 * Shared shell for the help, policy and editorial pages.
 *
 *   <ContentPage
 *     eyebrow="Help" title="Shipping & delivery" intro="…"
 *     description="meta description"
 *     sections={[{ id: 'fees', title: 'Shipping fees', body: <>…</> }]}
 *   />
 *
 * `sections` drives both the "On this page" list and the body, so the two
 * can never disagree. Each section id is a stable anchor: /shipping#fees.
 */
export default function ContentPage({
  eyebrow, title, intro, description, updated, sections = [], children, jsonLd,
}) {
  const { hash } = useLocation();

  /* Jump to /page#section once the section exists. ScrollToTop leaves
     hash URLs alone for exactly this reason. */
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    el?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const showToc = sections.length >= 3;

  return (
    <div className="container section cp-page">
      <Seo title={title} description={description ?? intro} type="article" jsonLd={jsonLd} />

      <Breadcrumbs trail={[{ label: 'Home', to: '/' }, { label: title }]} />

      <header className="cp-head">
        {eyebrow && <p className="u-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {intro && <p className="u-lead cp-intro">{intro}</p>}
        {updated && <p className="cp-updated">Last updated: {updated}</p>}
      </header>

      <div className={`cp-body${showToc ? ' has-toc' : ''}`}>
        {showToc && (
          <nav className="cp-toc" aria-label="On this page">
            <p className="u-eyebrow">On this page</p>
            <ol>
              {sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
              ))}
            </ol>
          </nav>
        )}

        <article className="cp-prose">
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="cp-section">
              <h2 id={`${s.id}-h`}>{s.title}</h2>
              {s.body}
            </section>
          ))}
          {children}
        </article>
      </div>
    </div>
  );
}

/** Highlighted aside inside a section — for the one thing not to miss. */
export function Note({ children, tone = 'info' }) {
  return <div className={`cp-note cp-note--${tone}`}>{children}</div>;
}
