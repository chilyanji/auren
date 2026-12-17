import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Package, ClipboardList, Users, Ticket, Tags, ExternalLink } from 'lucide-react';
import { site } from '../../config/site.js';
import { useSeo } from '../../hooks/useSeo.js';
import SkipLink from '../common/SkipLink.jsx';
import './AdminLayout.css';

const adminNav = [
  { to: '/admin',           label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products',  label: 'Products',  icon: Package },
  { to: '/admin/orders',    label: 'Orders',    icon: ClipboardList },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/brands',    label: 'Brands',    icon: Tags },
  { to: '/admin/coupons',   label: 'Coupons',   icon: Ticket },
];

export default function AdminLayout() {
  /* One call covers every admin screen: never indexed. robots.txt also
     disallows /admin, but noindex is what actually keeps a leaked link
     out of search results. */
  useSeo({ title: 'Admin', noindex: true });

  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const lastPath = useRef(pathname);

  // Same reasoning as PublicLayout: land keyboard users at the new screen.
  useEffect(() => {
    // Compared with the previous path rather than a "first render" flag:
    // React StrictMode runs effects twice in development, which would
    // spend the flag and steal focus from the skip link on page load.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="ad-root">
      <SkipLink />
      <aside className="ad-sidebar">
        <Link to="/admin" className="ad-brand">
          {site.name}<span>admin</span>
        </Link>

        <nav className="ad-nav" aria-label="Admin">
          {adminNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `ad-nav-link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="ad-store-link">
          <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
          View store
        </Link>
      </aside>

      <main id="main-content" className="ad-content" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
