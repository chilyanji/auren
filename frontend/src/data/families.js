/* Each family carries its own palette so the grid reads as a scent map
   rather than eight identical boxes. Colours are hand-tuned, not derived —
   fresh should feel cool, gourmand warm, chypre mossy. */
export const families = [
  { key: 'floral',   label: 'Floral',   note: 'Rose, jasmine, orange blossom', bg: '#f4e9ee', fg: '#8c5b6e' },
  { key: 'woody',    label: 'Woody',    note: 'Sandalwood, cedar, vetiver',    bg: '#ece3d8', fg: '#7a5c3c' },
  { key: 'oriental', label: 'Oriental', note: 'Amber, resin, incense',         bg: '#f0e2d2', fg: '#92602f' },
  { key: 'fresh',    label: 'Fresh',    note: 'Citrus, green leaf, tea',       bg: '#e6eee8', fg: '#4d6e58' },
  { key: 'gourmand', label: 'Gourmand', note: 'Vanilla, tonka, cacao',         bg: '#efe3d6', fg: '#8a5a33' },
  { key: 'aquatic',  label: 'Aquatic',  note: 'Sea salt, driftwood, ozone',    bg: '#e3ecf1', fg: '#44687c' },
  { key: 'chypre',   label: 'Chypre',   note: 'Oakmoss, bergamot, labdanum',   bg: '#e8ebe0', fg: '#5c6845' },
  { key: 'spicy',    label: 'Spicy',    note: 'Cardamom, pepper, clove',       bg: '#f0e0dc', fg: '#8f4f42' },
];