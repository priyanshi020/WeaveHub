import { z } from 'zod';
import { ROLES } from '../config/constants.js';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password,
  role: z.enum([ROLES.BUYER, ROLES.SUPPLIER]),
  phone: z.string().trim().max(20).optional(),
  /** Suppliers may pass their business name at signup to pre-fill onboarding. */
  businessName: z.string().trim().max(160).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  avatarUrl: z.string().trim().max(500).optional().or(z.literal('')),
  buyerProfile: z
    .object({
      companyName: z.string().trim().max(160).optional(),
      businessType: z.string().trim().max(80).optional(),
      industry: z.string().trim().max(80).optional(),
      gstin: z.string().trim().max(32).optional(),
      categories: z.array(z.string().trim()).max(20).optional(),
      fabricTypes: z.array(z.string().trim()).max(30).optional(),
      orderQuantityBand: z.string().trim().max(40).optional(),
      budgetBand: z.string().trim().max(40).optional(),
      notes: z.string().trim().max(2000).optional(),
      defaultShipping: z
        .object({
          fullName: z.string().trim().max(120).optional(),
          phone: z.string().trim().max(20).optional(),
          line1: z.string().trim().max(200).optional(),
          line2: z.string().trim().max(200).optional(),
          city: z.string().trim().max(80).optional(),
          state: z.string().trim().max(80).optional(),
          pincode: z.string().trim().max(12).optional(),
          country: z.string().trim().max(80).optional(),
        })
        .partial()
        .optional(),
    })
    .partial()
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: password,
});
