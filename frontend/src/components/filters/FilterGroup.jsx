import { useId, useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import './FilterGroup.css';

/**
 * One collapsible block of checkbox filters (Brand, Family, Size ...).
 *
 *   <FilterGroup
 *     title="Brand"
 *     options={[{ value: 'amouage', label: 'Amouage' }]}
 *     selected={['amouage']}          // from the URL
 *     counts={{ amouage: 12 }}        // honest facet counts from the server
 *     onToggle={(value) => ...}
 *     defaultOpen={true}
 *   />
 *
 * A value with no matching products under the OTHER active filters has no
 * count; it is shown disabled rather than hidden, unless it is already
 * selected — a selected value must always stay un-checkable.
 */
export default function FilterGroup({
  title, options = [], selected = [], counts = {}, onToggle, defaultOpen = true,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const headId = `${id}-head`;
  const listId = `${id}-list`;

  // Nothing to filter by yet (first load, or an empty catalogue).
  if (!options.length) return null;

  const activeCount = selected.length;

  return (
    <div className="fgr-root">
      <button
        type="button"
        id={headId}
        className="fgr-head"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          {title}
          {activeCount > 0 && <span className="sr-only">, {activeCount} selected</span>}
        </span>
        {open
          ? <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
          : <Plus size={14} strokeWidth={1.5} aria-hidden="true" />}
      </button>

      {/* The group role sits on a wrapper so the <ul> keeps its list
          semantics ("list, 6 items") for screen readers. */}
      <div id={listId} role="group" aria-labelledby={headId} hidden={!open}>
        <ul className="fgr-list">
          {options.map(({ value, label }) => {
            const isChecked = selected.includes(value);
            const count = counts[value];
            const isDisabled = !isChecked && !count;

            return (
              <li key={value}>
                <label className={`fgr-opt${isDisabled ? ' is-disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isDisabled}
                    onChange={() => onToggle(value)}
                  />
                  <span className="fgr-box" aria-hidden="true" />
                  <span className="fgr-label">{label}</span>
                  {count > 0 && (
                    <span className="fgr-count">
                      {count}
                      <span className="sr-only"> {count === 1 ? 'product' : 'products'}</span>
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
