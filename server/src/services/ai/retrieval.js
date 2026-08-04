/**
 * Grounded retrieval for the AI assistant.
 *
 * Every product the assistant mentions comes from here — a real Mongo query
 * scored against the parsed constraints. The LLM never selects products, so it
 * cannot invent a fabric, a price, or a stock level that does not exist.
 */

import { Product } from '../../models/Product.js';
import { PRODUCT_STATUS, BUDGET_BANDS } from '../../config/constants.js';
import { decorateProduct } from '../../utils/serialize.js';
import { escapeRegex } from '../catalog.service.js';

const CANDIDATE_POOL = 120;

/**
 * Builds a Mongo filter at a given strictness level. Level 0 honours every
 * constraint; each step up drops the least important one, so a very specific
 * request degrades to "close enough" instead of "no results".
 */
function filterAtLevel(c, level) {
  const q = { status: { $ne: PRODUCT_STATUS.DRAFT } };
  const or = [];

  if (c.categories?.length) q.category = { $in: c.categories };
  if (level < 2 && c.fabricTypes?.length) q.fabricType = { $in: c.fabricTypes };
  if (level < 1 && c.certifications?.length) q.certifications = { $in: c.certifications };

  if (level < 2 && (c.minPrice != null || c.maxPrice != null)) {
    q.price = {};
    // Allow a 15% overshoot before dropping the band entirely — a ₹520 fabric
    // is still a fair answer to "under ₹500" if nothing else fits.
    if (c.minPrice != null) q.price.$gte = c.minPrice * 0.85;
    if (c.maxPrice != null) q.price.$lte = c.maxPrice * (level === 0 ? 1 : 1.15);
  }

  if (level < 2 && (c.minGsm != null || c.maxGsm != null)) {
    q['specs.gsm'] = {};
    if (c.minGsm != null) q['specs.gsm'].$gte = c.minGsm * 0.9;
    if (c.maxGsm != null) q['specs.gsm'].$lte = c.maxGsm * 1.1;
  }

  if (level < 1 && c.maxMoq != null) q.moq = { $lte: c.maxMoq };
  if (level < 1 && c.inStock) {
    q.status = PRODUCT_STATUS.AVAILABLE;
    q.stock = { $gt: 0 };
  }

  if (level < 1 && c.colors?.length) {
    or.push({ 'colors.name': { $in: c.colors.map((x) => new RegExp(escapeRegex(x), 'i')) } });
  }

  if (or.length) q.$and = [{ $or: or }];
  return q;
}

function keywordFilter(keywords = []) {
  if (!keywords.length) return null;
  const rx = keywords.slice(0, 6).map((k) => new RegExp(escapeRegex(k), 'i'));
  return {
    status: { $ne: PRODUCT_STATUS.DRAFT },
    $or: [{ name: { $in: rx } }, { fabricType: { $in: rx } }, { tags: { $in: rx } }, { description: { $in: rx } }],
  };
}

/**
 * Scores a candidate and records *why* it matched. The reasons are shown to the
 * buyer, so a recommendation is auditable rather than a black box.
 */
