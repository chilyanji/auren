import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { wishlistService } from '../services/cart.service.js';
import { useAuth } from './AuthContext.jsx';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { isAuthenticated, initialising } = useAuth();
  const navigate = useNavigate();

  // A Set, because isWished() runs once per card on every grid render.
  const [ids, setIds] = useState(() => new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialising) return;
    if (!isAuthenticated) { setIds(new Set()); return; }

    let cancelled = false;
    setLoading(true);

    wishlistService.get()
      .then((data) => { if (!cancelled) setIds(new Set(data.productIds)); })
      .catch(() => { if (!cancelled) setIds(new Set()); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [isAuthenticated, initialising]);

  const isWished = useCallback((productId) => ids.has(String(productId)), [ids]);

  const toggle = useCallback(async (productId, label = 'Item') => {
    if (!isAuthenticated) {
      toast('Sign in to save fragrances');
      navigate('/login');
      return;
    }

    const id = String(productId);
    const wasWished = ids.has(id);

    /* Optimistic: flip immediately so the heart feels instant, then
       reconcile with whatever the server returns. On failure, revert. */
    setIds((prev) => {
      const next = new Set(prev);
      if (wasWished) next.delete(id); else next.add(id);
      return next;
    });

    try {
      const data = wasWished
        ? await wishlistService.remove(id)
        : await wishlistService.add(id);
      setIds(new Set(data.productIds));
      toast.success(wasWished ? `${label} removed from wishlist` : `${label} saved`);
    } catch (err) {
      setIds((prev) => {
        const next = new Set(prev);
        if (wasWished) next.add(id); else next.delete(id);
        return next;
      });
      toast.error(err.message ?? 'Could not update wishlist');
    }
  }, [isAuthenticated, ids, navigate]);

  const value = useMemo(
    () => ({ ids, count: ids.size, loading, isWished, toggle }),
    [ids, loading, isWished, toggle],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}