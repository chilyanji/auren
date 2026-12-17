/* Mirrors the frontend mock catalogue so the API serves the same ten
   fragrances the UI already renders. Images stay empty — the frontend
   falls back to its generated placeholder until real photography is
   uploaded through the admin panel in Phase 11. */

export const brands = [
  { name: 'Orris & Co.',     countryOfOrigin: 'France', description: 'Iris-led compositions from Grasse.' },
  { name: 'Maison Terre',    countryOfOrigin: 'France', description: 'Clean, wearable fragrance for daily use.' },
  { name: 'Noctis',          countryOfOrigin: 'India',  description: 'Sharp, modern masculines.' },
  { name: 'Attar Qadim',     countryOfOrigin: 'India',  description: 'Traditional alcohol-free attars, aged in-house.' },
  { name: 'Saffron & Smoke', countryOfOrigin: 'India',  description: 'Heavy orientals and spiced leathers.' },
  { name: 'Sillage',         countryOfOrigin: 'India',  description: 'House discovery sets and curations.' },
];

export const products = [
  {
    name: 'Saffron Oud', brandName: 'Orris & Co.', gender: 'unisex', concentration: 'edp', family: 'woody',
    notes: { top: ['Saffron', 'Bergamot'], heart: ['Rose', 'Patchouli'], base: ['Oud', 'Amber', 'Musk'] },
    performance: { longevity: 'very_long', sillage: 'strong' },
    season: ['autumn', 'winter'], occasion: ['evening', 'formal'],
    shortDescription: 'Smoky agarwood over Turkish rose, lifted by saffron.',
    variants: [
      { sku: 'ORC-SOUD-002', volumeMl: 2,   packType: 'sample', mrp: 249,   price: 249,  stock: 90 },
      { sku: 'ORC-SOUD-050', volumeMl: 50,  packType: 'bottle', mrp: 6900,  price: 5520, stock: 14 },
      { sku: 'ORC-SOUD-100', volumeMl: 100, packType: 'bottle', mrp: 11500, price: 8625, stock: 4  },
    ],
    ratingAvg: 4.6, ratingCount: 128, isFeatured: true, isBestSeller: true,
  },
  {
    name: 'Fig & Neroli', brandName: 'Maison Terre', gender: 'women', concentration: 'edp', family: 'fresh',
    notes: { top: ['Green Fig', 'Neroli'], heart: ['Coconut Milk', 'Jasmine'], base: ['Cedar', 'White Musk'] },
    performance: { longevity: 'moderate', sillage: 'moderate' },
    season: ['spring', 'summer'], occasion: ['daily', 'office'],
    shortDescription: 'Sun-warmed fig leaf and orange blossom, clean and quiet.',
    variants: [
      { sku: 'MTE-FIGN-002', volumeMl: 2,  packType: 'sample', mrp: 199,  price: 199,  stock: 120 },
      { sku: 'MTE-FIGN-050', volumeMl: 50, packType: 'bottle', mrp: 4800, price: 3840, stock: 22  },
    ],
    ratingAvg: 4.4, ratingCount: 86, isFeatured: true, isNewArrival: true,
  },
  {
    name: 'Vetiver Noir', brandName: 'Noctis', gender: 'men', concentration: 'parfum', family: 'woody',
    notes: { top: ['Grapefruit', 'Pink Pepper'], heart: ['Haitian Vetiver', 'Iris'], base: ['Leather', 'Tonka'] },
    performance: { longevity: 'long', sillage: 'moderate' },
    season: ['autumn', 'winter'], occasion: ['office', 'evening'],
    shortDescription: 'Earthy vetiver sharpened with grapefruit, finished in leather.',
    variants: [
      { sku: 'NOC-VETN-002', volumeMl: 2,  packType: 'sample', mrp: 279,  price: 279,  stock: 70 },
      { sku: 'NOC-VETN-030', volumeMl: 30, packType: 'bottle', mrp: 5400, price: 4590, stock: 9  },
      { sku: 'NOC-VETN-075', volumeMl: 75, packType: 'bottle', mrp: 9900, price: 8415, stock: 0  },
    ],
    ratingAvg: 4.7, ratingCount: 203, isFeatured: true, isBestSeller: true,
  },
  {
    name: 'Mukhallat Royale', brandName: 'Attar Qadim', gender: 'unisex', concentration: 'attar_oil', family: 'oriental',
    notes: { top: ['Cardamom'], heart: ['Taif Rose', 'Sandalwood'], base: ['Cambodian Oud', 'Ambergris'] },
    performance: { longevity: 'very_long', sillage: 'strong' },
    season: ['winter'], occasion: ['special', 'evening'],
    shortDescription: 'Traditional alcohol-free mukhallat, aged twelve months.',
    variants: [
      { sku: 'ATQ-MUKR-003', volumeMl: 3,  packType: 'bottle', mrp: 2400, price: 2160, stock: 40 },
      { sku: 'ATQ-MUKR-012', volumeMl: 12, packType: 'bottle', mrp: 8200, price: 7380, stock: 11 },
    ],
    ratingAvg: 4.8, ratingCount: 64, isNewArrival: true, isBestSeller: true,
    shippingClass: 'standard',   // oil-based, no alcohol
  },
  {
    name: 'White Tea & Amber', brandName: 'Maison Terre', gender: 'unisex', concentration: 'edt', family: 'fresh',
    notes: { top: ['White Tea', 'Mandarin'], heart: ['Lotus', 'Freesia'], base: ['Soft Amber', 'Musk'] },
    performance: { longevity: 'moderate', sillage: 'intimate' },
    season: ['spring', 'summer'], occasion: ['daily', 'office'],
    shortDescription: 'An everyday skin scent — barely there, impossible to dislike.',
    variants: [
      { sku: 'MTE-WTAM-002', volumeMl: 2,   packType: 'sample', mrp: 179,  price: 179,  stock: 140 },
      { sku: 'MTE-WTAM-100', volumeMl: 100, packType: 'bottle', mrp: 3600, price: 2520, stock: 31  },
    ],
    ratingAvg: 4.2, ratingCount: 157, isBestSeller: true,
  },
  {
    name: 'Tobacco Vanille', brandName: 'Saffron & Smoke', gender: 'unisex', concentration: 'edp', family: 'gourmand',
    notes: { top: ['Spiced Rum'], heart: ['Tobacco Leaf', 'Cacao'], base: ['Bourbon Vanilla', 'Tonka'] },
    performance: { longevity: 'very_long', sillage: 'strong' },
    season: ['winter'], occasion: ['evening', 'special'],
    shortDescription: 'Pipe tobacco and vanilla pod. Unapologetically heavy.',
    variants: [
      { sku: 'SAS-TOBV-002', volumeMl: 2,  packType: 'sample', mrp: 299,  price: 299,  stock: 60 },
      { sku: 'SAS-TOBV-050', volumeMl: 50, packType: 'bottle', mrp: 7400, price: 6290, stock: 7  },
    ],
    ratingAvg: 4.5, ratingCount: 112, isFeatured: true,
  },
  {
    name: 'Iris Poudre', brandName: 'Orris & Co.', gender: 'women', concentration: 'edp', family: 'floral',
    notes: { top: ['Aldehydes', 'Violet Leaf'], heart: ['Florentine Iris', 'Rose'], base: ['Sandalwood', 'Heliotrope'] },
    performance: { longevity: 'long', sillage: 'moderate' },
    season: ['autumn', 'winter'], occasion: ['formal', 'evening'],
    shortDescription: 'Cold, powdery orris root over warm sandalwood.',
    variants: [
      { sku: 'ORC-IRIP-002', volumeMl: 2,  packType: 'sample', mrp: 249,  price: 249,  stock: 80 },
      { sku: 'ORC-IRIP-050', volumeMl: 50, packType: 'bottle', mrp: 6200, price: 6200, stock: 18 },
    ],
    ratingAvg: 4.3, ratingCount: 41, isNewArrival: true,
  },
  {
    name: 'Salt & Cedar', brandName: 'Noctis', gender: 'men', concentration: 'edt', family: 'aquatic',
    notes: { top: ['Sea Salt', 'Lime'], heart: ['Driftwood', 'Sage'], base: ['Virginia Cedar', 'Ambroxan'] },
    performance: { longevity: 'moderate', sillage: 'moderate' },
    season: ['summer', 'spring'], occasion: ['daily', 'casual'],
    shortDescription: 'Salt spray on warm wood. Built for heat.',
    variants: [
      { sku: 'NOC-SALC-002', volumeMl: 2,   packType: 'sample', mrp: 179,  price: 179,  stock: 110 },
      { sku: 'NOC-SALC-100', volumeMl: 100, packType: 'bottle', mrp: 4200, price: 2940, stock: 26  },
    ],
    ratingAvg: 4.1, ratingCount: 94, isNewArrival: true,
  },
  {
    name: 'Discovery Set — Eight Houses', brandName: 'Sillage', gender: 'unisex', concentration: 'edp', family: 'floral',
    notes: { top: [], heart: [], base: [] },
    performance: { longevity: 'moderate', sillage: 'moderate' },
    season: ['all'], occasion: ['gifting'],
    shortDescription: 'Eight 2 ml vials. Cost refunded against your first full bottle.',
    variants: [
      { sku: 'SIL-DISC-008', volumeMl: 16, packType: 'gift_set', mrp: 1600, price: 1299, stock: 55 },
    ],
    ratingAvg: 4.9, ratingCount: 310, isFeatured: true, isBestSeller: true,
  },
  {
    name: 'Cardamom Leather', brandName: 'Saffron & Smoke', gender: 'men', concentration: 'edp', family: 'spicy',
    notes: { top: ['Green Cardamom', 'Black Pepper'], heart: ['Suede', 'Nutmeg'], base: ['Birch Tar', 'Labdanum'] },
    performance: { longevity: 'long', sillage: 'strong' },
    season: ['autumn', 'winter'], occasion: ['evening'],
    shortDescription: 'Crushed cardamom against raw suede and birch smoke.',
    variants: [
      { sku: 'SAS-CARL-002', volumeMl: 2,  packType: 'sample', mrp: 279,  price: 279,  stock: 65 },
      { sku: 'SAS-CARL-050', volumeMl: 50, packType: 'bottle', mrp: 6800, price: 5440, stock: 13 },
    ],
    ratingAvg: 4.4, ratingCount: 58,
  },
];

