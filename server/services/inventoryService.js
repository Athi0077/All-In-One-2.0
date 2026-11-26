import Product from '../models/productModel.js';

const findMatchingVariant = (product, item) => {
  if (!Array.isArray(product.variantStock) || product.variantStock.length === 0) {
    return null;
  }
  const itemSize = (item.size || '').trim().toLowerCase();
  const itemColor = (item.color || '').trim().toLowerCase();

  return product.variantStock.find(
    (v) =>
      (v.size || '').trim().toLowerCase() === itemSize &&
      (v.color || '').trim().toLowerCase() === itemColor
  );
};

/**
 * Validates stock (including variant stock when configured) and calculates subtotal.
 * Should be called inside a MongoDB session transaction to ensure consistency.
 */
export const validateAndCalculateStock = async (orderItems, session) => {
  let subtotal = 0;
  const validatedItems = [];

  for (const item of orderItems) {
    const product = await Product.findById(item.product).session(session);

    if (!product) {
      throw new Error(`Product not found: ${item.name}`);
    }

    if (!product.isActive) {
      throw new Error(`Product is no longer active: ${item.name}`);
    }

    const variant = findMatchingVariant(product, item);
    if (variant) {
      if (variant.stock < item.qty) {
        throw new Error(
          `Insufficient stock for ${item.name} (${[item.size, item.color].filter(Boolean).join(' / ')}). Available: ${variant.stock}`
        );
      }
    } else if (product.stock < item.qty) {
      throw new Error(`Insufficient stock for product: ${item.name}. Available: ${product.stock}`);
    }

    const priceToUse = product.discountPrice > 0 ? product.discountPrice : product.price;
    subtotal += priceToUse * item.qty;

    validatedItems.push({
      ...item,
      price: priceToUse,
      shippingCharge: product.shippingCharge || 0,
    });
  }

  return { subtotal, validatedItems };
};

/**
 * Decrements stock (and matching variantStock entry if present) for the given order items.
 */
export const decrementStock = async (orderItems, session) => {
  for (const item of orderItems) {
    const product = await Product.findById(item.product).session(session);
    if (!product) continue;

    product.stock = Math.max(0, product.stock - item.qty);
    const variant = findMatchingVariant(product, item);
    if (variant) {
      variant.stock = Math.max(0, variant.stock - item.qty);
    }
    await product.save({ session });
  }
};

/**
 * Restores stock (and matching variantStock entry if present) for the given order items.
 */
export const restoreStock = async (orderItems, session) => {
  for (const item of orderItems) {
    const product = await Product.findById(item.product).session(session);
    if (!product) continue;

    product.stock += item.qty;
    const variant = findMatchingVariant(product, item);
    if (variant) {
      variant.stock += item.qty;
    }
    await product.save({ session });
  }
};
