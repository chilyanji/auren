import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import AddressForm from './AddressForm.jsx';
import './Checkout.css';

export default function AddressSelect({
  addresses, selectedId, onSelect, onAdd, onRemove, busy,
}) {
  const [adding, setAdding] = useState(addresses.length === 0);

  return (
    <div className="as-root">
      {addresses.length > 0 && (
        <ul className="as-list" role="radiogroup" aria-label="Delivery address">
          {addresses.map((a) => (
            <li key={a._id}>
              <label className={`as-card${a._id === selectedId ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="address"
                  checked={a._id === selectedId}
                  onChange={() => onSelect(a._id)}
                />
                <span className="as-dot" aria-hidden="true" />
                <div className="as-body">
                  <p className="as-name">
                    {a.fullName}
                    {a.label && <span className="as-label">{a.label}</span>}
                    {a.isDefault && <span className="as-default">Default</span>}
                  </p>
                  <p className="as-lines">
                    {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}
                  </p>
                  <p className="as-phone">{a.phone}</p>
                </div>
                {onRemove && (
                  <button
                    type="button"
                    className="as-remove"
                    disabled={busy}
                    aria-label={`Remove address for ${a.fullName}`}
                    /* Inside a <label>: without preventDefault the click
                       would also toggle the radio it is nested in. */
                    onClick={(e) => { e.preventDefault(); onRemove(a._id); }}
                  >
                    <Trash2 size={15} strokeWidth={1.5} />
                  </button>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className="as-form">
          <AddressForm
            busy={busy}
            onSubmit={async (payload) => { await onAdd(payload); setAdding(false); }}
            onCancel={addresses.length ? () => setAdding(false) : null}
          />
        </div>
      ) : (
        <button type="button" className="as-add" onClick={() => setAdding(true)}>
          <Plus size={15} strokeWidth={1.6} /> Add a new address
        </button>
      )}
    </div>
  );
}
