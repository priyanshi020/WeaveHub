import { Router } from 'express';
import * as ctrl from '../controllers/product.controller.js';
import validate from '../middleware/validate.js';
import { productQuerySchema } from '../validators/product.schema.js';

const router = Router();

/* Public marketplace discovery — browsing never requires an account. */
router.get('/', validate(productQuerySchema, 'query'), ctrl.listProducts);
router.get('/featured', ctrl.getFeatured);
router.get('/trending', ctrl.getTrending);
router.get('/suggest', ctrl.suggest);
router.get('/:key/similar', ctrl.getSimilar);
router.get('/:key', ctrl.getProduct);

export default router;
