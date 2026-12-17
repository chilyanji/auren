import ProductCard from './ProductCard.jsx';
import './ProductGrid.css';

/**
 * @param {Array}  products
 * @param {number} priorityCount  How many leading cards skip lazy loading.
 */
export default function ProductGrid({ products, priorityCount = 0 }) {
  if (!products?.length) {
    return <p className="pg-empty u-muted">No fragrances match these filters.</p>;
  }

  return (
    <div className="pg-root">
      {products.map((p, i) => (
        <ProductCard key={p._id} product={p} priority={i < priorityCount} />
      ))}
    </div>
  );
}