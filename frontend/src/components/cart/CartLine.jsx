import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';

import { formatPrice } from '../../utils/format.js';
import { familyPlaceholder } from '../../utils/placeholder.js';
import { CONCENTRATION_LABEL, labelFor } from '../../utils/labels.js';
import './CartLine.css';

/** One cart line. Shared by the drawer (compact) and the cart page. */
export default function CartLine({ line, onUpdate, onRemove, busy, compact = false }) {
  // Per-line cap is 5, but never above what is actually in stock.
  const maxQty = Math.min(line.stock, 5);
  const img = line.image?.url ?? familyPlaceholder(line.family);

  return (
    <div className={`cl-root${compact ? ' is-compact' : ''}`}>
      <Link to={`/product/${line.slug}`} className="cl-media">
        <img src={img} alt={line.image?.alt ?? `${line.brand} ${line.name}`} loading="lazy" />
      </Link>

      <div className="cl-body">
        <div className="cl-head">
          <div>
            <p className="cl-brand">{line.brand}</p>
            <h4 className="cl-name">
              <Link to={`/product/${line.slug}`}>{line.name}</Link>
            </h4>
            <p className="cl-meta">
              {line.volumeMl} ml
              <span className="cl-dot">·</span>
              {labelFor(CONCENTRATION_LABEL, line.concentration)}
            </p>
          </div>

          <button
            type="button"
            className="cl-remove"
            onClick={() => onRemove(line.sku)}
            disabled={busy}
            aria-label={`Remove ${line.name} from cart`}
          >
            <Trash2 size={15} strokeWidth={1.5} />
          </button>
        </div>

        <div className="cl-foot">
          <div className="cl-qty" role="group" aria-label={`Quantity for ${line.name}`}>
            <button
              type="button"
              onClick={() => onUpdate(line.sku, line.quantity - 1)}
              disabled={busy || line.quantity <= 1}
              aria-label="Decrease quantity"
            >
              <Minus size={14} strokeWidth={1.8} />
            </button>
            <span aria-live="polite">{line.quantity}</span>
            <button
              type="button"
              onClick={() => onUpdate(line.sku, line.quantity + 1)}
              disabled={busy || line.quantity >= maxQty}
              aria-label="Increase quantity"
            >
              <Plus size={14} strokeWidth={1.8} />
            </button>
          </div>

          <div className="cl-price">
            <span className="cl-total">{formatPrice(line.lineTotal)}</span>
            {line.mrp > line.price && (
              <span className="cl-was">{formatPrice(line.lineMrpTotal)}</span>
            )}
          </div>
        </div>

        {line.stock <= 5 && <p className="cl-low">Only {line.stock} left</p>}
      </div>
    </div>
  );
}
