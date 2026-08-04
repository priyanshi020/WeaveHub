import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';

const { Schema } = mongoose;

/** Buyer preferences captured during onboarding — drives AI personalisation. */
const buyerProfileSchema = new Schema(
  {
    businessType: { type: String, trim: true },
    industry: { type: String, trim: true },
    categories: [{ type: String, trim: true }],
    fabricTypes: [{ type: String, trim: true }],
    orderQuantityBand: { type: String, trim: true },
    budgetBand: { type: String, trim: true },
    companyName: { type: String, trim: true },
    gstin: { type: String, trim: true },
    notes: { type: String, trim: true, maxlength: 2000 },
    defaultShipping: {
      fullName: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 120 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
      default: ROLES.BUYER,
      immutable: true, // a user cannot switch sides of the marketplace
    },
    phone: { type: String, trim: true },
    avatarUrl: { type: String, trim: true },
    onboardingCompleted: { type: Boolean, default: false },
    buyerProfile: { type: buyerProfileSchema, default: () => ({}) },
    lastLoginAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1 });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  return next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model('User', userSchema);
export default User;
