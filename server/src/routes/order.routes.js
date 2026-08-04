import { Router } from 'express';
import * as ctrl from '../controllers/order.controller.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { placeOrderSchema } from '../validators/misc.schema.js';
import { ROLES } from '../config/constants.js';

const router = Router();

router.use(protect, restrictTo(ROLES.BUYER));

router.post('/', validate(placeOrderSchema), ctrl.placeOrder);
router.get('/', ctrl.listMyOrders);
router.get('/stats', ctrl.getBuyerStats);
router.get('/:id', ctrl.getMyOrder);
router.post('/:id/cancel', ctrl.cancelMyOrder);

export default router;
