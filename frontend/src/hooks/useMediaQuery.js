import { useCallback, useSyncExternalStore } from 'react';

/**
 * True while the CSS media query matches; re-renders when it flips
 * (window resized, phone rotated).
 *
 *   const isNarrow = useMediaQuery('(max-width: 900px)');
 *
 * useSyncExternalStore keeps it tear-free under concurrent rendering, and
 * the server snapshot (false) keeps it safe if the app is ever pre-rendered.
 */
export function useMediaQuery(query) {
  const subscribe = useCallback((onChange) => {
    const mql = window.matchMedia(query);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
