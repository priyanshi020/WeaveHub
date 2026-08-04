import { Product } from '../models/Product.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getFacets } from '../services/catalog.service.js';
import { isAIProviderLive, activeProviderName } from '../services/ai/index.js';
import {
  CATEGORIES,
  FABRIC_TYPES,
  WEAVES,
  FINISHES,
  CERTIFICATIONS,
  PRICE_UNITS,
  BUSINESS_TYPES,
  INDUSTRIES,
  ORDER_QUANTITY_BANDS,
  BUDGET_BANDS,
  ORDER_STATUS_LABELS,
  ORDER_FLOW,
  CURRENCY,
} from '../config/constants.js';

/**
 * One call gives the client every dropdown, filter and label it needs, so the
 * taxonomy is never duplicated in the frontend.
 */
export const getMeta = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: {
      categories: CATEGORIES,
      fabricTypes: FABRIC_TYPES,
      weaves: WEAVES,
      finishes: FINISHES,
      certifications: CERTIFICATIONS,
      priceUnits: PRICE_UNITS,
      businessTypes: BUSINESS_TYPES,
      industries: INDUSTRIES,
      orderQuantityBands: ORDER_QUANTITY_BANDS.map(({ value, label }) => ({ value, label })),
      budgetBands: BUDGET_BANDS.map(({ value, label }) => ({ value, label })),
      orderStatuses: ORDER_FLOW.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] })),
      orderStatusLabels: ORDER_STATUS_LABELS,
      currency: CURRENCY,
      ai: { enabled: true, provider: activeProviderName(), llm: isAIProviderLive() },
    },
  });
});

/** Category tiles with live product counts for the landing page. */
export const getCategories = asyncHandler(async (_req, res) => {
  const counts = await Product.aggregate([
    { $match: { status: { $ne: 'draft' } } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [c._id, c.count]));

  res.json({
    success: true,
    data: CATEGORIES.map((c) => ({ ...c, productCount: map.get(c.slug) || 0 })),
  });
});

export const getMarketplaceFacets = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getFacets(req.query) });
});
