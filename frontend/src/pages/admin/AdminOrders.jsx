import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';

import DataTable, { Pager } from '../../components/admin/DataTable.jsx';
import { adminService } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_STATUS, ORDER_TONE, PAYMENT_STATUS, PAYMENT_TONE } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

export default function AdminOrders() {
  const [params, setParams] = useSearchParams();

  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const paymentStatus = params.get('paymentStatus') ?? '';
  const page = Number(params.get('page')) || 1;

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: m } = await adminService.orders.list({
        q, status, paymentStatus, page, limit: 20,
      });
      setRows(data);
      setMeta(m);
    } catch (err) {
      toast.error(err.message ?? 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }, [q, status, paymentStatus, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Orders</h1>
          <p>{meta?.total ?? 0} matching</p>
        </div>
      </div>

      <div className="ad-filters">
        <input
          className="ad-input" value={q}
          onChange={(e) => setParam('q', e.target.value)}
          placeholder="Order number, customer name, phone or pincode"
          aria-label="Search orders"
        />
        <select className="ad-select" value={status} onChange={(e) => setParam('status', e.target.value)} aria-label="Order status">
          <option value="">All statuses</option>
          {ORDER_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="ad-select" value={paymentStatus} onChange={(e) => setParam('paymentStatus', e.target.value)} aria-label="Payment status">
          <option value="">All payments</option>
          {PAYMENT_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="ad-panel">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(r) => r.orderNumber}
          empty="No orders match these filters."
          columns={[
            { key: 'orderNumber', label: 'Order',
              render: (r) => (
                <>
                  <Link className="dt-link dt-mono" to={`/admin/orders/${r.orderNumber}`}>{r.orderNumber}</Link>
                  <span className="dt-sub">
                    {new Date(r.placedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </>
              ) },
            { key: 'customer', label: 'Customer',
              render: (r) => (
                <>
                  {r.customer?.name ?? '—'}
                  <span className="dt-sub">{r.city ?? ''}</span>
                </>
              ) },
            { key: 'itemCount', label: 'Items', align: 'center' },
            { key: 'payment', label: 'Payment',
              render: (r) => (
                <>
                  {r.payment.method === 'cod' ? 'COD' : 'Online'}
                  <span className={`ad-pill is-${PAYMENT_TONE[r.payment.status] ?? 'neutral'}`} style={{ marginLeft: 6 }}>
                    {r.payment.status}
                  </span>
                </>
              ) },
            { key: 'status', label: 'Status',
              render: (r) => <span className={`ad-pill is-${ORDER_TONE[r.status] ?? 'neutral'}`}>{r.status}</span> },
            { key: 'total', label: 'Total', align: 'right', render: (r) => formatPrice(r.total) },
          ]}
        />
        <Pager meta={meta} onPage={(p) => setParam('page', String(p))} />
      </div>
    </div>
  );
}
