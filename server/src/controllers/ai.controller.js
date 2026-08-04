import { Conversation } from '../models/Conversation.js';
import { Supplier } from '../models/Supplier.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { ROLES } from '../config/constants.js';
import {
  handleChat,
  naturalLanguageSearch,
  recommendForUser,
  compareProducts,
  advanceOnboarding,
} from '../services/ai/index.js';
import { stripInternal } from '../services/ai/onboarding.js';

export const chat = asyncHandler(async (req, res) => {
  const { message, sessionId, productId, history } = req.body;

  const result = await handleChat({
    message,
    user: req.user ?? null,
    productId,
    history: history ?? [],
  });

  /* Persist the turn for signed-in buyers so context survives a page reload. */
  if (req.user && sessionId) {
    Conversation.findOneAndUpdate(
      { user: req.user._id, sessionId, kind: 'assistant' },
      {
        $setOnInsert: { user: req.user._id, sessionId, kind: 'assistant' },
        $push: {
          messages: {
            $each: [
              { role: 'user', content: message, intent: result.intent },
              {
                role: 'assistant',
                content: result.reply,
                productRefs: result.products.slice(0, 6).map((p) => p._id ?? p.id),
              },
            ],
            $slice: -40, // keep the tail; conversations are context, not an archive
          },
        },
      },
      { upsert: true }
    ).catch(() => {});
  }

  res.json({ success: true, data: result });
});

export const getHistory = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({
    user: req.user._id,
    sessionId: req.params.sessionId,
    kind: 'assistant',
  }).lean();

  res.json({ success: true, data: conversation?.messages ?? [] });
});

export const search = asyncHandler(async (req, res) => {
  const { query, limit } = req.body;
  const result = await naturalLanguageSearch({ query, user: req.user ?? null, limit: limit ?? 12 });
  res.json({ success: true, data: result });
});

export const recommend = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Number(req.query.limit) || 8);
  const result = await recommendForUser(req.user ?? null, limit);
  res.json({ success: true, data: result });
});

export const compare = asyncHandler(async (req, res) => {
  const { productIds } = req.body;
  try {
    const result = await compareProducts(productIds);
    res.json({ success: true, data: result });
  } catch (err) {
    if (err.statusCode === 400) throw ApiError.badRequest(err.message);
    throw err;
  }
});

/**
 * Conversational onboarding. The draft lives in a Conversation document so a
 * half-finished setup survives a refresh, a device switch, or a voice session
 * that drops mid-answer.
 */
export const onboardingTurn = asyncHandler(async (req, res) => {
  const { message = '', draft, restart } = req.body;
  const role = req.user.role === ROLES.SUPPLIER ? 'supplier' : 'buyer';

  let conversation = await Conversation.findOne({ user: req.user._id, kind: 'onboarding' });
  if (!conversation) {
    conversation = await Conversation.create({ user: req.user._id, kind: 'onboarding', draft: {} });
  }
  if (restart) {
    conversation.draft = {};
    conversation.messages = [];
    conversation.completed = false;
  }

  // A client-supplied draft (from tapping chips) wins over the stored copy.
  const workingDraft = draft ? { ...conversation.draft, ...draft } : conversation.draft || {};

  const result = advanceOnboarding(role, workingDraft, message);

  conversation.draft = result.draft;
  conversation.completed = result.completed;
  if (message) conversation.messages.push({ role: 'user', content: message });
  conversation.messages.push({ role: 'assistant', content: result.message });
  await conversation.save();

  /* On completion, write the collected answers straight into the real profile
     so the chat flow and the form flow converge on the same records. */
  let applied = null;
  if (result.completed) {
    const clean = stripInternal(result.draft);
    if (role === 'supplier') {
      const supplier =
        (await Supplier.findOne({ user: req.user._id })) ??
        new Supplier({ user: req.user._id, businessName: clean.businessName || `${req.user.name}'s Textiles` });

      for (const key of [
        'businessName',
        'businessType',
        'description',
        'categories',
        'fabricTypes',
        'moq',
        'leadTimeDays',
      ]) {
        if (clean[key] !== undefined && clean[key] !== null && clean[key] !== '') supplier[key] = clean[key];
      }
      if (clean.contact) supplier.contact = { ...supplier.contact?.toObject?.(), ...clean.contact };
      if (clean.address) supplier.address = { ...supplier.address?.toObject?.(), ...clean.address };
      if (clean.operatingHours) supplier.operatingHours = clean.operatingHours;
      if (!supplier.contact?.email) supplier.contact = { ...supplier.contact?.toObject?.(), email: req.user.email };

      supplier.onboardingCompleted = true;
      await supplier.save();
      applied = { supplier: supplier.toJSON() };
    } else {
      req.user.buyerProfile = { ...(req.user.buyerProfile?.toObject?.() ?? {}), ...clean };
      applied = { buyerProfile: req.user.buyerProfile };
    }

    req.user.onboardingCompleted = true;
    await req.user.save();
  }

  res.json({
    success: true,
    data: {
      message: result.message,
      step: result.step,
      draft: stripInternal(result.draft),
      progress: result.progress,
      completed: result.completed,
      captured: result.captured,
      user: result.completed ? req.user.toJSON() : undefined,
      applied,
    },
  });
});

/** Returns any in-progress onboarding so the client can resume mid-flow. */
export const getOnboardingState = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ user: req.user._id, kind: 'onboarding' }).lean();
  const role = req.user.role === ROLES.SUPPLIER ? 'supplier' : 'buyer';
  const result = advanceOnboarding(role, conversation?.draft ?? {}, '');

  res.json({
    success: true,
    data: {
      message: result.message,
      step: result.step,
      draft: stripInternal(result.draft),
      progress: result.progress,
      completed: result.completed,
      messages: conversation?.messages ?? [],
    },
  });
});
