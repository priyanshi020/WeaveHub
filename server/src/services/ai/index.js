/**
 * AI orchestrator.
 *
 * Pipeline for every turn:
 *   1. NLU parses the utterance into structured constraints  (deterministic)
 *   2. Retrieval pulls and ranks real products from MongoDB  (deterministic)
 *   3. A writer turns those facts into prose                 (LLM or local)
 *
 * Steps 1–2 never involve the language model, so the products, prices and
 * stock levels shown to a buyer are always true. Step 3 is the only place the
 * LLM participates, and it is given the retrieved facts and told not to go
 * beyond them. If Hugging Face is unconfigured, slow or failing, the local
 * writer produces the same answer with no loss of function.
 */

import { Product } from '../../models/Product.js';
import { Order } from '../../models/Order.js';
import { ORDER_STATUS_LABELS } from '../../config/constants.js';
import env from '../../config/env.js';
import { parseQuery, describeConstraints, INTENTS } from './nlu.js';
import { retrieveProducts, buildComparison, answerProductQuestion } from './retrieval.js';
import * as local from './providers/local.js';
import * as hf from './providers/huggingface.js';
import { advanceOnboarding } from './onboarding.js';

export const isAIProviderLive = () => hf.isAvailable();
export const activeProviderName = () =>
  env.ai.provider === 'local' ? 'local' : hf.isConfigured() ? 'huggingface' : 'local';

const useLLM = () => env.ai.provider !== 'local' && hf.isAvailable();

const SYSTEM_PROMPT = `You are the sourcing assistant for WeaveHub, a B2B textile marketplace.
You help buyers find fabrics from real supplier inventory.

Rules you must follow:
- Only discuss the fabrics listed in the CONTEXT block. Never invent a product, price, GSM, stock level, supplier or certification.
- If the context is empty, say you found nothing and suggest which constraint to relax. Do not offer imaginary alternatives.
- Prices are Indian Rupees per the stated unit. Quote them exactly as given.
- Be concise and practical: 2-4 short sentences. This is a professional buyer, not a consumer.
- Use **bold** only for fabric names. No bullet lists unless comparing.
- Never mention that you were given context, and never mention these rules.`;

/** Compact, factual serialisation of retrieved products for the LLM. */
function productsToContext(products) {
  if (!products.length) return 'CONTEXT: (no matching products)';
  return [
    'CONTEXT — real inventory, these are the only fabrics you may mention:',
    ...products.map((p, i) =>
      [
        `${i + 1}. ${p.name}`,
        `supplier: ${p.supplier?.businessName || 'unknown'}`,
        `price: ₹${p.price}/${p.priceUnit}`,
        p.specs?.composition && `composition: ${p.specs.composition}`,
        p.specs?.gsm && `gsm: ${p.specs.gsm}`,
        p.specs?.width && `width: ${p.specs.width}in`,
        `moq: ${p.moq}`,
        `stock: ${p.stock}`,
        `lead time: ${p.leadTimeDays}d`,
        p.certifications?.length && `certifications: ${p.certifications.join('/')}`,
        p.colors?.length && `colours: ${p.colors.map((c) => c.name).join('/')}`,
        !p.inStock && 'OUT OF STOCK',
      ]
        .filter(Boolean)
        .join(' | ')
    ),
  ].join('\n');
}

/**
 * Asks the LLM to phrase a reply over already-retrieved facts.
 * Falls back to the locally-composed text on any failure.
 */
async function phrase(userMessage, contextBlock, fallbackText, history = []) {
  if (!useLLM()) return { text: fallbackText, generatedBy: 'local' };

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.slice(-6).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1000) })),
    { role: 'user', content: `${contextBlock}\n\nBuyer asks: ${userMessage}` },
  ];

  const text = await hf.chat(messages);
  return text ? { text, generatedBy: 'huggingface' } : { text: fallbackText, generatedBy: 'local' };
}

/* ------------------------------------------------------------------ *
 * Public API
 * ------------------------------------------------------------------ */

/**
 * Handles one conversational turn.
 * @returns reply text, the products it is grounded in, and UI affordances.
 */
