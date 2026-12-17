import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import FormField from '../../components/common/FormField.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSeo } from '../../hooks/useSeo.js';
import './Auth.css';

export default function Login() {
  useSeo({ title: 'Sign in', noindex: true });
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // Where ProtectedRoute bounced them from, or home.
  const redirectTo = location.state?.from?.pathname ?? '/';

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
      const user = await login(form);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // 422 carries per-field details; 401 and 429 carry only a message.
      if (err.details?.length) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      } else {
        setFormError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-root">
      <div className="auth-panel" aria-hidden="true">
        <div className="auth-panel-inner">
          <p className="u-eyebrow auth-panel-eyebrow">Members</p>
          <h2 className="auth-panel-title">Your scent history, saved.</h2>
          <p className="auth-panel-body">
            Track orders, keep a wishlist, and get the discovery-set credit
            applied automatically at checkout.
          </p>
        </div>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-form">
          <h1 className="auth-title">Sign in</h1>
          <p className="auth-sub">
            New here? <Link to="/register">Create an account</Link>
          </p>

          {formError && <div className="auth-alert" role="alert">{formError}</div>}

          <form onSubmit={submit} noValidate>
            <FormField
              label="Email"
              type="email"
              name="email"
              value={form.email}
              onChange={change}
              error={fieldErrors.email}
              autoComplete="email"
              placeholder="you@example.com"
              required
            />

            <FormField
              label="Password"
              type="password"
              name="password"
              value={form.password}
              onChange={change}
              error={fieldErrors.password}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />

            <button type="submit" className="btn btn--primary btn--block auth-submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}