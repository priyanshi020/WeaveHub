import { Product } from '../models/Product.js';
import { PRODUCT_STATUS } from '../config/constants.js';
import { decorateProduct, decorateProducts } from '../utils/serialize.js';

const SORTS = {
  relevance: null, // resolved per-query (text score, else newest)
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, reviewsCount: -1 },
  popular: { ordersCount: -1, viewsCount: -1 },
};

const asArray = (v) =>
  v === undefined || v === null || v === ''
    ? []
    : Array.isArray(v)
      ? v.filter(Boolean)
      : String(v)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

/**
 * Turns marketplace filter params into a Mongo query.
 * Draft products are never visible to buyers; out-of-stock items stay visible
 * (clearly badged) unless the buyer explicitly filters to in-stock only.
 */
export function buildProductQuery(params = {}, { includeDrafts = false } = {}) {
  const q = {};

  if (!includeDrafts) q.status = { $ne: PRODUCT_STATUS.DRAFT };

  const categories = asArray(params.category);
  if (categories.length) q.category = { $in: categories };

  const fabricTypes = asArray(params.fabricType);
  if (fabricTypes.length) q.fabricType = { $in: fabricTypes };

  const colors = asArray(params.color);
  if (colors.length) {
    q['colors.name'] = { $in: colors.map((c) => new RegExp(`^${escapeRegex(c)}$`, 'i')) };
  }

  const certifications = asArray(params.certification);
  if (certifications.length) q.certifications = { $in: certifications };

  const suppliers = asArray(params.supplier);
  if (suppliers.length) q.supplier = { $in: suppliers };

  if (params.minPrice != null || params.maxPrice != null) {
    q.price = {};
    if (params.minPrice != null) q.price.$gte = Number(params.minPrice);
    if (params.maxPrice != null) q.price.$lte = Number(params.maxPrice);
  }

  if (params.minGsm != null || params.maxGsm != null) {
    q['specs.gsm'] = {};
    if (params.minGsm != null) q['specs.gsm'].$gte = Number(params.minGsm);
    if (params.maxGsm != null) q['specs.gsm'].$lte = Number(params.maxGsm);
  }

  if (params.maxMoq != null) q.moq = { $lte: Number(params.maxMoq) };

  if (params.inStock === true || params.inStock === 'true') {
    q.status = PRODUCT_STATUS.AVAILABLE;
    q.stock = { $gt: 0 };
  }

  if (params.featured === true || params.featured === 'true') q.featured = true;

  if (params.q) {
    // $text handles stemming and multi-word relevance; a regex fallback keeps
    // partial-word typing ("popl") useful before the full term is entered.
    const term = String(params.q).trim();
    if (term.length >= 3) {
      q.$or = [
        { $text: { $search: term } },
        { name: new RegExp(escapeRegex(term), 'i') },
        { fabricType: new RegExp(escapeRegex(term), 'i') },
        { tags: new RegExp(escapeRegex(term), 'i') },
      ];
    } else if (term) {
      q.name = new RegExp(escapeRegex(term), 'i');
    }
  }

  return q;
}

export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Paginated product search with supplier hydration. */
export async function searchProducts(params = {}, options = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(60, Math.max(1, Number(params.limit) || 12));
  const skip = (page - 1) * limit;

  const query = buildProductQuery(params, options);

  let sort = SORTS[params.sort] ?? SORTS.newest;
  if (params.sort === 'relevance' || !params.sort) {
    sort = params.q ? { score: { $meta: 'textScore' } } : { featured: -1, createdAt: -1 };
  }

  const usesTextScore = Boolean(sort?.score);
  let cursor = Product.find(query);
  if (usesTextScore) cursor = cursor.select({ score: { $meta: 'textScore' } });

  const [items, total] = await Promise.all([
    cursor
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('supplier', 'businessName slug logoUrl rating verified address.city address.state moq leadTimeDays')
      .lean(),
    Product.countDocuments(query),
  ]);

  return {
    items: decorateProducts(items),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNext: skip + items.length < total,
      hasPrev: page > 1,
    },
  };
}

/**
 * Facet counts for the filter sidebar, computed against the *current* filters
 * minus the facet's own dimension, so a buyer can always widen a choice.
 */
export async function getFacets(params = {}) {
  const base = buildProductQuery({ ...params, category: undefined, fabricType: undefined, color: undefined });

  const [categories, fabricTypes, colors, priceRange] = await Promise.all([
    Product.aggregate([
      { $match: base },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Product.aggregate([
      { $match: base },
      { $group: { _id: '$fabricType', count: { $sum: 1 } } },
      { $match: { _id: { $ne: null } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]),
    Product.aggregate([
      { $match: base },
      { $unwind: '$colors' },
      { $group: { _id: { name: '$colors.name', hex: '$colors.hex' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 24 },
    ]),
    Product.aggregate([
      { $match: base },
      { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } },
    ]),
  ]);

  return {
    categories: categories.map((c) => ({ value: c._id, count: c.count })),
    fabricTypes: fabricTypes.map((f) => ({ value: f._id, count: f.count })),
    colors: colors.map((c) => ({ value: c._id.name, hex: c._id.hex, count: c.count })),
    priceRange: {
      min: Math.floor(priceRange[0]?.min ?? 0),
      max: Math.ceil(priceRange[0]?.max ?? 5000),
    },
  };
}

/**
 * "More like this" — scores candidates on shared attributes rather than doing a
 * plain category lookup, so a 180gsm organic poplin surfaces peers that
 * genuinely substitute for it.
 */
export async function findSimilarProducts(product, limit = 6) {
  const candidates = await Product.find({
    _id: { $ne: product._id },
    status: { $ne: PRODUCT_STATUS.DRAFT },
    $or: [
      { category: product.category },
      { fabricType: product.fabricType },
      { tags: { $in: product.tags || [] } },
    ],
  })
    .limit(60)
    .populate('supplier', 'businessName slug logoUrl rating verified')
    .lean();

  const targetGsm = product.specs?.gsm || 0;
  const scored = candidates.map((c) => {
    let score = 0;
    if (c.category === product.category) score += 4;
    if (c.fabricType && c.fabricType === product.fabricType) score += 3;

    const sharedTags = (c.tags || []).filter((t) => (product.tags || []).includes(t)).length;
    score += Math.min(3, sharedTags);

    const sharedCerts = (c.certifications || []).filter((t) =>
      (product.certifications || []).includes(t)
    ).length;
    score += Math.min(2, sharedCerts);

    // Price proximity: full credit within 25%, tapering to zero at 100% apart.
    const priceDelta = Math.abs(c.price - product.price) / Math.max(product.price, 1);
    score += Math.max(0, 2 - priceDelta * 2);

    if (targetGsm && c.specs?.gsm) {
      const gsmDelta = Math.abs(c.specs.gsm - targetGsm) / targetGsm;
      score += Math.max(0, 2 - gsmDelta * 4);
    }

    if (c.stock > 0) score += 1;

    return { ...decorateProduct(c), _similarity: Number(score.toFixed(2)) };
  });

  return scored.sort((a, b) => b._similarity - a._similarity).slice(0, limit);
}

export default { buildProductQuery, searchProducts, getFacets, findSimilarProducts, escapeRegex };
