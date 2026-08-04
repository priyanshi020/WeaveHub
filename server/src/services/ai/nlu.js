/**
 * Textile-domain natural language understanding.
 *
 * Turns a buyer's sentence into structured search constraints. This runs
 * *before* any LLM call and is the only thing allowed to decide what gets
 * retrieved — which is what keeps the assistant grounded in real inventory
 * rather than plausible-sounding invention.
 */

import { CATEGORY_SLUGS, FABRIC_TYPES, CERTIFICATIONS } from '../../config/constants.js';

export const INTENTS = Object.freeze({
  GREETING: 'greeting',
  SEARCH: 'search',
  RECOMMEND: 'recommend',
  COMPARE: 'compare',
  SIMILAR: 'similar',
  PRODUCT_QA: 'product_qa',
  ORDER_STATUS: 'order_status',
  HELP: 'help',
  SMALLTALK: 'smalltalk',
});

/* Category synonyms — buyers rarely type our slugs. */
const CATEGORY_HINTS = {
  cotton: ['cotton', 'poplin', 'muslin', 'chambray', 'cambric', 'voile'],
  silk: ['silk', 'satin', 'charmeuse', 'chiffon', 'organza', 'dupioni', 'mulberry'],
  linen: ['linen', 'flax', 'ramie'],
  denim: ['denim', 'jean', 'jeans', 'chambray', 'selvedge', 'selvage'],
  wool: ['wool', 'merino', 'tweed', 'flannel', 'cashmere', 'suiting', 'worsted'],
  synthetic: ['polyester', 'poly', 'nylon', 'viscose', 'rayon', 'acrylic', 'spandex', 'lycra', 'elastane'],
  knits: ['knit', 'knits', 'jersey', 'interlock', 'rib', 'fleece', 'terry', 'loopknit'],
  technical: ['technical', 'industrial', 'flame', 'fire retardant', 'waterproof', 'ripstop', 'ballistic', 'workwear fabric'],
  home: ['upholstery', 'curtain', 'curtains', 'drapery', 'bedding', 'furnishing', 'cushion', 'sofa'],
  sustainable: ['organic', 'sustainable', 'recycled', 'eco', 'eco-friendly', 'gots', 'bci', 'green'],
};

/**
 * Use-case → constraints. This is the domain knowledge that makes
 * "fabric for summer dresses" resolve to something sensible.
 */
const USE_CASES = [
  {
    match: ['summer dress', 'summer wear', 'sundress', 'resort', 'beachwear', 'summer collection'],
    label: 'lightweight summer apparel',
    categories: ['linen', 'cotton', 'silk'],
    maxGsm: 160,
    attributes: ['breathable', 'lightweight'],
  },
  {
    match: ['winter', 'coat', 'jacket', 'overcoat', 'outerwear'],
    label: 'winter outerwear',
    categories: ['wool', 'denim'],
    minGsm: 280,
    attributes: ['warm', 'heavy'],
  },
  {
    match: ['shirt', 'shirting', 'formal shirt', 'office wear', 'blouse'],
    label: 'shirting',
    categories: ['cotton', 'linen'],
    fabricTypes: ['Poplin', 'Twill', 'Chambray', 'Oxford'],
    minGsm: 100,
    maxGsm: 180,
  },
  {
    match: ['suit', 'suiting', 'blazer', 'trouser', 'formal wear', 'tailored'],
    label: 'tailored suiting',
    categories: ['wool', 'synthetic'],
    fabricTypes: ['Suiting', 'Twill'],
    minGsm: 200,
  },
  {
    match: ['activewear', 'sportswear', 'gym', 'yoga', 'athleisure', 'performance'],
    label: 'performance activewear',
    categories: ['synthetic', 'knits'],
    attributes: ['stretch', 'moisture wicking', 'breathable'],
  },
  {
    match: ['t-shirt', 'tshirt', 'tee', 'casual wear', 'hoodie', 'sweatshirt', 'loungewear'],
    label: 'casual knitwear',
    categories: ['knits', 'cotton'],
    fabricTypes: ['Jersey', 'Interlock', 'Fleece', 'Rib Knit'],
  },
  {
    match: ['uniform', 'workwear', 'corporate wear', 'scrubs', 'school'],
    label: 'uniforms and workwear',
    categories: ['synthetic', 'cotton', 'technical'],
    fabricTypes: ['Twill', 'Poplin'],
    attributes: ['durable', 'easy care'],
  },
  {
    match: ['curtain', 'upholstery', 'sofa', 'cushion', 'home decor', 'furnishing', 'bedding', 'bedsheet'],
    label: 'home furnishing',
    categories: ['home', 'cotton'],
    minGsm: 200,
  },
  {
    match: ['kidswear', 'baby', 'infant', 'children', 'kids'],
    label: 'kidswear',
    categories: ['cotton', 'sustainable', 'knits'],
    attributes: ['soft', 'skin friendly'],
    certifications: ['OEKO-TEX Standard 100', 'GOTS'],
  },
  {
    match: ['bridal', 'wedding', 'party wear', 'evening gown', 'occasion', 'lehenga', 'saree saree'],
    label: 'occasion and bridal wear',
    categories: ['silk'],
    fabricTypes: ['Satin', 'Organza', 'Chiffon', 'Jacquard', 'Velvet'],
  },
];

