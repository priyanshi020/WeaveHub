/**
 * Local response engine.
 *
 * Composes the assistant's replies from the retrieval results using templates.
 * It is not a language model — it is a deterministic writer over facts we
 * already hold, which means every AI feature in the marketplace works with zero
 * API keys, zero latency and zero risk of hallucination. When a Hugging Face
 * key is supplied the same facts are handed to the LLM for nicer prose; the
 * product data shown to the buyer is identical either way.
 */

import { describeConstraints, INTENTS } from '../nlu.js';

/* Deterministic variety: pick by a stable hash rather than Math.random, so the
   same question in the same context reads the same way. */
const pick = (options, seed = '') => {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return options[h % options.length];
};

const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const priceRange = (products) => {
  const prices = products.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return lo === hi ? `${money(lo)}` : `${money(lo)}–${money(hi)}`;
};

export function greeting(user) {
  const name = user?.name?.split(' ')[0];
  return [
    name ? `Hi ${name} — I'm your fabric sourcing assistant.` : `Hi — I'm your fabric sourcing assistant.`,
    `Tell me what you're making and I'll find matching fabrics from our suppliers. Try something like "breathable cotton under ₹300 for summer shirts" or "GOTS certified organic jersey, 2000 metres".`,
  ].join(' ');
}

export function help() {
  return [
    `Here's what I can do:`,
    `• **Find fabrics** in plain language — "lightweight linen under ₹400 for resort wear"`,
    `• **Compare** shortlisted options side by side on GSM, price, MOQ and lead time`,
    `• **Answer questions** about any fabric — composition, shrinkage, certifications, stock`,
    `• **Suggest alternatives** when something is out of stock or over budget`,
    `You can type or use the mic — I listen and read replies back.`,
  ].join('\n');
}

export function smalltalk(seed = '') {
  return pick(
    [
      `Happy to help. Anything else you'd like me to find?`,
      `Anytime. Tell me what you're sourcing next.`,
      `Glad that helped — I'm here whenever you need another search.`,
    ],
    seed
  );
}

export function noResults(parsed) {
  const chips = describeConstraints(parsed.constraints);
  return [
    chips.length
      ? `I couldn't find anything matching ${chips.join(', ')} right now.`
      : `I couldn't find a match for that.`,
    `Try widening one constraint — a slightly higher budget, a different weight, or a related fabric family. Tell me which one is flexible and I'll search again.`,
  ].join(' ');
}

/** The main search/recommendation reply. */
export function searchResponse(parsed, result, { user } = {}) {
  const { products, relaxed, strategy } = result;
  if (!products.length) return noResults(parsed);

  const chips = describeConstraints(parsed.constraints);
  const top = products[0];
  const lines = [];

  if (strategy === 'popular') {
    lines.push(
      `I didn't find an exact match, so here are ${products.length} well-rated fabrics our buyers order most — tell me what to change and I'll narrow it down.`
    );
  } else if (relaxed) {
    lines.push(
      `Nothing hit every requirement exactly, so I widened the search slightly. ${products.length} close ${
        products.length === 1 ? 'match' : 'matches'
      }${chips.length ? ` for ${chips.join(', ')}` : ''}:`
    );
  } else {
    const opener = pick(
      [
        `Found ${products.length} ${products.length === 1 ? 'fabric' : 'fabrics'}`,
        `Here are ${products.length} ${products.length === 1 ? 'option' : 'options'}`,
        `${products.length} good ${products.length === 1 ? 'match' : 'matches'}`,
      ],
      parsed.meta?.keywords?.join('') || ''
    );
    lines.push(`${opener}${chips.length ? ` for ${chips.join(', ')}` : ''}, ${priceRange(products)} per metre.`);
  }

  /* Lead with the strongest candidate and say why it leads. */
  const why = top.matchReasons?.length ? ` — ${top.matchReasons.join(', ')}` : '';
  lines.push(
    `**${top.name}** from ${top.supplier?.businessName || 'our supplier'} is the closest fit at ${money(
      top.price
    )}/${top.priceUnit}${why}.`
  );

  const outOfStock = products.filter((p) => !p.inStock).length;
  if (outOfStock && outOfStock < products.length) {
    lines.push(`${outOfStock} of these are out of stock — I've kept them in so you can request a restock.`);
  }

  if (parsed.constraints.quantity) {
    const canFulfil = products.filter(
      (p) => p.moq <= parsed.constraints.quantity && p.stock >= parsed.constraints.quantity
    ).length;
    lines.push(
      canFulfil
        ? `${canFulfil} can cover your ${parsed.constraints.quantity} ${top.priceUnit} run from stock today.`
        : `None hold your full ${parsed.constraints.quantity} ${top.priceUnit} in stock — expect a production lead time.`
    );
  }

  if (user?.buyerProfile?.categories?.length && !parsed.constraints.categories?.length) {
    lines.push(`I weighted these toward your saved preferences — say "ignore my preferences" to search the full catalogue.`);
  }

  return lines.join('\n\n');
}

