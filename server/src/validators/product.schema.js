import { z } from 'zod';
import {
  CATEGORY_SLUGS,
  PRICE_UNITS,
  PRODUCT_STATUS,
  WEAVES,
} from '../config/constants.js';

/** Accepts "a,b" or ["a","b"] from query strings and normalises to an array. */
const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    v === undefined
      ? undefined
      : Array.isArray(v)
        ? v
        : v.split(',').map((s) => s.trim()).filter(Boolean)
  );

const numeric = z.coerce.number().optional();

export const productQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: csv,
  fabricType: csv,
  color: csv,
  certification: csv,
  supplier: csv,
  minPrice: numeric,
  maxPrice: numeric,
  minGsm: numeric,
  maxGsm: numeric,
  maxMoq: numeric,
  inStock: z.enum(['true', 'false']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  sort: z
    .enum(['relevance', 'newest', 'price_asc', 'price_desc', 'rating', 'popular'])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
  /** Facets cost four aggregations — callers that only need rows opt out. */
  withFacets: z.enum(['true', 'false']).optional(),
});

const colorSchema = z.object({
  name: z.string().trim().min(1, 'Colour needs a name').max(60),
  hex: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Use a hex colour like #1a2b3c')
    .optional()
    .or(z.literal('')),
  inStock: z.boolean().optional(),
});

const imageSchema = z.object({
  url: z.string().trim().min(1, 'Image URL is required').max(1000),
  alt: z.string().trim().max(200).optional(),
});

const specsSchema = z
  .object({
    composition: z.string().trim().max(200).optional(),
    gsm: z.coerce.number().min(0).max(3000).optional(),
    width: z.coerce.number().min(0).max(200).optional(),
    weave: z.enum([...WEAVES, '']).optional(),
    finish: z.string().trim().max(120).optional(),
    pattern: z.string().trim().max(120).optional(),
    stretch: z.string().trim().max(120).optional(),
    shrinkage: z.string().trim().max(120).optional(),
    careInstructions: z.string().trim().max(500).optional(),
    countryOfOrigin: z.string().trim().max(80).optional(),
  })
  .partial();

export const createProductSchema = z.object({
  name: z.string().trim().min(3, 'Give the fabric a descriptive name').max(180),
  category: z.enum(CATEGORY_SLUGS, { errorMap: () => ({ message: 'Pick a category' }) }),
  fabricType: z.string().trim().max(80).optional(),
  description: z.string().trim().max(5000).optional(),
  shortDescription: z.string().trim().max(300).optional(),
  images: z.array(imageSchema).max(8).optional(),
  colors: z.array(colorSchema).max(24).optional(),
  specs: specsSchema.optional(),
  certifications: z.array(z.string().trim().max(80)).max(10).optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  price: z.coerce.number().min(0.01, 'Price must be greater than zero'),
  priceUnit: z.enum(PRICE_UNITS).optional(),
  compareAtPrice: z.coerce.number().min(0).optional(),
  bulkTiers: z
    .array(z.object({ minQty: z.coerce.number().min(1), price: z.coerce.number().min(0) }))
    .max(5)
    .optional(),
  moq: z.coerce.number().int().min(1, 'MOQ must be at least 1').optional(),
  stock: z.coerce.number().min(0, 'Stock cannot be negative').optional(),
  lowStockThreshold: z.coerce.number().min(0).optional(),
  leadTimeDays: z.coerce.number().int().min(0).max(365).optional(),
  status: z.enum(Object.values(PRODUCT_STATUS)).optional(),
  featured: z.boolean().optional(),
});

export const updateProductSchema = createProductSchema.partial();

export const stockUpdateSchema = z.object({
  stock: z.coerce.number().min(0, 'Stock cannot be negative'),
});

export const statusUpdateSchema = z.object({
  status: z.enum(Object.values(PRODUCT_STATUS)),
});
