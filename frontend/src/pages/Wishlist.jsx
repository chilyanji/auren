import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import ProductGrid from '../components/product/ProductGrid.jsx';
import Breadcrumbs from '../components/common/Breadcrumbs.jsx';
import Spinner from '../components/common/Spinner.jsx';

import { wishlistService } from '../services/cart.service.js';
import { useWishlist } from '../context/WishlistContext.jsx';
import { withImagesAll } from '../utils/placeholder.js';
import { useSeo } from '../hooks/useSeo.js';
import './Cart.css';

export default function Wishlist() {
  useSeo({ title: 'Wishlist', noindex: true });
  const { ids } = useWishlist();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  /* Fetched once. Removal is reflected by filtering against the live id set
     below, so un-hearting a card makes it disappear without a refetch. */
  useEffect(() => {
    let cancelled = false;

    wishlistService.get()
      .then((data) => { if (!cancelled) setProducts(withImagesAll(data.products)); })
      .catch(() => { if (!cancelled) setProducts([]); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, []);

  const visible = useMemo(
    () => products.filter((p) => ids.has(String(p._id))),
    [products, ids],
  );

  if (loading) return <Spinner full label="Loading your wishlist" />;

  return (
    <div className="container section">
      <Breadcrumbs trail={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />

      <header className="ct-head">
        <h1>Wishlist</h1>
        <p className="u-muted">
          {visible.length} {visible.length === 1 ? 'fragrance' : 'fragrances'} saved
        </p>
      </header>

      {visible.length === 0 ? (
        <div className="ct-empty">
          <h3>Nothing saved yet</h3>
          <p className="u-muted">Tap the heart on any fragrance to keep it here.</p>
          <Link to="/shop" className="btn btn--primary" style={{ marginTop: 'var(--sp-4)' }}>
            Browse fragrance
          </Link>
        </div>
      ) : (
        <ProductGrid products={visible} priorityCount={4} />
      )}
    </div>
  );
}
