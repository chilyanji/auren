/* Family -> tint. Same palette as the homepage family grid, so a product
   card and its family tile read as the same system. */
const FAMILY_TINT = {
  floral:   { bg: '#f4e9ee', accent: '#c9a6b4' },
  woody:    { bg: '#ece3d8', accent: '#bb9b74' },
  oriental: { bg: '#f0e2d2', accent: '#c79a62' },
  fresh:    { bg: '#e6eee8', accent: '#9bbaa6' },
  fougere:  { bg: '#e9ece2', accent: '#a8b490' },
  gourmand: { bg: '#efe3d6', accent: '#c29468' },
  chypre:   { bg: '#e8ebe0', accent: '#a3b089' },
  aquatic:  { bg: '#e3ecf1', accent: '#94b2c0' },
  spicy:    { bg: '#f0e0dc', accent: '#c38a7d' },
};

const DEFAULT_TINT = { bg: '#f0ebe4', accent: '#d9cbbb' };

/** Deterministic bottle silhouette as a data-URI SVG. No network request. */
export function bottlePlaceholder({ bg, accent } = DEFAULT_TINT) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
    <rect width="600" height="750" fill="${bg}"/>
    <g fill="${accent}">
      <rect x="268" y="96"  width="64" height="58" rx="4"/>
      <rect x="258" y="150" width="84" height="28" rx="6"/>
      <path d="M214 178h172a38 38 0 0 1 38 38v360a38 38 0 0 1-38 38H214a38 38 0 0 1-38-38V216a38 38 0 0 1 38-38z"/>
    </g>
    <rect x="218" y="378" width="164" height="96" fill="${bg}" opacity="0.5"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Normalises one API product for rendering. Fills in placeholder imagery
 * when the catalogue has no photography yet; real images pass through
 * untouched, so this becomes a no-op once the admin panel is in use.
 */
export function withImages(product) {
  if (!product) return product;
  if (product.images?.length) return product;

  const tint = FAMILY_TINT[product.family] ?? DEFAULT_TINT;

  return {
    ...product,
    images: [
      { url: bottlePlaceholder(tint), alt: `${product.brand} ${product.name}`, isPrimary: true },
      { url: bottlePlaceholder({ bg: tint.accent, accent: tint.bg }), alt: `${product.brand} ${product.name} packaging`, isPrimary: false },
      { url: bottlePlaceholder({ bg: '#faf7f2', accent: tint.accent }), alt: `${product.brand} ${product.name} detail`, isPrimary: false },
    ],
  };
}

export const withImagesAll = (list = []) => list.map(withImages);
/** Tinted bottle for a context that has a family but no full product
    (cart lines carry `family` but no images array). */
export const familyPlaceholder = (family) =>
  bottlePlaceholder(FAMILY_TINT[family] ?? DEFAULT_TINT);
