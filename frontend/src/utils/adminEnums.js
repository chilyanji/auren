/* Mirrors backend/src/models/enums.js and config/commerce.js.
   Kept separate from utils/labels.js so the admin forms and the public
   display labels never drift into one another. */

export const GENDERS        = ['men', 'women', 'unisex'];
export const CONCENTRATIONS = ['parfum', 'edp', 'edt', 'edc', 'attar_oil', 'mist'];
export const FAMILIES       = ['floral', 'woody', 'oriental', 'fresh', 'fougere',
                               'gourmand', 'chypre', 'aquatic', 'spicy'];
export const PACK_TYPES     = ['bottle', 'tester', 'sample', 'gift_set', 'refill'];
export const LONGEVITIES    = ['short', 'moderate', 'long', 'very_long'];
export const SILLAGES       = ['intimate', 'moderate', 'strong', 'enormous'];
export const SEASONS        = ['spring', 'summer', 'autumn', 'winter', 'all'];
export const OCCASIONS      = ['daily', 'office', 'evening', 'formal', 'casual',
                               'special', 'gifting'];
export const PRODUCT_STATUS = ['draft', 'published', 'archived'];
export const SHIPPING_CLASS = ['standard', 'flammable_liquid'];
export const ORDER_STATUS   = ['pending', 'confirmed', 'packed', 'shipped',
                               'delivered', 'cancelled', 'returned'];
export const PAYMENT_STATUS = ['pending', 'paid', 'failed', 'refunded'];
export const STOCK_REASONS  = ['restock', 'correction', 'damage', 'return', 'theft', 'other'];

export const PRODUCT_STATUS_TONE = { published: 'good', draft: 'wait', archived: 'neutral' };
export const PAYMENT_TONE = { paid: 'good', pending: 'wait', failed: 'bad', refunded: 'neutral' };
export const ORDER_TONE = {
  pending: 'wait', confirmed: 'good', packed: 'good', shipped: 'good',
  delivered: 'good', cancelled: 'bad', returned: 'bad',
};
