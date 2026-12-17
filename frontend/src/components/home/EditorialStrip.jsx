import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import './EditorialStrip.css';

const articles = [
  {
    eyebrow: 'Fundamentals',
    title: 'The notes pyramid, explained',
    body: 'Why a fragrance smells like citrus for ten minutes and like wood for eight hours.',
    to: '/guide#pyramid',
  },
  {
    eyebrow: 'Buying',
    title: 'EDT, EDP or Parfum?',
    body: 'Concentration decides longevity and price far more than the name on the bottle does.',
    to: '/guide#concentration',
  },
  {
    eyebrow: 'Wearing',
    title: 'Making it last on your skin',
    body: 'Dry skin eats fragrance. Four things that change how long yours holds.',
    to: '/guide#longevity',
  },
];

export default function EditorialStrip() {
  return (
    <div className="es-root">
      {articles.map((a) => (
        <Link key={a.to} to={a.to} className="es-card">
          <p className="u-eyebrow">{a.eyebrow}</p>
          <h3 className="es-title">{a.title}</h3>
          <p className="es-body">{a.body}</p>
          <span className="es-cta">
            Read <ArrowUpRight size={14} strokeWidth={1.6} />
          </span>
        </Link>
      ))}
    </div>
  );
}