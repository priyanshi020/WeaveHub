import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ORDER_STATUS, PRODUCT_STATUS } from '../config/constants.js';
import { CART_POPULATE } from './cart.controller.js';

const SHIPPING_PER_SUPPLIER = 500;
const TAX_RATE = 0.05;

/**
 * Places an order from the buyer's cart.
 *
 * A cart may span several suppliers, so it is split into one order per supplier
 * — each supplier only ever sees, and can only ever act on, their own lines.
 * Stock is decremented as part of the same transaction where the deployment
 * supports it; on a standalone mongod it falls back to sequential writes.
 */
export const placeOrder = asyncHandler(async (req, res) => {
  const { shippingInfo, notes } = req.body;

  const cart = await Cart.findOne({ user: req.user._id }).populate(CART_POPULATE);
  if (!cart || cart.items.length === 0) throw ApiError.badRequest('Your cart is empty');

  const liveItems = cart.items.filter((i) => i.product);
  if (!liveItems.length) throw ApiError.badRequest('Your cart is empty');

  // Validate every line before writing anything — partial checkouts are worse
  // than a clear rejection the buyer can act on.
  const problems = [];
  for (const item of liveItems) {
    const p = item.product;
    if (p.status !== PRODUCT_STATUS.AVAILABLE) problems.push(`${p.name} is no longer available`);
    else if (p.stock < item.quantity) {
      problems.push(`${p.name}: only ${p.stock} ${p.priceUnit}s in stock (you asked for ${item.quantity})`);
    }
  }
  if (problems.length) throw ApiError.badRequest('Some items need attention', problems);

  const bySupplier = new Map();
  for (const item of liveItems) {
    const key = String(item.supplier);
    if (!bySupplier.has(key)) bySupplier.set(key, []);
    bySupplier.get(key).push(item);
  }

  const session = await mongoose.startSession();
  let createdOrders = [];
  let usedTransaction = false;

  const doWork = async (opts = {}) => {
    const orders = [];
    for (const [supplierId, items] of bySupplier) {
      const orderItems = items.map((i) => ({
        product: i.product._id,
        name: i.product.name,
        image: i.product.images?.[0]?.url,
        sku: i.product.sku,
        category: i.product.category,
        color: i.color,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        priceUnit: i.priceUnit,
        lineTotal: Math.round(i.unitPrice * i.quantity * 100) / 100,
      }));

      const subtotal = orderItems.reduce((s, i) => s + i.lineTotal, 0);
      const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
      const total = Math.round((subtotal + SHIPPING_PER_SUPPLIER + tax) * 100) / 100;

      const maxLead = Math.max(...items.map((i) => i.product.leadTimeDays || 7));
      const expected = new Date();
      expected.setDate(expected.getDate() + maxLead + 3);

      const [order] = await Order.create(
        [
          {
            buyer: req.user._id,
            supplier: supplierId,
            items: orderItems,
            subtotal,
            shippingFee: SHIPPING_PER_SUPPLIER,
            tax,
            total,
            shippingInfo: { ...shippingInfo, deliveryNotes: notes },
            expectedDeliveryDate: expected,
            status: ORDER_STATUS.PENDING,
          },
        ],
        opts
      );

      for (const i of items) {
        await Product.updateOne(
          { _id: i.product._id },
          { $inc: { stock: -i.quantity, ordersCount: 1 } },
          opts
        );
      }

      orders.push(order);
    }
    return orders;
  };

  try {
    await session.withTransaction(async () => {
      createdOrders = await doWork({ session });
      await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } }, { session });
    });
    usedTransaction = true;
  } catch (err) {
    // Transactions need a replica set. A standalone mongod (the common local
    // dev setup) reports this rather than a genuine write failure.
    const noReplicaSet =
      /Transaction numbers are only allowed|replica set|not supported/i.test(err?.message || '');
    if (!noReplicaSet) throw err;

    createdOrders = await doWork();
    await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  } finally {
    await session.endSession();
  }

  // Re-read so the response carries populated supplier details.
  const populated = await Order.find({ _id: { $in: createdOrders.map((o) => o._id) } })
    .populate('supplier', 'businessName slug logoUrl contact address leadTimeDays')
    .lean();

  res.status(201).json({
    success: true,
    message:
      populated.length > 1
        ? `${populated.length} orders placed — one per supplier`
        : 'Order placed successfully',
    data: { orders: populated, atomic: usedTransaction },
  });
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 10);

  const filter = { buyer: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.scope === 'active') {
    filter.status = { $nin: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED] };
  } else if (req.query.scope === 'past') {
    filter.status = { $in: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED] };
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('supplier', 'businessName slug logoUrl contact address')
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: orders,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const getMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, buyer: req.user._id })
    .populate('supplier', 'businessName slug logoUrl contact address operatingHours leadTimeDays')
    .lean();
  if (!order) throw ApiError.notFound('Order not found');
  res.json({ success: true, data: order });
});

/** Buyers may cancel only while the supplier has not yet prepared the goods. */
export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, buyer: req.user._id });
  if (!order) throw ApiError.notFound('Order not found');

  if (![ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED].includes(order.status)) {
    throw ApiError.badRequest(
      'This order is already being prepared — contact the supplier to make changes'
    );
  }

  order.status = ORDER_STATUS.CANCELLED;
  order.timeline.push({
    status: ORDER_STATUS.CANCELLED,
    by: 'buyer',
    note: req.body?.reason || 'Cancelled by buyer',
  });
  await order.save();

  // Return the reserved stock to the suppliers' inventory.
  await Promise.all(
    order.items.map((i) =>
      Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } })
    )
  );

  res.json({ success: true, message: 'Order cancelled', data: order });
});

export const getBuyerStats = asyncHandler(async (req, res) => {
  const [agg] = await Order.aggregate([
    { $match: { buyer: req.user._id } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalSpend: { $sum: '$total' },
        activeOrders: {
          $sum: {
            $cond: [
              { $in: ['$status', [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED]] },
              0,
              1,
            ],
          },
        },
        completedOrders: {
          $sum: { $cond: [{ $eq: ['$status', ORDER_STATUS.COMPLETED] }, 1, 0] },
        },
      },
    },
  ]);

  const recent = await Order.find({ buyer: req.user._id })
    .sort({ createdAt: -1 })
    .limit(5)
    .populate('supplier', 'businessName logoUrl')
    .lean();

  res.json({
    success: true,
    data: {
      totalOrders: agg?.totalOrders ?? 0,
      totalSpend: Math.round((agg?.totalSpend ?? 0) * 100) / 100,
      activeOrders: agg?.activeOrders ?? 0,
      completedOrders: agg?.completedOrders ?? 0,
      recentOrders: recent,
    },
  });
});
