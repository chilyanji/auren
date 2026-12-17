import { formatPrice } from '../../utils/format.js';
import './VariantSelector.css';

export default function VariantSelector({ variants, selectedSku, onSelect }) {
  return (
    <div className="vs-root">
      <div className="vs-head">
        <span className="u-eyebrow">Size</span>
        <span className="vs-hint">Price varies by bottle</span>
      </div>

      <div className="vs-options" role="radiogroup" aria-label="Bottle size">
        {variants.map((v) => {
          const out = v.stock === 0;
          const selected = v.sku === selectedSku;

          return (
            <button
              key={v.sku}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={out}
              className={`vs-opt${selected ? ' is-selected' : ''}${out ? ' is-out' : ''}`}
              onClick={() => onSelect(v.sku)}
            >
              <span className="vs-size">{v.volumeMl} ml</span>
              <span className="vs-price">{formatPrice(v.price)}</span>
              {out && <span className="vs-flag">Sold out</span>}
              {!out && v.stock <= 5 && <span className="vs-flag vs-flag--low">{v.stock} left</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}