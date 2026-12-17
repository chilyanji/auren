import './Spinner.css';

export default function Spinner({ full = false, label = 'Loading' }) {
  return (
    <div className={`sp-wrap${full ? ' is-full' : ''}`} role="status" aria-live="polite">
      <span className="sp-ring" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}