import { Plus, Trash2 } from 'lucide-react';
import { PACK_TYPES } from '../../utils/adminEnums.js';
import './Admin.css';

const BLANK = { sku: '', volumeMl: 50, packType: 'bottle', mrp: 0, price: 0, stock: 0, isActive: true };

export default function VariantEditor({ variants, onChange, disabled }) {
  const set = (i, patch) =>
    onChange(variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));

  const add = () => onChange([...variants, { ...BLANK }]);
  const remove = (i) => onChange(variants.filter((_, idx) => idx !== i));

  // Mirrors the model's document-level validator so the admin sees it first.
  const skus = variants.map((v) => v.sku.trim().toUpperCase()).filter(Boolean);
  const duplicate = skus.length !== new Set(skus).size;
  const priceOverMrp = variants.some((v) => Number(v.price) > Number(v.mrp));

  return (
    <div>
      <div className="ve-row ve-head">
        <span>SKU</span><span>ml</span><span>Pack</span>
        <span>MRP</span><span>Price</span><span>Stock</span><span />
      </div>

      {variants.map((v, i) => (
        <div className="ve-row" key={`variant-${i}`}>
          <input
            value={v.sku}
            onChange={(e) => set(i, { sku: e.target.value.toUpperCase() })}
            placeholder="ORC-SOUD-050" disabled={disabled} aria-label="SKU"
          />
          <input
            type="number" min="0" value={v.volumeMl}
            onChange={(e) => set(i, { volumeMl: Number(e.target.value) })}
            disabled={disabled} aria-label="Volume in ml"
          />
          <select
            value={v.packType}
            onChange={(e) => set(i, { packType: e.target.value })}
            disabled={disabled} aria-label="Pack type"
          >
            {PACK_TYPES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <input
            type="number" min="0" value={v.mrp}
            onChange={(e) => set(i, { mrp: Number(e.target.value) })}
            disabled={disabled} aria-label="MRP"
          />
          <input
            type="number" min="0" value={v.price}
            onChange={(e) => set(i, { price: Number(e.target.value) })}
            disabled={disabled} aria-label="Price"
          />
          <input
            type="number" min="0" value={v.stock}
            onChange={(e) => set(i, { stock: Number(e.target.value) })}
            disabled={disabled} aria-label="Stock"
          />
          <button
            type="button" className="ve-del"
            onClick={() => remove(i)}
            disabled={disabled || variants.length <= 1}
            aria-label="Remove variant"
            title={variants.length <= 1 ? 'A product needs at least one variant' : 'Remove'}
          >
            <Trash2 size={15} strokeWidth={1.5} />
          </button>
        </div>
      ))}

      {duplicate && <p className="ve-warn">Two variants share a SKU. SKUs must be unique across the whole catalogue.</p>}
      {priceOverMrp && <p className="ve-warn">A selling price is above its MRP. The server will reject this.</p>}

      <button type="button" className="ve-add" onClick={add} disabled={disabled}>
        <Plus size={14} strokeWidth={1.8} /> Add variant
      </button>
    </div>
  );
}
