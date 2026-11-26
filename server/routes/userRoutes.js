import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  authUser,
  registerUser,
  getUserProfile,
  updateUserProfile,
  getUserWishlist,
  toggleWishlist,
  getUserCart,
  syncUserCart,
  forgotPassword,
  resetPassword
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please try again after 15 minutes' }
});

router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, authUser);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPassword);
router
  .route('/profile')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);
router
  .route('/wishlist')
  .get(protect, getUserWishlist)
  .post(protect, toggleWishlist);
router
  .route('/cart')
  .get(protect, getUserCart)
  .put(protect, syncUserCart);

export default router;
