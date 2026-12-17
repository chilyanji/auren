// Enum value -> display label. The API returns the keys; the UI never
// hard-codes the prose. Adding a new concentration is a one-line change.

export const CONCENTRATION_LABEL = {
  parfum:    'Parfum',
  edp:       'Eau de Parfum',
  edt:       'Eau de Toilette',
  edc:       'Eau de Cologne',
  attar_oil: 'Attar',
  mist:      'Body Mist',
};

export const FAMILY_LABEL = {
  floral:   'Floral',
  woody:    'Woody',
  oriental: 'Oriental',
  fresh:    'Fresh',
  fougere:  'Fougère',
  gourmand: 'Gourmand',
  chypre:   'Chypre',
  aquatic:  'Aquatic',
  spicy:    'Spicy',
};

export const GENDER_LABEL = {
  men:    'For Him',
  women:  'For Her',
  unisex: 'Unisex',
};

export const SEASON_LABEL = {
  spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter', all: 'All year',
};

export const OCCASION_LABEL = {
  daily: 'Everyday', office: 'Office', evening: 'Evening',
  formal: 'Formal', casual: 'Casual', special: 'Special occasion', gifting: 'Gifting',
};

// Enum -> 1..4 score, for the segmented bars on the product page.
export const LONGEVITY_SCALE = { short: 1, moderate: 2, long: 3, very_long: 4 };
export const SILLAGE_SCALE   = { intimate: 1, moderate: 2, strong: 3, enormous: 4 };

export const LONGEVITY_LABEL = {
  short: 'Up to 3 hours', moderate: '3 to 6 hours',
  long: '6 to 10 hours', very_long: '10 hours or more',
};
export const SILLAGE_LABEL = {
  intimate: 'Close to skin', moderate: 'Arm\u2019s length',
  strong: 'Fills a room', enormous: 'Announces you',
};

// Never render 'undefined' if the API sends a value we don't know yet.
export const labelFor = (map, key, fallback = '—') => map[key] ?? fallback;