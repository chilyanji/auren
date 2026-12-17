// Perfume-specific taxonomy. Replaces the clothing categories entirely.
// Later this is fetched from GET /api/categories — same shape.

const familyLinks = [
  { label: 'Floral',          to: '/shop?family=floral' },
  { label: 'Woody',           to: '/shop?family=woody' },
  { label: 'Oriental / Amber',to: '/shop?family=oriental' },
  { label: 'Fresh / Citrus',  to: '/shop?family=fresh' },
  { label: 'Fougère',         to: '/shop?family=fougere' },
  { label: 'Gourmand',        to: '/shop?family=gourmand' },
  { label: 'Chypre',          to: '/shop?family=chypre' },
  { label: 'Aquatic',         to: '/shop?family=aquatic' },
];

const concentrationLinks = [
  { label: 'Parfum / Extrait', to: '/shop?concentration=parfum' },
  { label: 'Eau de Parfum',    to: '/shop?concentration=edp' },
  { label: 'Eau de Toilette',  to: '/shop?concentration=edt' },
  { label: 'Eau de Cologne',   to: '/shop?concentration=edc' },
];

export const mainNav = [
  {
    label: 'Women',
    to: '/shop/women',
    columns: [
      { title: 'Shop by family',        links: familyLinks.slice(0, 5) },
      { title: 'Shop by concentration', links: concentrationLinks },
      {
        title: 'Featured',
        links: [
          { label: 'New arrivals',   to: '/shop/women?sort=newest' },
          { label: 'Best sellers',   to: '/shop/women?sort=popular' },
          { label: 'Under ₹2,000',   to: '/shop/women?maxPrice=2000' },
          { label: 'Gifting',        to: '/shop/gift-sets' },
        ],
      },
    ],
    promo: { eyebrow: 'Discovery', title: 'Try before you commit', body: '2 ml vials of any house, ₹199.', to: '/shop/samples' },
  },
  {
    label: 'Men',
    to: '/shop/men',
    columns: [
      { title: 'Shop by family',        links: familyLinks.slice(1, 6) },
      { title: 'Shop by concentration', links: concentrationLinks },
      {
        title: 'Featured',
        links: [
          { label: 'New arrivals', to: '/shop/men?sort=newest' },
          { label: 'Best sellers', to: '/shop/men?sort=popular' },
          { label: 'Office wear',  to: '/shop/men?occasion=office' },
          { label: 'Evening',      to: '/shop/men?occasion=evening' },
        ],
      },
    ],
    promo: { eyebrow: 'Signature', title: 'Oud, properly done', body: 'Agarwood from eight houses.', to: '/shop?family=woody' },
  },
  { label: 'Unisex',         to: '/shop/unisex' },
  { label: 'Attars & Oils',  to: '/shop/attars' },
  { label: 'Gift Sets',      to: '/shop/gift-sets' },
  { label: 'Discovery Sets', to: '/shop/samples' },
  { label: 'Sale',           to: '/shop/sale', highlight: true },
];

export const footerNav = [
  {
    title: 'Shop',
    links: [
      { label: 'All fragrance',  to: '/shop' },
      { label: 'For women',      to: '/shop/women' },
      { label: 'For men',        to: '/shop/men' },
      { label: 'Unisex',         to: '/shop/unisex' },
      { label: 'Attars & oils',  to: '/shop/attars' },
      { label: 'Discovery sets', to: '/shop/samples' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Shipping & delivery', to: '/shipping' },
      { label: 'Returns',             to: '/returns' },
      { label: 'Track your order',    to: '/account/orders' },
      { label: 'Authenticity',        to: '/authenticity' },
      { label: 'Contact us',          to: '/contact' },
    ],
  },
  {
    title: 'About',
    links: [
      { label: 'Our story',   to: '/about' },
      { label: 'Fragrance guide', to: '/guide' },
      { label: 'Privacy policy',  to: '/privacy' },
      { label: 'Terms of service',to: '/terms' },
    ],
  },
];