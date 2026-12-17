import { useRef, useState } from 'react';
import { Upload, Star, Trash2, GripVertical } from 'lucide-react';
import toast from 'react-hot-toast';

import { adminService } from '../../services/admin.service.js';
import './Admin.css';

const MAX_IMAGES = 8;

/**
 * @param images   [{ url, alt, isPrimary }]  — the product's image array
 * @param onChange receives the next array
 */
export default function ImageUploader({ images = [], onChange, disabled }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dragIndex = useRef(null);

  const send = async (fileList) => {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;

    if (images.length + files.length > MAX_IMAGES) {
      toast.error(`A product can have at most ${MAX_IMAGES} images`);
      return;
    }

    setBusy(true);
    try {
      const { images: uploaded } = await adminService.uploads.images(files);
      const next = [
        ...images,
        ...uploaded.map((u, i) => ({
          url: u.url,
          alt: '',
          // The first image ever added becomes the primary automatically.
          isPrimary: images.length === 0 && i === 0,
        })),
      ];
      onChange(next);
      toast.success(`${uploaded.length} image${uploaded.length === 1 ? '' : 's'} uploaded`);
    } catch (err) {
      toast.error(err.message ?? 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';   // allow re-picking the same file
    }
  };

  const setPrimary = (index) =>
    onChange(images.map((img, i) => ({ ...img, isPrimary: i === index })));

  const setAlt = (index, alt) =>
    onChange(images.map((img, i) => (i === index ? { ...img, alt } : img)));

  const removeAt = async (index) => {
    const target = images[index];
    const next = images.filter((_, i) => i !== index);

    // Never leave a product without a primary image.
    if (target.isPrimary && next.length) next[0] = { ...next[0], isPrimary: true };
    onChange(next);

    /* Detach first, delete second. The server refuses to delete a file
       that is still referenced, so the save has to land before the
       unlink — which is why this is best-effort and silent on failure.
       The orphan cleaner picks up anything that slips through. */
    const filename = target.url.split('/').pop();
    adminService.uploads.remove(filename).catch(() => {});
  };

  /* Reordering by drag. The first item is not special — isPrimary is an
     explicit flag — but gallery order is the display order. */
  const onDrop = (index) => {
    const from = dragIndex.current;
    dragIndex.current = null;
    if (from === null || from === index) return;
    const next = [...images];
    const [moved] = next.splice(from, 1);
    next.splice(index, 0, moved);
    onChange(next);
  };

  return (
    <div>
      <div
        className={`iu-drop${dragOver ? ' is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled && !busy) send(e.dataTransfer.files);
        }}
      >
        <Upload size={20} strokeWidth={1.4} />
        <p>
          Drag images here, or{' '}
          <button type="button" className="dt-link" disabled={disabled || busy}
                  onClick={() => inputRef.current?.click()}>
            browse
          </button>
        </p>
        <p className="ad-hint">JPEG, PNG or WebP · up to 5 MB each · {MAX_IMAGES} max</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => send(e.target.files)}
        />
        {busy && <p className="ad-hint">Uploading…</p>}
      </div>

      {images.length > 0 && (
        <div className="iu-grid">
          {images.map((img, i) => (
            <div
              key={img.url}
              className={`iu-card${img.isPrimary ? ' is-primary' : ''}`}
              draggable={!disabled}
              onDragStart={() => { dragIndex.current = i; }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(i)}
            >
              <div className="iu-thumb">
                <img src={img.url} alt={img.alt || `Product image ${i + 1}`} />
                <span className="iu-grip" aria-hidden="true"><GripVertical size={13} strokeWidth={1.6} /></span>
                {img.isPrimary && <span className="iu-badge">Primary</span>}
              </div>

              <input
                className="iu-alt"
                value={img.alt ?? ''}
                onChange={(e) => setAlt(i, e.target.value)}
                placeholder="Alt text"
                disabled={disabled}
                aria-label={`Alt text for image ${i + 1}`}
              />

              <div className="iu-actions">
                <button
                  type="button" disabled={disabled || img.isPrimary}
                  onClick={() => setPrimary(i)}
                  title={img.isPrimary ? 'Already the primary image' : 'Use as the primary image'}
                >
                  <Star size={13} strokeWidth={1.6} fill={img.isPrimary ? 'currentColor' : 'none'} />
                  Primary
                </button>
                <button type="button" disabled={disabled} onClick={() => removeAt(i)} title="Remove">
                  <Trash2 size={13} strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="ad-hint" style={{ marginTop: 'var(--sp-3)' }}>
        Drag a card to reorder. The primary image is the one shown on cards and
        in search results. Changes are saved with the product.
      </p>
    </div>
  );
}
