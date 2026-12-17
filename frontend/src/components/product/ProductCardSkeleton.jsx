import './ProductCardSkeleton.css';

export function ProductCardSkeleton() {
  return (
    <div className="pcs-root" aria-hidden="true">
      <div className="pcs-media sk" />
      <div className="pcs-line sk" style={{ width: '40%' }} />
      <div className="pcs-line sk" style={{ width: '70%', height: 18 }} />
      <div className="pcs-line sk" style={{ width: '55%' }} />
      <div className="pcs-line sk" style={{ width: '30%' }} />
    </div>
  );
}

export default function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="pcs-grid" role="status" aria-label="Loading fragrances">
      {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}