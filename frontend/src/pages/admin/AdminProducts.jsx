import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Boxes } from 'lucide-react';
import toast from 'react-hot-toast';

import DataTable, { Pager } from '../../components/admin/DataTable.jsx';
import Modal from '../../components/admin/Modal.jsx';
import { adminService } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { PRODUCT_STATUS, PRODUCT_STATUS_TONE, STOCK_REASONS } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

export default function AdminProducts() {
  /* Filters live in the URL so the dashboard can deep-link
     /admin/products?lowStock=1 and a reload keeps the view. */
  const [params, setParams] = useSearchParams();

  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const lowStock = params.get('lowStock') ?? '';
  const page = Number(params.get('page')) || 1;

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stockFor, setStockFor] = useState(null);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, meta: m } = await adminService.products.list({
        q, status, lowStock, page, limit: 20,
      });
      setRows(data);
      setMeta(m);
    } catch (err) {
      toast.error(err.message ?? 'Could not load products');
    } finally {
      setLoading(false);
    }
  }, [q, status, lowStock, page]);

  useEffect(() => { load(); }, [load]);

  const remove = async (row) => {
    if (!window.confirm(`Delete "${row.name}"? Products used in orders are archived instead.`)) return;
    try {
      const res = await adminService.products.remove(row._id);
      toast.success(res.archived ? 'Archived (it appears in past orders)' : 'Deleted');
      load();
    } catch (err) {
      toast.error(err.message ?? 'Could not delete');
    }
  };

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Products</h1>
          <p>{meta?.total ?? 0} in the catalogue</p>
        </div>
        <div className="ad-head-actions">
          <Link to="/admin/products/new" className="btn btn--primary">
            <Plus size={15} strokeWidth={1.8} /> New product
          </Link>
        </div>
      </div>

      <div className="ad-filters">
        <input
          className="ad-input"
          value={q}
          onChange={(e) => setParam('q', e.target.value)}
          placeholder="Search name, brand, slug or SKU"
          aria-label="Search products"
        />
        <select className="ad-select" value={status} onChange={(e) => setParam('status', e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {PRODUCT_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="ad-check">
          <input type="checkbox" checked={lowStock === '1'}
                 onChange={(e) => setParam('lowStock', e.target.checked ? '1' : '')} />
          Low stock only
        </label>
      </div>

      <div className="ad-panel">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(r) => r._id}
          empty="No products match these filters."
          columns={[
            { key: 'name', label: 'Product',
              render: (r) => (
                <>
                  <Link className="dt-link" to={`/admin/products/${r._id}`}>{r.name}</Link>
                  <span className="dt-sub">{r.brand} · {r.concentration} · {r.family}</span>
                </>
              ) },
            { key: 'status', label: 'Status',
              render: (r) => <span className={`ad-pill is-${PRODUCT_STATUS_TONE[r.status] ?? 'neutral'}`}>{r.status}</span> },
            { key: 'variants', label: 'Variants', align: 'center',
              render: (r) => r.variants.length },
            { key: 'stock', label: 'Stock', align: 'right',
              render: (r) => {
                const total = r.variants.reduce((s, v) => s + (v.isActive ? v.stock : 0), 0);
                return <span className={`ad-pill is-${total === 0 ? 'bad' : total <= 5 ? 'wait' : 'neutral'}`}>{total}</span>;
              } },
            { key: 'priceFrom', label: 'From', align: 'right',
              render: (r) => (
                <>
                  {formatPrice(r.priceFrom)}
                  {r.discountPercent > 0 && <span className="dt-sub">−{r.discountPercent}%</span>}
                </>
              ) },
            { key: 'actions', label: '', align: 'right',
              render: (r) => (
                <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end' }}>
                  <button type="button" className="dt-link" onClick={() => setStockFor(r)} title="Adjust stock">
                    <Boxes size={15} strokeWidth={1.5} />
                  </button>
                  <button type="button" className="dt-link" onClick={() => remove(r)}>Delete</button>
                </div>
              ) },
          ]}
        />
        <Pager meta={meta} onPage={(p) => setParam('page', String(p))} />
      </div>

      <StockModal product={stockFor} onClose={() => setStockFor(null)} onSaved={load} />
    </div>
  );
}

function StockModal({ product, onClose, onSaved }) {
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState(0);
  const [reason, setReason] = useState('restock');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // Reset whenever a different product opens the modal.
  useEffect(() => {
    if (!product) return;
    const first = product.variants[0];
    setSku(first?.sku ?? '');
    setStock(first?.stock ?? 0);
    setReason('restock');
    setNote('');
  }, [product]);

  if (!product) return null;

  const pick = (nextSku) => {
    setSku(nextSku);
    setStock(product.variants.find((v) => v.sku === nextSku)?.stock ?? 0);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminService.products.setStock(product._id, { sku, stock: Number(stock), reason, note });
      toast.success(`${sku} set to ${stock}`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message ?? 'Could not adjust stock');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={`Adjust stock — ${product.name}`} onClose={onClose}>
      <form className="ad-form" onSubmit={save}>
        <div className="ad-field">
          <label className="ad-label" htmlFor="sm-sku">Variant</label>
          <select id="sm-sku" value={sku} onChange={(e) => pick(e.target.value)}>
            {product.variants.map((v) => (
              <option key={v.sku} value={v.sku}>
                {v.sku} — {v.volumeMl} ml ({v.stock} in stock)
              </option>
            ))}
          </select>
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="sm-stock">New stock level</label>
          <input id="sm-stock" type="number" min="0" value={stock}
                 onChange={(e) => setStock(e.target.value)} required />
          <span className="ad-hint">This is an absolute value, not a change.</span>
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="sm-reason">Reason</label>
          <select id="sm-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {STOCK_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="sm-note">Note</label>
          <input id="sm-note" value={note} maxLength={200}
                 onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
        </div>

        <div className="ad-actions">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
