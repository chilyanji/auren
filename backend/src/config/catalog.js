/* Mirrors the frontend CATEGORY_MAP. The server is the authority — a
   client that invents a slug gets a 404, not an unscoped listing. */
export const CATEGORY_SCOPES = {
  women:       { title: 'For Her',               gender: 'women' },
  men:         { title: 'For Him',               gender: 'men' },
  unisex:      { title: 'Unisex',                gender: 'unisex' },
  attars:      { title: 'Attars & Perfume Oils', concentration: 'attar_oil' },
  'gift-sets': { title: 'Gift Sets',             packType: ['gift_set'] },
  samples:     { title: 'Discovery Sets',        packType: ['gift_set', 'sample'] },
  sale:        { title: 'Sale',                  onSale: true },
};