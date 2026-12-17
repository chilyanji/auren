import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';

import DataTable, { Pager } from '../../components/admin/DataTable.jsx';
import Modal from '../../components/admin/Modal.jsx';
import { adminService } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_TONE } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

export default function AdminCustomers() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Number(params.get('page')) || 1;

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: m } = await adminService.customers.list({ q, page, limit: 20 });
      setRows(data);
      setMeta(m);
    } catch (err) {
      toast.error(err.message ?? 'Could not load customers');
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async (row) => {
    const next = !row.isActive;
    if (!window.confirm(`${next ? 'Enable' : 'Disable'} ${row.email}?`)) return;
    try {
      await adminService.customers.setActive(row._id, next);
      toast.success(next ? 'Account enabled' : 'Account disabled');
      load();
    } catch (err) {
      toast.error(err.message ?? 'Could not update the account');
    }
  };

  const open = async (row) => {
    try {
      setDetail(await adminService.customers.get(row._id));
    } catch (err) {
      toast.error(err.message ?? 'Could not load the customer');
    }
  };

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Customers</h1>
          <p>{meta?.total ?? 0} accounts</p>
        </div>
      </div>

      <div className="ad-filters">
        <input className="ad-input" value={q} onChange={(e) => setParam('q', e.target.value)}
               placeholder="Name, email or phone" aria-label="Search customers" />
      </div>

      <div className="ad-panel">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(r) => r._id}
          empty="No customers match."
          columns={[
            { key: 'name', label: 'Customer',
              render: (r) => (
                <>
                  <button type="button" className="dt-link" onClick={() => open(r)}>{r.name}</button>
                  <span className="dt-sub">{r.email}</span>
                </>
              ) },
            { key: 'role', label: 'Role',
              render: (r) => <span className={`ad-pill is-${r.role === 'admin' ? 'wait' : 'neutral'}`}>{r.role}</span> },
            { key: 'orders', label: 'Orders', align: 'center' },
            { key: 'spent', label: 'Spent', align: 'right', render: (r) => formatPrice(r.spent) },
            { key: 'joinedAt', label: 'Joined',
              render: (r) => new Date(r.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) },
            { key: 'isActive', label: 'Status',
              render: (r) => <span className={`ad-pill is-${r.isActive ? 'good' : 'bad'}`}>{r.isActive ? 'active' : 'disabled'}</span> },
            { key: 'actions', label: '', align: 'right',
              render: (r) => (
                <button type="button" className="dt-link" onClick={() => toggleActive(r)}>
                  {r.isActive ? 'Disable' : 'Enable'}
                </button>
              ) },
          ]}
        />
        <Pager meta={meta} onPage={(p) => setParam('page', String(p))} />
      </div>

      <Modal open={Boolean(detail)} title={detail?.customer.name ?? ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <dl className="ad-kv">
              <dt>Email</dt><dd>{detail.customer.email}</dd>
              <dt>Phone</dt><dd>{detail.customer.phone || '—'}</dd>
              <dt>Joined</dt><dd>{new Date(detail.customer.joinedAt).toLocaleDateString('en-IN')}</dd>
              <dt>Last sign-in</dt>
              <dd>{detail.customer.lastLoginAt ? new Date(detail.customer.lastLoginAt).toLocaleString('en-IN') : 'never'}</dd>
              <dt>Addresses</dt><dd>{detail.customer.addresses.length}</dd>
            </dl>

            <p className="ad-panel-title" style={{ marginTop: 'var(--sp-5)' }}>Recent orders</p>
            <DataTable
              rows={detail.orders}
              rowKey={(o) => o.orderNumber}
              empty="No orders yet."
              columns={[
                { key: 'orderNumber', label: 'Order', render: (o) => <span className="dt-mono">{o.orderNumber}</span> },
                { key: 'status', label: 'Status',
                  render: (o) => <span className={`ad-pill is-${ORDER_TONE[o.status] ?? 'neutral'}`}>{o.status}</span> },
                { key: 'total', label: 'Total', align: 'right', render: (o) => formatPrice(o.total) },
              ]}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
