import mongoose from 'mongoose';
import Order from '../models/orderModel.js';
import Coupon from '../models/couponModel.js';
import Counter from '../models/counterModel.js';
import Setting from '../models/settingModel.js';
import User from '../models/userModel.js';
import { validateAndCalculateStock, decrementStock, restoreStock } from '../services/inventoryService.js';
import { createPayment, verifyPayment } from '../services/paymentService.js';
import { sendEmail } from '../services/emailService.js';

const PAYMENT_CURRENCY = process.env.PAYMENT_CURRENCY || 'USD';
const CURRENCY_SYMBOL = PAYMENT_CURRENCY === 'INR' ? '₹' : '$';

export const calculateShippingCharge = (items, subtotal, settings) => {
  const itemShipping = items.reduce((acc, item) => acc + (item.shippingCharge || 0) * item.qty, 0);
  if (settings && settings.freeShippingThreshold > 0 && subtotal >= settings.freeShippingThreshold) {
    return 0;
  }
  if (itemShipping > 0) {
    return itemShipping;
  }
  return settings?.defaultShippingCharge || 0;
};

// @desc    Get public shipping configuration
// @route   GET /api/orders/shipping-config
// @access  Public
export const getShippingConfig = async (req, res, next) => {
  try {
    const settings = await Setting.findOne().lean();
    res.json({
      defaultShippingCharge: settings?.defaultShippingCharge ?? 10,
      freeShippingThreshold: settings?.freeShippingThreshold ?? 50,
      currency: PAYMENT_CURRENCY,
      currencySymbol: CURRENCY_SYMBOL,
      banners: (settings?.banners || []).filter((b) => b.isActive),
      flashSale: settings?.flashSale?.isActive ? settings.flashSale : null
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
export const addOrderItems = async (req, res, next) => {
  try {
    const {
      orderItems,
      shippingAddress,
      paymentMethod,
      couponCode,
      redeemPoints = 0,
    } = req.body;

    if (!orderItems || orderItems.length === 0) {
      res.status(400);
      throw new Error('No order items');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // 1. Validate Stock and Calculate Subtotal
      const { subtotal, validatedItems } = await validateAndCalculateStock(orderItems, session);

      // 2. Validate Coupon and Calculate Discount
      let discount = 0;
      let couponAppliedId = null;

      if (couponCode) {
        const coupon = await Coupon.findOne({ code: couponCode, isActive: true }).session(session);
        if (!coupon) throw new Error('Invalid or inactive coupon code');
        if (new Date() < new Date(coupon.startDate)) throw new Error('Coupon is not yet active');
        if (new Date() > new Date(coupon.expiryDate)) throw new Error('Coupon has expired');
        if (coupon.usedCount >= coupon.usageLimit) throw new Error('Coupon usage limit reached');
        if (subtotal < coupon.minOrderAmount) throw new Error(`Minimum order amount of $${coupon.minOrderAmount} required`);

        discount = coupon.discountType === 'Percentage' 
          ? (subtotal * coupon.discountValue) / 100 
          : coupon.discountValue;

        if (coupon.maxDiscount && discount > coupon.maxDiscount) {
          discount = coupon.maxDiscount;
        }

        // Increment coupon usage
        coupon.usedCount += 1;
        await coupon.save({ session });
        couponAppliedId = coupon._id;
      }

      // 3. Calculate Final Totals using Store Settings & Loyalty Points
      const settings = await Setting.findOne().session(session);
      const shippingCharge = calculateShippingCharge(validatedItems, subtotal, settings);

      let pointsDiscount = 0;
      let pointsToDeduct = 0;
      const userDoc = await User.findById(req.user._id).session(session);
      if (redeemPoints > 0 && userDoc && userDoc.loyaltyPoints >= redeemPoints) {
        // 10 loyalty points = $1 discount, capped at remaining subtotal
        const maxDiscount = Math.max(0, subtotal - discount);
        pointsDiscount = Math.min(maxDiscount, Math.floor(redeemPoints / 10));
        pointsToDeduct = pointsDiscount * 10;
      }

      const totalDiscount = discount + pointsDiscount;
      const total = Math.max(0, subtotal - totalDiscount + shippingCharge);

      if (userDoc) {
        const earnedPoints = Math.floor(total / 10);
        userDoc.loyaltyPoints = Math.max(0, (userDoc.loyaltyPoints || 0) - pointsToDeduct) + earnedPoints;
        await userDoc.save({ session });
      }

      // 4. Generate Order ID
      const counter = await Counter.findByIdAndUpdate(
        { _id: 'orderId' },
        { $inc: { seq: 1 } },
        { new: true, upsert: true, session }
      );
      
      // Initialize to 100 if it was just created (starts at 1 in some MongoDB versions with upsert)
      let currentOrderId = counter.seq;
      if (currentOrderId < 100) {
        currentOrderId = 100;
        counter.seq = 100;
        await counter.save({ session });
      }

      // 5. Create Order
      const order = new Order({
        user: req.user._id,
        orderId: currentOrderId,
        items: validatedItems,
        shippingAddress,
        paymentMethod,
        subtotal,
        discount: totalDiscount,
        couponApplied: couponAppliedId,
        shippingCharge,
        total,
      });

      const createdOrder = await order.save({ session });

      // 6. Update Inventory
      await decrementStock(validatedItems, session);

      // 7. Handle Payment logic
      if (paymentMethod === 'Online Payment') {
        const paymentResult = await createPayment(total, PAYMENT_CURRENCY);
        createdOrder.paymentResult = { id: paymentResult.id, status: 'Initiated' };
        await createdOrder.save({ session });
      }

      await session.commitTransaction();
      session.endSession();

      // Send email if it's COD. Online payment sends after verifyPayment.
      if (paymentMethod === 'Cash on Delivery') {
        const getOrdinalSuffix = (i) => {
          const j = i % 10, k = i % 100;
          if (j === 1 && k !== 11) return i + "st";
          if (j === 2 && k !== 12) return i + "nd";
          if (j === 3 && k !== 13) return i + "rd";
          return i + "th";
        };
        const itemsHtml = validatedItems.map(item => `
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #eee;">
              <strong>${item.name}</strong><br/>
              ${item.size ? `<small>Size: ${item.size}</small>` : ''}
              ${typeof item.imageIndex === 'number' ? `<small style="margin-left:8px; color: #666;">[${getOrdinalSuffix(item.imageIndex + 1)} Image]</small>` : ''}
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.qty}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${CURRENCY_SYMBOL}${(item.price * item.qty).toFixed(2)}</td>
          </tr>
        `).join('');
        
        const html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <div style="text-align: center; padding: 20px; background-color: #4f46e5; color: white; border-radius: 8px 8px 0 0;">
              <h1 style="margin: 0; font-size: 24px;">Order Confirmed!</h1>
            </div>
            <div style="padding: 20px; background-color: #f9fafb; border: 1px solid #eee; border-top: none;">
              <p>Hi ${req.user.name},</p>
              <p>Thank you for shopping with AllinOne Store! Your Cash on Delivery order <strong>#${createdOrder.orderId}</strong> has been confirmed.</p>
              
              <h3 style="margin-top: 30px; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px;">Order Details</h3>
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                <thead>
                  <tr style="background-color: #f3f4f6; text-align: left;">
                    <th style="padding: 12px;">Item</th>
                    <th style="padding: 12px; text-align: center;">Qty</th>
                    <th style="padding: 12px; text-align: right;">Price</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2" style="padding: 12px; text-align: right;"><strong>Subtotal</strong></td>
                    <td style="padding: 12px; text-align: right;">${CURRENCY_SYMBOL}${createdOrder.subtotal.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colspan="2" style="padding: 12px; text-align: right;"><strong>Shipping</strong></td>
                    <td style="padding: 12px; text-align: right;">${CURRENCY_SYMBOL}${createdOrder.shippingCharge.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colspan="2" style="padding: 12px; text-align: right; font-size: 18px;"><strong>Total</strong></td>
                    <td style="padding: 12px; text-align: right; font-size: 18px;"><strong>${CURRENCY_SYMBOL}${createdOrder.total.toFixed(2)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        `;
        
        sendEmail({
          to: req.user.email,
          subject: `Order Confirmation #${createdOrder.orderId}`,
          html
        }).catch(err => console.error("Email send failed:", err));
      }

      res.status(201).json({
        success: true,
        data: createdOrder
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      res.status(400);
      throw error;
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel an order
// @route   PUT /api/orders/:id/cancel
// @access  Private
export const cancelOrder = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(req.params.id).session(session);

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (order.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(401);
      throw new Error('Not authorized');
    }

    if (order.orderStatus !== 'Pending') {
      res.status(400);
      throw new Error(`Order cannot be cancelled once it is ${order.orderStatus}.`);
    }

    order.orderStatus = 'Cancelled';
    
    if (order.paymentStatus === 'Completed') {
       order.paymentStatus = 'Refunded';
       // In real-world, call paymentService.processRefund() here
    }

    await order.save({ session });

    // Restore inventory
    await restoreStock(order.items, session);

    await session.commitTransaction();
    session.endSession();

    res.json({ success: true, message: 'Order cancelled successfully', data: order });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// @desc    Verify order payment from Razorpay
// @route   POST /api/orders/:id/verify-payment
// @access  Private
export const verifyOrderPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const orderId = req.params.id;

    const order = await Order.findById(orderId);

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (order.user.toString() !== req.user._id.toString()) {
      res.status(401);
      throw new Error('Not authorized to verify this order');
    }

    const verificationResult = await verifyPayment(razorpay_order_id, razorpay_payment_id, razorpay_signature);

    if (verificationResult.success) {
      order.paymentStatus = 'Completed';
      order.orderStatus = 'Processing'; // Update from Pending to Processing
      order.paymentResult = {
        id: razorpay_payment_id,
        status: 'Completed',
        update_time: new Date().toISOString(),
      };

      const updatedOrder = await order.save();

      const getOrdinalSuffix = (i) => {
        const j = i % 10, k = i % 100;
        if (j === 1 && k !== 11) return i + "st";
        if (j === 2 && k !== 12) return i + "nd";
        if (j === 3 && k !== 13) return i + "rd";
        return i + "th";
      };

      const itemsHtml = order.items.map(item => `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #eee;">
            <strong>${item.name}</strong><br/>
            ${item.size ? `<small>Size: ${item.size}</small>` : ''}
            ${typeof item.imageIndex === 'number' ? `<small style="margin-left:8px; color: #666;">[${getOrdinalSuffix(item.imageIndex + 1)} Image]</small>` : ''}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.qty}</td>
          <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${CURRENCY_SYMBOL}${(item.price * item.qty).toFixed(2)}</td>
        </tr>
      `).join('');
      
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="text-align: center; padding: 20px; background-color: #4f46e5; color: white; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">Payment Successful & Order Confirmed!</h1>
          </div>
          <div style="padding: 20px; background-color: #f9fafb; border: 1px solid #eee; border-top: none;">
            <p>Hi ${req.user.name},</p>
            <p>We have successfully received your payment! Your order <strong>#${updatedOrder.orderId}</strong> has been confirmed.</p>
            
            <h3 style="margin-top: 30px; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px;">Order Details</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <thead>
                <tr style="background-color: #f3f4f6; text-align: left;">
                  <th style="padding: 12px;">Item</th>
                  <th style="padding: 12px; text-align: center;">Qty</th>
                  <th style="padding: 12px; text-align: right;">Price</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="2" style="padding: 12px; text-align: right;"><strong>Subtotal</strong></td>
                  <td style="padding: 12px; text-align: right;">${CURRENCY_SYMBOL}${updatedOrder.subtotal.toFixed(2)}</td>
                </tr>
                <tr>
                  <td colspan="2" style="padding: 12px; text-align: right;"><strong>Shipping</strong></td>
                  <td style="padding: 12px; text-align: right;">${CURRENCY_SYMBOL}${updatedOrder.shippingCharge.toFixed(2)}</td>
                </tr>
                <tr>
                  <td colspan="2" style="padding: 12px; text-align: right; font-size: 18px;"><strong>Total Paid</strong></td>
                  <td style="padding: 12px; text-align: right; font-size: 18px; color: #16a34a;"><strong>${CURRENCY_SYMBOL}${updatedOrder.total.toFixed(2)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      `;
      
      sendEmail({
        to: req.user.email,
        subject: `Order Confirmation #${updatedOrder.orderId}`,
        html
      }).catch(err => console.error("Email send failed:", err));

      res.json({ success: true, data: updatedOrder });
    } else {
      res.status(400);
      throw new Error('Payment verification failed');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
export const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate(
      'user',
      'name email'
    );

    if (order) {
      // Check if user is admin or the order belongs to the user
      if (req.user.role === 'admin' || order.user._id.toString() === req.user._id.toString()) {
        res.json(order);
      } else {
        res.status(401);
        throw new Error('Not authorized to view this order');
      }
    } else {
      res.status(404);
      throw new Error('Order not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Request a return/refund for a delivered order
// @route   POST /api/orders/:id/return
// @access  Private
export const requestOrderReturn = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      res.status(400);
      throw new Error('Please provide a reason for the return');
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (order.user.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to request return for this order');
    }

    if (order.orderStatus !== 'Delivered') {
      res.status(400);
      throw new Error('Returns can only be requested for delivered orders');
    }

    if (order.returnRequest?.status && order.returnRequest.status !== 'None') {
      res.status(400);
      throw new Error(`Return already ${order.returnRequest.status.toLowerCase()}`);
    }

    order.returnRequest = {
      status: 'Requested',
      reason: reason.trim(),
      requestedAt: new Date()
    };

    const updated = await order.save();
    res.json({ success: true, data: updated, message: 'Return request submitted' });
  } catch (error) {
    next(error);
  }
};
