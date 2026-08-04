import { Router } from 'express';
import * as ctrl from '../controllers/cart.controller.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { addToCartSchema, updateCartItemSchema } from '../validators/misc.schema.js';
import { ROLES } from '../config/constants.js';

const router = Router();

/* The cart belongs to the buyer side of the marketplace only. */
router.use(protect, restrictTo(ROLES.BUYER));

router.get('/', ctrl.getCart);
router.post('/items', validate(addToCartSchema), ctrl.addItem);
router.patch('/items/:itemId', validate(updateCartItemSchema), ctrl.updateItem);
router.delete('/items/:itemId', ctrl.removeItem);
router.delete('/', ctrl.clearCart);

export default router;
