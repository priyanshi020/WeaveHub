/**
 * Single source of truth for the marketplace taxonomy.
 * Models validate against these, the seed builds from them, the AI engine
 * reasons over them, and the client renders filters from them via /api/meta.
 */

export const ROLES = Object.freeze({ BUYER: 'buyer', SUPPLIER: 'supplier' });

export const CATEGORIES = Object.freeze([
  {
    slug: 'cotton',
    name: 'Cotton',
    blurb: 'Breathable naturals for apparel, home and uniforms.',
    image:
      'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'silk',
    name: 'Silk',
    blurb: 'Lustrous premium weaves for occasion and luxury wear.',
    image:
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'linen',
    name: 'Linen',
    blurb: 'Textured, cool-handle fabrics for resort and summer lines.',
    image:
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'denim',
    name: 'Denim',
    blurb: 'Rigid and stretch twills from 6oz chambray to 14oz raw.',
    image:
      'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'wool',
    name: 'Wool & Blends',
    blurb: 'Suiting, flannel and coating for tailored production.',
    image:
      'https://images.unsplash.com/photo-1516762689617-e1cffcef479d?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'synthetic',
    name: 'Synthetic',
    blurb: 'Polyester, nylon and viscose for performance and volume.',
    image:
      'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'knits',
    name: 'Knits & Jersey',
    blurb: 'Single jersey, interlock, rib and fleece for casualwear.',
    image:
      'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'technical',
    name: 'Technical & Industrial',
    blurb: 'Flame-retardant, waterproof and high-abrasion textiles.',
    image:
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'home',
    name: 'Home Furnishing',
    blurb: 'Upholstery, curtain, and bedding-weight fabrics.',
    image:
      'https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=800&q=70',
  },
  {
    slug: 'sustainable',
    name: 'Sustainable',
    blurb: 'Organic, recycled and low-impact certified materials.',
    image:
      'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=70',
  },
]);

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

export const FABRIC_TYPES = Object.freeze([
  'Poplin',
  'Twill',
  'Satin',
  'Chiffon',
  'Georgette',
  'Crepe',
  'Canvas',
  'Corduroy',
  'Velvet',
  'Jacquard',
  'Chambray',
  'Muslin',
  'Flannel',
  'Jersey',
  'Interlock',
  'Rib Knit',
  'Fleece',
  'Denim',
  'Organza',
  'Taffeta',
  'Suiting',
  'Ripstop',
  'Mesh',
  'Terry',
]);

export const WEAVES = Object.freeze([
  'Plain',
  'Twill',
  'Satin',
  'Dobby',
  'Jacquard',
  'Knit',
  'Non-woven',
]);

export const FINISHES = Object.freeze([
  'Mercerised',
  'Enzyme Washed',
  'Water Repellent',
  'Flame Retardant',
  'Anti-microbial',
  'Wrinkle Free',
  'Brushed',
  'Calendered',
  'Bio-polished',
  'None',
]);

export const CERTIFICATIONS = Object.freeze([
  'GOTS',
  'OEKO-TEX Standard 100',
  'GRS',
  'BCI',
  'Fair Trade',
  'ISO 9001',
  'Cradle to Cradle',
]);

export const PRICE_UNITS = Object.freeze(['meter', 'yard', 'kg', 'piece', 'roll']);

export const PRODUCT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  OUT_OF_STOCK: 'out_of_stock',
  DRAFT: 'draft',
});

/** Supplier-facing fulfilment workflow. Order matters — it drives allowed transitions. */
export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready_for_dispatch',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

export const ORDER_FLOW = Object.freeze([
  ORDER_STATUS.PENDING,
  ORDER_STATUS.ACCEPTED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
]);

export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.PENDING]: 'Pending',
  [ORDER_STATUS.ACCEPTED]: 'Accepted',
  [ORDER_STATUS.PREPARING]: 'Preparing',
  [ORDER_STATUS.READY]: 'Ready for Dispatch',
  [ORDER_STATUS.COMPLETED]: 'Completed',
  [ORDER_STATUS.CANCELLED]: 'Cancelled',
});

/**
 * A status may only move forward one step, or be cancelled before dispatch.
 * Encoding it here keeps the rule out of the controller and testable.
 */
export function allowedNextStatuses(current) {
  if (current === ORDER_STATUS.COMPLETED || current === ORDER_STATUS.CANCELLED) return [];
  const idx = ORDER_FLOW.indexOf(current);
  const next = [];
  if (idx > -1 && idx < ORDER_FLOW.length - 1) next.push(ORDER_FLOW[idx + 1]);
  if (current !== ORDER_STATUS.READY) next.push(ORDER_STATUS.CANCELLED);
  return next;
}

export const BUSINESS_TYPES = Object.freeze([
  'Apparel Brand',
  'Garment Manufacturer',
  'Fashion Designer',
  'Retailer',
  'Wholesaler',
  'Export House',
  'Home Textile Brand',
  'Uniform Supplier',
  'Mill',
  'Trading Company',
]);

export const INDUSTRIES = Object.freeze([
  'Fashion & Apparel',
  'Home Furnishing',
  'Sportswear',
  'Workwear & Uniforms',
  'Automotive Textiles',
  'Medical Textiles',
  'Hospitality',
  'Kidswear',
]);

export const ORDER_QUANTITY_BANDS = Object.freeze([
  { value: 'sample', label: 'Samples only (under 50m)', min: 0, max: 50 },
  { value: 'small', label: 'Small runs (50–500m)', min: 50, max: 500 },
  { value: 'medium', label: 'Medium runs (500–2,000m)', min: 500, max: 2000 },
  { value: 'large', label: 'Bulk (2,000–10,000m)', min: 2000, max: 10000 },
  { value: 'enterprise', label: 'Enterprise (10,000m+)', min: 10000, max: Infinity },
]);

export const BUDGET_BANDS = Object.freeze([
  { value: 'economy', label: 'Economy (under ₹200/m)', min: 0, max: 200 },
  { value: 'mid', label: 'Mid-range (₹200–500/m)', min: 200, max: 500 },
  { value: 'premium', label: 'Premium (₹500–1,200/m)', min: 500, max: 1200 },
  { value: 'luxury', label: 'Luxury (₹1,200+/m)', min: 1200, max: Infinity },
]);

export const CURRENCY = '₹';

export default {
  ROLES,
  CATEGORIES,
  CATEGORY_SLUGS,
  FABRIC_TYPES,
  WEAVES,
  FINISHES,
  CERTIFICATIONS,
  PRICE_UNITS,
  PRODUCT_STATUS,
  ORDER_STATUS,
  ORDER_FLOW,
  ORDER_STATUS_LABELS,
  allowedNextStatuses,
  BUSINESS_TYPES,
  INDUSTRIES,
  ORDER_QUANTITY_BANDS,
  BUDGET_BANDS,
  CURRENCY,
};
