import express from 'express';
import {
  getProducts,
  getProductFacets,
  getFeaturedProducts,
  getProductById,
  getProductsByCategory,
  createProductReview,
  getProductReviews,
  getProductAiSummary,
  getRelatedProducts,
  notifyWhenInStock,
  askProductQuestion,
  answerProductQuestion,
  toggleReviewHelpful
} from '../controllers/productController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/').get(getProducts);
router.route('/facets').get(getProductFacets);
router.route('/featured').get(getFeaturedProducts);
router.route('/category/:slug').get(getProductsByCategory);
router.route('/:id').get(getProductById);
router.route('/:id/ai-summary').get(getProductAiSummary);
router.route('/:id/related').get(getRelatedProducts);
router.route('/:id/notify').post(notifyWhenInStock);
router.route('/:id/questions').post(protect, askProductQuestion);
router.route('/:id/questions/:questionId/answer').put(protect, answerProductQuestion);
router.route('/:id/reviews/:reviewId/helpful').put(protect, toggleReviewHelpful);
router.route('/:id/reviews').get(getProductReviews).post(protect, createProductReview);

export default router;