export const categories = [
  { name: 'For Her',   kind: 'gender',  value: 'women',  sortOrder: 1 },
  { name: 'For Him',   kind: 'gender',  value: 'men',    sortOrder: 2 },
  { name: 'Unisex',    kind: 'gender',  value: 'unisex', sortOrder: 3 },
  { name: 'Woody',     kind: 'family',  value: 'woody',  sortOrder: 4 },
  { name: 'Floral',    kind: 'family',  value: 'floral', sortOrder: 5 },
  { name: 'Oriental',  kind: 'family',  value: 'oriental', sortOrder: 6 },
  { name: 'Fresh',     kind: 'family',  value: 'fresh',  sortOrder: 7 },
  { name: 'Attars & Perfume Oils', kind: 'concentration', value: 'attar_oil', sortOrder: 8 },
  { name: 'Discovery Sets', kind: 'special', value: 'samples', sortOrder: 9 },
  { name: 'Sale',      kind: 'special', value: 'sale',   sortOrder: 10 },
];


/* Development accounts only. seed.js refuses to run with
   NODE_ENV=production without --force. Never ship these. */
export const users = [
  { name: 'Store Admin', email: 'admin@sillage.in', password: 'Admin12345', role: 'admin',    phone: '9000000001' },
  { name: 'Test Buyer',  email: 'buyer@sillage.in', password: 'Buyer12345', role: 'customer', phone: '9000000002' },
];

/* Development coupons. Exercise every branch of the evaluator:
   percentage with a cap, flat amount with a minimum, scoped to one
   family, first-order-only, and one that is already expired. */
export const coupons = [
  {
    code: 'WELCOME10',
    description: '10% off your first order, up to Rs 500',
    type: 'percentage', value: 10, maxDiscount: 500,
    minSubtotal: 1500, firstOrderOnly: true, perUserLimit: 1,
  },
  {
    code: 'FLAT500',
    description: 'Rs 500 off orders above Rs 4,000',
    type: 'fixed', value: 500,
    minSubtotal: 4000, perUserLimit: 2,
  },
  {
    code: 'OUD20',
    description: '20% off woody and oriental fragrances',
    type: 'percentage', value: 20, maxDiscount: 2000,
    minSubtotal: 0, perUserLimit: 5,
    appliesTo: { families: ['woody', 'oriental'], brands: [], products: [] },
  },
  {
    code: 'EXPIRED',
    description: 'Deliberately expired, for testing the error path',
    type: 'fixed', value: 100,
    startsAt: new Date('2026-01-01'),
    expiresAt: new Date('2026-02-01'),
  },
];
