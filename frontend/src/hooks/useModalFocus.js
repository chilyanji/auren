import { useEffect } from 'react';

const FOCUSABLE = [
  'a[href]', 'area[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', 'iframe', '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

const focusablesIn = (root) =>
  [...root.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0);

/**
 * Keyboard focus management for a slide-out panel that behaves as a modal
 * (cart drawer, mobile menu).
 *
 *   - on open:  remembers what had focus, then focuses the panel
 *   - while open: Tab / Shift+Tab cycle inside the panel instead of
 *                 escaping to the page hidden behind the scrim
 *   - on close: returns focus to where it was — unless focus has already
 *               moved somewhere deliberate (e.g. a link in the panel
 *               navigated to a new page, which focuses that page's <main>)
 *
 * Pair it with `inert={!open}` on the panel, so the CLOSED panel's links
 * are out of the tab order. Without that, keyboard users tab into an
 * off-screen menu they cannot see.
 */
export function useModalFocus(open, panelRef) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return undefined;

    const opener = document.activeElement;
    panel.focus({ preventScroll: true });

    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      const items = focusablesIn(panel);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const active = document.activeElement;
      const focusStillInPanel = panel.contains(active) || active === document.body || active === null;
      if (focusStillInPanel && opener?.isConnected && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open, panelRef]);
}
