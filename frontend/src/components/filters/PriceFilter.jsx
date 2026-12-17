import { PRICE_BUCKETS } from '../../data/categories.js';
import './FilterGroup.css';

export default function PriceFilter({ minPrice, maxPrice, onChange }) {
  const activeValue = PRICE_BUCKETS.find(
    (b) => b.min === (minPrice ?? 0) && b.max === maxPrice,
  )?.value ?? '';

  const pick = (bucket) => {
    // Clicking the selected bucket clears it.
    if (bucket.value === activeValue) onChange(null, null);
    else onChange(bucket.min, bucket.max);
  };

  return (
    <div className="fgr-root">
      <p className="fgr-head" style={{ cursor: 'default' }}>Price</p>
      <ul className="fgr-list">
        {PRICE_BUCKETS.map((b) => (
          <li key={b.value}>
            <label className="fgr-opt">
              <input
                type="checkbox"
                checked={b.value === activeValue}
                onChange={() => pick(b)}
              />
              <span className="fgr-box" aria-hidden="true" />
              <span className="fgr-label">{b.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}