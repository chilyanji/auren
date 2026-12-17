import { useState } from 'react';
import FormField from '../common/FormField.jsx';
import './Checkout.css';

const EMPTY = {
  label: 'Home', fullName: '', phone: '',
  line1: '', line2: '', city: '', state: '', pincode: '',
};

export default function AddressForm({ initial = null, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(initial ?? EMPTY);
  const [errors, setErrors] = useState({});

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await onSubmit(form);
      if (!initial) setForm(EMPTY);
    } catch (err) {
      // The server returns per-field details on 422; anything else is a banner.
      if (err.details?.length) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      } else {
        setErrors({ _form: err.message });
      }
    }
  };

  return (
    <form className="af-root" onSubmit={submit} noValidate>
      {errors._form && <div className="ck-alert" role="alert">{errors._form}</div>}

      <div className="af-grid">
        <FormField label="Full name" name="fullName" value={form.fullName}
                   onChange={change} error={errors.fullName} autoComplete="name" required />
        <FormField label="Mobile" name="phone" value={form.phone} onChange={change}
                   error={errors.phone} autoComplete="tel" inputMode="numeric"
                   maxLength={10} placeholder="10-digit number" required />
      </div>

      <FormField label="Address line 1" name="line1" value={form.line1} onChange={change}
                 error={errors.line1} autoComplete="address-line1"
                 placeholder="Flat, house, building, street" required />

      <FormField label="Address line 2" name="line2" value={form.line2} onChange={change}
                 error={errors.line2} autoComplete="address-line2"
                 placeholder="Area, landmark (optional)" />

      <div className="af-grid af-grid--3">
        <FormField label="City" name="city" value={form.city} onChange={change}
                   error={errors.city} autoComplete="address-level2" required />
        <FormField label="State" name="state" value={form.state} onChange={change}
                   error={errors.state} autoComplete="address-level1" required />
        <FormField label="Pincode" name="pincode" value={form.pincode} onChange={change}
                   error={errors.pincode} autoComplete="postal-code"
                   inputMode="numeric" maxLength={6} required />
      </div>

      <FormField label="Label" name="label" value={form.label} onChange={change}
                 error={errors.label} placeholder="Home, Office…" />

      <div className="af-actions">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Save address'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
