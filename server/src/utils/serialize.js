import { PRODUCT_STATUS } from '../config/constants.js';

/**
 * `.lean()` skips Mongoose virtuals, so derived product fields are attached
 * here instead. One place to change means the API shape stays consistent
 * whether a document came back lean or hydrated.
 */
export function decorateProduct(p) {
  if (!p) return p;
  const doc = typeof p.toObject === 'function' ? p.toObject({ virtuals: true }) : { ...p };
  const stock = doc.stock ?? 0;
  return {
    ...doc,
    id: String(doc._id ?? doc.id),
    inStock: doc.status === PRODUCT_STATUS.AVAILABLE && stock > 0,
    isLowStock: stock > 0 && stock <= (doc.lowStockThreshold ?? 0),
    primaryImage: doc.images?.[0]?.url ?? null,
  };
}

export const decorateProducts = (list = []) => list.map(decorateProduct);

export default { decorateProduct, decorateProducts };
