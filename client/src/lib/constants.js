/**
 * Client-side presentation constants.
 *
 * The taxonomy itself (categories, fabric types, bands) comes from /api/meta so
 * there is one source of truth. What lives here is purely how those values are
 * *rendered* — colours, icons, ordering — which the server has no opinion on.
 */

export const ORDER_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready_for_dispatch',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export const ORDER_STATUS_META = {
  [ORDER_STATUS.PENDING]: {
    label: 'Pending',
    tone: 'warning',
    description: 'Waiting for the supplier to confirm',
  },
  [ORDER_STATUS.ACCEPTED]: {
    label: 'Accepted',
    tone: 'brand',
    description: 'Supplier has confirmed the order',
  },
  [ORDER_STATUS.PREPARING]: {
    label: 'Preparing',
    tone: 'brand',
    description: 'Goods are being produced or pulled from stock',
  },
  [ORDER_STATUS.READY]: {
    label: 'Ready for Dispatch',
    tone: 'accent',
    description: 'Packed and awaiting pickup',
  },
  [ORDER_STATUS.COMPLETED]: {
    label: 'Completed',
    tone: 'success',
    description: 'Delivered and closed',
  },
  [ORDER_STATUS.CANCELLED]: {
    label: 'Cancelled',
    tone: 'danger',
    description: 'This order will not be fulfilled',
  },
};

/** The forward-only fulfilment path, used to render progress trackers. */
export const ORDER_FLOW = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.ACCEPTED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
];

export const PRODUCT_STATUS_META = {
  available: { label: 'Available', tone: 'success' },
  out_of_stock: { label: 'Out of stock', tone: 'danger' },
  draft: { label: 'Draft', tone: 'neutral' },
};

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Most relevant' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'popular', label: 'Most ordered' },
];

export const SUPPLIER_SORT_OPTIONS = [
  { value: 'newest', label: 'Recently added' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'stock_asc', label: 'Lowest stock first' },
  { value: 'price_desc', label: 'Highest price' },
  { value: 'price_asc', label: 'Lowest price' },
];

/** GSM bands offered as one-tap filters — buyers think in weight classes. */
export const GSM_BANDS = [
  { label: 'Sheer · under 100', minGsm: undefined, maxGsm: 100 },
  { label: 'Light · 100–180', minGsm: 100, maxGsm: 180 },
  { label: 'Medium · 180–280', minGsm: 180, maxGsm: 280 },
  { label: 'Heavy · 280–400', minGsm: 280, maxGsm: 400 },
  { label: 'Very heavy · 400+', minGsm: 400, maxGsm: undefined },
];

export const PRICE_BANDS = [
  { label: 'Under ₹200', maxPrice: 200 },
  { label: '₹200–500', minPrice: 200, maxPrice: 500 },
  { label: '₹500–1,000', minPrice: 500, maxPrice: 1000 },
  { label: '₹1,000+', minPrice: 1000 },
];

/** Starter prompts shown in the empty state of the AI assistant. */
export const ASSISTANT_PROMPTS = [
  'GOTS certified cotton under ₹250 a metre',
  'Something breathable for summer shirting',
  'Compare stretch denim options',
  'Heavy upholstery fabric, 110 inch width',
  'What can I get in under 10 days?',
];

export const ONBOARDING_ROLE_COPY = {
  buyer: {
    title: 'Let’s personalise your marketplace',
    subtitle:
      'A few quick questions so we can surface the right fabrics, suppliers and price bands for your business.',
  },
  supplier: {
    title: 'Let’s set up your storefront',
    subtitle:
      'Tell us about your business and we’ll build your supplier profile so you can start listing fabrics.',
  },
};
