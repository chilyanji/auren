import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';


const addressSchema = new mongoose.Schema(
  {
    label:    { type: String, trim: true, default: 'Home' },
    fullName: { type: String, required: true, trim: true },
    phone:    { type: String, required: true, trim: true },
    line1:    { type: String, required: true, trim: true },
    line2:    { type: String, trim: true, default: '' },
    city:     { type: String, required: true, trim: true },
    state:    { type: String, required: true, trim: true },
    pincode:  { type: String, required: true, trim: true, match: [/^\d{6}$/, 'Pincode must be 6 digits'] },
    country:  { type: String, default: 'India' },
    isDefault:{ type: Boolean, default: false },
  },
  { _id: true, versionKey: false },
);

const userSchema = new mongoose.Schema(
  {
    name:  { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,            // already creates the index — see note below
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true, default: '' },

    /* select:false keeps the hash out of every query result by default.
       Login has to opt back in with .select('+password'). This is the
       single most effective guard against accidentally serialising it. */
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },

    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },

    addresses: [addressSchema],

    isActive:          { type: Boolean, default: true },
    lastLoginAt:       { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;            // belt and braces alongside select:false
        delete ret.passwordChangedAt;
        return ret;
      },
    },
  },
);

/* Exactly one default address. Runs before save so it cannot drift. */
userSchema.pre('save', async function normaliseAddresses() {
  if (this.isModified('addresses') && this.addresses.length) {
    const defaults = this.addresses.filter((a) => a.isDefault);
    if (defaults.length === 0) this.addresses[0].isDefault = true;
    else if (defaults.length > 1) {
      // Keep the last one marked, clear the rest.
      const keep = defaults[defaults.length - 1]._id.toString();
      this.addresses.forEach((a) => { a.isDefault = a._id.toString() === keep; });
    }
  }
});

/* ------------------------------------------------------------------
   Password hashing
   ------------------------------------------------------------------ */
const BCRYPT_COST = 10;

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;

  this.password = await bcrypt.hash(this.password, BCRYPT_COST);

  /* JWT 'iat' has one-second resolution. If passwordChangedAt lands a few
     milliseconds AFTER the token we are about to issue, that brand-new
     token would be judged stale on the very next request. Back-date by a
     second to close the race. */
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

/** True if the password changed after this token was issued. */
userSchema.methods.changedPasswordAfter = function changedPasswordAfter(jwtIatSeconds) {
  if (!this.passwordChangedAt) return false;
  return Math.floor(this.passwordChangedAt.getTime() / 1000) > jwtIatSeconds;
};

export default mongoose.model('User', userSchema);