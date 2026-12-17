import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';
import toast from 'react-hot-toast';

import { api } from '../services/api.js';
import { cartService } from '../services/cart.service.js';
import { readGuestCart, writeGuestCart, clearGuestCart } from '../utils/guestCart.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

const EMPTY_VIEW = {
  lines: [], issues: [], itemCount: 0, subtotal: 0, productDiscount: 0,
  couponDiscount: 0, shipping: 0, total: 0, amountToFreeShipping: 0,
  freeShippingThreshold: 1499, couponCode: null, guest: true,
};

export function CartProvider({ children }) {
  const { isAuthenticated, initialising } = useAuth();

  const [view, setView] = useState(EMPTY_VIEW);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);       // a mutation is in flight
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Tracks the guest→member transition so the merge runs on sign-in only.
  const wasAuthed = useRef(false);

  /* ---------------- loading ---------------- */

  const loadGuest = useCallback(async () => {
    const items = readGuestCart();
    if (!items.length) { setView({ ...EMPTY_VIEW }); return; }

    const data = await cartService.preview(items);

    /* The server may have dropped or clamped lines. Write those
       corrections back to localStorage so the next read is already clean. */
    const { remove = [], clamp = [] } = data.corrections ?? {};
    if (remove.length || clamp.length) {
      const next = items
        .filter((i) => !remove.includes(i.sku))
        .map((i) => {
          const c = clamp.find((x) => x.sku === i.sku);
          return c ? { ...i, quantity: c.quantity } : i;
        });
      writeGuestCart(next);
    }

    setView(data);
  }, []);

  const refresh = useCallback(async () => {
    try {
      /* loadGuest() sets the view itself. The old one-liner,
         `(await loadGuest(), undefined) ?? EMPTY_VIEW`, always evaluated to
         EMPTY_VIEW for guests and wiped their cart from the screen. */
      if (isAuthenticated) setView(await cartService.get());
      else await loadGuest();
    } catch (err) {
      if (!err.aborted) setView({ ...EMPTY_VIEW });
    }
  }, [isAuthenticated, loadGuest]);

  /* ---------------- initial load + auth transitions ---------------- */

  useEffect(() => {
    if (initialising) return;          // wait until we know who the user is

    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        if (isAuthenticated) {
          /* Just signed in and a guest cart exists → merge, then discard it.
             The server takes the larger quantity per SKU, so replaying this
             is harmless. */
          const guestItems = readGuestCart();
          if (!wasAuthed.current && guestItems.length) {
            const merged = await cartService.merge(guestItems);
            clearGuestCart();
            if (!cancelled) setView(merged);
            if (merged.skipped?.length) {
              toast('Some saved items were unavailable and skipped.');
            }
          } else {
            const data = await cartService.get();
            if (!cancelled) setView(data);
          }
        } else {
          await loadGuest();
        }
      } catch (err) {
        if (!err.aborted && !cancelled) setView({ ...EMPTY_VIEW });
      } finally {
        if (!cancelled) setLoading(false);
        wasAuthed.current = isAuthenticated;
      }
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated, initialising, loadGuest]);

  /* ---------------- mutations ---------------- */

  /* Guest mutations edit localStorage then re-price through the server;
     member mutations go straight to the API. Both end with the same
     view shape, so nothing downstream has to know which one happened. */
  const mutateGuest = useCallback(async (updater) => {
    const next = updater(readGuestCart());
    writeGuestCart(next);
    const data = await cartService.preview(next);
    setView(data);
    return data;
  }, []);

  const addItem = useCallback(async (productId, sku, quantity = 1, label = 'Item') => {
    setBusy(true);
    try {
      if (isAuthenticated) {
        setView(await cartService.add(productId, sku, quantity));
      } else {
        await mutateGuest((items) => {
          const existing = items.find((i) => i.sku === sku);
          if (existing) {
            existing.quantity = Math.min(existing.quantity + quantity, 5);
            return [...items];
          }
          return [...items, { productId, sku, quantity }];
        });
      }
      toast.success(`${label} added to cart`);
      setDrawerOpen(true);
      return true;
    } catch (err) {
      toast.error(err.message ?? 'Could not add to cart');
      return false;
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, mutateGuest]);

  const updateItem = useCallback(async (sku, quantity) => {
    setBusy(true);
    try {
      if (isAuthenticated) setView(await cartService.update(sku, quantity));
      else await mutateGuest((items) => items.map((i) => (i.sku === sku ? { ...i, quantity } : i)));
    } catch (err) {
      toast.error(err.message ?? 'Could not update cart');
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, mutateGuest]);

  const removeItem = useCallback(async (sku) => {
    setBusy(true);
    try {
      if (isAuthenticated) setView(await cartService.remove(sku));
      else await mutateGuest((items) => items.filter((i) => i.sku !== sku));
      toast.success('Removed from cart');
    } catch (err) {
      toast.error(err.message ?? 'Could not remove item');
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, mutateGuest]);

  /* Coupons are server-side only — a guest has no cart to attach one to,
     so the field is hidden until sign-in. Returns a result object rather
     than throwing, because the caller renders the reason inline. */
  const applyCoupon = useCallback(async (code) => {
    if (!isAuthenticated) {
      return { ok: false, message: 'Sign in to use a coupon' };
    }
    setBusy(true);
    try {
      const { data } = await api.post('/cart/coupon', { code });
      setView(data.data);
      toast.success('Coupon applied');
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err.message ?? 'That coupon could not be applied' };
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated]);

  const removeCoupon = useCallback(async () => {
    setBusy(true);
    try {
      const { data } = await api.delete('/cart/coupon');
      setView(data.data);
    } catch (err) {
      toast.error(err.message ?? 'Could not remove the coupon');
    } finally {
      setBusy(false);
    }
  }, []);

  const clearCart = useCallback(async () => {
    setBusy(true);
    try {
      if (isAuthenticated) setView(await cartService.clear());
      else { clearGuestCart(); setView({ ...EMPTY_VIEW }); }
    } catch (err) {
      toast.error(err.message ?? 'Could not clear cart');
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated]);

  const value = useMemo(() => ({
    ...view,
    loading,
    busy,
    drawerOpen,
    openCart: () => setDrawerOpen(true),
    closeCart: () => setDrawerOpen(false),
    addItem, updateItem, removeItem, clearCart, refresh,
    applyCoupon, removeCoupon,
  }), [view, loading, busy, drawerOpen, addItem, updateItem, removeItem,
       clearCart, refresh, applyCoupon, removeCoupon]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}