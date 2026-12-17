import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

import VariantEditor from '../../components/admin/VariantEditor.jsx';
import ImageUploader from '../../components/admin/ImageUploader.jsx';
import '../../components/admin/ImageUploader.css';
import Spinner from '../../components/common/Spinner.jsx';
import { adminService, splitApiError } from '../../services/admin.service.js';
import {
  GENDERS, CONCENTRATIONS, FAMILIES, LONGEVITIES, SILLAGES,
  SEASONS, OCCASIONS, PRODUCT_STATUS, SHIPPING_CLASS,
} from '../../utils/adminEnums.js';
import '../../components/admin/Admin.css';

const BLANK = {
  name: '', brandId: '', gender: 'unisex', concentration: 'edp', family: 'woody',
  shortDescription: '', description: '',
  notes: { top: '', heart: '', base: '' },      // comma-separated in the form
  performance: { longevity: 'moderate', sillage: 'moderate' },
  season: [], occasion: [],
  images: [],
  shippingClass: 'flammable_liquid',
  status: 'draft',
  isFeatured: false, isNewArrival: false, isBestSeller: false,
  variants: [{ sku: '', volumeMl: 50, packType: 'bottle', mrp: 0, price: 0, stock: 0, isActive: true }],
};

const toCsv = (arr) => (Array.isArray(arr) ? arr.join(', ') : '');
const fromCsv = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);

