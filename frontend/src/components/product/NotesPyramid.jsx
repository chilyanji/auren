import { useState } from 'react';
import './NotesPyramid.css';

const TIERS = [
  { key: 'top',   label: 'Top notes',   hint: 'First 15 minutes',  blurb: 'The opening. Volatile and bright — they burn off fastest.' },
  { key: 'heart', label: 'Heart notes', hint: '1 to 3 hours',      blurb: 'The character of the fragrance, and what people around you register.' },
  { key: 'base',  label: 'Base notes',  hint: '3 hours onward',    blurb: 'Heavy molecules that anchor everything and linger on skin and cloth.' },
];

export default function NotesPyramid({ notes }) {
  const [hover, setHover] = useState(null);

  const bandClass = (key) =>
    `np-band np-band--${key}${hover === key ? ' is-active' : ''}`;

  return (
    <div className="np-root">
      <svg className="np-svg" viewBox="0 0 120 104" aria-hidden="true">
        <polygon className={bandClass('top')}   points="60,2 41,34 79,34" />
        <polygon className={bandClass('heart')} points="39,38 81,38 95,68 25,68" />
        <polygon className={bandClass('base')}  points="23,72 97,72 112,102 8,102" />
      </svg>

      <ol className="np-tiers">
        {TIERS.map((t) => {
          const list = notes[t.key] ?? [];
          if (!list.length) return null;

          return (
            <li
              key={t.key}
              className={`np-tier${hover === t.key ? ' is-active' : ''}`}
              onMouseEnter={() => setHover(t.key)}
              onMouseLeave={() => setHover(null)}
            >
              <div className="np-tier-head">
                <h4 className="np-tier-label">{t.label}</h4>
                <span className="np-tier-hint">{t.hint}</span>
              </div>
              <ul className="np-notes">
                {list.map((n) => <li key={n} className="np-note">{n}</li>)}
              </ul>
              <p className="np-tier-blurb">{t.blurb}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}