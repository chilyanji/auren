import { Link } from 'react-router-dom';
import './DiscoveryBand.css';

const steps = [
  { n: '01', title: 'Choose eight',      body: 'Pick a curated set, or build your own from any house we carry.' },
  { n: '02', title: 'Live with them',    body: 'Two millilitres is roughly ten wears — enough to know for certain.' },
  { n: '03', title: 'Credit it back',    body: 'The set price comes off your first full bottle. The trial costs nothing.' },
];

export default function DiscoveryBand() {
  return (
    <section className="db-root">
      <div className="container db-inner">
        <div className="db-copy">
          <p className="u-eyebrow db-eyebrow">Discovery</p>
          <h2 className="db-title">Try eight. Keep one.</h2>
          <p className="db-lead">
            Buying a 100 ml bottle from a two-second strip in a shop is a guess.
            Wear it for a week instead, then decide.
          </p>
          <Link to="/shop/samples" className="btn btn--primary db-cta">
            Browse discovery sets
          </Link>
        </div>

        <ol className="db-steps">
          {steps.map((s) => (
            <li key={s.n} className="db-step">
              <span className="db-step-n">{s.n}</span>
              <div>
                <h3 className="db-step-title">{s.title}</h3>
                <p className="db-step-body">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}