export default function AdminProductForm() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();

  const [form, setForm] = useState(BLANK);
  const [brands, setBrands] = useState([]);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    let cancelled = false;
    adminService.brands.list()
      .then((list) => {
        if (cancelled) return;
        setBrands(list);
        if (isNew && list.length) set({ brandId: list[0]._id });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isNew]);

  const load = useCallback(async () => {
    const { product } = await adminService.products.get(id);
    setForm({
      ...BLANK,
      ...product,
      brandId: product.brandId ?? '',
      /* The API returns note arrays; the form edits them as comma lists
         because a tag input is more machinery than this needs. */
      notes: {
        top: toCsv(product.notes?.top),
        heart: toCsv(product.notes?.heart),
        base: toCsv(product.notes?.base),
      },
      season: product.season ?? [],
      occasion: product.occasion ?? [],
      images: product.images ?? [],
      variants: product.variants?.length ? product.variants : BLANK.variants,
    });
  }, [id]);

  useEffect(() => {
    if (isNew) return undefined;
    let cancelled = false;
    load()
      .catch((err) => { if (!cancelled) setBanner(err.message ?? 'Could not load the product'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isNew, load]);

  const toggleIn = (key, value) => {
    const current = form[key];
    set({ [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] });
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setBanner('');

    const payload = {
      ...form,
      notes: {
        top: fromCsv(form.notes.top),
        heart: fromCsv(form.notes.heart),
        base: fromCsv(form.notes.base),
      },
      variants: form.variants.map((v) => ({
        sku: v.sku.trim().toUpperCase(),
        volumeMl: Number(v.volumeMl),
        packType: v.packType,
        mrp: Number(v.mrp),
        price: Number(v.price),
        stock: Number(v.stock),
        isActive: v.isActive !== false,
      })),
    };

    try {
      if (isNew) {
        const { product } = await adminService.products.create(payload);
        toast.success('Product created as a draft');
        navigate(`/admin/products/${product._id}`, { replace: true });
      } else {
        await adminService.products.update(id, payload);
        toast.success('Product saved');
        await load();
      }
    } catch (err) {
      const { fields, message } = splitApiError(err);
      setErrors(fields);
      setBanner(message);
      if (message) toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner full label="Loading product" />;

  const field = (name) => `ad-field${errors[name] ? ' has-error' : ''}`;

  return (
    <form onSubmit={submit}>
      <div className="ad-page-head">
        <div>
          <h1>{isNew ? 'New product' : form.name}</h1>
          <p>{isNew ? 'Created as a draft — publish when it is ready' : `/${form.slug ?? ''}`}</p>
        </div>
        <div className="ad-head-actions">
          <Link to="/admin/products" className="btn btn--ghost">Back</Link>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : isNew ? 'Create' : 'Save changes'}
          </button>
        </div>
      </div>

      {banner && <div className="ad-alert" style={{ marginBottom: 'var(--sp-4)' }}>{banner}</div>}

      <div className="ad-two-col">
        <div>
          <div className="ad-panel">
            <p className="ad-panel-title">Basics</p>
            <div className="ad-form">
              <div className={field('name')}>
                <label className="ad-label" htmlFor="p-name">Name</label>
                <input id="p-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
                {errors.name && <span className="ad-error">{errors.name}</span>}
              </div>

              <div className="ad-grid-3">
                <div className={field('brandId')}>
                  <label className="ad-label" htmlFor="p-brand">Brand</label>
                  <select id="p-brand" value={form.brandId} onChange={(e) => set({ brandId: e.target.value })}>
                    {brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                  {errors.brandId && <span className="ad-error">{errors.brandId}</span>}
                </div>
                <div className={field('gender')}>
                  <label className="ad-label" htmlFor="p-gender">Wears as</label>
                  <select id="p-gender" value={form.gender} onChange={(e) => set({ gender: e.target.value })}>
                    {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className={field('concentration')}>
                  <label className="ad-label" htmlFor="p-conc">Concentration</label>
                  <select id="p-conc" value={form.concentration} onChange={(e) => set({ concentration: e.target.value })}>
                    {CONCENTRATIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="ad-grid-3">
                <div className={field('family')}>
                  <label className="ad-label" htmlFor="p-family">Family</label>
                  <select id="p-family" value={form.family} onChange={(e) => set({ family: e.target.value })}>
                    {FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="ad-field">
                  <label className="ad-label" htmlFor="p-long">Longevity</label>
                  <select id="p-long" value={form.performance.longevity}
                          onChange={(e) => set({ performance: { ...form.performance, longevity: e.target.value } })}>
                    {LONGEVITIES.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div className="ad-field">
                  <label className="ad-label" htmlFor="p-sill">Sillage</label>
                  <select id="p-sill" value={form.performance.sillage}
                          onChange={(e) => set({ performance: { ...form.performance, sillage: e.target.value } })}>
                    {SILLAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className={field('shortDescription')}>
                <label className="ad-label" htmlFor="p-short">Short description</label>
                <input id="p-short" maxLength={200} value={form.shortDescription}
                       onChange={(e) => set({ shortDescription: e.target.value })} />
                <span className="ad-hint">{form.shortDescription.length}/200 — shown on cards</span>
                {errors.shortDescription && <span className="ad-error">{errors.shortDescription}</span>}
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="p-desc">Full description</label>
                <textarea id="p-desc" rows={5} value={form.description}
                          onChange={(e) => set({ description: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Notes pyramid</p>
            <div className="ad-form">
              {['top', 'heart', 'base'].map((tier) => (
                <div className="ad-field" key={tier}>
                  <label className="ad-label" htmlFor={`p-${tier}`}>{tier} notes</label>
                  <input
                    id={`p-${tier}`}
                    value={form.notes[tier]}
                    onChange={(e) => set({ notes: { ...form.notes, [tier]: e.target.value } })}
                    placeholder="Saffron, Bergamot"
                  />
                </div>
              ))}
              <span className="ad-hint">Comma-separated. These drive the notes pyramid and the search index.</span>
            </div>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Images</p>
            <ImageUploader
              images={form.images}
              onChange={(images) => set({ images })}
              disabled={saving}
            />
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Variants</p>
            <VariantEditor
              variants={form.variants}
              onChange={(variants) => set({ variants })}
              disabled={saving}
            />
            <p className="ad-hint" style={{ marginTop: 'var(--sp-3)' }}>
              Price, stock and the catalogue&apos;s &ldquo;from&rdquo; price all come from here.
              Samples are excluded from the headline price automatically.
            </p>
          </div>
        </div>

        <div>
          <div className="ad-panel">
            <p className="ad-panel-title">Publishing</p>
            <div className="ad-form">
              <div className="ad-field">
                <label className="ad-label" htmlFor="p-status">Status</label>
                <select id="p-status" value={form.status} onChange={(e) => set({ status: e.target.value })}>
                  {PRODUCT_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <span className="ad-hint">Only &ldquo;published&rdquo; appears in the shop.</span>
              </div>

              <label className="ad-check">
                <input type="checkbox" checked={form.isFeatured}
                       onChange={(e) => set({ isFeatured: e.target.checked })} /> Featured (homepage)
              </label>
              <label className="ad-check">
                <input type="checkbox" checked={form.isNewArrival}
                       onChange={(e) => set({ isNewArrival: e.target.checked })} /> New arrival
              </label>
              <label className="ad-check">
                <input type="checkbox" checked={form.isBestSeller}
                       onChange={(e) => set({ isBestSeller: e.target.checked })} /> Best seller
              </label>

              <div className="ad-field">
                <label className="ad-label" htmlFor="p-ship">Shipping class</label>
                <select id="p-ship" value={form.shippingClass} onChange={(e) => set({ shippingClass: e.target.value })}>
                  {SHIPPING_CLASS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <span className="ad-hint">
                  Alcohol-based fragrance is a flammable liquid and ships by surface.
                  Alcohol-free attars can be standard.
                </span>
              </div>
            </div>
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Season</p>
            {SEASONS.map((s) => (
              <label className="ad-check" key={s} style={{ marginBottom: 'var(--sp-2)' }}>
                <input type="checkbox" checked={form.season.includes(s)}
                       onChange={() => toggleIn('season', s)} /> {s}
              </label>
            ))}
          </div>

          <div className="ad-panel">
            <p className="ad-panel-title">Occasion</p>
            {OCCASIONS.map((o) => (
              <label className="ad-check" key={o} style={{ marginBottom: 'var(--sp-2)' }}>
                <input type="checkbox" checked={form.occasion.includes(o)}
                       onChange={() => toggleIn('occasion', o)} /> {o}
              </label>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
