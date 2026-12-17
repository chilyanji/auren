import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Search, User, Heart, ShoppingBag, Menu, ChevronDown,
  X as CloseIcon, Plus, Minus,
} from 'lucide-react';

import { mainNav } from '../../data/navigation.js';
import { site } from '../../config/site.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { useModalFocus } from '../../hooks/useModalFocus.js';
import './Navbar.css';

export default function Navbar() {
  const [isScrolled, setScrolled]     = useState(false);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [query, setQuery]             = useState('');
  const [openSection, setOpenSection] = useState(null); // mobile accordion

  const location = useLocation();
  const navigate = useNavigate();

  const drawerRef = useRef(null);
  useModalFocus(isDrawerOpen, drawerRef);

  const { isAuthenticated, user, isAdmin, logout } = useAuth();

  const { itemCount: cartCount, openCart } = useCart();
  const { count: wishCount } = useWishlist();

  /* Hairline + shadow appear once the page has scrolled. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Any navigation closes every overlay. */
  useEffect(() => {
    setDrawerOpen(false);
    setSearchOpen(false);
    setOpenSection(null);
  }, [location.pathname, location.search]);

  /* Escape closes overlays. */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setDrawerOpen(false);
      setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* Freeze background scroll while the drawer is open. */
  useEffect(() => {
    document.body.style.overflow = isDrawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isDrawerOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setQuery('');
  };

  /* Signing out does not change the route, so the location effect above
     will not fire — close the drawer explicitly. */
  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className={`nav-root${isScrolled ? ' is-scrolled' : ''}`}>
        <div className="nav-bar container">

          {/* Mobile menu trigger — hidden on desktop via CSS. */}
          <button
            type="button"
            className="nav-icon-btn nav-burger"
            aria-label="Open menu"
            aria-expanded={isDrawerOpen}
            aria-controls="nav-drawer"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={20} strokeWidth={1.4} />
          </button>

          <Link to="/" className="nav-logo" aria-label={`${site.name} home`}>
            {site.name}
          </Link>

          <nav className="nav-main" aria-label="Main">
            <ul className="nav-list">
              {mainNav.map((item) => (
                <li
                  key={item.label}
                  className={`nav-item${item.columns ? ' has-mega' : ''}`}
                >
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `nav-link${isActive ? ' is-active' : ''}${item.highlight ? ' is-highlight' : ''}`
                    }
                  >
                    {item.label}
                    {item.columns && <ChevronDown size={13} strokeWidth={1.6} />}
                  </NavLink>

                  {item.columns && (
                    <div className="nav-mega">
                      <div className="nav-mega-inner container">
                        {item.columns.map((col) => (
                          <div className="nav-mega-col" key={col.title}>
                            <p className="nav-mega-title u-eyebrow">{col.title}</p>
                            <ul>
                              {col.links.map((link) => (
                                <li key={link.to + link.label}>
                                  <Link to={link.to} className="nav-mega-link">
                                    {link.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}

                        {item.promo && (
                          <Link to={item.promo.to} className="nav-mega-promo">
                            <p className="u-eyebrow">{item.promo.eyebrow}</p>
                            <h4>{item.promo.title}</h4>
                            <p className="nav-mega-promo-body">{item.promo.body}</p>
                            <span className="nav-mega-promo-cta">Explore</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="nav-icon-btn"
              aria-label="Search"
              aria-expanded={isSearchOpen}
              onClick={() => setSearchOpen((v) => !v)}
            >
              {isSearchOpen
                ? <CloseIcon size={19} strokeWidth={1.4} />
                : <Search size={19} strokeWidth={1.4} />}
            </button>

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              className="nav-icon-btn nav-hide-sm"
              aria-label={isAuthenticated ? `Account — ${user.name}` : 'Sign in'}
              title={isAuthenticated ? user.name : 'Sign in'}
            >
              {isAuthenticated
                ? <span className="nav-initial" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
                : <User size={19} strokeWidth={1.4} />}
            </Link>

            <Link
              to="/wishlist"
              className="nav-icon-btn nav-cart nav-hide-sm"
              aria-label={`Wishlist, ${wishCount} saved`}
            >
              <Heart size={19} strokeWidth={1.4} />
              {wishCount > 0 && <span className="nav-cart-badge">{wishCount}</span>}
            </Link>

            {/* A button, not a link: the bag opens the drawer. The full
                cart page is still reachable from inside it. */}
            <button
              type="button"
              className="nav-icon-btn nav-cart"
              onClick={openCart}
              aria-label={`Open cart, ${cartCount} items`}
            >
              <ShoppingBag size={19} strokeWidth={1.4} />
              {cartCount > 0 && <span className="nav-cart-badge">{cartCount}</span>}
            </button>
          </div>
        </div>

        {/* Search panel slides down under the bar. */}
        <div className={`nav-search${isSearchOpen ? ' is-open' : ''}`}>
          <form className="nav-search-form container" onSubmit={handleSearch} role="search">
            <Search size={18} strokeWidth={1.4} className="nav-search-icon" />
            <input
              type="search"
              className="nav-search-input"
              placeholder="Search by house, fragrance or note — try &ldquo;oud&rdquo;"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search fragrances"
            />
            <button type="submit" className="btn btn--primary nav-search-submit">
              Search
            </button>
          </form>
        </div>
      </header>

      {/* ---------- Mobile drawer ---------- */}
      <div
        className={`nav-scrim${isDrawerOpen ? ' is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        ref={drawerRef}
        id="nav-drawer"
        tabIndex={-1}
        className={`nav-drawer${isDrawerOpen ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        /* inert, not aria-hidden: a closed menu must also leave the tab
           order, or keyboard users tab through invisible links. */
        inert={!isDrawerOpen}
      >
        <div className="nav-drawer-head">
          <span className="nav-logo">{site.name}</span>
          <button
            type="button"
            className="nav-icon-btn"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          >
            <CloseIcon size={20} strokeWidth={1.4} />
          </button>
        </div>

        <nav className="nav-drawer-nav">
          {mainNav.map((item) => {
            const isOpen = openSection === item.label;

            if (!item.columns) {
              return (
                <Link key={item.label} to={item.to} className="nav-drawer-link">
                  {item.label}
                </Link>
              );
            }

            return (
              <div key={item.label} className="nav-drawer-group">
                <button
                  type="button"
                  className="nav-drawer-link nav-drawer-toggle"
                  aria-expanded={isOpen}
                  onClick={() => setOpenSection(isOpen ? null : item.label)}
                >
                  {item.label}
                  {isOpen
                    ? <Minus size={16} strokeWidth={1.5} />
                    : <Plus size={16} strokeWidth={1.5} />}
                </button>

                {isOpen && (
                  <div className="nav-drawer-panel">
                    <Link to={item.to} className="nav-drawer-sublink is-all">
                      Shop all {item.label.toLowerCase()}
                    </Link>
                    {item.columns.map((col) => (
                      <div key={col.title} className="nav-drawer-subgroup">
                        <p className="u-eyebrow">{col.title}</p>
                        {col.links.map((link) => (
                          <Link
                            key={link.to + link.label}
                            to={link.to}
                            className="nav-drawer-sublink"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="nav-drawer-foot">
          {isAuthenticated ? (
            <>
              <p className="u-eyebrow" style={{ marginBottom: 'var(--sp-3)' }}>{user.name}</p>
              <Link to="/account" className="nav-drawer-sublink">My account</Link>
              <Link to="/account/orders" className="nav-drawer-sublink">My orders</Link>
              <Link to="/wishlist" className="nav-drawer-sublink">Wishlist</Link>
              {isAdmin && <Link to="/admin" className="nav-drawer-sublink">Admin dashboard</Link>}
              <button type="button" className="nav-drawer-sublink" onClick={handleLogout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-drawer-sublink">Sign in</Link>
              <Link to="/register" className="nav-drawer-sublink">Create account</Link>
            </>
          )}
        </div>
      </aside>
    </>
  );
}