import mongoose from 'mongoose';
import slugify from 'slugify';
import {
  GENDERS, CONCENTRATIONS, FAMILIES, PACK_TYPES,
  LONGEVITIES, SILLAGES, SEASONS, OCCASIONS,
  PRODUCT_STATUS, SHIPPING_CLASS,
} from './enums.js';

/* ------------------------------------------------------------------
   Variant â€” embedded, never its own collection.
   ------------------------------------------------------------------ */
const variantSchema = new mongoose.Schema(
  {
    sku:      { type: String, required: true, trim: true, uppercase: true },
    volumeMl: { type: Number, required: true, min: [0, 'Volume cannot be negative'] },
    packType: { type: String, enum: PACK_TYPES, default: 'bottle' },
    mrp:      { type: Number, required: true, min: 0 },
    price:    { type: Number, required: true, min: 0 },
    stock:    { type: Number, required: true, min: [0, 'Stock cannot be negative'], default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true, versionKey: false },
);

// A selling price above MRP is a data-entry error, and in India a legal one.
variantSchema.pre('validate', async function checkPrice() {
  if (this.price > this.mrp) {
    this.invalidate('price', `Price (${this.price}) cannot exceed MRP (${this.mrp})`);
  }
});

/* ------------------------------------------------------------------
   Product
   ------------------------------------------------------------------ */
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true },
    slug: { type: String, unique: true, index: true },

    /* brand is the reference (integrity, brand pages, admin).
       brandName is denormalised so listing queries can filter and sort on
       the brand without a $lookup on every request. Trade-off: renaming a
       brand needs a backfill â€” see the note after this file. */
    brand:     { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', required: true },
    brandName: { type: String, required: true, trim: true },

    gender:        { type: String, enum: GENDERS, required: true },
    concentration: { type: String, enum: CONCENTRATIONS, required: true },
    family:        { type: String, enum: FAMILIES, required: true },

    notes: {
      top:   [{ type: String, trim: true }],
      heart: [{ type: String, trim: true }],
      base:  [{ type: String, trim: true }],
    },

    performance: {
      longevity: { type: String, enum: LONGEVITIES, default: 'moderate' },
      sillage:   { type: String, enum: SILLAGES,    default: 'moderate' },
    },

    season:   [{ type: String, enum: SEASONS }],
    occasion: [{ type: String, enum: OCCASIONS }],

    shortDescription: { type: String, trim: true, maxlength: 200, default: '' },
    description:      { type: String, trim: true, default: '' },

    images: [
      {
        _id: false,
        url: { type: String, required: true },
        alt: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],

    variants: {
      type: [variantSchema],
      validate: [
        {
          validator: (v) => v.length > 0,
          message: 'A product needs at least one variant',
        },
        {
          /* A unique index on variants.sku stops two PRODUCTS sharing a SKU,
             but MongoDB de-duplicates index keys within a single document,
             so it will not stop the same SKU appearing twice in one array.
             This validator covers that gap. */
          validator(v) {
            const skus = v.map((x) => x.sku?.toUpperCase());
            return new Set(skus).size === skus.length;
          },
          message: 'Duplicate SKU within this product',
        },
      ],
    },

    /* ---- Derived. Persisted so Mongo can index, filter and sort on them. ---- */
    priceFrom:       { type: Number, default: 0, index: true },
    mrpFrom:         { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    inStock:         { type: Boolean, default: false },
    hasSample:       { type: Boolean, default: false },

    ratingAvg:   { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },

    compliance: {
      netQuantity:     { type: String, default: '' },
      countryOfOrigin: { type: String, default: 'India' },
      manufacturer:    { type: String, default: '' },
      importer:        { type: String, default: null },
      consumerCare:    { type: String, default: '' },
      batchCode:       { type: String, default: '' },
    },

    shippingClass: { type: String, enum: SHIPPING_CLASS, default: 'flammable_liquid' },

    isFeatured:   { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },

    status: { type: String, enum: PRODUCT_STATUS, default: 'draft', index: true },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        /* The frontend contract from Phase 1 has `brand` as a display
           string. Keep the ObjectId available as brandId for the admin. */
        ret.brandId = ret.brand;
        ret.brand = ret.brandName;
        delete ret.brandName;
        delete ret.id;          // virtuals:true adds this; _id is enough
        return ret;
      },
    },
  },
);

/* ------------------------------------------------------------------
   Derived-field computation
   ------------------------------------------------------------------ */
productSchema.pre('validate', async function computeDerived() {
  if (!this.slug || this.isModified('name') || this.isModified('brandName')) {
    this.slug = slugify(`${this.brandName} ${this.name}`, { lower: true, strict: true });
  }

  const active = this.variants.filter((v) => v.isActive);
  // Samples must never set the headline price â€” "from â‚¹199" is useless.
  const sellable = active.filter((v) => v.packType !== 'sample');
  const pool = sellable.length ? sellable : active;

  if (pool.length) {
    const cheapest = pool.reduce((lo, v) => (v.price < lo.price ? v : lo), pool[0]);
    this.priceFrom = cheapest.price;
    this.mrpFrom = cheapest.mrp;
    this.discountPercent = cheapest.mrp > cheapest.price
      ? Math.round(((cheapest.mrp - cheapest.price) / cheapest.mrp) * 100)
      : 0;
  }

  this.inStock = active.some((v) => v.stock > 0);
  this.hasSample = active.some((v) => v.packType === 'sample' && v.stock > 0);

  if (!this.compliance.netQuantity && pool.length) {
    this.compliance.netQuantity = `${pool[0].volumeMl} ml`;
  }

});

/* ------------------------------------------------------------------
   Indexes
   ------------------------------------------------------------------ */

// One text index per collection is the hard MongoDB limit â€” make it count.
productSchema.index(
  {
    name: 'text', brandName: 'text',
    'notes.top': 'text', 'notes.heart': 'text', 'notes.base': 'text',
    shortDescription: 'text',
  },
  {
    name: 'product_search',
    weights: { name: 10, brandName: 8, 'notes.heart': 4, 'notes.top': 3, 'notes.base': 3, shortDescription: 1 },
  },
);

/* Compound indexes mirror the Phase 4 filter combinations. Field order
   follows equality -> sort -> range, which is what lets Mongo use the
   whole index instead of scanning. */
productSchema.index({ status: 1, gender: 1, priceFrom: 1 });
productSchema.index({ status: 1, family: 1, priceFrom: 1 });
productSchema.index({ status: 1, concentration: 1, priceFrom: 1 });
productSchema.index({ status: 1, brandName: 1, priceFrom: 1 });
productSchema.index({ status: 1, isFeatured: 1 });
productSchema.index({ status: 1, isNewArrival: 1, createdAt: -1 });
productSchema.index({ status: 1, ratingCount: -1 });
productSchema.index({ status: 1, discountPercent: -1 });

// Stops two products from claiming the same SKU.
productSchema.index({ 'variants.sku': 1 }, { unique: true });

export default mongoose.model('Product', productSchema);