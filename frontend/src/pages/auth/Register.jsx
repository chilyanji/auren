import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import FormField from '../../components/common/FormField.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSeo } from '../../hooks/useSeo.js';
import './Auth.css';

const EMPTY = { name: '', email: '', phone: '', password: '' };

export default function Register() {
  useSeo({ title: 'Create account', noindex: true });
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setFieldErrors((e2) => ({ ...e2, [name]: undefined }));
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormError('');

    try {
      const user = await register(form);
      toast.success(`Welcome, ${user.name.split(' ')[0]}`);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.details?.length) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      } else {
        setFormError(err.message);   // 409 duplicate email lands here
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-root">
      <div className="auth-panel" aria-hidden="true">
        <div className="auth-panel-inner">
          <p className="u-eyebrow auth-panel-eyebrow">First order</p>
          <h2 className="auth-panel-title">Start with a discovery set.</h2>
          <p className="auth-panel-body">
            Eight 2 ml vials for ₹1,299 — credited back against your first
            full bottle. Members get it applied automatically.
          </p>
        </div>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-form">
          <h1 className="auth-title">Create account</h1>
          <p className="auth-sub">
            Already a member? <Link to="/login">Sign in</Link>
          </p>

          {formError && <div className="auth-alert" role="alert">{formError}</div>}

          <form onSubmit={submit} noValidate>
            <FormField
              label="Full name" name="name" value={form.name} onChange={change}
              error={fieldErrors.name} autoComplete="name" placeholder="Your name" required
            />
            <FormField
              label="Email" type="email" name="email" value={form.email} onChange={change}
              error={fieldErrors.email} autoComplete="email" placeholder="you@example.com" required
            />
            <FormField
              label="Mobile" name="phone" value={form.phone} onChange={change}
              error={fieldErrors.phone} autoComplete="tel" placeholder="10-digit number"
              hint="Used for delivery updates. Optional."
              inputMode="numeric" maxLength={10}
            />
            <FormField
              label="Password" type="password" name="password" value={form.password} onChange={change}
              error={fieldErrors.password} autoComplete="new-password" placeholder="At least 8 characters"
              hint="8+ characters, with a letter and a number." required
            />

            <button type="submit" className="btn btn--primary btn--block auth-submit" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}