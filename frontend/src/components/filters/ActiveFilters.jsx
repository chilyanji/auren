import { X } from 'lucide-react';
import { CONCENTRATION_LABEL, FAMILY_LABEL, GENDER_LABEL, labelFor } from '../../utils/labels.js';
import { formatPrice } from '../../utils/format.js';
import './ActiveFilters.css';

const LABEL_MAPS = {
  concentration: CONCENTRATION_LABEL,
  family: FAMILY_LABEL,
  gender: GENDER_LABEL,
};

export default function ActiveFilters({ filters, onToggle, onClearPrice, onClearFlag, onClearAll }) {
  const chips = [];

  for (const key of ['brand', 'family', 'concentration', 'gender', 'size']) {
    for (const value of filters[key]) {
      const map = LABEL_MAPS[key];
      chips.push({
        id: `${key}:${value}`,
        label: key === 'size' ? `${value} ml` : map ? labelFor(map, value) : value,
        onRemove: () => onToggle(key, value),
      });
    }
  }

  if (filters.minPrice !== null || filters.maxPrice !== null) {
    const lo = filters.minPrice ?? 0;
    chips.push({
      id: 'price',
      label: filters.maxPrice === null
        ? `Above ${formatPrice(lo)}`
        : `${formatPrice(lo)} \u2013 ${formatPrice(filters.maxPrice)}`,
      onRemove: onClearPrice,
    });
  }

  if (filters.sample)  chips.push({ id: 'sample',  label: 'Sample available', onRemove: () => onClearFlag('sample') });
  if (filters.inStock) chips.push({ id: 'inStock', label: 'In stock',         onRemove: () => onClearFlag('inStock') });

  if (!chips.length) return null;

  return (
    <div className="af-root">
      {chips.map((c) => (
        <button key={c.id} type="button" className="af-chip" onClick={c.onRemove}>
          {c.label}
          <X size={13} strokeWidth={1.8} />
        </button>
      ))}
      <button type="button" className="af-clear" onClick={onClearAll}>Clear all</button>
    </div>
  );
}