import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { productService } from '../services/product.service.js';
import { withImagesAll } from '../utils/placeholder.js';

/**
 * Fetches the listing for the current URL. Re-runs whenever the path or the
 * query string changes — the URL stays the single source of truth from Phase 4.
 */
export function useProducts() {
  const { categorySlug } = useParams();
  const { search } = useLocation();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /* Keeps the previous results on screen while new ones load, so toggling a
     filter doesn't collapse the page to an empty box and bounce the scroll. */
  const hasLoadedOnce = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);

    productService
      .list({ categorySlug, search, signal: controller.signal })
      .then(({ data, meta: m }) => {
        setItems(withImagesAll(data));
        setMeta(m);
        hasLoadedOnce.current = true;
        setLoading(false);
      })
      .catch((err) => {
        /* An aborted request means a newer one is already in flight —
           do NOT clear loading or show an error, or the UI flickers an
           error for every keystroke in a filter. */
        if (err.aborted) return;
        setError(err.message);
        setLoading(false);
      });

    /* Cancels the previous request on every change. Without this, a slow
       response for "woody" can arrive AFTER a fast one for "woody+floral"
       and overwrite it — the classic listing race condition. */
    return () => controller.abort();
  }, [categorySlug, search]);

  return { items, meta, loading, error, isFirstLoad: loading && !hasLoadedOnce.current };
}

/** Single product plus its related items. */
export function useProduct(slug) {
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setNotFound(false);
    setError(null);
    setProduct(null);

    productService
      .getBySlug(slug, { signal: controller.signal })
      .then((p) => {
        setProduct(withImagesAll([p])[0]);
        setLoading(false);
        // Related is secondary — fetch after, and never block the page on it.
        return productService.getRelated(slug, { signal: controller.signal });
      })
      .then((list) => { if (list) setRelated(withImagesAll(list)); })
      .catch((err) => {
        if (err.aborted) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [slug]);

  return { product, related, loading, notFound, error };
}

/** The three homepage rails in one request. */
export function useHomepage() {
  const [data, setData] = useState({ featured: [], newArrivals: [], bestSellers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    productService
      .homepage({ signal: controller.signal })
      .then((d) => {
        setData({
          featured: withImagesAll(d.featured),
          newArrivals: withImagesAll(d.newArrivals),
          bestSellers: withImagesAll(d.bestSellers),
        });
        setLoading(false);
      })
      .catch((err) => {
        if (err.aborted) return;
        setError(err.message);
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { ...data, loading, error };
}