function scoreProduct(p, c, meta, profile) {
  let score = 0;
  const reasons = [];

  if (c.categories?.length && c.categories.includes(p.category)) {
    score += 5;
    reasons.push(`${p.category} as requested`);
  }
  if (c.fabricTypes?.length && c.fabricTypes.includes(p.fabricType)) {
    score += 5;
    reasons.push(`${p.fabricType} weave`);
  }

  if (c.colors?.length) {
    const hit = (p.colors || []).find((col) =>
      c.colors.some((want) => col.name.toLowerCase().includes(want))
    );
    if (hit) {
      score += 4;
      reasons.push(`available in ${hit.name}`);
    }
  }

  if (c.maxPrice != null) {
    if (p.price <= c.maxPrice) {
      score += 4;
      reasons.push(`₹${p.price}/${p.priceUnit} fits your budget`);
    } else if (p.price <= c.maxPrice * 1.15) {
      score += 1;
      reasons.push(`slightly above budget at ₹${p.price}`);
    }
  }
  if (c.minPrice != null && p.price >= c.minPrice) score += 1;

  const gsm = p.specs?.gsm;
  if (gsm) {
    const withinMax = c.maxGsm == null || gsm <= c.maxGsm;
    const withinMin = c.minGsm == null || gsm >= c.minGsm;
    if ((c.maxGsm != null || c.minGsm != null) && withinMax && withinMin) {
      score += 3;
      reasons.push(`${gsm} GSM suits the weight you need`);
    }
  }

  if (c.certifications?.length) {
    const hits = (p.certifications || []).filter((x) => c.certifications.includes(x));
    if (hits.length) {
      score += 3;
      reasons.push(`${hits.join(' + ')} certified`);
    }
  }

  if (c.tags?.length) {
    const hits = (p.tags || []).filter((t) => c.tags.includes(t));
    score += Math.min(4, hits.length * 1.5);
    if (hits.length) reasons.push(hits.slice(0, 2).join(' and '));
  }

  if (meta?.keywords?.length) {
    const hay = `${p.name} ${p.fabricType || ''} ${(p.tags || []).join(' ')} ${p.description || ''}`.toLowerCase();
    const hits = meta.keywords.filter((k) => hay.includes(k)).length;
    score += Math.min(4, hits * 1.2);
  }

  if (c.quantity != null) {
    if (p.moq <= c.quantity) {
      score += 2;
      if (p.stock >= c.quantity) reasons.push(`${p.stock} ${p.priceUnit}s ready for a ${c.quantity} order`);
    } else {
      score -= 3;
      reasons.push(`MOQ is ${p.moq} — above your ${c.quantity} requirement`);
    }
  }

  /* Availability and trust signals. */
  if (p.status === PRODUCT_STATUS.AVAILABLE && p.stock > 0) score += 2;
  else score -= 4;
  score += Math.min(2, (p.rating || 0) * 0.4);
  score += Math.min(1.5, (p.ordersCount || 0) * 0.05);
  if (p.featured) score += 0.5;

  /* Personalisation from onboarding — a nudge, never an override. */
  if (profile) {
    if (profile.categories?.includes(p.category)) {
      score += 1.5;
      reasons.push('matches your saved category preferences');
    }
    if (profile.fabricTypes?.includes(p.fabricType)) score += 1;
    const band = BUDGET_BANDS.find((b) => b.value === profile.budgetBand);
    if (band && p.price >= band.min && p.price <= band.max) {
      score += 1;
      reasons.push('within your usual price band');
    }
  }

  return { score: Number(score.toFixed(2)), reasons: [...new Set(reasons)].slice(0, 3) };
}

/**
 * Retrieves and ranks products for a parsed query.
 * @returns {{products: Array, relaxed: boolean, strategy: string}}
 */
