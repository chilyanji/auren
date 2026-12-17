import { Link } from 'react-router-dom';
import { families } from '../../data/families.js';
import './FamilyGrid.css';

export default function FamilyGrid() {
  return (
    <div className="fg-root">
      {families.map((f) => (
        <Link
          key={f.key}
          to={`/shop?family=${f.key}`}
          className="fg-tile"
          /* Per-item colour belongs in the markup, not the stylesheet —
             it is data, and the CSS reads it back through var(). */
          style={{ '--tile-bg': f.bg, '--tile-fg': f.fg }}
        >
          <span className="fg-mark" aria-hidden="true" />
          <span className="fg-label">{f.label}</span>
          <span className="fg-note">{f.note}</span>
        </Link>
      ))}
    </div>
  );
}