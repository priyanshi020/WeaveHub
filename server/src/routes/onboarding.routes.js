import { Router } from 'express';
import * as ctrl from '../controllers/onboarding.controller.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { buyerOnboardingSchema, supplierOnboardingSchema } from '../validators/misc.schema.js';

const router = Router();

router.use(protect);

router.post('/buyer', validate(buyerOnboardingSchema), ctrl.completeBuyerOnboarding);
router.post('/supplier', validate(supplierOnboardingSchema), ctrl.completeSupplierOnboarding);
router.post('/skip', ctrl.skipOnboarding);

export default router;
