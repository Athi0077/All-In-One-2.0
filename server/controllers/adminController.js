import mongoose from 'mongoose';
import Product from '../models/productModel.js';
import Category from '../models/categoryModel.js';
import Order from '../models/orderModel.js';
import User from '../models/userModel.js';
import Coupon from '../models/couponModel.js';
import Review from '../models/reviewModel.js';
import Setting from '../models/settingModel.js';
import AuditLog from '../models/auditLogModel.js';
import { restoreStock } from '../services/inventoryService.js';
import { processRefund } from '../services/paymentService.js';

const logAdminAction = async (adminId, action, entity, entityId, details) => {
  try {
    if (!adminId) return;
    await AuditLog.create({ admin: adminId, action, entity, entityId, details });
  } catch (err) {
    console.error('AuditLog write error:', err.message);
  }
};

const calculateTrend = (current, previous) => {
  if (previous === 0) {
    if (current === 0) return { direction: 'neutral', value: '0.0%' };
    return { direction: 'up', value: '100.0%' };
  }
  const diffPercent = ((current - previous) / previous) * 100;
  return {
    direction: diffPercent >= 0 ? 'up' : 'down',
    value: `${Math.abs(diffPercent).toFixed(1)}%`
  };
};

// ==========================================
// DASHBOARD ANALYTICS
// ==========================================
// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
export const getDashboardStats = async (req, res, next) => {
  try {
    const range = req.query.range || '30d';
    const now = new Date();
    const rangeDaysMap = { '7d': 7, '30d': 30, '90d': 90 };
    const rangeDays = rangeDaysMap[range] || null;
    const rangeStartDate = rangeDays
      ? new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000)
      : null;

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(now.getDate() - 60);

    const activeOrderMatch = {
      orderStatus: { $ne: 'Cancelled' },
      ...(rangeStartDate ? { createdAt: { $gte: rangeStartDate } } : {})
    };

    const [
      totalOrders,
      totalProducts,
      totalCustomers,
      pendingOrders,
      revenueAgg,
      currentPeriodAgg,
      previousPeriodAgg,
      currentProductsCount,
      previousProductsCount,
      currentCustomersCount,
      previousCustomersCount
    ] = await Promise.all([
      Order.countDocuments({ orderStatus: { $ne: 'Cancelled' } }),
      Product.countDocuments(),
      User.countDocuments({ role: 'user' }),
      Order.countDocuments({ orderStatus: 'Pending' }),
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'Cancelled' } } },
        { $group: { _id: null, totalRevenue: { $sum: '$total' } } }
      ]),
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'Cancelled' }, createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'Cancelled' }, createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
        { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }
      ]),
      Product.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      Product.countDocuments({ createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } }),
      User.countDocuments({ role: 'user', createdAt: { $gte: thirtyDaysAgo } }),
      User.countDocuments({ role: 'user', createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } })
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const currentRevenue = currentPeriodAgg[0]?.revenue || 0;
    const previousRevenue = previousPeriodAgg[0]?.revenue || 0;
    const currentOrdersCount = currentPeriodAgg[0]?.orders || 0;
    const previousOrdersCount = previousPeriodAgg[0]?.orders || 0;

    // Low stock products
    const settings = await Setting.findOne() || { lowStockThreshold: 5 };
    const lowStockCount = await Product.countDocuments({ stock: { $lte: settings.lowStockThreshold } });

    // Recent orders
    const recentOrders = await Order.find()
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    // Sales over time (filtered by selected range, sorted chronologically)
    const salesDataDesc = await Order.aggregate([
      { $match: activeOrderMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { _id: -1 } },
      { $limit: rangeDays || 90 }
    ]);
    const salesData = salesDataDesc.reverse();

    // Category-wise Revenue, Payment Breakdown & Coupon Stats
    const [categoryRevenue, paymentBreakdown, couponAgg] = await Promise.all([
      Order.aggregate([
        { $match: activeOrderMatch },
        { $unwind: '$items' },
        {
          $lookup: {
            from: 'products',
            localField: 'items.product',
            foreignField: '_id',
            as: 'prod'
          }
        },
        { $unwind: '$prod' },
        {
          $lookup: {
            from: 'categories',
            localField: 'prod.category',
            foreignField: '_id',
            as: 'cat'
          }
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$cat.name', 'Uncategorized'] },
            revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
            units: { $sum: '$items.qty' }
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 6 }
      ]),
      Order.aggregate([
        { $match: activeOrderMatch },
        {
          $group: {
            _id: '$paymentMethod',
            count: { $sum: 1 },
            revenue: { $sum: '$total' }
          }
        }
      ]),
      Order.aggregate([
        { $match: activeOrderMatch },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            ordersWithCoupon: {
              $sum: { $cond: [{ $gt: ['$discount', 0] }, 1, 0] }
            },
            totalDiscountGiven: { $sum: '$discount' }
          }
        }
      ])
    ]);

    const couponSummary = couponAgg[0] || {
      totalOrders: 0,
      ordersWithCoupon: 0,
      totalDiscountGiven: 0
    };
    const couponConversionRate = couponSummary.totalOrders > 0
      ? Number(((couponSummary.ordersWithCoupon / couponSummary.totalOrders) * 100).toFixed(1))
      : 0;

    // Top Products by actual units sold (fallback to most reviewed if no orders yet)
    const topProductsAgg = await Order.aggregate([
      { $match: { orderStatus: { $ne: 'Cancelled' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          unitsSold: { $sum: '$items.qty' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } }
        }
      },
      { $sort: { unitsSold: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $project: {
          _id: '$product._id',
          name: '$product.name',
          price: '$product.price',
          stock: '$product.stock',
          images: '$product.images',
          unitsSold: 1,
          revenue: 1
        }
      }
    ]);
    const topProducts = topProductsAgg.length > 0
      ? topProductsAgg
      : await Product.find().sort({ numReviews: -1 }).limit(5);

    res.json({
      totalRevenue,
      totalOrders,
      totalProducts,
      totalCustomers,
      pendingOrders,
      lowStockCount,
      recentOrders,
      salesData,
      topProducts,
      categoryRevenue: categoryRevenue.map((c) => ({ name: c._id, revenue: Number(c.revenue.toFixed(2)), units: c.units })),
      paymentBreakdown: paymentBreakdown.map((p) => ({ method: p._id, count: p.count, revenue: Number(p.revenue.toFixed(2)) })),
      couponStats: {
        ordersWithCoupon: couponSummary.ordersWithCoupon,
        totalDiscountGiven: Number((couponSummary.totalDiscountGiven || 0).toFixed(2)),
        conversionRate: couponConversionRate
      },
      trends: {
        revenue: calculateTrend(currentRevenue, previousRevenue),
        orders: calculateTrend(currentOrdersCount, previousOrdersCount),
        products: calculateTrend(currentProductsCount, previousProductsCount),
        customers: calculateTrend(currentCustomersCount, previousCustomersCount)
      }
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// PRODUCT MANAGEMENT
// ==========================================

// @desc    Get all products (Admin)
// @route   GET /api/admin/products
// @access  Private/Admin
export const getAdminProducts = async (req, res, next) => {
  try {
    const pageSize = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;

    const keyword = req.query.keyword
      ? { name: { $regex: req.query.keyword, $options: 'i' } }
      : {};

    const count = await Product.countDocuments({ ...keyword });
    const products = await Product.find({ ...keyword })
      .populate('category', 'name')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .skip(pageSize * (page - 1));

    res.json({ products, page, pages: Math.ceil(count / pageSize), total: count });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a product
// @route   POST /api/admin/products
// @access  Private/Admin
export const createProduct = async (req, res, next) => {
  try {
    let { name, slug, description, price, discountPrice, shippingCharge, category, brand, colors, sizes, stock, sku, productLink, images, isFeatured, isActive } = req.body;

    if (!slug && name) {
      slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    if (Number(price) < 0 || Number(discountPrice) < 0 || Number(stock) < 0) {
      res.status(400);
      throw new Error('Price and stock cannot be negative');
    }
    
    if (Number(discountPrice) > Number(price)) {
      res.status(400);
      throw new Error('Discount price cannot exceed original price');
    }

    let categoryId = category;
    if (category && !/^[0-9a-fA-F]{24}$/.test(category)) {
      let existingCategory = await Category.findOne({ name: { $regex: new RegExp(`^${category}$`, 'i') } });
      if (!existingCategory) {
        const catSlug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        existingCategory = await Category.create({ name: category, slug: catSlug, description: category });
      }
      categoryId = existingCategory._id;
    }

    const product = new Product({
      name, slug, description, price, discountPrice, shippingCharge: shippingCharge || 0, category: categoryId, brand, colors: colors || [], sizes: sizes || [], stock, sku, productLink: productLink || "", images, isFeatured, isActive
    });

    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
  } catch (error) {
    next(error);
  }
};

// @desc    Update a product
// @route   PUT /api/admin/products/:id
// @access  Private/Admin
export const updateProduct = async (req, res, next) => {
  try {
    let { name, slug, description, price, discountPrice, shippingCharge, category, brand, colors, sizes, stock, sku, productLink, images, isFeatured, isActive } = req.body;

    if (!slug && name) {
      slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    if (Number(price) < 0 || Number(discountPrice) < 0 || Number(stock) < 0) {
      res.status(400);
      throw new Error('Price and stock cannot be negative');
    }

    if (Number(discountPrice) > Number(price)) {
      res.status(400);
      throw new Error('Discount price cannot exceed original price');
    }

    const product = await Product.findById(req.params.id);

    if (product) {
      let categoryId = category;
      if (category && !/^[0-9a-fA-F]{24}$/.test(category)) {
        let existingCategory = await Category.findOne({ name: { $regex: new RegExp(`^${category}$`, 'i') } });
        if (!existingCategory) {
          const catSlug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          existingCategory = await Category.create({ name: category, slug: catSlug, description: category });
        }
        categoryId = existingCategory._id;
      }

      product.name = name;
      product.slug = slug;
      product.description = description;
      product.price = price;
      product.discountPrice = discountPrice;
      product.shippingCharge = shippingCharge || 0;
      product.category = categoryId;
      product.brand = brand;
      product.colors = colors || [];
      product.sizes = sizes || [];
      product.stock = stock;
      product.sku = sku;
      product.productLink = productLink || "";
      if (images && images.length > 0) {
        product.images = images;
      }
      product.isFeatured = isFeatured;
      product.isActive = isActive;

      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a product
// @route   DELETE /api/admin/products/:id
// @access  Private/Admin
export const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      await Product.deleteOne({ _id: product._id });
      res.json({ message: 'Product removed' });
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

// @desc    Create a category
// @route   POST /api/admin/categories
// @access  Private/Admin
export const createCategory = async (req, res, next) => {
  try {
    const category = new Category(req.body);
    const createdCategory = await category.save();
    res.status(201).json(createdCategory);
  } catch (error) {
    next(error);
  }
};

// @desc    Update a category
// @route   PUT /api/admin/categories/:id
// @access  Private/Admin
export const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (category) {
      category.name = req.body.name || category.name;
      category.slug = req.body.slug || category.slug;
      category.description = req.body.description || category.description;
      category.image = req.body.image || category.image;
      category.isActive = req.body.isActive !== undefined ? req.body.isActive : category.isActive;

      const updatedCategory = await category.save();
      res.json(updatedCategory);
    } else {
      res.status(404);
      throw new Error('Category not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a category
// @route   DELETE /api/admin/categories/:id
// @access  Private/Admin
export const deleteCategory = async (req, res, next) => {
  try {
    const productsCount = await Product.countDocuments({ category: req.params.id });
    if (productsCount > 0) {
      res.status(400);
      throw new Error(`Cannot delete category. ${productsCount} products are associated with it.`);
    }

    const category = await Category.findById(req.params.id);
    if (category) {
      await Category.deleteOne({ _id: category._id });
      res.json({ message: 'Category removed' });
    } else {
      res.status(404);
      throw new Error('Category not found');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// ORDER MANAGEMENT
// ==========================================

// @desc    Get all orders
// @route   GET /api/admin/orders
// @access  Private/Admin
export const getAdminOrders = async (req, res, next) => {
  try {
    const pageSize = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;
    
    let query = {};
    if (req.query.status && req.query.status !== 'All') {
      if (req.query.status === 'Return Requested') {
        query['returnRequest.status'] = 'Requested';
      } else {
        query.orderStatus = req.query.status;
      }
    }

    const count = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .skip(pageSize * (page - 1));

    res.json({ orders, page, pages: Math.ceil(count / pageSize), total: count });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status
// @route   PUT /api/admin/orders/:id/status
// @access  Private/Admin
export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (order) {
      const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
      if (!validStatuses.includes(req.body.status)) {
        res.status(400);
        throw new Error('Invalid status');
      }

      const prevStatus = order.orderStatus;
      order.orderStatus = req.body.status;
      const updatedOrder = await order.save();
      await logAdminAction(
        req.user._id,
        'UPDATE_ORDER_STATUS',
        'Order',
        order._id,
        `Order #${order.orderId || order._id}: ${prevStatus} -> ${req.body.status}`
      );
      res.json(updatedOrder);
    } else {
      res.status(404);
      throw new Error('Order not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Bulk update order statuses
// @route   PUT /api/admin/orders/bulk-status
// @access  Private/Admin
export const bulkUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderIds, status } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
    if (!Array.isArray(orderIds) || orderIds.length === 0 || !validStatuses.includes(status)) {
      res.status(400);
      throw new Error('Valid orderIds array and status are required');
    }

    const result = await Order.updateMany(
      { _id: { $in: orderIds } },
      { $set: { orderStatus: status } }
    );

    await logAdminAction(
      req.user._id,
      'BULK_UPDATE_ORDER_STATUS',
      'Order',
      null,
      `Updated ${result.modifiedCount} orders to ${status}`
    );

    res.json({ success: true, modifiedCount: result.modifiedCount });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject a return / refund request
// @route   PUT /api/admin/orders/:id/return
// @access  Private/Admin
export const processOrderReturn = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { decision, adminNote = '' } = req.body; // 'Approved' | 'Rejected'
    if (!['Approved', 'Rejected'].includes(decision)) {
      res.status(400);
      throw new Error('Decision must be Approved or Rejected');
    }

    const order = await Order.findById(req.params.id).session(session);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    order.returnRequest = {
      ...(order.returnRequest?.toObject?.() || order.returnRequest || {}),
      status: decision,
      adminNote,
      processedAt: new Date()
    };

    let refundMessage = '';
    if (decision === 'Approved') {
      order.orderStatus = 'Returned';
      await restoreStock(order.items, session);

      if (order.paymentStatus === 'Completed') {
        if (order.paymentMethod === 'Online Payment' && order.paymentResult?.id) {
          const refundRes = await processRefund(order.paymentResult.id, order.total);
          if (refundRes.success) {
            order.returnRequest.status = 'Refunded';
            order.paymentStatus = 'Refunded';
            refundMessage = ` (Razorpay Refund ID: ${refundRes.refundId})`;
          } else {
            order.paymentStatus = 'Refunded';
            refundMessage = ` (Marked Refunded; gateway note: ${refundRes.error})`;
          }
        } else {
          order.paymentStatus = 'Refunded';
        }
      }
    }

    const updatedOrder = await order.save({ session });
    await session.commitTransaction();
    session.endSession();

    await logAdminAction(
      req.user._id,
      `RETURN_${decision.toUpperCase()}`,
      'Order',
      order._id,
      `Order #${order.orderId || order._id} return ${decision}${refundMessage}`
    );

    res.json({ success: true, data: updatedOrder, message: `Return ${decision}${refundMessage}` });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// ==========================================
// USER MANAGEMENT
// ==========================================

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
export const getAdminUsers = async (req, res, next) => {
  try {
    const pageSize = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;

    const keyword = req.query.keyword
      ? {
          $or: [
            { name: { $regex: req.query.keyword, $options: 'i' } },
            { email: { $regex: req.query.keyword, $options: 'i' } }
          ]
        }
      : {};

    const count = await User.countDocuments({ ...keyword });
    const users = await User.find({ ...keyword })
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .skip(pageSize * (page - 1))
      .lean();

    const userIds = users.map((u) => u._id);
    const clvAgg = await Order.aggregate([
      { $match: { user: { $in: userIds }, orderStatus: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: '$user',
          totalSpent: { $sum: '$total' },
          ordersCount: { $sum: 1 }
        }
      }
    ]);
    const clvMap = new Map(clvAgg.map((c) => [c._id.toString(), c]));
    const enrichedUsers = users.map((u) => ({
      ...u,
      totalSpent: clvMap.get(u._id.toString())?.totalSpent || 0,
      ordersCount: clvMap.get(u._id.toString())?.ordersCount || 0
    }));

    res.json({ users: enrichedUsers, page, pages: Math.ceil(count / pageSize), total: count });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user by ID
// @route   GET /api/admin/users/:id
// @access  Private/Admin
export const getAdminUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password').lean();
    if (user) {
      const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 });
      const totalSpent = orders
        .filter((o) => o.orderStatus !== 'Cancelled')
        .reduce((acc, o) => acc + o.total, 0);
      res.json({ user: { ...user, totalSpent, ordersCount: orders.length }, orders });
    } else {
      res.status(404);
      throw new Error('User not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Block or unblock a user
// @route   PUT /api/admin/users/:id/block
// @access  Private/Admin
export const toggleUserBlock = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }
    if (user._id.toString() === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot block your own admin account');
    }
    user.isBlocked = req.body.isBlocked !== undefined ? Boolean(req.body.isBlocked) : !user.isBlocked;
    await user.save();

    await logAdminAction(
      req.user._id,
      user.isBlocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
      'User',
      user._id,
      `${user.email} isBlocked=${user.isBlocked}`
    );

    res.json({ success: true, isBlocked: user.isBlocked });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user role
// @route   PUT /api/admin/users/:id/role
// @access  Private/Admin
export const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      res.status(400);
      throw new Error('Invalid role');
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }
    if (user._id.toString() === req.user._id.toString() && role !== 'admin') {
      res.status(400);
      throw new Error('You cannot demote your own admin account');
    }
    const prevRole = user.role;
    user.role = role;
    await user.save();

    await logAdminAction(
      req.user._id,
      'UPDATE_USER_ROLE',
      'User',
      user._id,
      `${user.email}: ${prevRole} -> ${role}`
    );

    res.json({ success: true, role: user.role });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// COUPON MANAGEMENT
// ==========================================

export const getCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (req, res, next) => {
  try {
    const coupon = new Coupon(req.body);
    const created = await coupon.save();
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
};

export const updateCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (coupon) {
      res.json(coupon);
    } else {
      res.status(404);
      throw new Error('Coupon not found');
    }
  } catch (error) {
    next(error);
  }
};

export const deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (coupon) {
      res.json({ message: 'Coupon removed' });
    } else {
      res.status(404);
      throw new Error('Coupon not found');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// REVIEW MANAGEMENT
// ==========================================

export const getReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find().populate('user', 'name').populate('product', 'name').sort({ createdAt: -1 });
    res.json(reviews);
  } catch (error) {
    next(error);
  }
};

export const updateReviewStatus = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (review) {
      review.status = req.body.status;
      await review.save();
      res.json(review);
    } else {
      res.status(404);
      throw new Error('Review not found');
    }
  } catch (error) {
    next(error);
  }
};

export const deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (review) {
      res.json({ message: 'Review removed' });
    } else {
      res.status(404);
      throw new Error('Review not found');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// SETTINGS MANAGEMENT
// ==========================================

export const getSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({});
    }
    res.json(settings);
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();
    if (settings) {
      settings.storeName = req.body.storeName || settings.storeName;
      settings.storeDescription = req.body.storeDescription || settings.storeDescription;
      settings.contactEmail = req.body.contactEmail || settings.contactEmail;
      settings.phone = req.body.phone || settings.phone;
      settings.address = req.body.address || settings.address;
      settings.defaultShippingCharge = req.body.defaultShippingCharge !== undefined ? req.body.defaultShippingCharge : settings.defaultShippingCharge;
      settings.freeShippingThreshold = req.body.freeShippingThreshold !== undefined ? req.body.freeShippingThreshold : settings.freeShippingThreshold;
      settings.lowStockThreshold = req.body.lowStockThreshold !== undefined ? req.body.lowStockThreshold : settings.lowStockThreshold;
      
      const updated = await settings.save();
      await logAdminAction(req.user._id, 'UPDATE_SETTINGS', 'Setting', updated._id, 'Updated store settings');
      res.json(updated);
    } else {
      res.status(404);
      throw new Error('Settings not found');
    }
  } catch (error) {
    next(error);
  }
};

// ==========================================
// BULK PRODUCTS, INVENTORY ALERTS, AUDIT LOGS & CMS
// ==========================================

export const bulkUpdateProducts = async (req, res, next) => {
  try {
    const { productIds, isActive, priceDeltaPercent, stockDelta } = req.body;
    if (!Array.isArray(productIds) || productIds.length === 0) {
      res.status(400);
      throw new Error('productIds array is required');
    }

    let modifiedCount = 0;
    const products = await Product.find({ _id: { $in: productIds } });
    for (const p of products) {
      if (typeof isActive === 'boolean') p.isActive = isActive;
      if (typeof priceDeltaPercent === 'number' && priceDeltaPercent !== 0) {
        p.price = Math.max(1, Number((p.price * (1 + priceDeltaPercent / 100)).toFixed(2)));
      }
      if (typeof stockDelta === 'number' && stockDelta !== 0) {
        p.stock = Math.max(0, p.stock + stockDelta);
      }
      await p.save();
      modifiedCount += 1;
    }

    await logAdminAction(
      req.user._id,
      'BULK_UPDATE_PRODUCTS',
      'Product',
      null,
      `Bulk updated ${modifiedCount} products`
    );

    res.json({ success: true, modifiedCount });
  } catch (error) {
    next(error);
  }
};

export const getInventoryAlerts = async (req, res, next) => {
  try {
    const settings = (await Setting.findOne().lean()) || { lowStockThreshold: 5 };
    const threshold = settings.lowStockThreshold ?? 5;
    const products = await Product.find({ stock: { $lte: threshold } })
      .select('name stock price images sku variantStock')
      .sort({ stock: 1 })
      .lean();

    res.json({ threshold, products });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const pageSize = Number(req.query.limit) || 20;
    const page = Number(req.query.page) || 1;
    const filter = {};
    if (req.query.entity && req.query.entity !== 'All') {
      filter.entity = req.query.entity;
    }

    const count = await AuditLog.countDocuments(filter);
    const logs = await AuditLog.find(filter)
      .populate('admin', 'name email')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .skip(pageSize * (page - 1))
      .lean();

    res.json({ logs, page, pages: Math.ceil(count / pageSize), total: count });
  } catch (error) {
    next(error);
  }
};

export const updateCmsSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) settings = await Setting.create({});

    if (Array.isArray(req.body.banners)) {
      settings.banners = req.body.banners;
    }
    if (req.body.flashSale) {
      settings.flashSale = {
        ...(settings.flashSale?.toObject?.() || settings.flashSale || {}),
        ...req.body.flashSale
      };
    }

    const updated = await settings.save();
    await logAdminAction(req.user._id, 'UPDATE_CMS', 'Setting', updated._id, 'Updated banners / flash sale');
    res.json(updated);
  } catch (error) {
    next(error);
  }
};
