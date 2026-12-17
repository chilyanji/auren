import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

/** Windowed page list: 1 … 4 5 [6] 7 8 … 20 */
function buildPages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages = new Set([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);

  const out = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push('…');
    out.push(p);
    prev = p;
  }
  return out;
}

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;

  const go = (n) => {
    onChange(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav className="pg-nav" aria-label="Pagination">
      <button type="button" className="pg-btn" disabled={page === 1}
              onClick={() => go(page - 1)} aria-label="Previous page">
        <ChevronLeft size={16} strokeWidth={1.6} />
      </button>

      {buildPages(page, totalPages).map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} className="pg-gap">…</span>
        ) : (
          <button
            key={p}
            type="button"
            className={`pg-btn${p === page ? ' is-current' : ''}`}
            onClick={() => go(p)}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        ),
      )}

      <button type="button" className="pg-btn" disabled={page === totalPages}
              onClick={() => go(page + 1)} aria-label="Next page">
        <ChevronRight size={16} strokeWidth={1.6} />
      </button>
    </nav>
  );
}