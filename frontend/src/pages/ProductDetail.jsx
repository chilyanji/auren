import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, Minus, Plus, ShieldCheck, Truck, RotateCcw } from 'lucide-react';

import ProductGallery from '../components/product/ProductGallery.jsx';
import VariantSelector from '../components/product/VariantSelector.jsx';
import NotesPyramid from '../components/product/NotesPyramid.jsx';
import ScentProfile from '../components/product/ScentProfile.jsx';
import ProductGrid from '../components/product/ProductGrid.jsx';
import Accordion from '../components/common/Accordion.jsx';
import Breadcrumbs from '../components/common/Breadcrumbs.jsx';
import SectionHeader from '../components/common/SectionHeader.jsx';
import Spinner from '../components/common/Spinner.jsx';

import { useProduct } from '../hooks/useProducts.js';
import { useSeo } from '../hooks/useSeo.js';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { formatPrice } from '../utils/format.js';
import { absoluteUrl, breadcrumbJsonLd, productJsonLd, snippet } from '../utils/seo.js';
import { commerce, policy, range } from '../config/policies.js';
import {
  CONCENTRATION_LABEL, FAMILY_LABEL, GENDER_LABEL, labelFor,
} from '../utils/labels.js';
import './ProductDetail.css';

export default function ProductDetail() {
  const { slug } = useParams();
  const { product, related, loading, notFound } = useProduct(slug);
  const { addItem, busy } = useCart();
  const { isWished, toggle } = useWishlist();

  /* Everything a customer can buy as a unit. The 2 ml sample is an add-on,
     not a size option, so it is excluded here and offered separately below. */
  const bottles = useMemo(
    () => product?.variants.filter((v) => v.isActive && v.packType !== 'sample') ?? [],
    [product],
  );

  const sample = product?.variants.find((v) => v.packType === 'sample' && v.stock > 0);

  /* Cheapest in-stock bottle; falls back to the first listed so the page
     still renders when everything is sold out. */
  const defaultSku = useMemo(() => {
    const available = bottles.filter((v) => v.stock > 0);
    const pool = available.length ? available : bottles;
    return pool.length
      ? pool.reduce((lo, v) => (v.price < lo.price ? v : lo), pool[0]).sku
      : null;
  }, [bottles]);

  const [sku, setSku] = useState(null);
  const [qty, setQty] = useState(1);
  const [withSample, setWithSample] = useState(false);

  /* Two jobs:
     1. The product arrives asynchronously, so useState's initial value is
        computed before any data exists. This applies the real default.
     2. Clicking a related product changes the slug WITHOUT unmounting this
        component, so stale size, quantity and wishlist state would carry
        over to a different fragrance. */
  useEffect(() => {
    setSku(defaultSku);
    setQty(1);
    setWithSample(false);
  }, [defaultSku, slug]);

  const trail = product
    ? [
        { label: 'Home', to: '/' },
        { label: 'Shop', to: '/shop' },
        { label: labelFor(GENDER_LABEL, product.gender), to: `/shop/${product.gender}` },
        { label: product.name },
      ]
    : [];
  const canonicalPath = `/product/${product?.slug ?? slug}`;
  const primaryImage = product?.images?.find((i) => i.isPrimary) ?? product?.images?.[0];

  useSeo(product
    ? {
        title: `${product.name} by ${product.brand}`,
        description: snippet(product.shortDescription || product.description),
        path: canonicalPath,
        image: primaryImage?.url,          // data: placeholders are skipped inside useSeo
        type: 'product',
        jsonLd: [
          productJsonLd(product, { url: absoluteUrl(canonicalPath), bottles }),
          breadcrumbJsonLd(trail, canonicalPath),
        ],
      }
    : { title: notFound ? 'Fragrance not found' : undefined, noindex: notFound });

  /* Early returns come AFTER every hook. Returning above them would change
     the hook call order between renders and break the rules of hooks. */
  if (loading) return <Spinner full label="Loading fragrance" />;

  if (notFound || !product) {
    return (
      <div className="container section pd-missing">
        <h1>Fragrance not found</h1>
        <p className="u-muted">It may have been discontinued or the link is wrong.</p>
        <Link to="/shop" className="btn btn--primary">Browse all fragrance</Link>
      </div>
    );
  }

  const selected = bottles.find((v) => v.sku === sku) ?? bottles[0] ?? null;

  // Cap at 5 as well as at stock — an unbounded quantity box on a
  // high-value, flammable-classified product invites fraud orders.
  const maxQty = Math.max(1, Math.min(selected?.stock ?? 1, 5));
  const canBuy = (selected?.stock ?? 0) > 0;

  const lineTotal = (selected?.price ?? 0) * qty + (withSample && sample ? sample.price : 0);
  const saving = selected ? (selected.mrp - selected.price) * qty : 0;

  const wished = isWished(product._id);

  const addToCart = async () => {
    const ok = await addItem(
      product._id, selected.sku, qty,
      `${product.name} ${selected.volumeMl} ml`,
    );
    /* The vial is a separate SKU, so it becomes a second line. Added only
       after the main item succeeded — otherwise a stock rejection on the
       bottle would still leave a lone sample in the cart. */
    if (ok && withSample && sample) {
      await addItem(product._id, sample.sku, 1, `${sample.volumeMl} ml vial`);
      setWithSample(false);
    }
  };

  const changeQty = (delta) =>
    setQty((q) => Math.min(maxQty, Math.max(1, q + delta)));

  return (
    <div className="pd-page">
      <div className="container">
        <Breadcrumbs trail={trail} />

        <div className="pd-top">
          <ProductGallery
            images={product.images}
            badge={product.discountPercent > 0 ? `\u2212${product.discountPercent}%` : null}
          />

          <div className="pd-info">
            <Link to={`/shop?brand=${encodeURIComponent(product.brand)}`} className="pd-brand">
              {product.brand}
            </Link>
            <h1 className="pd-name">{product.name}</h1>

            <p className="pd-meta">
              {labelFor(CONCENTRATION_LABEL, product.concentration)}
              <span className="pd-dot">·</span>
              {labelFor(FAMILY_LABEL, product.family)}
              <span className="pd-dot">·</span>
              {labelFor(GENDER_LABEL, product.gender)}
            </p>

            {product.ratingCount > 0 && (
              <p className="pd-rating">
                <span className="pd-star">&#9733;</span>
                {product.ratingAvg.toFixed(1)}
                <em>({product.ratingCount} reviews)</em>
              </p>
            )}

            <p className="pd-short">{product.shortDescription}</p>

            <div className="pd-price">
              <span className="pd-price-now">{formatPrice(selected?.price ?? 0)}</span>
              {selected && selected.mrp > selected.price && (
                <>
                  <span className="pd-price-was">{formatPrice(selected.mrp)}</span>
                  <span className="pd-price-off">
                    {Math.round(((selected.mrp - selected.price) / selected.mrp) * 100)}% off
                  </span>
                </>
              )}
            </div>
            <p className="pd-tax">Inclusive of all taxes</p>

            <div className="pd-block">
              <VariantSelector
                variants={bottles}
                selectedSku={selected?.sku}
                /* Reset quantity on size change — 3 of a 50 ml with 12 in
                   stock must not carry into a 100 ml with 4 in stock. */
                onSelect={(next) => { setSku(next); setQty(1); }}
              />
            </div>

            {sample && (
              <label className="pd-sample">
                <input
                  type="checkbox"
                  checked={withSample}
                  onChange={(e) => setWithSample(e.target.checked)}
                />
                <span>
                  Add a {sample.volumeMl} ml discovery vial
                  <em> — {formatPrice(sample.price)}</em>
                </span>
              </label>
            )}

            <div className="pd-buy">
              <div className="pd-qty" role="group" aria-label="Quantity">
                <button type="button" onClick={() => changeQty(-1)} disabled={qty <= 1} aria-label="Decrease quantity">
                  <Minus size={15} strokeWidth={1.8} />
                </button>
                <span aria-live="polite">{qty}</span>
                <button type="button" onClick={() => changeQty(1)} disabled={qty >= maxQty} aria-label="Increase quantity">
                  <Plus size={15} strokeWidth={1.8} />
                </button>
              </div>

              <button
                type="button"
                className="btn btn--primary pd-add"
                disabled={!canBuy || busy}
                onClick={addToCart}
              >
                {busy ? 'Adding\u2026' : canBuy ? 'Add to cart' : 'Sold out'}
              </button>

              <button
                type="button"
                className={`pd-wish${wished ? ' is-on' : ''}`}
                aria-pressed={wished}
                aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                onClick={() => toggle(product._id, product.name)}
              >
                <Heart size={18} strokeWidth={1.5} fill={wished ? 'currentColor' : 'none'} />
              </button>
            </div>

            {canBuy && (
              <p className="pd-total">
                Total <strong>{formatPrice(lineTotal)}</strong>
                {saving > 0 && <span className="pd-saving">You save {formatPrice(saving)}</span>}
              </p>
            )}

            <ul className="pd-assure">
              <li>
                <ShieldCheck size={16} strokeWidth={1.4} aria-hidden="true" />
                Authentic, sourced from authorised distributors
              </li>
              <li>
                <Truck size={16} strokeWidth={1.4} aria-hidden="true" />
                Ships by surface, {range([commerce.deliveryDays.metro[0], commerce.deliveryDays.nonMetro[1]])} working days
              </li>
              <li>
                <RotateCcw size={16} strokeWidth={1.4} aria-hidden="true" />
                Returns on unopened, sealed items within {policy.returnWindowDays} days
              </li>
            </ul>

            <div className="pd-accordions">
              <Accordion title="Description" defaultOpen>
                <p>{product.description || product.shortDescription}</p>
              </Accordion>

              <Accordion title="Product details">
                <dl>
                  <dt>Net quantity</dt>      <dd>{selected?.volumeMl} ml</dd>
                  <dt>Concentration</dt>     <dd>{labelFor(CONCENTRATION_LABEL, product.concentration)}</dd>
                  <dt>Country of origin</dt> <dd>{product.compliance?.countryOfOrigin || '—'}</dd>
                  <dt>Manufacturer</dt>      <dd>{product.compliance?.manufacturer || '—'}</dd>
                  {/* Legal Metrology: imported goods must name the importer. */}
                  {product.compliance?.importer && (
                    <>
                      <dt>Importer</dt>      <dd>{product.compliance.importer}</dd>
                    </>
                  )}
                  <dt>Batch code</dt>        <dd>{product.compliance?.batchCode || '—'}</dd>
                  <dt>Consumer care</dt>     <dd>{product.compliance?.consumerCare || '—'}</dd>
                  <dt>SKU</dt>               <dd>{selected?.sku ?? '—'}</dd>
                </dl>
              </Accordion>

              <Accordion title="Shipping & returns">
                <p>
                  Alcohol-based fragrance is shipped by surface transport only, so
                  metro deliveries take {range(commerce.deliveryDays.metro)} working days
                  and the rest of India {range(commerce.deliveryDays.nonMetro)}. Returns are
                  accepted on unopened, factory-sealed items within {policy.returnWindowDays} days
                  of delivery.
                </p>
                <p>
                  Full details: <Link to="/shipping">shipping &amp; delivery</Link>
                  {' \u00b7 '}<Link to="/returns">returns</Link>
                  {' \u00b7 '}<Link to="/authenticity">authenticity</Link>.
                </p>
              </Accordion>
            </div>
          </div>
        </div>
      </div>

      <section className="section section--alt">
        <div className="container">
          <SectionHeader eyebrow="How it wears" title="The notes" />
          <div className="pd-split">
            <NotesPyramid notes={product.notes} />
            <ScentProfile
              performance={product.performance}
              season={product.season}
              occasion={product.occasion}
            />
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section">
          <div className="container">
            <SectionHeader
              eyebrow="Similar character"
              title="You may also like"
              linkTo={`/shop?family=${product.family}`}
            />
            <ProductGrid products={related} />
          </div>
        </section>
      )}
    </div>
  );
}