export async function retrieveProducts(parsed, { limit = 6, profile = null } = {}) {
  const { constraints: c, meta } = parsed;

  const hasStructuredConstraint =
    c.categories?.length ||
    c.fabricTypes?.length ||
    c.colors?.length ||
    c.certifications?.length ||
    c.tags?.length ||
    c.minPrice != null ||
    c.maxPrice != null ||
    c.minGsm != null ||
    c.maxGsm != null;

  let candidates = [];
  let level = 0;
  let strategy = 'structured';

  if (hasStructuredConstraint) {
    for (; level <= 2; level += 1) {
      candidates = await Product.find(filterAtLevel(c, level))
        .limit(CANDIDATE_POOL)
        .populate('supplier', 'businessName slug logoUrl rating verified address.city leadTimeDays')
        .lean();
      if (candidates.length >= Math.max(3, limit)) break;
    }
  }

  /* Nothing structured matched — fall back to keyword search. */
  if (candidates.length === 0) {
    const kw = keywordFilter(meta?.keywords);
    if (kw) {
      strategy = 'keyword';
      candidates = await Product.find(kw)
        .limit(CANDIDATE_POOL)
        .populate('supplier', 'businessName slug logoUrl rating verified address.city leadTimeDays')
        .lean();
    }
  }

  /* Still nothing — show well-rated stock so the buyer is never at a dead end. */
  if (candidates.length === 0) {
    strategy = 'popular';
    const profileFilter = profile?.categories?.length ? { category: { $in: profile.categories } } : {};
    candidates = await Product.find({
      status: PRODUCT_STATUS.AVAILABLE,
      stock: { $gt: 0 },
      ...profileFilter,
    })
      .sort({ rating: -1, ordersCount: -1 })
      .limit(40)
      .populate('supplier', 'businessName slug logoUrl rating verified address.city leadTimeDays')
      .lean();
  }

  const ranked = candidates
    .map((p) => {
      const { score, reasons } = scoreProduct(p, c, meta, profile);
      return { ...decorateProduct(p), _score: score, matchReasons: reasons };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, limit);

  return { products: ranked, relaxed: level > 0 || strategy !== 'structured', strategy };
}

/** Side-by-side comparison table built from real spec values. */
export function buildComparison(products) {
  const rows = [
    { key: 'price', label: 'Price', get: (p) => `₹${p.price}/${p.priceUnit}` },
    { key: 'composition', label: 'Composition', get: (p) => p.specs?.composition || '—' },
    { key: 'gsm', label: 'Weight (GSM)', get: (p) => (p.specs?.gsm ? `${p.specs.gsm} GSM` : '—') },
    { key: 'width', label: 'Width', get: (p) => (p.specs?.width ? `${p.specs.width}"` : '—') },
    { key: 'weave', label: 'Weave', get: (p) => p.specs?.weave || '—' },
    { key: 'finish', label: 'Finish', get: (p) => p.specs?.finish || '—' },
    { key: 'moq', label: 'Minimum order', get: (p) => `${p.moq} ${p.priceUnit}s` },
    { key: 'stock', label: 'Stock on hand', get: (p) => `${p.stock} ${p.priceUnit}s` },
    { key: 'leadTime', label: 'Lead time', get: (p) => `${p.leadTimeDays} days` },
    {
      key: 'certifications',
      label: 'Certifications',
      get: (p) => (p.certifications?.length ? p.certifications.join(', ') : '—'),
    },
    { key: 'colors', label: 'Colours', get: (p) => `${p.colors?.length || 0} options` },
    { key: 'supplier', label: 'Supplier', get: (p) => p.supplier?.businessName || '—' },
  ];

  const cheapest = products.reduce((a, b) => (a.price <= b.price ? a : b));
  const lightest = products
    .filter((p) => p.specs?.gsm)
    .reduce((a, b) => (a.specs.gsm <= b.specs.gsm ? a : b), products[0]);
  const lowestMoq = products.reduce((a, b) => (a.moq <= b.moq ? a : b));
  const fastest = products.reduce((a, b) => (a.leadTimeDays <= b.leadTimeDays ? a : b));
  const mostCertified = products.reduce((a, b) =>
    (a.certifications?.length || 0) >= (b.certifications?.length || 0) ? a : b
  );

  return {
    products: products.map((p) => ({
      id: String(p._id ?? p.id),
      name: p.name,
      slug: p.slug,
      image: p.images?.[0]?.url ?? null,
      price: p.price,
      priceUnit: p.priceUnit,
      inStock: p.status === PRODUCT_STATUS.AVAILABLE && p.stock > 0,
    })),
    rows: rows.map((r) => ({
      key: r.key,
      label: r.label,
      values: products.map((p) => r.get(p)),
    })),
    highlights: {
      cheapest: { id: String(cheapest._id ?? cheapest.id), label: 'Lowest price' },
      lightest: lightest?.specs?.gsm
        ? { id: String(lightest._id ?? lightest.id), label: 'Lightest weight' }
        : null,
      lowestMoq: { id: String(lowestMoq._id ?? lowestMoq.id), label: 'Smallest minimum order' },
      fastest: { id: String(fastest._id ?? fastest.id), label: 'Fastest lead time' },
      mostCertified: mostCertified.certifications?.length
        ? { id: String(mostCertified._id ?? mostCertified.id), label: 'Most certifications' }
        : null,
    },
  };
}

/**
 * Answers a factual question about one product straight from its record.
 * Returns null when the question isn't one we can answer from data, which is
 * the signal to hand off to the LLM instead of guessing.
 */
export function answerProductQuestion(product, question) {
  const q = question.toLowerCase();
  const unit = product.priceUnit || 'meter';

  if (/\b(price|cost|rate|how much)\b/.test(q)) {
    const tiers = (product.bulkTiers || [])
      .map((t) => `₹${t.price}/${unit} from ${t.minQty} ${unit}s`)
      .join(', ');
    return `${product.name} is ₹${product.price} per ${unit}${tiers ? `. Bulk pricing: ${tiers}` : ''}.`;
  }
  if (/\b(stock|available|availability|how many|in stock)\b/.test(q)) {
    return product.stock > 0
      ? `There are ${product.stock} ${unit}s in stock, with a ${product.leadTimeDays}-day lead time.`
      : `${product.name} is currently out of stock. The supplier's usual lead time is ${product.leadTimeDays} days.`;
  }
  if (/\b(moq|minimum|min order|smallest order)\b/.test(q)) {
    return `The minimum order quantity is ${product.moq} ${unit}s.`;
  }
  if (/\b(gsm|weight|heavy|light|thick)\b/.test(q)) {
    return product.specs?.gsm
      ? `It weighs ${product.specs.gsm} GSM — ${
          product.specs.gsm < 150 ? 'a light fabric' : product.specs.gsm < 250 ? 'a mid-weight fabric' : 'a heavy fabric'
        }.`
      : 'The supplier has not listed a GSM for this fabric.';
  }
  if (/\b(width|wide)\b/.test(q)) {
    return product.specs?.width
      ? `The roll width is ${product.specs.width} inches.`
      : 'Width is not listed for this fabric.';
  }
  if (/\b(composition|made of|material|content|blend)\b/.test(q)) {
    return product.specs?.composition
      ? `Composition is ${product.specs.composition}.`
      : 'Composition is not listed for this fabric.';
  }
  if (/\b(colour|color|shade)\b/.test(q)) {
    return product.colors?.length
      ? `Available in ${product.colors.length} colours: ${product.colors.map((c) => c.name).join(', ')}.`
      : 'No colour options are listed for this fabric.';
  }
  if (/\b(wash|care|clean|iron|maintain)\b/.test(q)) {
    return product.specs?.careInstructions
      ? `Care: ${product.specs.careInstructions}`
      : 'Care instructions are not listed — ask the supplier directly.';
  }
  if (/\b(shrink|shrinkage)\b/.test(q)) {
    return product.specs?.shrinkage
      ? `Expected shrinkage is ${product.specs.shrinkage}.`
      : 'Shrinkage data is not listed for this fabric.';
  }
  if (/\b(certif|gots|oeko|organic|sustainab)\b/.test(q)) {
    return product.certifications?.length
      ? `This fabric carries ${product.certifications.join(', ')}.`
      : 'No certifications are listed for this fabric.';
  }
  if (/\b(lead time|delivery|dispatch|how long|when)\b/.test(q)) {
    return `The supplier quotes a ${product.leadTimeDays}-day lead time after order confirmation.`;
  }
  if (/\b(stretch|elastic)\b/.test(q)) {
    return product.specs?.stretch
      ? `Stretch: ${product.specs.stretch}.`
      : 'No stretch information is listed for this fabric.';
  }
  if (/\b(supplier|who sells|vendor|manufacturer)\b/.test(q)) {
    return product.supplier?.businessName
      ? `This fabric is supplied by ${product.supplier.businessName}.`
      : null;
  }
  return null;
}

export default { retrieveProducts, buildComparison, answerProductQuestion };
