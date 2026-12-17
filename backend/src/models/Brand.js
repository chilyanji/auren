import mongoose from 'mongoose';
import slugify from 'slugify';

const brandSchema = new mongoose.Schema(
  {
    name:        { type: String, required: [true, 'Brand name is required'], trim: true, unique: true },
    slug:        { type: String, unique: true, index: true },
    description: { type: String, trim: true, default: '' },
    logoUrl:     { type: String, default: '' },
    countryOfOrigin: { type: String, trim: true, default: '' },
    isActive:    { type: Boolean, default: true },
    sortOrder:   { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

brandSchema.pre('validate', async function setSlug() {
  if (this.isModified('name') || !this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
});

export default mongoose.model('Brand', brandSchema);