/** Qualitative words buyers use, mapped to things we can actually filter on. */
const ATTRIBUTE_HINTS = {
  breathable: { tags: ['breathable'], maxGsm: 200 },
  lightweight: { tags: ['lightweight'], maxGsm: 150 },
  light: { tags: ['lightweight'], maxGsm: 150 },
  heavy: { tags: ['heavyweight'], minGsm: 280 },
  heavyweight: { tags: ['heavyweight'], minGsm: 280 },
  soft: { tags: ['soft'] },
  durable: { tags: ['durable'] },
  strong: { tags: ['durable'] },
  stretch: { tags: ['stretch'] },
  stretchy: { tags: ['stretch'] },
  premium: { tags: ['premium'] },
  luxury: { tags: ['premium', 'luxury'] },
  cheap: { tags: ['economy'], budgetHint: 'economy' },
  affordable: { tags: ['economy'], budgetHint: 'economy' },
  budget: { tags: ['economy'], budgetHint: 'economy' },
  organic: { tags: ['organic'], categories: ['sustainable'] },
  sustainable: { tags: ['organic', 'recycled'], categories: ['sustainable'] },
  recycled: { tags: ['recycled'], categories: ['sustainable'] },
  waterproof: { tags: ['waterproof'], categories: ['technical'] },
  printed: { tags: ['printed'] },
  plain: { tags: ['solid'] },
  solid: { tags: ['solid'] },
};

const COLOR_WORDS = [
  'white', 'off white', 'ivory', 'cream', 'beige', 'black', 'charcoal', 'grey', 'gray',
  'navy', 'blue', 'sky blue', 'indigo', 'teal', 'turquoise', 'green', 'olive', 'sage',
  'mint', 'red', 'maroon', 'burgundy', 'wine', 'pink', 'blush', 'rose', 'peach',
  'orange', 'rust', 'terracotta', 'yellow', 'mustard', 'gold', 'brown', 'tan', 'camel',
  'purple', 'lavender', 'lilac', 'silver', 'natural', 'ecru',
];

const NUM = '(\\d[\\d,]*(?:\\.\\d+)?)';
const toNum = (s) => Number(String(s).replace(/,/g, ''));

const includesAny = (text, list) => list.some((w) => text.includes(w));

/**
 * @returns {{intent: string, constraints: object, meta: object}}
 */
