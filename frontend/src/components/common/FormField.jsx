import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import './FormField.css';

export default function FormField({
  label, type = 'text', error, hint, ...inputProps
}) {
  const id = useId();                      // stable, unique, SSR-safe
  const [reveal, setReveal] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className={`ff-root${error ? ' has-error' : ''}`}>
      <label htmlFor={id} className="ff-label">{label}</label>

      <div className="ff-control">
        <input
          id={id}
          type={isPassword && reveal ? 'text' : type}
          className="ff-input"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"                  /* not "submit" — inside a form this matters */
            className="ff-reveal"
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            tabIndex={-1}
          >
            {reveal ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
          </button>
        )}
      </div>

      {error  && <p id={`${id}-err`}  className="ff-error" role="alert">{error}</p>}
      {!error && hint && <p id={`${id}-hint`} className="ff-hint">{hint}</p>}
    </div>
  );
}