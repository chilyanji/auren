import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

import DataTable from '../../components/admin/DataTable.jsx';
import Modal from '../../components/admin/Modal.jsx';
import { adminService, splitApiError } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';
import { FAMILIES } from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

const BLANK = {
  code: '', description: '', type: 'percentage', value: 10,
  maxDiscount: 0, minSubtotal: 0, usageLimit: 0, perUserLimit: 1,
  firstOrderOnly: false, isActive: true,
  expiresAt: '', families: [],
};

const STATE_TONE = {
  active: 'good', scheduled: 'wait', expired: 'neutral',
  exhausted: 'neutral', disabled: 'bad',
};

export default function AdminCoupons() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await adminService.coupons.list());
    } catch (err) {
      toast.error(err.message ?? 'Could not load coupons');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (row) => {
    if (!window.confirm(`Delete ${row.code}? Codes used on orders are disabled instead.`)) return;
    try {
      const res = await adminService.coupons.remove(row._id);
      toast.success(res.disabled ? 'Disabled (it has been used on orders)' : 'Deleted');
      load();
    } catch (err) {
      toast.error(err.message ?? 'Could not delete');
    }
  };

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Coupons</h1>
          <p>{rows.length} codes</p>
        </div>
        <div className="ad-head-actions">
          <button type="button" className="btn btn--primary" onClick={() => setEditing({ ...BLANK })}>
            <Plus size={15} strokeWidth={1.8} /> New coupon
          </button>
        </div>
      </div>

      <div className="ad-panel">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(r) => r._id}
          empty="No coupons yet."
          columns={[
            { key: 'code', label: 'Code',
              render: (r) => (<>
                <button type="button" className="dt-link dt-mono" onClick={() => setEditing({
                  ...BLANK, ...r,
                  expiresAt: r.expiresAt ? String(r.expiresAt).slice(0, 10) : '',
                  families: r.appliesTo?.families ?? [],
                })}>{r.code}</button>
                <span className="dt-sub">{r.description}</span>
              </>) },
            { key: 'offer', label: 'Offer',
              render: (r) => (r.type === 'percentage'
                ? `${r.value}%${r.maxDiscount ? ` up to ${formatPrice(r.maxDiscount)}` : ''}`
                : formatPrice(r.value)) },
            { key: 'minSubtotal', label: 'Min cart', align: 'right',
              render: (r) => (r.minSubtotal ? formatPrice(r.minSubtotal) : '—') },
            { key: 'usedCount', label: 'Used', align: 'center',
              render: (r) => `${r.usedCount}${r.usageLimit ? ` / ${r.usageLimit}` : ''}` },
            { key: 'totalDiscountGiven', label: 'Given away', align: 'right',
              render: (r) => formatPrice(r.totalDiscountGiven) },
            { key: 'state', label: 'State',
              render: (r) => <span className={`ad-pill is-${STATE_TONE[r.state] ?? 'neutral'}`}>{r.state}</span> },
            { key: 'actions', label: '', align: 'right',
              render: (r) => <button type="button" className="dt-link" onClick={() => remove(r)}>Delete</button> },
          ]}
        />
      </div>

      <CouponModal coupon={editing} onClose={() => setEditing(null)} onSaved={load} />
    </div>
  );
}