export function parseQuery(rawText, context = {}) {
  const text = String(rawText || '').toLowerCase().trim();
  const constraints = {
    categories: new Set(),
    fabricTypes: new Set(),
    colors: new Set(),
    certifications: new Set(),
    tags: new Set(),
  };
  const meta = { useCases: [], attributes: [], keywords: [] };

  /* ---- intent ---- */
  let intent = INTENTS.SEARCH;

  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening)|namaste)\b/.test(text) || text.length < 3) {
    intent = INTENTS.GREETING;
  } else if (/\b(compare|versus|vs\.?|difference between|which is better)\b/.test(text)) {
    intent = INTENTS.COMPARE;
  } else if (/\b(similar|like this|alternatives?|substitutes?|instead of|closest match)\b/.test(text)) {
    intent = INTENTS.SIMILAR;
  } else if (/\b(my order|order status|where is my|track|delivery status|shipped)\b/.test(text)) {
    intent = INTENTS.ORDER_STATUS;
  } else if (/\b(recommend|suggest|what should|best (fabric|option|choice)|help me (choose|pick|find))\b/.test(text)) {
    intent = INTENTS.RECOMMEND;
  } else if (
    context.productId &&
    /\b(is it|does it|can i|what is|how (much|many|do)|shrink|wash|care|gsm|width|moq|stock|price|lead time|certif)\b/.test(text)
  ) {
    intent = INTENTS.PRODUCT_QA;
  } else if (/\b(how do i|how does this work|what can you do|help)\b/.test(text)) {
    intent = INTENTS.HELP;
  } else if (/\b(thanks|thank you|great|awesome|cool|bye|ok)\b/.test(text) && text.length < 25) {
    intent = INTENTS.SMALLTALK;
  }

  /* ---- categories ---- */
  for (const [slug, words] of Object.entries(CATEGORY_HINTS)) {
    if (includesAny(text, words)) constraints.categories.add(slug);
  }
  for (const slug of CATEGORY_SLUGS) if (text.includes(slug)) constraints.categories.add(slug);

  /* ---- fabric types ---- */
  for (const ft of FABRIC_TYPES) {
    if (text.includes(ft.toLowerCase())) constraints.fabricTypes.add(ft);
  }

  /* ---- use cases ---- */
  for (const uc of USE_CASES) {
    if (includesAny(text, uc.match)) {
      meta.useCases.push(uc.label);
      uc.categories?.forEach((c) => constraints.categories.add(c));
      uc.fabricTypes?.forEach((f) => constraints.fabricTypes.add(f));
      uc.certifications?.forEach((c) => constraints.certifications.add(c));
      uc.attributes?.forEach((a) => meta.attributes.push(a));
      if (uc.minGsm && !constraints.minGsm) constraints.minGsm = uc.minGsm;
      if (uc.maxGsm && !constraints.maxGsm) constraints.maxGsm = uc.maxGsm;
    }
  }

  /* ---- qualitative attributes ---- */
  for (const [word, hint] of Object.entries(ATTRIBUTE_HINTS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) {
      meta.attributes.push(word);
      hint.tags?.forEach((t) => constraints.tags.add(t));
      hint.categories?.forEach((c) => constraints.categories.add(c));
      if (hint.minGsm && !constraints.minGsm) constraints.minGsm = hint.minGsm;
      if (hint.maxGsm && !constraints.maxGsm) constraints.maxGsm = hint.maxGsm;
      if (hint.budgetHint) constraints.budgetHint = hint.budgetHint;
    }
  }

  /* ---- colours ---- */
  for (const c of COLOR_WORDS) {
    if (new RegExp(`\\b${c}\\b`).test(text)) constraints.colors.add(c);
  }

  /* ---- certifications ---- */
  for (const cert of CERTIFICATIONS) {
    const short = cert.split(' ')[0].toLowerCase();
    if (text.includes(cert.toLowerCase()) || new RegExp(`\\b${short}\\b`).test(text)) {
      constraints.certifications.add(cert);
    }
  }

  /* ---- price ---- */
  const between = text.match(new RegExp(`between\\s*(?:rs\\.?|₹|inr)?\\s*${NUM}\\s*(?:and|to|-)\\s*(?:rs\\.?|₹|inr)?\\s*${NUM}`));
  if (between) {
    constraints.minPrice = toNum(between[1]);
    constraints.maxPrice = toNum(between[2]);
  } else {
    const under = text.match(new RegExp(`(?:under|below|less than|cheaper than|max|upto|up to|within)\\s*(?:rs\\.?|₹|inr)?\\s*${NUM}`));
    if (under) constraints.maxPrice = toNum(under[1]);
    const over = text.match(new RegExp(`(?:over|above|more than|at least|minimum)\\s*(?:rs\\.?|₹|inr)?\\s*${NUM}\\s*(?:rs|₹|inr|per|\\/)`));
    if (over) constraints.minPrice = toNum(over[1]);
  }

  /* ---- gsm ---- */
  const gsmRange = text.match(new RegExp(`${NUM}\\s*(?:-|to)\\s*${NUM}\\s*gsm`));
  if (gsmRange) {
    constraints.minGsm = toNum(gsmRange[1]);
    constraints.maxGsm = toNum(gsmRange[2]);
  } else {
    const gsmUnder = text.match(new RegExp(`(?:under|below|less than|max)\\s*${NUM}\\s*gsm`));
    const gsmOver = text.match(new RegExp(`(?:over|above|more than|at least)\\s*${NUM}\\s*gsm`));
    const gsmExact = text.match(new RegExp(`${NUM}\\s*gsm`));
    if (gsmUnder) constraints.maxGsm = toNum(gsmUnder[1]);
    else if (gsmOver) constraints.minGsm = toNum(gsmOver[1]);
    else if (gsmExact) {
      // Treat a bare "220 gsm" as a ±15% window rather than an exact match.
      const g = toNum(gsmExact[1]);
      constraints.minGsm = Math.round(g * 0.85);
      constraints.maxGsm = Math.round(g * 1.15);
    }
  }

  /* ---- quantity → the buyer needs an MOQ they can actually meet ---- */
  const qty = text.match(new RegExp(`${NUM}\\s*(?:m\\b|mtr|meters?|metres?|yards?|kgs?|pieces?)`));
  if (qty) {
    constraints.quantity = toNum(qty[1]);
    constraints.maxMoq = constraints.quantity;
  }

  /* ---- in-stock intent ---- */
  if (/\b(in stock|available now|ready stock|immediately|urgent|quick)\b/.test(text)) {
    constraints.inStock = true;
  }

  /* Residual keywords feed the text search alongside the structured filters. */
  const STOP = new Set([
    'i', 'need', 'want', 'looking', 'for', 'a', 'an', 'the', 'me', 'show', 'find', 'get',
    'some', 'please', 'can', 'you', 'with', 'and', 'or', 'of', 'in', 'to', 'is', 'are',
    'my', 'we', 'our', 'fabric', 'fabrics', 'material', 'materials', 'do', 'have', 'any',
    'good', 'best', 'quality', 'per', 'meter', 'metre', 'suggest', 'recommend', 'that',
  ]);
  meta.keywords = text
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));

  return {
    intent,
    constraints: {
      ...constraints,
      categories: [...constraints.categories],
      fabricTypes: [...constraints.fabricTypes],
      colors: [...constraints.colors],
      certifications: [...constraints.certifications],
      tags: [...constraints.tags],
    },
    meta,
  };
}

/** Human-readable summary of what the assistant understood, shown as filter chips. */
export function describeConstraints(c = {}) {
  const parts = [];
  if (c.categories?.length) parts.push(c.categories.join(', '));
  if (c.fabricTypes?.length) parts.push(c.fabricTypes.join(', '));
  if (c.colors?.length) parts.push(`${c.colors.join('/')} shades`);
  if (c.maxPrice && c.minPrice) parts.push(`₹${c.minPrice}–₹${c.maxPrice}/m`);
  else if (c.maxPrice) parts.push(`under ₹${c.maxPrice}/m`);
  else if (c.minPrice) parts.push(`over ₹${c.minPrice}/m`);
  if (c.minGsm && c.maxGsm) parts.push(`${c.minGsm}–${c.maxGsm} GSM`);
  else if (c.maxGsm) parts.push(`up to ${c.maxGsm} GSM`);
  else if (c.minGsm) parts.push(`${c.minGsm}+ GSM`);
  if (c.certifications?.length) parts.push(c.certifications.join(', '));
  if (c.quantity) parts.push(`${c.quantity}m order`);
  if (c.inStock) parts.push('in stock');
  return parts;
}

export default { parseQuery, describeConstraints, INTENTS };
