import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './SectionHeader.css';

export default function SectionHeader({ eyebrow, title, linkTo, linkLabel = 'View all' }) {
  return (
    <div className="sh-root">
      <div>
        {eyebrow && <p className="u-eyebrow">{eyebrow}</p>}
        <h2 className="sh-title">{title}</h2>
      </div>
      {linkTo && (
        <Link to={linkTo} className="sh-link">
          {linkLabel}
          <ArrowRight size={15} strokeWidth={1.5} />
        </Link>
      )}
    </div>
  );
}