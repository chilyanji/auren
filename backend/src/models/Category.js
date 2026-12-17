import mongoose from 'mongoose';
import slugify from 'slugify';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },

    /* How this category selects products. 'manual' means an editor curates
       the list; everything else maps onto a product field. */
    kind: {
      type: String,
      enum: ['gender', 'family', 'concentration', 'special', 'manual'],
      required: true,
    },
    /* The enum value this category scopes to, e.g. kind:'family' + value:'woody'. */
    value: { type: String, trim: true, default: null },

    description: { type: String, trim: true, default: '' },
    imageUrl:    { type: String, default: '' },
    isActive:    { type: Boolean, default: true },
    sortOrder:   { type: Number, default: 0 },
    showInNav:   { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

categorySchema.pre('validate', async function setSlug() {
  if (this.isModified('name') || !this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
});

export default mongoose.model('Category', categorySchema);