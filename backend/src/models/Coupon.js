import mongoose from 'mongoose';
import { COUPON_TYPES } from '../config/commerce.js';

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, trim: true, default: '' },

    type:  { type: String, enum: COUPON_TYPES, required: true },
    /** percentage -> 10 means 10%.  fixed -> 500 means Rs 500 off. */
    value: { type: Number, required: true, min: 0 },
    /** Caps a percentage coupon. Ignored for fixed. 0 = no cap. */
    maxDiscount: { type: Number, default: 0, min: 0 },

    minSubtotal: { type: Number, default: 0, min: 0 },

    startsAt:  { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },

    /** 0 = unlimited. usedCount is incremented only on successful placement. */
    usageLimit:   { type: Number, default: 0, min: 0 },
    usedCount:    { type: Number, default: 0, min: 0 },
    perUserLimit: { type: Number, default: 1, min: 0 },

    firstOrderOnly: { type: Boolean, default: false },

    /* Empty arrays mean "applies to everything". When populated, the
       discount is computed against matching lines only. */
    appliesTo: {
      families: [{ type: String }],
      brands:   [{ type: String }],
      products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

/* Mongoose 9 no longer passes `next` to pre hooks — a synchronous hook
   simply returns. Calling next() here threw "next is not a function",
   which made every Coupon.create() / save() fail with a 500. */
couponSchema.pre('validate', function checkValue() {
  if (this.type === 'percentage' && this.value > 100) {
    this.invalidate('value', 'A percentage coupon cannot exceed 100');
  }
  if (this.expiresAt && this.startsAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiry must be after the start date');
  }
});

export default mongoose.model('Coupon', couponSchema);
