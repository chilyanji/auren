import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { SlidersHorizontal, X as CloseIcon } from 'lucide-react';

import FilterSidebar from '../components/filters/FilterSidebar.jsx';
import ActiveFilters from '../components/filters/ActiveFilters.jsx';
import ProductGrid from '../components/product/ProductGrid.jsx';
import ProductGridSkeleton from '../components/product/ProductCardSkeleton.jsx';
import SortSelect from '../components/common/SortSelect.jsx';
import Pagination from '../components/common/Pagination.jsx';

import { useProductFilters } from '../hooks/useProductFilters.js';
import { useProducts } from '../hooks/useProducts.js';
import { useSeo } from '../hooks/useSeo.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { useModalFocus } from '../hooks/useModalFocus.js';
import { CATEGORY_MAP } from '../data/categories.js';
import { CATEGORY_DESCRIPTIONS, SHOP_DESCRIPTION } from '../utils/seo.js';
import './ProductList.css';

export default function ProductList() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  /* Below 900px (see ProductList.css) the filters become a slide-out
     drawer, and only then do they behave as a modal: inert while closed so
     keyboard users cannot tab into checkboxes they cannot see, focus moved
     in and kept in while open, Escape to close. On desktop the same panel
     is an ordinary sidebar and none of this applies. */
  const isDrawerMode = useMediaQuery('(max-width: 900px)');
  const drawerActive = isDrawerMode && drawerOpen;
  const drawerRef = useRef(null);
  useModalFocus(drawerActive, drawerRef);

  useEffect(() => {
    if (!drawerActive) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerActive]);

  const {
    filters, activeCount, toggleValue, setValue,
    setPriceRange, setSort, setPage, clearAll,
  } = useProductFilters();

  const { items, meta, loading, error, isFirstLoad } = useProducts();

  const heading = meta?.category?.title
    ?? (filters.q ? `Results for “${filters.q}”` : 'All fragrance');
  const total = meta?.total ?? 0;

  const { pathname } = useLocation();
  const { categorySlug } = useParams();
  const isSearch = pathname === '/search';

  /* Filtered and sorted views are the same products in a different order,
     so the canonical URL keeps only the page number. Internal search
     results and unknown categories are kept out of the index. */
  useSeo({
    title: isSearch
      ? (filters.q ? `Search: ${filters.q}` : 'Search')
      : (meta?.category?.title ?? CATEGORY_MAP[categorySlug]?.title ?? 'All fragrance'),
    description: CATEGORY_DESCRIPTIONS[categorySlug] ?? SHOP_DESCRIPTION,
    path: filters.page > 1 ? `${pathname}?page=${filters.page}` : pathname,
    noindex: isSearch || Boolean(error),
  });

  return (
    <div className="container section pl-page">
      <header className="pl-head">
        <h1>{heading}</h1>
        <p className="u-muted pl-count">
          {loading && isFirstLoad
            ? 'Loading…'
            : `${total} ${total === 1 ? 'fragrance' : 'fragrances'}`}
        </p>
      </header>

      <div className="pl-toolbar">
        <button
          type="button"
          className="pl-filter-btn"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerActive}
          aria-controls="pl-filters"
        >
          <SlidersHorizontal size={16} strokeWidth={1.6} aria-hidden="true" />
          Filters{activeCount > 0 && <span className="pl-filter-count">{activeCount}</span>}
        </button>
        <SortSelect value={filters.sort} onChange={setSort} />
      </div>

      <div className="pl-body">
        <div
          id="pl-filters"
          ref={drawerRef}
          className={`pl-aside${drawerOpen ? ' is-open' : ''}`}
          {...(isDrawerMode
            ? { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Filters', tabIndex: -1 }
            : {})}
          inert={isDrawerMode && !drawerOpen}
        >
          <div className="pl-aside-head">
            <span className="u-eyebrow">Filters</span>
            <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close filters">
              <CloseIcon size={19} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <FilterSidebar
            facets={meta?.facets}
            filters={filters}
            onToggle={toggleValue}
            onPriceChange={setPriceRange}
            onFlagChange={(key, on) => setValue(key, on ? '1' : null)}
          />
        </div>

        {/* aria-busy tells assistive tech the region is updating without
            removing the previous results from the accessibility tree. */}
        <div className="pl-results" aria-busy={loading}>
          <ActiveFilters
            filters={filters}
            onToggle={toggleValue}
            onClearPrice={() => setPriceRange(null, null)}
            onClearFlag={(k) => setValue(k, null)}
            onClearAll={clearAll}
          />

          {error && (
            <div className="pl-empty">
              <h3>Couldn’t load fragrances</h3>
              <p className="u-muted">{error}</p>
              <button type="button" className="btn btn--outline" onClick={() => window.location.reload()}>
                Try again
              </button>
            </div>
          )}

          {!error && isFirstLoad && <ProductGridSkeleton count={8} />}

          {!error && !isFirstLoad && items.length === 0 && (
            <div className="pl-empty">
              <h3>Nothing matches those filters</h3>
              <p className="u-muted">Try removing one, or widen the price range.</p>
              <button type="button" className="btn btn--outline" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          )}

          {!error && !isFirstLoad && items.length > 0 && (
            /* Dimmed rather than replaced during a refetch — the layout
               stays put and the scroll position survives. */
            <div className={loading ? 'pl-dim' : undefined}>
              <ProductGrid products={items} priorityCount={4} />
              <Pagination
                page={meta?.page ?? 1}
                totalPages={meta?.totalPages ?? 1}
                onChange={setPage}
              />
            </div>
          )}
        </div>
      </div>

      {drawerOpen && <div className="pl-scrim" onClick={() => setDrawerOpen(false)} />}
    </div>
  );
}