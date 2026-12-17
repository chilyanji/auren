import { useState } from 'react';
import './ProductGallery.css';

export default function ProductGallery({ images, badge }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  return (
    <div className="gal-root">
      <div className="gal-thumbs">
        {images.map((img, i) => (
          <button
            key={img.url}
            type="button"
            className={`gal-thumb${i === active ? ' is-active' : ''}`}
            onClick={() => setActive(i)}
            /* Hover-to-switch feels instant on desktop; the click keeps it
               working on touch, where there is no hover. */
            onMouseEnter={() => setActive(i)}
            aria-label={`View image ${i + 1} of ${images.length}`}
            aria-current={i === active}
          >
            <img src={img.url} alt="" loading="lazy" />
          </button>
        ))}
      </div>

      <figure className="gal-main">
        {badge && <span className="gal-badge">{badge}</span>}
        <img src={current.url} alt={current.alt} />
      </figure>
    </div>
  );
}