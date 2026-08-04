import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Supplier } from '../models/Supplier.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { decorateProduct, decorateProducts } from '../utils/serialize.js';
import {
  searchProducts,
  getFacets,
  findSimilarProducts,
  escapeRegex,
} from '../services/catalog.service.js';
import { PRODUCT_STATUS } from '../config/constants.js';

/** Products are addressable by either ObjectId or slug so URLs stay readable. */
const byIdOrSlug = (key) =>
  mongoose.isValidObjectId(key) ? { _id: key } : { slug: String(key).toLowerCase() };

export const listProducts = asyncHandler(async (req, res) => {
  const params = req.validatedQuery ?? req.query;
  const [result, facets] = await Promise.all([
    searchProducts(params),
    params.withFacets === 'false' ? Promise.resolve(null) : getFacets(params),
  ]);

  res.json({
    success: true,
    data: result.items,
    pagination: result.pagination,
    ...(facets ? { facets } : {}),
  });
});

export const getFeatured = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Number(req.query.limit) || 8);
  const items = await Product.find({ featured: true, status: PRODUCT_STATUS.AVAILABLE })
    .sort({ rating: -1, ordersCount: -1 })
    .limit(limit)
    .populate('supplier', 'businessName slug logoUrl rating verified')
    .lean();
  res.json({ success: true, data: decorateProducts(items) });
});

export const getTrending = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Number(req.query.limit) || 8);
  const items = await Product.find({ status: PRODUCT_STATUS.AVAILABLE })
    .sort({ ordersCount: -1, viewsCount: -1, rating: -1 })
    .limit(limit)
    .populate('supplier', 'businessName slug logoUrl rating verified')
    .lean();
  res.json({ success: true, data: decorateProducts(items) });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne(byIdOrSlug(req.params.key)).populate(
    'supplier',
    'businessName slug logoUrl coverUrl rating reviewsCount verified address contact operatingHours moq leadTimeDays certifications description'
  );

  if (!product || product.status === PRODUCT_STATUS.DRAFT) {
    throw ApiError.notFound('That fabric is no longer listed');
  }

  // Fire-and-forget: a view counter must never slow down or fail the response.
  Product.updateOne({ _id: product._id }, { $inc: { viewsCount: 1 } }).catch(() => {});

  res.json({ success: true, data: decorateProduct(product) });
});

export const getSimilar = asyncHandler(async (req, res) => {
  const product = await Product.findOne(byIdOrSlug(req.params.key)).lean();
  if (!product) throw ApiError.notFound('That fabric is no longer listed');

  const limit = Math.min(12, Number(req.query.limit) || 6);
  res.json({ success: true, data: await findSimilarProducts(product, limit) });
});

/** Lightweight typeahead — names, fabric types and categories, no pagination. */
export const suggest = asyncHandler(async (req, res) => {
  const term = String(req.query.q || '').trim();
  if (term.length < 2) return res.json({ success: true, data: [] });

  const rx = new RegExp(escapeRegex(term), 'i');
  const products = await Product.find({
    status: { $ne: PRODUCT_STATUS.DRAFT },
    $or: [{ name: rx }, { fabricType: rx }, { tags: rx }],
  })
    .select('name slug category fabricType price priceUnit images')
    .limit(7)
    .lean();

  res.json({
    success: true,
    data: products.map((p) => ({
      id: String(p._id),
      label: p.name,
      slug: p.slug,
      category: p.category,
      fabricType: p.fabricType,
      price: p.price,
      priceUnit: p.priceUnit,
      image: p.images?.[0]?.url ?? null,
    })),
  });
});

export const listSuppliers = asyncHandler(async (req, res) => {
  const limit = Math.min(60, Number(req.query.limit) || 24);
  const filter = { onboardingCompleted: true };
  if (req.query.category) filter.categories = req.query.category;

  const suppliers = await Supplier.find(filter)
    .sort({ verified: -1, rating: -1 })
    .limit(limit)
    .lean();

  const counts = await Product.aggregate([
    { $match: { supplier: { $in: suppliers.map((s) => s._id) }, status: { $ne: PRODUCT_STATUS.DRAFT } } },
    { $group: { _id: '$supplier', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  res.json({
    success: true,
    data: suppliers.map((s) => ({ ...s, id: String(s._id), productCount: countMap.get(String(s._id)) || 0 })),
  });
});

export const getSupplierStorefront = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findOne(
    mongoose.isValidObjectId(req.params.key)
      ? { _id: req.params.key }
      : { slug: String(req.params.key).toLowerCase() }
  ).lean();

  if (!supplier) throw ApiError.notFound('Supplier not found');

  const products = await Product.find({
    supplier: supplier._id,
    status: { $ne: PRODUCT_STATUS.DRAFT },
  })
    .sort({ featured: -1, createdAt: -1 })
    .limit(48)
    .lean();

  res.json({
    success: true,
    data: { supplier: { ...supplier, id: String(supplier._id) }, products: decorateProducts(products) },
  });
});
