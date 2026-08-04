import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as ctrl from '../controllers/ai.controller.js';
import { protect, optionalAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  aiChatSchema,
  aiSearchSchema,
  aiCompareSchema,
  aiOnboardingSchema,
} from '../validators/misc.schema.js';

const router = Router();

/* AI turns can reach an external provider — cap them per client. */
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Slow down a moment — too many requests to the assistant' },
});

router.use(aiLimiter);

/* The assistant works for signed-out visitors too; auth only personalises it. */
router.post('/chat', optionalAuth, validate(aiChatSchema), ctrl.chat);
router.post('/search', optionalAuth, validate(aiSearchSchema), ctrl.search);
router.post('/compare', optionalAuth, validate(aiCompareSchema), ctrl.compare);
router.get('/recommendations', optionalAuth, ctrl.recommend);

router.get('/history/:sessionId', protect, ctrl.getHistory);
router.get('/onboarding', protect, ctrl.getOnboardingState);
router.post('/onboarding', protect, validate(aiOnboardingSchema), ctrl.onboardingTurn);

export default router;
