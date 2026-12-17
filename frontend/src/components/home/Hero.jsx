import { Link } from 'react-router-dom';
import { bottlePlaceholder } from '../../utils/placeholder.js';
import './Hero.css';

const trust = ['100% authentic', 'Discovery vials from ₹179', 'Ships across India'];

export default function Hero() {
  return (
    <section className="hero">
      <div className="hero-inner container">
        <div className="hero-copy">
          <p className="u-eyebrow hero-eyebrow">Independent houses · Curated in India</p>

          <h1 className="hero-title">
            Find the one you&rsquo;ll be remembered for.
          </h1>

          <p className="hero-lead">
            Niche perfume is worth trying before it is worth buying. Every house
            here ships in 2 ml vials first — so you commit to a bottle only once
            you have worn it for a week.
          </p>

          <div className="hero-cta">
            <Link to="/shop" className="btn btn--primary">Shop all fragrance</Link>
            <Link to="/shop/samples" className="btn btn--outline">Start with a discovery set</Link>
          </div>

          <ul className="hero-trust">
            {trust.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <span className="hero-glow" />
          <img
            className="hero-bottle"
            src={bottlePlaceholder({ bg: '#f2ebe1', accent: '#c6a479' })}
            alt=""
          />
        </div>
      </div>
    </section>
  );
}