import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AnnouncementBar from './AnnouncementBar.jsx';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import CartDrawer from '../cart/CartDrawer.jsx';
import SkipLink from '../common/SkipLink.jsx';
import './PublicLayout.css';

export default function PublicLayout() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const lastPath = useRef(pathname);

  /* A client-side route change swaps the page without a reload, so a
     screen reader announces nothing and keyboard focus stays on the link
     that was clicked — often inside a menu that has just closed. Moving
     focus to <main> puts the user at the start of the new page.

     Pathname only: filter and sort changes update the query string and
     must NOT pull focus away from the control being used. A fresh page
     load keeps the browser's default, so the skip link is the first Tab. */
  useEffect(() => {
    // Compared with the previous path rather than a "first render" flag:
    // React StrictMode runs effects twice in development, which would
    // spend the flag and steal focus from the skip link on page load.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="pl-root">
      <SkipLink />
      <AnnouncementBar />
      <Navbar />
      {/* Child route renders here. tabIndex -1: focusable from script
          (skip link, route change) but not a Tab stop. */}
      <main id="main-content" className="pl-main" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      {/* One instance for the whole app — not per page. */}
      <CartDrawer />
    </div>
  );
}
