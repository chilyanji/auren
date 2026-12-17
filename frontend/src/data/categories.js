/* Route slug -> page title + implicit scope.
   Scope is applied before user filters and is not user-removable. */
export const CATEGORY_MAP = {
  women:       { title: 'For Her',                 scope: { gender: ['women'] } },
  men:         { title: 'For Him',                 scope: { gender: ['men'] } },
  unisex:      { title: 'Unisex',                  scope: { gender: ['unisex'] } },
  attars:      { title: 'Attars & Perfume Oils',   scope: { concentration: ['attar_oil'] } },
  'gift-sets': { title: 'Gift Sets',               scope: { packType: ['gift_set'] } },
  samples:     { title: 'Discovery Sets',          scope: { packType: ['gift_set', 'sample'] } },
  sale:        { title: 'Sale',                    scope: { onSale: true } },
};

export const SORT_OPTIONS = [
  { value: 'popular',    label: 'Most popular' },
  { value: 'newest',     label: 'Newest first' },
  { value: 'price_asc',  label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating',     label: 'Highest rated' },
  { value: 'discount',   label: 'Biggest discount' },
];

export const PRICE_BUCKETS = [
  { value: '0-2000',     label: 'Under \u20B92,000',        min: 0,     max: 2000 },
  { value: '2000-5000',  label: '\u20B92,000 \u2013 5,000', min: 2000,  max: 5000 },
  { value: '5000-10000', label: '\u20B95,000 \u2013 10,000',min: 5000,  max: 10000 },
  { value: '10000-',     label: 'Above \u20B910,000',       min: 10000, max: null },
];