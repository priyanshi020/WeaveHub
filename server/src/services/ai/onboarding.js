/**
 * Conversational onboarding.
 *
 * Replaces a long registration form with a guided chat the buyer or supplier
 * can type *or speak* through. Each step understands free text ("we make kids
 * t-shirts, mostly cotton, about 2000 metres a month") and extracts several
 * fields at once, so most people finish in three or four turns instead of
 * twelve form inputs. Quick-reply chips remain for anyone who'd rather tap.
 */

import {
  BUSINESS_TYPES,
  INDUSTRIES,
  CATEGORIES,
  FABRIC_TYPES,
  ORDER_QUANTITY_BANDS,
  BUDGET_BANDS,
} from '../../config/constants.js';
import { parseQuery } from './nlu.js';

const norm = (s) => String(s || '').toLowerCase().trim();

/** Fuzzy-matches free text against a list of allowed option labels. */
function matchOption(text, options) {
  const t = norm(text);
  if (!t) return null;
  const exact = options.find((o) => norm(o) === t);
  if (exact) return exact;
  const contained = options.find((o) => t.includes(norm(o)) || norm(o).includes(t));
  if (contained) return contained;
  // Token overlap for phrasing like "we're a garment manufacturer"
  const words = t.split(/\s+/).filter((w) => w.length > 3);
  let best = null;
  let bestScore = 0;
  for (const o of options) {
    const ow = norm(o).split(/\s+/);
    const score = words.filter((w) => ow.some((x) => x.startsWith(w) || w.startsWith(x))).length;
    if (score > bestScore) {
      bestScore = score;
      best = o;
    }
  }
  return bestScore > 0 ? best : null;
}

function matchMany(text, options) {
  const t = norm(text);
  return options.filter((o) => t.includes(norm(o)));
}

const isSkip = (text) => /^(skip|next|later|pass|dunno|not sure|no|none|n\/a)$/i.test(String(text).trim());

/* ------------------------------------------------------------------ *
 * Free-text extractors
 *
 * People answer these questions in whole sentences — "we're Nova Kidswear, a
 * garment manufacturer doing about 3,000 metres a month at around ₹250 a metre".
 * Stripping every non-digit from that would concatenate 3000 and 250 into one
 * meaningless number, and taking the sentence verbatim would put the whole thing
 * in the company-name field. Each extractor below looks for the cue that tells
 * it which part of the sentence it owns.
 * ------------------------------------------------------------------ */

const tidyName = (value) =>
  String(value)
    // "we're called Meridian Mills" leaves a dangling "called" on the capture.
    .replace(/^(?:called|named|known as)\s+/i, '')
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/[.,;:!]+$/, '')
    .trim()
    .slice(0, 160);

