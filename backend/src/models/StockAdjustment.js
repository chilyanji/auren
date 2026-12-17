import mongoose from 'mongoose';

/**
 * Audit trail for every manual stock change.
 *
 * Inventory that moves without a reason attached is how a store loses
 * track of shrinkage. Order placement and cancellation are already
 * recorded on the order itself; this covers the admin edits that are
 * not tied to one.
 */
const stockAdjustmentSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sku:     { type: String, required: true, uppercase: true, index: true },

    before: { type: Number, required: true },
    after:  { type: Number, required: true },
    delta:  { type: Number, required: true },

    reason: {
      type: String,
      enum: ['restock', 'correction', 'damage', 'return', 'theft', 'other'],
      required: true,
    },
    note: { type: String, trim: true, default: '', maxlength: 200 },

    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: false },
);

stockAdjustmentSchema.index({ createdAt: -1 });

export default mongoose.model('StockAdjustment', stockAdjustmentSchema);
