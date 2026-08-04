import { Router } from 'express';
import * as ctrl from '../controllers/supplier.controller.js';
import { uploadProductImages } from '../controllers/upload.controller.js';
import { protect, restrictTo, withSupplierProfile } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import uploadImages from '../middleware/upload.js';
import {
  createProductSchema,
  updateProductSchema,
  stockUpdateSchema,
  statusUpdateSchema,
} from '../validators/product.schema.js';
import {
  orderStatusSchema,
  bulkStockSchema,
  supplierProfileSchema,
} from '../validators/misc.schema.js';
import { ROLES } from '../config/constants.js';

const router = Router();

/**
 * Every route below is scoped to the signed-in supplier's own profile by
 * `withSupplierProfile`, which is what enforces tenant isolation.
 */
router.use(protect, restrictTo(ROLES.SUPPLIER), withSupplierProfile);

router.get('/dashboard', ctrl.getDashboard);

router.get('/profile', ctrl.getMyProfile);
router.patch('/profile', validate(supplierProfileSchema), ctrl.updateMyProfile);

router.get('/products', ctrl.listMyProducts);
router.post('/products', validate(createProductSchema), ctrl.createProduct);
router.post('/products/bulk-stock', validate(bulkStockSchema), ctrl.bulkUpdateStock);
router.get('/products/:id', ctrl.getMyProduct);
router.patch('/products/:id', validate(updateProductSchema), ctrl.updateProduct);
router.delete('/products/:id', ctrl.deleteProduct);
router.patch('/products/:id/stock', validate(stockUpdateSchema), ctrl.updateStock);
router.patch('/products/:id/status', validate(statusUpdateSchema), ctrl.updateProductStatus);

router.get('/orders', ctrl.listSupplierOrders);
router.get('/orders/:id', ctrl.getSupplierOrder);
router.patch('/orders/:id/status', validate(orderStatusSchema), ctrl.updateOrderStatus);

router.post('/uploads', uploadImages.array('images', 8), uploadProductImages);

export default router;