export function similarResponse(product, similar) {
  if (!similar.length) return `I couldn't find a close substitute for ${product.name} right now.`;
  const s = similar[0];
  const delta = s.price - product.price;
  const priceNote =
    delta === 0
      ? 'at the same price'
      : delta < 0
        ? `${money(Math.abs(delta))} cheaper`
        : `${money(delta)} more`;
  return [
    `${similar.length} ${similar.length === 1 ? 'alternative' : 'alternatives'} to **${product.name}**:`,
    `The closest is **${s.name}** — ${priceNote} at ${money(s.price)}/${s.priceUnit}${
      s.specs?.gsm && product.specs?.gsm ? `, ${s.specs.gsm} GSM against ${product.specs.gsm} GSM` : ''
    }.`,
  ].join('\n\n');
}

export function comparisonResponse(products, comparison) {
  const names = products.map((p) => p.name);
  const h = comparison.highlights;
  const byId = new Map(products.map((p) => [String(p._id ?? p.id), p]));
  const nameOf = (entry) => (entry ? byId.get(entry.id)?.name : null);

  const notes = [
    h.cheapest && `**${nameOf(h.cheapest)}** is the cheapest`,
    h.lowestMoq && `**${nameOf(h.lowestMoq)}** has the smallest minimum order`,
    h.fastest && `**${nameOf(h.fastest)}** ships fastest`,
    h.mostCertified && `**${nameOf(h.mostCertified)}** carries the most certifications`,
  ].filter(Boolean);

  return [
    `Comparing ${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names.at(-1)}:`,
    notes.join('. ') + '.',
    `The table below has the full spec breakdown — the deciding factor is usually GSM against your end use, then MOQ against your run size.`,
  ].join('\n\n');
}

export function productQaResponse(product, answer) {
  return answer || `I don't have that detail for ${product.name}. The supplier can confirm it directly.`;
}

export function orderStatusResponse(orders, statusLabels) {
  if (!orders.length) {
    return `You don't have any orders yet. Once you place one, I can track its status here.`;
  }
  const lines = orders
    .slice(0, 4)
    .map(
      (o) =>
        `• **${o.orderNumber}** — ${statusLabels[o.status] || o.status}, ${o.items.length} ${
          o.items.length === 1 ? 'line' : 'lines'
        }, ${money(o.total)}${o.supplier?.businessName ? ` from ${o.supplier.businessName}` : ''}`
    );
  return [`Here ${orders.length === 1 ? 'is your latest order' : `are your ${Math.min(4, orders.length)} most recent orders`}:`, ...lines].join('\n');
}

/** Follow-up chips shown under the reply to keep the conversation moving. */
export function suggestFollowUps(intent, parsed, products = []) {
  if (intent === INTENTS.GREETING || intent === INTENTS.HELP) {
    return ['Organic cotton for t-shirts', 'Linen under ₹500/m', 'Heavy denim, 2000 metres', 'What can you do?'];
  }
  if (!products.length) {
    return ['Show me anything in stock', 'Increase my budget by 20%', 'Similar fabrics in another category'];
  }
  const out = ['Compare the top 3'];
  if (products[0]) out.push(`Alternatives to ${products[0].name.split(' ').slice(0, 3).join(' ')}`);
  if (!parsed.constraints.maxPrice) out.push('Only show budget options');
  if (!parsed.constraints.inStock) out.push('Only what is in stock');
  out.push('Which is best for bulk orders?');
  return out.slice(0, 4);
}

export default {
  greeting,
  help,
  smalltalk,
  noResults,
  searchResponse,
  similarResponse,
  comparisonResponse,
  productQaResponse,
  orderStatusResponse,
  suggestFollowUps,
};
