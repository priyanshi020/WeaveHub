import mongoose from 'mongoose';

const { Schema } = mongoose;

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const operatingHoursSchema = new Schema(
  {
    day: { type: String, enum: DAYS, required: true },
    open: { type: String, default: '09:00' },
    close: { type: String, default: '18:00' },
    closed: { type: Boolean, default: false },
  },
  { _id: false }
);

/**
 * A supplier's business profile. Kept separate from User so the marketplace can
 * expose a public storefront without touching the auth document.
 */
const supplierSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, index: true, lowercase: true, trim: true },
    businessType: { type: String, trim: true },
    tagline: { type: String, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 3000 },
    logoUrl: { type: String, trim: true },
    coverUrl: { type: String, trim: true },

    contact: {
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      website: { type: String, trim: true },
      whatsapp: { type: String, trim: true },
    },

    address: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      pincode: { type: String, trim: true },
      country: { type: String, trim: true, default: 'India' },
    },

    operatingHours: { type: [operatingHoursSchema], default: [] },

    categories: [{ type: String, trim: true }],
    fabricTypes: [{ type: String, trim: true }],
    certifications: [{ type: String, trim: true }],

    moq: { type: Number, min: 0, default: 50 },
    moqUnit: { type: String, default: 'meter' },
    leadTimeDays: { type: Number, min: 0, default: 10 },
    establishedYear: { type: Number },

    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    onboardingCompleted: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

supplierSchema.index({ businessName: 'text', description: 'text' });
supplierSchema.index({ categories: 1 });

supplierSchema.pre('validate', function ensureSlug(next) {
  if (!this.slug && this.businessName) {
    this.slug = `${this.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${String(this._id).slice(-5)}`;
  }
  next();
});

supplierSchema.virtual('fullAddress').get(function fullAddress() {
  const a = this.address || {};
  return [a.line1, a.line2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(', ');
});

export const Supplier = mongoose.model('Supplier', supplierSchema);
export const OPERATING_DAYS = DAYS;
export default Supplier;
