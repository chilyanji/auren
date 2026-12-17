import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import './Breadcrumbs.css';

export default function Breadcrumbs({ trail }) {
  return (
    <nav className="bc-root" aria-label="Breadcrumb">
      <ol>
        {trail.map((item, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={item.label}>
              {last || !item.to
                ? <span aria-current={last ? 'page' : undefined}>{item.label}</span>
                : <Link to={item.to}>{item.label}</Link>}
              {!last && <ChevronRight size={13} strokeWidth={1.6} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}