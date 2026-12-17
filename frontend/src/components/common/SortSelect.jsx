import { ChevronDown } from 'lucide-react';
import { SORT_OPTIONS } from '../../data/categories.js';
import './SortSelect.css';

export default function SortSelect({ value, onChange }) {
  return (
    <div className="ss-root">
      <label htmlFor="sort" className="sr-only">Sort products</label>
      <select id="sort" className="ss-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown size={15} strokeWidth={1.6} className="ss-icon" aria-hidden="true" />
    </div>
  );
}