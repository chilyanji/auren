import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

import DataTable from '../../components/admin/DataTable.jsx';
import Modal from '../../components/admin/Modal.jsx';
import { adminService, splitApiError } from '../../services/admin.service.js';
import '../../components/admin/Admin.css';

const BLANK = { name: '', description: '', countryOfOrigin: '', sortOrder: 0, isActive: true };

export default function AdminBrands() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);   // null | { _id?, ...fields }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await adminService.brands.list());
    } catch (err) {
      toast.error(err.message ?? 'Could not load brands');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (row) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    try {
      await adminService.brands.remove(row._id);
      toast.success('Brand deleted');
      load();
    } catch (err) {
      toast.error(err.message ?? 'Could not delete');
    }
  };

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Brands</h1>
          <p>{rows.length} houses</p>
        </div>
        <div className="ad-head-actions">
          <button type="button" className="btn btn--primary" onClick={() => setEditing({ ...BLANK })}>
            <Plus size={15} strokeWidth={1.8} /> New brand
          </button>
        </div>
      </div>

      <div className="ad-panel">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(r) => r._id}
          empty="No brands yet."
          columns={[
            { key: 'name', label: 'Brand',
              render: (r) => (<>
                <button type="button" className="dt-link" onClick={() => setEditing({ ...r })}>{r.name}</button>
                <span className="dt-sub">/{r.slug}</span>
              </>) },
            { key: 'countryOfOrigin', label: 'Origin', render: (r) => r.countryOfOrigin || '—' },
            { key: 'productCount', label: 'Products', align: 'center' },
            { key: 'isActive', label: 'Status',
              render: (r) => <span className={`ad-pill is-${r.isActive ? 'good' : 'neutral'}`}>{r.isActive ? 'active' : 'hidden'}</span> },
            { key: 'actions', label: '', align: 'right',
              render: (r) => <button type="button" className="dt-link" onClick={() => remove(r)}>Delete</button> },
          ]}
        />
      </div>

      <BrandModal brand={editing} onClose={() => setEditing(null)} onSaved={load} />
    </div>
  );
}

function BrandModal({ brand, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (brand) { setForm({ ...BLANK, ...brand }); setErrors({}); setBanner(''); }
  }, [brand]);

  if (!brand) return null;
  const isNew = !brand._id;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setBanner('');
    try {
      const body = {
        name: form.name,
        description: form.description,
        countryOfOrigin: form.countryOfOrigin,
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };
      /* A rename backfills brandName across every product — the API
         reports how many, so surface that rather than a generic toast. */
      const res = isNew
        ? await adminService.brands.create(body)
        : await adminService.brands.update(brand._id, body);
      toast.success(res?.backfilled ? `Saved. ${res.backfilled} product(s) renamed.` : 'Saved');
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
    <Modal open title={isNew ? 'New brand' : `Edit ${brand.name}`} onClose={onClose}>
      <form className="ad-form" onSubmit={save}>
        {banner && <div className="ad-alert">{banner}</div>}

        <div className={`ad-field${errors.name ? ' has-error' : ''}`}>
          <label className="ad-label" htmlFor="b-name">Name</label>
          <input id="b-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          {errors.name && <span className="ad-error">{errors.name}</span>}
          {!isNew && <span className="ad-hint">Renaming updates every product that carries this brand.</span>}
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="b-origin">Country of origin</label>
          <input id="b-origin" value={form.countryOfOrigin}
                 onChange={(e) => setForm({ ...form, countryOfOrigin: e.target.value })} />
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor="b-desc">Description</label>
          <textarea id="b-desc" rows={3} value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>

        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor="b-sort">Sort order</label>
            <input id="b-sort" type="number" value={form.sortOrder}
                   onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          </div>
          <label className="ad-check" style={{ alignSelf: 'end', paddingBottom: 10 }}>
            <input type="checkbox" checked={form.isActive}
                   onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Visible in filters
          </label>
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