/** Cues people use to introduce a business name. */
const NAME_CUE =
  /(?:we(?:'re| are)|i(?:'m| am)|company(?:'s name)? is|business is|it'?s called|we'?re called|called|name is|brand is)\s+([^.,;]{2,80})/i;

/**
 * Pulls a business or company name out of free text.
 * A short answer is taken as the name; a sentence is mined for the cue phrase,
 * falling back to the leading clause, which is where the name almost always sits.
 */
export function parseBusinessName(text) {
  const raw = String(text ?? '').trim();
  if (!raw || isSkip(raw)) return null;

  const cued = raw.match(NAME_CUE);
  if (cued) {
    const candidate = tidyName(cued[1]);
    if (candidate.length >= 2) return candidate;
  }

  // Six words or fewer is a name, not a description.
  if (raw.split(/\s+/).length <= 6) return tidyName(raw);

  const leading = tidyName(raw.split(/[,.;]/)[0]);
  return leading.length >= 2 ? leading : tidyName(raw);
}

/** Expands "3k", "2.5 lakh" style shorthand into a plain number. */
const scaleNumber = (digits, suffix = '') => {
  let n = Number(String(digits).replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  const s = suffix.toLowerCase();
  if (s === 'k' || s.startsWith('thousand')) n *= 1_000;
  else if (s.startsWith('lakh') || s.startsWith('lac')) n *= 100_000;
  return n > 0 ? n : null;
};

const UNIT = '(?:met(?:er|re)s?|m|yards?|yds?|kgs?|kilos?|pieces?|pcs?|rolls?)';

/**
 * A quantity: a number attached directly to a unit ("3,000 metres", "500m").
 * Requiring the unit to follow immediately is what keeps "₹250 a metre" — where
 * a word sits between the number and the unit — out of this field.
 */
export function parseQuantity(text) {
  const t = String(text ?? '').toLowerCase();

  const direct = t.match(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|thousand|lakh|lac)?\\s*${UNIT}\\b`));
  if (direct) return scaleNumber(direct[1], direct[2] ?? '');

  const cued = t.match(/(?:about|around|roughly|approx\.?|typically|usually|order(?:s)? of)\s*(\d[\d,]*)\s*(k|thousand|lakh|lac)?/);
  if (cued) return scaleNumber(cued[1], cued[2] ?? '');

  // A bare number is only a quantity if nothing in the text reads as a price.
  if (/₹|rs\b|rupee|price|budget|rate/.test(t)) return null;

  const bare = t.match(/(\d[\d,]*)\s*(k|thousand|lakh|lac)?/);
  return bare ? scaleNumber(bare[1], bare[2] ?? '') : null;
}

/** A per-unit price: a number carrying a currency or budget cue. */
export function parsePrice(text) {
  const t = String(text ?? '').toLowerCase();

  const patterns = [
    /(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d+)?)/,
    /(\d[\d,]*(?:\.\d+)?)\s*(?:rupees?|rs\b|inr)/,
    // "250 a metre", "250 per metre", "250/m"
    new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:a|per|\\/)\\s*${UNIT}\\b`),
    /(?:budget|price|rate|under|below|upto|up to|max(?:imum)?|around|about)\D{0,15}?(\d[\d,]*(?:\.\d+)?)/,
  ];

  for (const pattern of patterns) {
    const match = t.match(pattern);
    if (match) {
      const n = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(n) && n > 0) return n;
    }
  }

  // A bare number is a price only when no quantity reading is available.
  if (new RegExp(`\\d\\s*${UNIT}\\b`).test(t)) return null;
  const bare = t.match(/(\d[\d,]*(?:\.\d+)?)/);
  if (!bare) return null;
  const n = Number(bare[1].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* ------------------------------------------------------------------ *
 * Buyer flow
 * ------------------------------------------------------------------ */

const BUYER_STEPS = [
  {
    key: 'companyName',
    question: `Let's set up your marketplace in under a minute. What's your company called?`,
    voicePrompt: `What's your company called?`,
    type: 'text',
    chips: [],
    parse: parseBusinessName,
  },
  {
    key: 'businessType',
    question: `What kind of business is it?`,
    type: 'choice',
    chips: BUSINESS_TYPES.slice(0, 6),
    options: BUSINESS_TYPES,
    parse: (text) => matchOption(text, BUSINESS_TYPES),
  },
  {
    key: 'industry',
    question: `Which industry do you mainly sell into?`,
    type: 'choice',
    chips: INDUSTRIES.slice(0, 6),
    options: INDUSTRIES,
    parse: (text) => matchOption(text, INDUSTRIES),
  },
  {
    key: 'categories',
    question: `Which fabric categories matter most to you? Pick as many as apply.`,
    type: 'multi',
    chips: CATEGORIES.map((c) => c.name),
    options: CATEGORIES.map((c) => c.name),
    parse: (text) => {
      const names = matchMany(text, CATEGORIES.map((c) => c.name));
      const slugs = CATEGORIES.filter((c) => names.includes(c.name)).map((c) => c.slug);
      // Also accept the products they describe, e.g. "we do denim jackets"
      const inferred = parseQuery(text).constraints.categories || [];
      return [...new Set([...slugs, ...inferred])];
    },
  },
  {
    key: 'fabricTypes',
    question: `Any specific fabric types you buy regularly?`,
    type: 'multi',
    chips: ['Poplin', 'Jersey', 'Twill', 'Satin', 'Denim', 'Fleece'],
    options: FABRIC_TYPES,
    parse: (text) => matchMany(text, FABRIC_TYPES),
  },
  {
    key: 'orderQuantityBand',
    question: `What does a typical order look like for you?`,
    type: 'choice',
    chips: ORDER_QUANTITY_BANDS.map((b) => b.label),
    options: ORDER_QUANTITY_BANDS.map((b) => b.label),
    parse: (text) => {
      const label = matchOption(text, ORDER_QUANTITY_BANDS.map((b) => b.label));
      if (label) return ORDER_QUANTITY_BANDS.find((b) => b.label === label)?.value;
      // "about 3,000 metres a month" → resolve the band from the quantity
      const n = parseQuantity(text);
      if (n) return ORDER_QUANTITY_BANDS.find((b) => n >= b.min && n < b.max)?.value ?? null;
      return null;
    },
  },
  {
    key: 'budgetBand',
    question: `And roughly what price per metre works for you?`,
    type: 'choice',
    chips: BUDGET_BANDS.map((b) => b.label),
    options: BUDGET_BANDS.map((b) => b.label),
    parse: (text) => {
      const label = matchOption(text, BUDGET_BANDS.map((b) => b.label));
      if (label) return BUDGET_BANDS.find((b) => b.label === label)?.value;
      // "around ₹250 a metre" → resolve the band from the price, not the run size
      const n = parsePrice(text);
      if (n) return BUDGET_BANDS.find((b) => n >= b.min && n < b.max)?.value ?? null;
      return null;
    },
  },
  {
    key: 'notes',
    question: `Anything else I should know — certifications you need, lead times, or a project you're sourcing for?`,
    type: 'text',
    chips: ['GOTS certified only', 'Fast lead times', 'Nothing else'],
    parse: (text) => (isSkip(text) ? null : String(text).trim().slice(0, 2000)),
  },
];

/* ------------------------------------------------------------------ *
 * Supplier flow
 * ------------------------------------------------------------------ */

const SUPPLIER_STEPS = [
  {
    key: 'businessName',
    question: `Welcome aboard. What's your business called?`,
    type: 'text',
    required: true,
    parse: parseBusinessName,
  },
  {
    key: 'businessType',
    question: `How would you describe the business?`,
    type: 'choice',
    chips: ['Mill', 'Wholesaler', 'Export House', 'Trading Company', 'Garment Manufacturer'],
    options: BUSINESS_TYPES,
    parse: (text) => matchOption(text, BUSINESS_TYPES),
  },
  {
    key: 'contact',
    question: `What's the best phone number for buyers to reach you on?`,
    type: 'text',
    chips: [],
    parse: (text) => {
      const phone = String(text).replace(/[^\d+]/g, '');
      return phone.length >= 7 ? { phone: phone.slice(0, 20) } : null;
    },
  },
  {
    key: 'address',
    question: `Where do you ship from? City and state is enough.`,
    type: 'text',
    chips: ['Surat, Gujarat', 'Tiruppur, Tamil Nadu', 'Ludhiana, Punjab', 'Bhilwara, Rajasthan'],
    parse: (text) => {
      if (isSkip(text)) return null;
      const parts = String(text).split(',').map((s) => s.trim()).filter(Boolean);
      if (!parts.length) return null;
      return parts.length >= 2
        ? { city: parts[0].slice(0, 80), state: parts.slice(1).join(', ').slice(0, 80) }
        : { city: parts[0].slice(0, 80) };
    },
  },
  {
    key: 'categories',
    question: `Which fabric categories do you supply?`,
    type: 'multi',
    chips: CATEGORIES.map((c) => c.name),
    options: CATEGORIES.map((c) => c.name),
    parse: (text) => {
      const names = matchMany(text, CATEGORIES.map((c) => c.name));
      const slugs = CATEGORIES.filter((c) => names.includes(c.name)).map((c) => c.slug);
      const inferred = parseQuery(text).constraints.categories || [];
      return [...new Set([...slugs, ...inferred])];
    },
  },
  {
    key: 'fabricTypes',
    question: `And the specific fabric types you produce or stock?`,
    type: 'multi',
    chips: ['Poplin', 'Twill', 'Jersey', 'Satin', 'Denim', 'Canvas'],
    options: FABRIC_TYPES,
    parse: (text) => matchMany(text, FABRIC_TYPES),
  },
  {
    key: 'moq',
    question: `What's your minimum order quantity, in metres?`,
    type: 'number',
    chips: ['50', '100', '500', '1000'],
    parse: parseQuantity,
  },
  {
    key: 'leadTimeDays',
    question: `Typical lead time in days once an order is confirmed?`,
    type: 'number',
    chips: ['3', '7', '14', '21'],
    parse: (text) => {
      // Days, so read the first plain number rather than a unit-qualified one.
      const match = String(text).match(/(\d{1,3})/);
      const n = match ? Number(match[1]) : 0;
      return n > 0 && n <= 365 ? n : null;
    },
  },
  {
    key: 'operatingHours',
    question: `What are your operating hours? Something like "Mon to Sat, 9am to 6pm".`,
    type: 'text',
    chips: ['Mon–Sat, 9:00–18:00', 'Mon–Fri, 10:00–19:00', 'Open all week'],
    parse: (text) => parseOperatingHours(text),
  },
  {
    key: 'description',
    question: `Last one — a short line about what makes your fabrics worth buying. Buyers see this on your storefront.`,
    type: 'text',
    chips: ['Skip'],
    parse: (text) => (isSkip(text) ? null : String(text).trim().slice(0, 3000)),
  },
];

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_ALIASES = {
  mon: 'mon', monday: 'mon', tue: 'tue', tues: 'tue', tuesday: 'tue',
  wed: 'wed', weds: 'wed', wednesday: 'wed', thu: 'thu', thur: 'thu', thurs: 'thu', thursday: 'thu',
  fri: 'fri', friday: 'fri', sat: 'sat', saturday: 'sat', sun: 'sun', sunday: 'sun',
};

/** Turns "Mon to Sat, 9am to 6pm" into a per-day schedule. */
export function parseOperatingHours(text) {
  const t = norm(text);
  if (!t || isSkip(t)) return null;

  const to24 = (h, m, ap) => {
    let hh = Number(h);
    if (ap === 'pm' && hh < 12) hh += 12;
    if (ap === 'am' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${m || '00'}`;
  };

  const times = [...t.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/g)]
    .filter((m) => m[3] || m[2] || Number(m[1]) <= 24)
    .map((m) => to24(m[1], m[2], m[3]));

  const open = times[0] || '09:00';
  const close = times[1] || '18:00';

  let days = [];
  const rangeMatch = t.match(
    /(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)[a-z]*\s*(?:-|–|to|through)\s*(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)[a-z]*/
  );
  if (rangeMatch) {
    const from = DAY_ORDER.indexOf(DAY_ALIASES[rangeMatch[1]]);
    const till = DAY_ORDER.indexOf(DAY_ALIASES[rangeMatch[2]]);
    if (from > -1 && till > -1) {
      days = from <= till ? DAY_ORDER.slice(from, till + 1) : [...DAY_ORDER.slice(from), ...DAY_ORDER.slice(0, till + 1)];
    }
  } else if (/all week|every day|daily|7 days/.test(t)) {
    days = [...DAY_ORDER];
  } else {
    days = [...new Set(Object.entries(DAY_ALIASES).filter(([alias]) => new RegExp(`\\b${alias}\\b`).test(t)).map(([, d]) => d))];
  }

  if (!days.length) days = DAY_ORDER.slice(0, 6); // sensible default: Mon–Sat

  return DAY_ORDER.map((day) => ({
    day,
    open,
    close,
    closed: !days.includes(day),
  }));
}

/* ------------------------------------------------------------------ *
 * Flow engine
 * ------------------------------------------------------------------ */

const stepsFor = (role) => (role === 'supplier' ? SUPPLIER_STEPS : BUYER_STEPS);

const isAnswered = (draft, key) => {
  const v = draft?.[key];
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return true;
};

const nextStep = (role, draft) => stepsFor(role).find((s) => !isAnswered(draft, s.key)) ?? null;

const publicStep = (step) =>
  step && {
    key: step.key,
    question: step.question,
    type: step.type,
    chips: step.chips ?? [],
    required: Boolean(step.required),
  };

/**
 * Advances the conversation one turn.
 *
 * @param {'buyer'|'supplier'} role
 * @param {object} draft   answers collected so far
 * @param {string} message the user's latest utterance (empty to just ask)
 */
export function advanceOnboarding(role, draft = {}, message = '') {
  const steps = stepsFor(role);
  const working = { ...draft };
  const captured = [];
  const text = String(message || '').trim();

  const current = nextStep(role, working);

  if (text && current) {
    if (isSkip(text) && !current.required) {
      // Record an explicit skip so the step isn't asked again.
      working[current.key] = current.type === 'multi' ? [] : null;
      working[`__skipped_${current.key}`] = true;
    } else {
      const value = current.parse(text);
      if (value !== null && value !== undefined && !(Array.isArray(value) && !value.length)) {
        working[current.key] = value;
        captured.push(current.key);
      }

      /* Opportunistic extraction: a rich answer often contains later fields
         too, so we don't ask for what the user has already told us. */
      for (const step of steps) {
        if (step.key === current.key || isAnswered(working, step.key)) continue;
        if (working[`__skipped_${step.key}`]) continue;
        if (step.type !== 'choice' && step.type !== 'multi') continue;
        const extra = step.parse(text);
        if (extra && !(Array.isArray(extra) && !extra.length)) {
          working[step.key] = extra;
          captured.push(step.key);
        }
      }

      if (!captured.includes(current.key)) {
        // Understood nothing for the required field — re-ask with a nudge.
        return {
          draft: working,
          step: publicStep(current),
          message: current.required
            ? `I didn't quite catch that. ${current.question}`
            : `I'm not sure I got that — ${current.question} (or say "skip")`,
          progress: progressOf(role, working),
          completed: false,
          captured: [],
        };
      }
    }
  }

  const upcoming = nextStep(role, working);
  const progress = progressOf(role, working);

  if (!upcoming) {
    return {
      draft: stripInternal(working),
      step: null,
      message:
        role === 'supplier'
          ? `That's everything — your storefront is ready. I've set up your business profile so you can start listing fabrics straight away.`
          : `All set. I've personalised your marketplace around ${summariseBuyer(working)}. You can change any of this later in your profile.`,
      progress: { ...progress, percent: 100 },
      completed: true,
      captured,
    };
  }

  const ack = captured.length ? `${acknowledge(captured, working)} ` : '';
  return {
    draft: working,
    step: publicStep(upcoming),
    message: `${ack}${upcoming.question}`,
    progress,
    completed: false,
    captured,
  };
}