function CouponModal({ coupon, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (coupon) { setForm({ ...BLANK, ...coupon }); setErrors({}); setBanner(''); }
  }, [coupon]);

  if (!coupon) return null;
  const isNew = !coupon._id;

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const toggleFamily = (f) =>
    set({ families: form.families.includes(f) ? form.families.filter((x) => x !== f) : [...form.families, f] });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setBanner('');

    const body = {
      code: form.code.trim().toUpperCase(),
      description: form.description,
      type: form.type,
      value: Number(form.value),
      maxDiscount: Number(form.maxDiscount) || 0,
      minSubtotal: Number(form.minSubtotal) || 0,
      usageLimit: Number(form.usageLimit) || 0,
      perUserLimit: Number(form.perUserLimit) || 0,
      firstOrderOnly: form.firstOrderOnly,
      isActive: form.isActive,
      /* An empty date must clear the field, not send "" — the validator
         accepts null but rejects an empty string as a date. */
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      appliesTo: { families: form.families, brands: [], products: [] },
    };

    try {
      if (isNew) await adminService.coupons.create(body);
      else await adminService.coupons.update(coupon._id, body);
      toast.success('Saved');
      onSaved();
      onClose();
    } catch (err) {
      const { fields, message } = splitApiError(err);
      setErrors(fields);
      setBanner(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={isNew ? 'New coupon' : `Edit ${coupon.code}`} onClose={onClose}>
      <form className="ad-form" onSubmit={save}>
        {banner && <div className="ad-alert">{banner}</div>}

        <div className={`ad-field${errors.code ? ' has-error' : ''}`}>
          <label className="ad-label" htmlFor="c-code">Code</label>
          <input id="c-code" value={form.code} disabled={!isNew}
                 onChange={(e) => set({ code: e.target.value.toUpperCase() })} required />
          {errors.code && <span className="ad-error">{errors.code}</span>}
          {!isNew && <span className="ad-hint">The code cannot change — past orders reference it.</span>}
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="c-desc">Description</label>
          <input id="c-desc" value={form.description} onChange={(e) => set({ description: e.target.value })}
                 placeholder="Shown nowhere public — for your own reference" />
        </div>

        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor="c-type">Type</label>
            <select id="c-type" value={form.type} onChange={(e) => set({ type: e.target.value })}>
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </div>
          <div className={`ad-field${errors.value ? ' has-error' : ''}`}>
            <label className="ad-label" htmlFor="c-value">
              {form.type === 'percentage' ? 'Percent off' : 'Rupees off'}
            </label>
            <input id="c-value" type="number" min="0" value={form.value}
                   onChange={(e) => set({ value: e.target.value })} required />
            {errors.value && <span className="ad-error">{errors.value}</span>}
          </div>
        </div>

        <div className="ad-grid-2">
          {form.type === 'percentage' && (
            <div className="ad-field">
              <label className="ad-label" htmlFor="c-max">Cap the discount at</label>
              <input id="c-max" type="number" min="0" value={form.maxDiscount}
                     onChange={(e) => set({ maxDiscount: e.target.value })} />
              <span className="ad-hint">0 = no cap</span>
            </div>
          )}
          <div className="ad-field">
            <label className="ad-label" htmlFor="c-min">Minimum cart value</label>
            <input id="c-min" type="number" min="0" value={form.minSubtotal}
                   onChange={(e) => set({ minSubtotal: e.target.value })} />
          </div>
        </div>

        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor="c-limit">Total uses</label>
            <input id="c-limit" type="number" min="0" value={form.usageLimit}
                   onChange={(e) => set({ usageLimit: e.target.value })} />
            <span className="ad-hint">0 = unlimited</span>
          </div>
          <div className="ad-field">
            <label className="ad-label" htmlFor="c-peruser">Uses per customer</label>
            <input id="c-peruser" type="number" min="0" value={form.perUserLimit}
                   onChange={(e) => set({ perUserLimit: e.target.value })} />
          </div>
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="c-exp">Expires on</label>
          <input id="c-exp" type="date" value={form.expiresAt}
                 onChange={(e) => set({ expiresAt: e.target.value })} />
          <span className="ad-hint">Leave blank for no expiry</span>
        </div>

        <div className="ad-field">
          <span className="ad-label">Limit to families</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-3)' }}>
            {FAMILIES.map((f) => (
              <label className="ad-check" key={f}>
                <input type="checkbox" checked={form.families.includes(f)} onChange={() => toggleFamily(f)} /> {f}
              </label>
            ))}
          </div>
          <span className="ad-hint">None selected = applies to everything</span>
        </div>

        <label className="ad-check">
          <input type="checkbox" checked={form.firstOrderOnly}
                 onChange={(e) => set({ firstOrderOnly: e.target.checked })} /> First order only
        </label>
        <label className="ad-check">
          <input type="checkbox" checked={form.isActive}
                 onChange={(e) => set({ isActive: e.target.checked })} /> Active
        </label>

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
