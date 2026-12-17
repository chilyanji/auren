import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';

import { useWishlist } from '../../context/WishlistContext.jsx';
import { formatPrice } from '../../utils/format.js';
import { CONCENTRATION_LABEL, FAMILY_LABEL, labelFor } from '../../utils/labels.js';
import './ProductCard.css';

/**
 * @param {object}  product   A record from the Phase 1 Product contract.
 * @param {boolean} priority  True for above-the-fold cards — skips lazy loading.
 */
export default function ProductCard({ product, priority = false }) {
  const { isWished, toggle } = useWishlist();
  const wished = isWished(product._id);

  const {
    slug, name, brand, images, concentration, family,
    priceFrom, mrpFrom, discountPercent, inStock,
    isNewArrival, ratingAvg, ratingCount, variants,
  } = product;

  const primary = images.find((i) => i.isPrimary) ?? images[0];
  const bottleSizes = variants.filter((v) => v.isActive && v.packType === 'bottle');
  const sample = variants.find((v) => v.packType === 'sample' && v.stock > 0);

  /* The whole card is a <Link>. Without preventDefault the wishlist click
     would also navigate to the product page. stopPropagation keeps the
     event from bubbling to any future parent handler. */
  const toggleWish = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(product._id, product.name);
  };

  return (
    <Link to={`/product/${slug}`} className={`pc-root${inStock ? '' : ' is-out'}`}>
      <div className="pc-media">
        <img
          className="pc-img"
          src={primary.url}
          alt={primary.alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />

        <div className="pc-badges">
          {!inStock && <span className="pc-badge pc-badge--out">Sold out</span>}
          {inStock && discountPercent > 0 && (
            <span className="pc-badge pc-badge--sale">&minus;{discountPercent}%</span>
          )}
          {inStock && isNewArrival && discountPercent === 0 && (
            <span className="pc-badge">New</span>
          )}
        </div>

        <button
          type="button"
          className={`pc-wish${wished ? ' is-on' : ''}`}
          onClick={toggleWish}
          aria-pressed={wished}
          aria-label={wished ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
        >
          <Heart size={17} strokeWidth={1.5} fill={wished ? 'currentColor' : 'none'} />
        </button>

        {/* Sizes slide up on hover. aria-hidden because the same information
            is presented properly on the product page — this is a visual cue. */}
        {inStock && bottleSizes.length > 0 && (
          <div className="pc-sizes" aria-hidden="true">
            {bottleSizes.map((v) => (
              <span key={v.sku} className="pc-size">{v.volumeMl} ml</span>
            ))}
          </div>
        )}
      </div>

      <div className="pc-body">
        <p className="pc-brand">{brand}</p>
        <h3 className="pc-name">{name}</h3>
        <p className="pc-meta">
          {labelFor(CONCENTRATION_LABEL, concentration)}
          <span className="pc-dot">·</span>
          {labelFor(FAMILY_LABEL, family)}
        </p>

        <div className="pc-price">
          <span className="pc-price-now">{formatPrice(priceFrom)}</span>
          {discountPercent > 0 && (
            <span className="pc-price-was">{formatPrice(mrpFrom)}</span>
          )}
        </div>

        <div className="pc-foot">
          {ratingCount > 0 && (
            <span className="pc-rating">
              <span className="pc-star">&#9733;</span>
              {ratingAvg.toFixed(1)}
              <em>({ratingCount})</em>
            </span>
          )}
          {sample && <span className="pc-sample">Sample {formatPrice(sample.price)}</span>}
        </div>
      </div>
    </Link>
  );
}