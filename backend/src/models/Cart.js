import mongoose from 'mongoose';
import { MAX_QTY_PER_LINE } from '../config/commerce.js';

const cartItemSchema = new mongoose.Schema(
  {
    product:  { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },

    /* SKUs are globally unique (unique index on variants.sku from Phase 6),
       so the SKU alone identifies a cart line — no composite key needed. */
    sku:      { type: String, required: true, uppercase: true, trim: true },

    quantity: { type: Number, required: true, min: 1, max: MAX_QTY_PER_LINE },

    /* Snapshot, used ONLY to detect a price change since the item was added.
       It is never used to compute a total. */
    priceAtAdd: { type: Number, required: true, min: 0 },

    addedAt: { type: Date, default: Date.now },
  },
  { _id: true, versionKey: false },
);

const cartSchema = new mongoose.Schema(
  {
    // One cart per user, enforced by the index rather than by convention.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: [cartItemSchema],
    couponCode: { type: String, default: null, uppercase: true, trim: true },
  },
  { timestamps: true, versionKey: false },
);

/* A cart abandoned for 90 days is dead weight. A TTL index lets Mongo
   reap them without a cron job. Mongo's background task runs about once
   a minute, so deletion is approximate — fine for this purpose. */
cartSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model('Cart', cartSchema);