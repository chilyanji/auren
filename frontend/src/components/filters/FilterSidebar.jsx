import FilterGroup from './FilterGroup.jsx';
import PriceFilter from './PriceFilter.jsx';
import { CONCENTRATION_LABEL, FAMILY_LABEL, GENDER_LABEL, labelFor } from '../../utils/labels.js';
import './FilterSidebar.css';

const EMPTY = {};

/**
 * Options come from the server's facet keys, unioned with whatever is
 * currently selected. The union matters: a facet omits values that would
 * yield nothing under the OTHER filters, so a checked value could vanish
 * from the list and leave the user unable to un-check it.
 */
function optionsFrom(counts = EMPTY, selected = [], labelMap = null, formatter = null) {
  const keys = new Set([...Object.keys(counts), ...selected]);

  return [...keys]
    .sort((a, b) => (formatter ? Number(a) - Number(b) : a.localeCompare(b)))
    .map((value) => ({
      value,
      label: formatter ? formatter(value) : labelMap ? labelFor(labelMap, value) : value,
    }));
}

export default function FilterSidebar({ facets, filters, onToggle, onPriceChange, onFlagChange }) {
  const f = facets ?? {};

  return (
    <aside className="fs-root" aria-label="Filters">
      <FilterGroup
        title="Brand"
        options={optionsFrom(f.brand, filters.brand)}
        selected={filters.brand}
        counts={f.brand}
        onToggle={(v) => onToggle('brand', v)}
      />
      <FilterGroup
        title="Fragrance family"
        options={optionsFrom(f.family, filters.family, FAMILY_LABEL)}
        selected={filters.family}
        counts={f.family}
        onToggle={(v) => onToggle('family', v)}
      />
      <FilterGroup
        title="Concentration"
        options={optionsFrom(f.concentration, filters.concentration, CONCENTRATION_LABEL)}
        selected={filters.concentration}
        counts={f.concentration}
        onToggle={(v) => onToggle('concentration', v)}
      />
      <FilterGroup
        title="Wears as"
        options={optionsFrom(f.gender, filters.gender, GENDER_LABEL)}
        selected={filters.gender}
        counts={f.gender}
        onToggle={(v) => onToggle('gender', v)}
      />
      <FilterGroup
        title="Bottle size"
        options={optionsFrom(f.size, filters.size, null, (v) => `${v} ml`)}
        selected={filters.size}
        counts={f.size}
        onToggle={(v) => onToggle('size', v)}
        defaultOpen={false}
      />

      <PriceFilter
        minPrice={filters.minPrice}
        maxPrice={filters.maxPrice}
        onChange={onPriceChange}
      />

      <div className="fgr-root">
        <ul className="fgr-list" style={{ marginTop: 0 }}>
          <li>
            <label className="fgr-opt">
              <input type="checkbox" checked={filters.sample}
                     onChange={() => onFlagChange('sample', !filters.sample)} />
              <span className="fgr-box" aria-hidden="true" />
              <span className="fgr-label">Sample available</span>
            </label>
          </li>
          <li>
            <label className="fgr-opt">
              <input type="checkbox" checked={filters.inStock}
                     onChange={() => onFlagChange('inStock', !filters.inStock)} />
              <span className="fgr-box" aria-hidden="true" />
              <span className="fgr-label">In stock only</span>
            </label>
          </li>
        </ul>
      </div>
    </aside>
  );
}