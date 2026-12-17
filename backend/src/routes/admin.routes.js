import { Router } from 'express';

import { summary } from '../controllers/admin/analytics.controller.js';
import {
  listProducts, getProduct, createProduct, updateProduct, deleteProduct,
  adjustStock, stockHistory,
} from '../controllers/admin/product.controller.js';
import {
  listOrders, getOrder, updateStatus, updateShipment, adminCancel, adminRefund,
} from '../controllers/admin/order.controller.js';
import {
  listCustomers, getCustomer, setCustomerActive,
} from '../controllers/admin/customer.controller.js';
import {
  listBrands, createBrand, updateBrand, deleteBrand,
  listCategories, createCategory, updateCategory, deleteCategory,
} from '../controllers/admin/catalog.controller.js';
import {
  listCoupons, createCoupon, updateCoupon, deleteCoupon,
} from '../controllers/admin/coupon.controller.js';
import { upload, remove as removeImage, orphans } from '../controllers/admin/image.controller.js';
import { uploadImages, handleUploadErrors } from '../middleware/upload.js';

import {
  mongoIdRule, orderNumberRule, createProductRules, updateProductRules,
  listProductRules, stockRules, listOrderRules, statusRules, shipmentRules,
  refundRules, customerActiveRules, brandRules, categoryRules,
  couponRules, updateCouponRules,
} from '../validators/admin.validators.js';
import { validate } from '../middleware/validate.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = Router();

/* Both guards, in this order, on every route below. requireAdmin reads
   the role from the DATABASE user that protect() loaded — never from the
   JWT payload, so a demoted admin's unexpired token is useless here. */
router.use(protect, requireAdmin);

/* ---- analytics ---- */
router.get('/analytics/summary', summary);

/* ---- products ---- */
router.get('/products', listProductRules, validate, listProducts);
router.post('/products', createProductRules, validate, createProduct);
router.get('/products/:id', mongoIdRule, validate, getProduct);
router.patch('/products/:id', updateProductRules, validate, updateProduct);
router.delete('/products/:id', mongoIdRule, validate, deleteProduct);
router.post('/products/:id/stock', stockRules, validate, adjustStock);
router.get('/products/:id/stock-history', mongoIdRule, validate, stockHistory);

/* ---- orders ---- */
router.get('/orders', listOrderRules, validate, listOrders);
router.get('/orders/:orderNumber', orderNumberRule, validate, getOrder);
router.patch('/orders/:orderNumber/status', statusRules, validate, updateStatus);
router.patch('/orders/:orderNumber/shipment', shipmentRules, validate, updateShipment);
router.post('/orders/:orderNumber/cancel', orderNumberRule, validate, adminCancel);
router.post('/orders/:orderNumber/refund', refundRules, validate, adminRefund);

/* ---- customers ---- */
router.get('/customers', listCustomers);
router.get('/customers/:id', mongoIdRule, validate, getCustomer);
router.patch('/customers/:id', customerActiveRules, validate, setCustomerActive);

/* ---- brands ---- */
router.get('/brands', listBrands);
router.post('/brands', brandRules, validate, createBrand);
router.patch('/brands/:id', mongoIdRule, validate, updateBrand);
router.delete('/brands/:id', mongoIdRule, validate, deleteBrand);

/* ---- categories ---- */
router.get('/categories', listCategories);
router.post('/categories', categoryRules, validate, createCategory);
router.patch('/categories/:id', mongoIdRule, validate, updateCategory);
router.delete('/categories/:id', mongoIdRule, validate, deleteCategory);

/* ---- uploads ----
   uploadImages parses the multipart body; handleUploadErrors translates
   multer's own errors (size, count) into the project's error shape
   before they reach the generic handler. */
router.post('/uploads/images', uploadImages, handleUploadErrors, upload);
router.delete('/uploads/images/:filename', removeImage);
router.get('/uploads/orphans', orphans);

/* ---- coupons ---- */
router.get('/coupons', listCoupons);
router.post('/coupons', couponRules, validate, createCoupon);
router.patch('/coupons/:id', updateCouponRules, validate, updateCoupon);
router.delete('/coupons/:id', mongoIdRule, validate, deleteCoupon);

export default router;
