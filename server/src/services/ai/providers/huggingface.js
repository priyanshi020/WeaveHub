import env from '../../../config/env.js';
import logger from '../../../utils/logger.js';

/**
 * Hugging Face Inference provider.
 *
 * Uses the HF router, which exposes an OpenAI-compatible chat-completions
 * endpoint across hosted models — so swapping HUGGINGFACE_MODEL to any served
 * instruct model works without a code change.
 *
 * The provider is deliberately *only* responsible for phrasing. Product
 * selection has already happened in retrieval.js, and the retrieved facts are
 * handed over as context the model is instructed not to contradict.
 */

let healthy = true;
let lastFailureAt = 0;
const COOLDOWN_MS = 60_000;

export const isConfigured = () => Boolean(env.ai.hfKey);

/** Trips after a failure so a dead key doesn't add latency to every request. */
export const isAvailable = () => {
  if (!isConfigured()) return false;
  if (healthy) return true;
  if (Date.now() - lastFailureAt > COOLDOWN_MS) {
    healthy = true; // half-open: allow one probe through
    return true;
  }
  return false;
};

function markFailure(err) {
  healthy = false;
  lastFailureAt = Date.now();
  logger.warn(`Hugging Face unavailable, using local engine — ${err.message}`);
}

/**
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<string|null>} generated text, or null to fall back
 */
export async function chat(messages, { temperature = 0.4, maxTokens = 420 } = {}) {
  if (!isAvailable()) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.ai.timeoutMs);

  try {
    const res = await fetch(`${env.ai.hfBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.ai.hfKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.ai.hfModel,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${body.slice(0, 200)}`);
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Empty completion');

    healthy = true;
    return text;
  } catch (err) {
    markFailure(err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default { chat, isConfigured, isAvailable };
