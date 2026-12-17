import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const CSV_KEYS  = ['brand', 'family', 'concentration', 'gender', 'size'];
const NUM_KEYS  = ['minPrice', 'maxPrice'];
const FLAG_KEYS = ['sample', 'inStock'];

export const DEFAULT_SORT = 'popular';
export const PER_PAGE = 12;

/**
 * Reads and writes filter state directly on the URL.
 * There is no local copy — the URL IS the state.
 */
export function useProductFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  /* Parse once per URL change. Everything downstream depends on this object,
     so memoising it keeps the heavy filtering below from re-running on every
     unrelated render. */
  const filters = useMemo(() => {
    const out = {
      q: searchParams.get('q')?.trim() ?? '',
      sort: searchParams.get('sort') ?? DEFAULT_SORT,
    };

    for (const k of CSV_KEYS) {
      const raw = searchParams.get(k);
      out[k] = raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
    }

    for (const k of NUM_KEYS) {
      const raw = searchParams.get(k);
      const n = raw === null || raw === '' ? NaN : Number(raw);
      out[k] = Number.isFinite(n) ? n : null;   // junk in the URL degrades to "unset"
    }

    for (const k of FLAG_KEYS) out[k] = searchParams.get(k) === '1';

    const page = Number(searchParams.get('page'));
    out.page = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;

    return out;
  }, [searchParams]);

  /* Single write path. Takes a mutator so every caller gets identical
     page-reset and empty-key-removal behaviour. */
  const commit = useCallback(
    (mutate, { resetPage = true, replace = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      mutate(next);
      if (resetPage) next.delete('page');

      // Strip empty values so the URL stays readable.
      for (const [k, v] of [...next.entries()]) {
        if (v === '' || v === null) next.delete(k);
      }
      setSearchParams(next, { replace });
    },
    [searchParams, setSearchParams],
  );

  /** Add or remove one value from a CSV param. */
  const toggleValue = useCallback(
    (key, value) => {
      commit((p) => {
        const current = p.get(key)?.split(',').filter(Boolean) ?? [];
        const str = String(value);
        const nextList = current.includes(str)
          ? current.filter((v) => v !== str)
          : [...current, str];
        if (nextList.length) p.set(key, nextList.join(','));
        else p.delete(key);
      });
    },
    [commit],
  );

  /** Set or clear a scalar param. Pass null/'' to clear. */
  const setValue = useCallback(
    (key, value) => {
      commit((p) => {
        if (value === null || value === '' || value === false) p.delete(key);
        else p.set(key, String(value));
      });
    },
    [commit],
  );

  const setPriceRange = useCallback(
    (min, max) => {
      commit((p) => {
        if (min === null) p.delete('minPrice'); else p.set('minPrice', String(min));
        if (max === null) p.delete('maxPrice'); else p.set('maxPrice', String(max));
      });
    },
    [commit],
  );

  /* Sort and page are deliberate navigation steps, so they go into history
     (replace: false) and the back button undoes them. Checkbox toggles use
     replace: true — otherwise twelve clicks need twelve back presses. */
  const setSort = useCallback(
    (value) => commit((p) => (value === DEFAULT_SORT ? p.delete('sort') : p.set('sort', value)),
      { replace: false }),
    [commit],
  );

  const setPage = useCallback(
    (n) => commit((p) => (n <= 1 ? p.delete('page') : p.set('page', String(n))),
      { resetPage: false, replace: false }),
    [commit],
  );

  /** Clear filters but keep the search term and sort. */
  const clearAll = useCallback(() => {
    commit((p) => {
      [...CSV_KEYS, ...NUM_KEYS, ...FLAG_KEYS].forEach((k) => p.delete(k));
    });
  }, [commit]);

  const activeCount = useMemo(() => {
    let n = 0;
    CSV_KEYS.forEach((k) => { n += filters[k].length; });
    if (filters.minPrice !== null || filters.maxPrice !== null) n += 1;
    FLAG_KEYS.forEach((k) => { if (filters[k]) n += 1; });
    return n;
  }, [filters]);

  return { filters, activeCount, toggleValue, setValue, setPriceRange, setSort, setPage, clearAll };
}