import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, ShoppingBag, Users, Package, AlertTriangle } from 'lucide-react';

import StatCard from '../../components/admin/StatCard.jsx';
import RevenueChart from '../../components/admin/RevenueChart.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import { adminService } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_TONE } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

const DAY_OPTIONS = [7, 30, 90];

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    adminService.summary(days)
      .then((d) => { if (!cancelled) { setData(d); setError(''); } })
      .catch((err) => { if (!cancelled) setError(err.message ?? 'Could not load analytics'); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [days]);

  if (loading && !data) return <Spinner full label="Loading dashboard" />;
  if (error) return <div className="ad-alert">{error}</div>;

  const s = data;

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Last {days} days</p>
        </div>
        <div className="ad-head-actions">
          <select className="ad-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {DAY_OPTIONS.map((d) => <option key={d} value={d}>Last {d} days</option>)}
          </select>
        </div>
      </div>

      <div className="ad-stats">
        <StatCard
          icon={IndianRupee}
          label="Revenue"
          value={formatPrice(s.revenue.allTime)}
          sub={`${s.revenue.paidOrders} settled order${s.revenue.paidOrders === 1 ? '' : 's'} · avg ${formatPrice(s.revenue.averageOrderValue)}`}
        />
        <StatCard
          icon={ShoppingBag}
          label={`Orders (${days}d)`}
          value={s.window.orders}
          sub={`${formatPrice(s.window.value)} booked`}
        />
        <StatCard icon={Users} label="Customers" value={s.counts.customers} />
        <StatCard
          icon={Package}
          label="Products"
          value={s.counts.published}
          sub={`${s.counts.draft} draft · ${s.counts.archived} archived`}
        />
      </div>

      <div className="ad-panel">
        <p className="ad-panel-title">Revenue</p>
        <RevenueChart series={s.revenueByDay} days={days} />
      </div>

      <div className="ad-two-col">
        <div>
          <div className="ad-panel">
            <p className="ad-panel-title">
              Recent orders
              <Link to="/admin/orders" className="dt-link">View all</Link>
            </p>
            <DataTable
              rows={s.recentOrders}
              rowKey={(r) => r.orderNumber}
              empty="No orders yet."
              columns={[
                { key: 'orderNumber', label: 'Order',
                  render: (r) => <Link className="dt-link dt-mono" to={`/admin/orders/${r.orderNumber}`}>{r.orderNumber}</Link> },
                { key: 'placedAt', label: 'Placed',
                  render: (r) => new Date(r.placedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) },
                { key: 'status', label: 'Status',
                  render: (r) => <span className={`ad-pill is-${ORDER_TONE[r.status] ?? 'neutral'}`}>{r.status}</span> },
                { key: 'paymentMethod', label: 'Payment',
                  render: (r) => <>{r.paymentMethod === 'cod' ? 'COD' : 'Online'}<span className="dt-sub">{r.paymentStatus}</span></> },
                { key: 'total', label: 'Total', align: 'right',
                  render: (r) => formatPrice(r.total) },
              ]}
            />
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Top sellers ({days} days)</p>
            <DataTable
              rows={s.topProducts}
              rowKey={(r) => r.sku}
              empty="No sales in this window."
              columns={[
                { key: 'name', label: 'Product',
                  render: (r) => <><Link className="dt-link" to={`/product/${r.slug}`}>{r.name}</Link><span className="dt-sub">{r.brand} · {r.sku}</span></> },
                { key: 'units', label: 'Units', align: 'right' },
                { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatPrice(r.revenue) },
              ]}
            />
          </div>
        </div>

        <div className="ad-panel">
          <p className="ad-panel-title">
            <span><AlertTriangle size={14} strokeWidth={1.6} /> Low stock</span>
            <Link to="/admin/products?lowStock=1" className="dt-link">Manage</Link>
          </p>
          <DataTable
            rows={s.lowStock}
            rowKey={(r) => r.sku}
            empty="Nothing is running low."
            columns={[
              { key: 'name', label: 'Item',
                render: (r) => <><Link className="dt-link" to={`/admin/products/${r.productId}`}>{r.name}</Link><span className="dt-sub">{r.sku} · {r.volumeMl} ml</span></> },
              { key: 'stock', label: 'Left', align: 'right',
                render: (r) => <span className={`ad-pill is-${r.stock === 0 ? 'bad' : 'wait'}`}>{r.stock}</span> },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
