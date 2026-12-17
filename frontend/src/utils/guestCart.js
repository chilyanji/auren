const KEY = 'sillage.cart.v1';

/* localStorage throws in a few real situations — Safari private mode,
   quota exhausted, storage disabled by policy. Every access is guarded,
   and a failure degrades to "empty cart", never to a crashed page. */

export function readGuestCart() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Keep only well-formed entries — the key is user-editable.
    return parsed
      .filter((i) => i && typeof i.productId === 'string' && typeof i.sku === 'string')
      .map((i) => ({
        productId: i.productId,
        sku: String(i.sku).toUpperCase(),
        quantity: Math.max(1, Math.min(Number(i.quantity) || 1, 5)),
      }))
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function writeGuestCart(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Non-fatal: the cart simply will not survive a reload.
  }
}

export function clearGuestCart() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}