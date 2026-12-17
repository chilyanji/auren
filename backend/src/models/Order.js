import mongoose from 'mongoose';
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from '../config/commerce.js';

/* ------------------------------------------------------------------
   Line snapshot.

   This is a COPY, not a reference. A price change, a rename or an
   unpublished product must never alter a historical order — the
   customer's invoice has to stay exactly what they agreed to pay.
   The product id is retained only for linking back, never for pricing.
   ------------------------------------------------------------------ */
const orderItemSchema = new mongoose.Schema(
  {
    product:   { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku:       { type: String, required: true, uppercase: true },
    name:      { type: String, required: true },
    brand:     { type: String, required: true },
    slug:      { type: String, required: true },
    imageUrl:  { type: String, default: '' },
    volumeMl:  { type: Number, required: true },
    packType:  { type: String, required: true },
    mrp:       { type: Number, required: true, min: 0 },
    price:     { type: Number, required: true, min: 0 },
    quantity:  { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false, versionKey: false },
);

/** Address snapshot — editing the address book must not rewrite history. */
const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone:    { type: String, required: true },
    line1:    { type: String, required: true },
    line2:    { type: String, default: '' },
    city:     { type: String, required: true },
    state:    { type: String, required: true },
    pincode:  { type: String, required: true },
    country:  { type: String, default: 'India' },
  },
  { _id: false, versionKey: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    items: {
      type: [orderItemSchema],
      validate: [(v) => v.length > 0, 'An order needs at least one item'],
    },

    shippingAddress: { type: shippingAddressSchema, required: true },

    amounts: {
      subtotal:        { type: Number, required: true, min: 0 },
      productDiscount: { type: Number, default: 0, min: 0 },
      couponDiscount:  { type: Number, default: 0, min: 0 },
      shipping:        { type: Number, default: 0, min: 0 },
      codFee:          { type: Number, default: 0, min: 0 },
      total:           { type: Number, required: true, min: 0 },
    },

    coupon: {
      code:     { type: String, default: null, uppercase: true },
      type:     { type: String, default: null },
      value:    { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
    },

    payment: {
      method: { type: String, enum: PAYMENT_METHODS, required: true },
      status: { type: String, enum: PAYMENT_STATUS, default: 'pending' },
      razorpayOrderId:   { type: String, default: null, index: true, sparse: true },
      razorpayPaymentId: { type: String, default: null },
      razorpaySignature: { type: String, default: null },
      paidAt:   { type: Date, default: null },
      failureReason: { type: String, default: null },
    },

    status: { type: String, enum: ORDER_STATUS, default: 'pending', index: true },
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: ORDER_STATUS, required: true },
        at:     { type: Date, default: Date.now },
        note:   { type: String, default: '' },
      },
    ],

    /* True while this order holds inventory. Set at placement, cleared
       when stock is returned on cancellation — so a double-cancel can
       never credit stock twice. */
    stockReserved: { type: Boolean, default: false },

    shipment: {
      carrier:        { type: String, default: '' },
      trackingNumber: { type: String, default: '' },
      shippedAt:      { type: Date, default: null },
      deliveredAt:    { type: Date, default: null },
      /* Alcohol-based fragrance moves by road. Carried on the order so
         fulfilment sees it without re-reading every product. */
      mode: { type: String, enum: ['surface', 'air'], default: 'surface' },
    },

    placedAt:           { type: Date, default: Date.now },
    cancelledAt:        { type: Date, default: null },
    cancellationReason: { type: String, default: '' },
    customerNote:       { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

// Order history for a customer, newest first.
orderSchema.index({ user: 1, placedAt: -1 });
// Admin queues.
orderSchema.index({ status: 1, placedAt: -1 });
orderSchema.index({ 'payment.status': 1, placedAt: -1 });

/** Appends to the audit trail. Never mutate `status` directly. */
orderSchema.methods.pushStatus = function pushStatus(status, note = '') {
  this.status = status;
  this.statusHistory.push({ status, at: new Date(), note });
  return this;
};

export default mongoose.model('Order', orderSchema);
