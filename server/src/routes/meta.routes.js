import { Router } from 'express';
import * as ctrl from '../controllers/meta.controller.js';
import * as productCtrl from '../controllers/product.controller.js';

const router = Router();

router.get('/', ctrl.getMeta);
router.get('/categories', ctrl.getCategories);
router.get('/facets', ctrl.getMarketplaceFacets);
router.get('/suppliers', productCtrl.listSuppliers);
router.get('/suppliers/:key', productCtrl.getSupplierStorefront);

export default router;