function progressOf(role, draft) {
  const steps = stepsFor(role);
  const done = steps.filter((s) => isAnswered(draft, s.key) || draft[`__skipped_${s.key}`]).length;
  return { current: Math.min(done + 1, steps.length), total: steps.length, percent: Math.round((done / steps.length) * 100) };
}

function acknowledge(captured, draft) {
  if (captured.length > 1) return `Got it — noted ${captured.length} details from that.`;
  const key = captured[0];
  const value = draft[key];
  if (Array.isArray(value)) return `Noted ${value.length} ${value.length === 1 ? 'option' : 'options'}.`;
  if (key === 'businessName' || key === 'companyName') return `Nice to meet you, ${value}.`;
  return `Got it.`;
}

function summariseBuyer(draft) {
  const bits = [];
  if (draft.categories?.length) bits.push(draft.categories.join(', '));
  if (draft.budgetBand) bits.push(`${draft.budgetBand} pricing`);
  if (draft.orderQuantityBand) bits.push(`${draft.orderQuantityBand} order sizes`);
  return bits.length ? bits.join(', ') : 'your preferences';
}

/** Drops the internal __skipped_* bookkeeping before the draft is persisted. */
function stripInternal(draft) {
  return Object.fromEntries(Object.entries(draft).filter(([k]) => !k.startsWith('__')));
}

export { stripInternal, BUYER_STEPS, SUPPLIER_STEPS };
export default { advanceOnboarding, parseOperatingHours };