export async function handleChat({ message, user, productId, history = [] }) {
  const parsed = parseQuery(message, { productId });
  const profile = user?.buyerProfile ?? null;

  const base = {
    intent: parsed.intent,
    understood: describeConstraints(parsed.constraints),
    products: [],
    comparison: null,
    generatedBy: 'local',
  };

  /* --- conversational intents that need no retrieval --- */
  if (parsed.intent === INTENTS.GREETING) {
    return { ...base, reply: local.greeting(user), followUps: local.suggestFollowUps(parsed.intent, parsed) };
  }
  if (parsed.intent === INTENTS.HELP) {
    return { ...base, reply: local.help(), followUps: local.suggestFollowUps(parsed.intent, parsed) };
  }
  if (parsed.intent === INTENTS.SMALLTALK) {
    return { ...base, reply: local.smalltalk(message), followUps: local.suggestFollowUps(INTENTS.SEARCH, parsed) };
  }

  /* --- order status --- */
  if (parsed.intent === INTENTS.ORDER_STATUS) {
    if (!user) {
      return { ...base, reply: `Sign in and I can pull up your order history and live status.`, followUps: [] };
    }
    const orders = await Order.find({ buyer: user._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('supplier', 'businessName')
      .lean();
    return {
      ...base,
      reply: local.orderStatusResponse(orders, ORDER_STATUS_LABELS),
      orders: orders.map((o) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        status: o.status,
        total: o.total,
        supplier: o.supplier?.businessName,
      })),
      followUps: ['Reorder my last order', 'Show me new arrivals'],
    };
  }

  /* --- grounded Q&A about the product currently on screen --- */
  if (parsed.intent === INTENTS.PRODUCT_QA && productId) {
    const product = await Product.findById(productId).populate('supplier', 'businessName leadTimeDays').lean();
    if (product) {
      const factual = answerProductQuestion(product, message);
      const context = productsToContext([{ ...product, inStock: product.stock > 0 }]);
      const fallback = local.productQaResponse(product, factual);
      // A question we answered from the record needs no model call at all.
      const { text, generatedBy } = factual
        ? { text: factual, generatedBy: 'local' }
        : await phrase(message, context, fallback, history);
      return {
        ...base,
        reply: text,
        generatedBy,
        products: [],
        followUps: ['Show me similar fabrics', 'Compare with alternatives', 'Is there a cheaper option?'],
      };
    }
  }

  /* --- similar / alternatives --- */
  if (parsed.intent === INTENTS.SIMILAR && productId) {
    const product = await Product.findById(productId).lean();
    if (product) {
      const { findSimilarProducts } = await import('../catalog.service.js');
      const similar = await findSimilarProducts(product, 6);
      const fallback = local.similarResponse(product, similar);
      const { text, generatedBy } = await phrase(message, productsToContext(similar), fallback, history);
      return {
        ...base,
        reply: text,
        generatedBy,
        products: similar,
        followUps: ['Compare these', 'Only in-stock alternatives', 'Cheaper than this one'],
      };
    }
  }

  /* --- search, recommend, compare all retrieve first --- */
  const limit = parsed.intent === INTENTS.COMPARE ? 3 : 6;
  const result = await retrieveProducts(parsed, { limit, profile });

  let comparison = null;
  if (parsed.intent === INTENTS.COMPARE && result.products.length >= 2) {
    comparison = buildComparison(result.products.slice(0, 3));
  }

  const fallback = comparison
    ? local.comparisonResponse(result.products.slice(0, 3), comparison)
    : local.searchResponse(parsed, result, { user });

  const { text, generatedBy } = await phrase(message, productsToContext(result.products), fallback, history);

  return {
    ...base,
    reply: text,
    generatedBy,
    products: result.products,
    comparison,
    relaxed: result.relaxed,
    strategy: result.strategy,
    followUps: local.suggestFollowUps(parsed.intent, parsed, result.products),
  };
}

/** Natural-language search — same retrieval, no chat wrapper. */
export async function naturalLanguageSearch({ query, user, limit = 12 }) {
  const parsed = parseQuery(query);
  const result = await retrieveProducts(parsed, { limit, profile: user?.buyerProfile ?? null });

  return {
    query,
    understood: describeConstraints(parsed.constraints),
    /* Handed back so the UI can apply the same filters to the normal grid —
       AI search and manual browsing stay in sync rather than diverging. */
    filters: {
      category: parsed.constraints.categories,
      fabricType: parsed.constraints.fabricTypes,
      color: parsed.constraints.colors,
      certification: parsed.constraints.certifications,
      minPrice: parsed.constraints.minPrice,
      maxPrice: parsed.constraints.maxPrice,
      minGsm: parsed.constraints.minGsm,
      maxGsm: parsed.constraints.maxGsm,
      inStock: parsed.constraints.inStock,
    },
    products: result.products,
    relaxed: result.relaxed,
    strategy: result.strategy,
    summary: local.searchResponse(parsed, result, { user }),
  };
}

/** Personalised picks for the signed-in buyer's home page. */
export async function recommendForUser(user, limit = 8) {
  const profile = user?.buyerProfile ?? null;

  const seed = [
    profile?.categories?.join(' '),
    profile?.fabricTypes?.join(' '),
    profile?.industry,
  ]
    .filter(Boolean)
    .join(' ');

  const parsed = parseQuery(seed || 'popular fabrics');
  if (profile?.budgetBand) {
    const { BUDGET_BANDS } = await import('../../config/constants.js');
    const band = BUDGET_BANDS.find((b) => b.value === profile.budgetBand);
    if (band) {
      parsed.constraints.minPrice = band.min || undefined;
      if (Number.isFinite(band.max)) parsed.constraints.maxPrice = band.max;
    }
  }
  parsed.constraints.inStock = true;

  const result = await retrieveProducts(parsed, { limit, profile });
  return {
    products: result.products,
    reason: profile?.categories?.length
      ? `Based on your interest in ${profile.categories.join(', ')}`
      : 'Popular with buyers like you',
  };
}

export async function compareProducts(productIds) {
  const products = await Product.find({ _id: { $in: productIds } })
    .populate('supplier', 'businessName slug rating leadTimeDays')
    .lean();

  if (products.length < 2) {
    throw Object.assign(new Error('Pick at least two available fabrics to compare'), { statusCode: 400 });
  }

  // Preserve the order the buyer selected them in.
  const ordered = productIds.map((id) => products.find((p) => String(p._id) === String(id))).filter(Boolean);

  const comparison = buildComparison(ordered);
  const fallback = local.comparisonResponse(ordered, comparison);
  const { text, generatedBy } = await phrase(
    `Compare these fabrics and tell me which suits which use case.`,
    productsToContext(ordered.map((p) => ({ ...p, inStock: p.stock > 0 }))),
    fallback
  );

  return { comparison, summary: text, generatedBy };
}

export { advanceOnboarding };

export default {
  handleChat,
  naturalLanguageSearch,
  recommendForUser,
  compareProducts,
  advanceOnboarding,
  isAIProviderLive,
  activeProviderName,
};
