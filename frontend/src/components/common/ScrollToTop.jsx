import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * React Router preserves scroll position across navigation, which feels
 * broken on a shop — you click a product and land halfway down the page.
 *
 * A URL with a #fragment (e.g. /contact#grievance) is left alone: the
 * page scrolls to that section itself (see ContentPage). This component
 * sits ABOVE the pages, and parent effects run after child effects, so
 * scrolling to the top here would undo the page's jump to the section.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null; // renders nothing; it exists only for the side effect
}
