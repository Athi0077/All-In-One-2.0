import express from 'express';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import {
  getDashboardStats,
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  bulkUpdateProducts,
  createCategory,
  updateCategory,
  deleteCategory,
  getAdminOrders,
  updateOrderStatus,
  bulkUpdateOrderStatus,
  processOrderReturn,
  getAdminUsers,
  getAdminUserById,
  toggleUserBlock,
  updateUserRole,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getReviews,
  updateReviewStatus,
  deleteReview,
  getSettings,
  updateSettings,
  getAuditLogs,
  getInventoryAlerts,
  updateCmsSettings
} from '../controllers/adminController.js';
import { handleAdminAIChat } from '../controllers/adminAiController.js';

const router = express.Router();

// All routes here are protected and admin only
router.use(protect, adminOnly);

// Dashboard
router.get('/dashboard', getDashboardStats);

// AI Chat
router.post('/ai/chat', handleAdminAIChat);

// Products
router.put('/products/bulk', bulkUpdateProducts);
router.route('/products')
  .get(getAdminProducts)
  .post(createProduct);
router.route('/products/:id')
  .put(updateProduct)
  .delete(deleteProduct);

// Inventory Alerts & Audit Logs & CMS
router.get('/inventory/alerts', getInventoryAlerts);
router.get('/audit-logs', getAuditLogs);
router.put('/cms', updateCmsSettings);

// Categories
router.route('/categories')
  .post(createCategory);
router.route('/categories/:id')
  .put(updateCategory)
  .delete(deleteCategory);

// Orders
router.get('/orders', getAdminOrders);
router.put('/orders/bulk-status', bulkUpdateOrderStatus);
router.put('/orders/:id/status', updateOrderStatus);
router.put('/orders/:id/return', processOrderReturn);

// Users
router.get('/users', getAdminUsers);
router.get('/users/:id', getAdminUserById);
router.put('/users/:id/block', toggleUserBlock);
router.put('/users/:id/role', updateUserRole);

// Coupons
router.route('/coupons')
  .get(getCoupons)
  .post(createCoupon);
router.route('/coupons/:id')
  .put(updateCoupon)
  .delete(deleteCoupon);

// Reviews
router.get('/reviews', getReviews);
router.route('/reviews/:id')
  .put(updateReviewStatus)
  .delete(deleteReview);

// Settings
router.route('/settings')
  .get(getSettings)
  .put(updateSettings);

export default router;
