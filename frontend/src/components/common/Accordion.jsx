import { useId, useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import './Accordion.css';

/**
 * Disclosure pattern: the button announces expanded/collapsed and names
 * the region it controls, and the region is labelled by its button.
 */
export default function Accordion({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const headId = `${id}-head`;
  const bodyId = `${id}-body`;

  return (
    <div className="ac-root">
      <button
        type="button"
        id={headId}
        className="ac-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{title}</span>
        {open
          ? <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
          : <Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
      </button>
      {/* Kept in the DOM while closed (hidden) so aria-controls always points
          at a real element. */}
      <div id={bodyId} className="ac-body" role="region" aria-labelledby={headId} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
