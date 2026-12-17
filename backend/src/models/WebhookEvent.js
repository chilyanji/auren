import mongoose from 'mongoose';

/**
 * Idempotence ledger for gateway callbacks.
 *
 * Razorpay retries a webhook until it receives a 2xx, and may deliver the
 * same event more than once even after success. Inserting the event id
 * FIRST, with a unique index, turns "have I seen this?" into a single
 * atomic operation — a duplicate insert fails with code 11000 and we
 * return 200 without reprocessing.
 */
const webhookEventSchema = new mongoose.Schema(
  {
    eventId:   { type: String, required: true, unique: true, index: true },
    event:     { type: String, required: true },
    paymentId: { type: String, default: null, index: true },
    orderId:   { type: String, default: null },
    processedAt: { type: Date, default: Date.now },
    outcome:   { type: String, default: 'processed' },
    payload:   { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { versionKey: false },
);

/* Keep 90 days for dispute investigation, then let Mongo reap them. */
webhookEventSchema.index({ processedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model('WebhookEvent', webhookEventSchema);
