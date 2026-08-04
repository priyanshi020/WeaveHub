import { z } from 'zod';
import { ORDER_STATUS, PRICE_UNITS } from '../config/constants.js';
import { OPERATING_DAYS } from '../models/Supplier.js';

/* ---------------- Cart ---------------- */

export const addToCartSchema = z.object({
  productId: z.string().trim().min(1, 'Product is required'),
  quantity: z.coerce.number().min(1, 'Quantity must be at least 1').default(1),
  color: z.string().trim().max(60).optional(),
});

export const updateCartItemSchema = z
  .object({
    quantity: z.coerce.number().min(1, 'Quantity must be at least 1').optional(),
    color: z.string().trim().max(60).optional(),
  })
  .refine((v) => v.quantity !== undefined || v.color !== undefined, {
    message: 'Nothing to update',
  });

/* ---------------- Orders ---------------- */

const phone = z
  .string()
  .trim()
  .min(7, 'Enter a valid contact number')
  .max(20, 'Enter a valid contact number');

export const placeOrderSchema = z.object({
  shippingInfo: z.object({
    fullName: z.string().trim().min(2, 'Recipient name is required').max(120),
    company: z.string().trim().max(160).optional().or(z.literal('')),
    phone,
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
    line1: z.string().trim().min(4, 'Street address is required').max(200),
    line2: z.string().trim().max(200).optional().or(z.literal('')),
    city: z.string().trim().min(2, 'City is required').max(80),
    state: z.string().trim().min(2, 'State is required').max(80),
    pincode: z
      .string()
      .trim()
      .regex(/^\d{4,10}$/, 'Enter a valid postal code'),
    country: z.string().trim().max(80).default('India'),
  }),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  /** Persist this address as the buyer's default for next time. */
  saveAddress: z.boolean().optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum(Object.values(ORDER_STATUS)),
  note: z.string().trim().max(500).optional().or(z.literal('')),
});

export const bulkStockSchema = z.object({
  updates: z
    .array(z.object({ id: z.string().min(1), stock: z.coerce.number().min(0) }))
    .min(1, 'No updates supplied')
    .max(100),
});

/* ---------------- Onboarding & supplier profile ---------------- */

export const buyerOnboardingSchema = z.object({
  companyName: z.string().trim().max(160).optional().or(z.literal('')),
  businessType: z.string().trim().max(80).optional().or(z.literal('')),
  industry: z.string().trim().max(80).optional().or(z.literal('')),
  categories: z.array(z.string().trim()).max(20).optional(),
  fabricTypes: z.array(z.string().trim()).max(30).optional(),
  orderQuantityBand: z.string().trim().max(40).optional().or(z.literal('')),
  budgetBand: z.string().trim().max(40).optional().or(z.literal('')),
  gstin: z.string().trim().max(32).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
});

const operatingHoursSchema = z.array(
  z.object({
    day: z.enum(OPERATING_DAYS),
    open: z.string().trim().max(5).optional(),
    close: z.string().trim().max(5).optional(),
    closed: z.boolean().optional(),
  })
);

export const supplierOnboardingSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(160),
  businessType: z.string().trim().max(80).optional().or(z.literal('')),
  tagline: z.string().trim().max(200).optional().or(z.literal('')),
  description: z.string().trim().max(3000).optional().or(z.literal('')),
  logoUrl: z.string().trim().max(1000).optional().or(z.literal('')),
  coverUrl: z.string().trim().max(1000).optional().or(z.literal('')),
  contact: z
    .object({
      email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
      phone: z.string().trim().max(20).optional().or(z.literal('')),
      website: z.string().trim().max(200).optional().or(z.literal('')),
      whatsapp: z.string().trim().max(20).optional().or(z.literal('')),
    })
    .partial()
    .optional(),
  address: z
    .object({
      line1: z.string().trim().max(200).optional().or(z.literal('')),
      line2: z.string().trim().max(200).optional().or(z.literal('')),
      city: z.string().trim().max(80).optional().or(z.literal('')),
      state: z.string().trim().max(80).optional().or(z.literal('')),
      pincode: z.string().trim().max(12).optional().or(z.literal('')),
      country: z.string().trim().max(80).optional().or(z.literal('')),
    })
    .partial()
    .optional(),
  operatingHours: operatingHoursSchema.optional(),
  categories: z.array(z.string().trim()).max(20).optional(),
  fabricTypes: z.array(z.string().trim()).max(30).optional(),
  certifications: z.array(z.string().trim()).max(10).optional(),
  moq: z.coerce.number().min(0).optional(),
  moqUnit: z.enum(PRICE_UNITS).optional(),
  leadTimeDays: z.coerce.number().min(0).max(365).optional(),
  establishedYear: z.coerce.number().min(1800).max(new Date().getFullYear()).optional(),
});

export const supplierProfileSchema = supplierOnboardingSchema.partial();

/* ---------------- AI ---------------- */

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Say something to the assistant').max(1000),
  sessionId: z.string().trim().max(80).optional(),
  /** Product the buyer is currently viewing, so Q&A has grounding. */
  productId: z.string().trim().max(40).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional(),
});

export const aiSearchSchema = z.object({
  query: z.string().trim().min(2, 'Describe what you are looking for').max(500),
  limit: z.coerce.number().min(1).max(24).optional(),
});

export const aiCompareSchema = z.object({
  productIds: z
    .array(z.string().trim().min(1))
    .min(2, 'Pick at least two fabrics to compare')
    .max(4, 'Compare up to four fabrics at a time'),
});

export const aiOnboardingSchema = z.object({
  message: z.string().trim().max(1000).optional().or(z.literal('')),
  draft: z.record(z.any()).optional(),
  role: z.enum(['buyer', 'supplier']).optional(),
  restart: z.boolean().optional(),
});
