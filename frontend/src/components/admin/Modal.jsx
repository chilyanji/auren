import { useEffect, useRef } from 'react';
import { X as CloseIcon } from 'lucide-react';
import './Admin.css';

export default function Modal({ open, title, onClose, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    /* Clicking the backdrop closes; a click inside must not bubble
       out to it, hence stopPropagation on the panel. */
    <div className="md-scrim" onClick={onClose} role="presentation">
      <div
        ref={panelRef}
        tabIndex={-1}
        className="md-panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="md-head">
          <h2 className="md-title">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <CloseIcon size={19} strokeWidth={1.5} />
          </button>
        </header>
        <div className="md-body">{children}</div>
      </div>
    </div>
  );
}
