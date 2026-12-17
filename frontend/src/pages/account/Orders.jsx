import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

import OrderStatusBadge from '../../components/checkout/OrderStatusBadge.jsx';
import Breadcrumbs from '../../components/common/Breadcrumbs.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Spinner from '../../components/common/Spinner.jsx';

import { orderService } from '../../services/order.service.js';
import { formatPrice } from '../../utils/format.js';
import { familyPlaceholder } from '../../utils/placeholder.js';
import { useSeo } from '../../hooks/useSeo.js';
import '../../components/checkout/Checkout.css';

export default function Orders() {
  useSeo({ title: 'My orders', noindex: true });
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    orderService.list(`?page=${page}&limit=10`)
      .then(({ data, meta: m }) => {
        if (cancelled) return;
        setOrders(data);
        setMeta(m);
      })
      .catch(() => { if (!cancelled) setOrders([]); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [page]);

  if (loading) return <Spinner full label="Loading your orders" />;

  return (
    <div className="container section">
      <Breadcrumbs trail={[{ label: 'Home', to: '/' }, { label: 'My orders' }]} />

      <header className="ct-head">
        <h1>My orders</h1>
        <p className="u-muted">{meta?.total ?? 0} order{meta?.total === 1 ? '' : 's'}</p>
      </header>

      {orders.length === 0 ? (
        <div className="ct-empty">
          <h3>No orders yet</h3>
          <p className="u-muted">When you place an order it will appear here.</p>
          <Link to="/shop" className="btn btn--primary" style={{ marginTop: 'var(--sp-4)' }}>
            Browse fragrance
          </Link>
        </div>
      ) : (
        <>
          <ul className="ol-list">
            {orders.map((o) => (
              <li key={o.orderNumber}>
                <Link to={`/order/${o.orderNumber}`} className="ol-card">
                  <div className="ol-thumbs">
                    {o.preview.map((p) => (
                      <img key={p.slug + p.volumeMl}
                           src={p.imageUrl || familyPlaceholder('woody')}
                           alt="" loading="lazy" />
                    ))}
                  </div>

                  <div className="ol-info">
                    <p className="ol-number">{o.orderNumber}</p>
                    <p className="ol-names">
                      {o.preview.map((p) => p.name).join(', ')}
                      {o.itemCount > o.preview.length && ` +${o.itemCount - o.preview.length} more`}
                    </p>
                    <p className="ol-date">
                      {new Date(o.placedAt).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                      {' · '}
                      {o.payment.method === 'cod' ? 'Cash on delivery' : 'Paid online'}
                    </p>
                  </div>

                  <div className="ol-right">
                    <OrderStatusBadge status={o.status} />
                    <span className="ol-total">{formatPrice(o.total)}</span>
                  </div>

                  <ChevronRight size={16} strokeWidth={1.5} className="ol-chev" />
                </Link>
              </li>
            ))}
          </ul>

          <Pagination page={meta?.page ?? 1} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
        </>
      )}
    </div>
  );
}
