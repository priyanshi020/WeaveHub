import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Supplier } from '../models/Supplier.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { decorateProduct, decorateProducts } from '../utils/serialize.js';
import {
  ORDER_STATUS,
  PRODUCT_STATUS,
  allowedNextStatuses,
  ORDER_STATUS_LABELS,
} from '../config/constants.js';

/* ------------------------------------------------------------------ *
 * Dashboard
 * ------------------------------------------------------------------ */

export const getDashboard = asyncHandler(async (req, res) => {
  const supplierId = req.supplier._id;

  const [productAgg, orderAgg, recentOrders, lowStock, revenueByDay] = await Promise.all([
    Product.aggregate([
      { $match: { supplier: supplierId } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          activeProducts: {
            $sum: { $cond: [{ $eq: ['$status', PRODUCT_STATUS.AVAILABLE] }, 1, 0] },
          },
          outOfStock: {
            $sum: { $cond: [{ $eq: ['$status', PRODUCT_STATUS.OUT_OF_STOCK] }, 1, 0] },
          },
          drafts: { $sum: { $cond: [{ $eq: ['$status', PRODUCT_STATUS.DRAFT] }, 1, 0] } },
          totalStock: { $sum: '$stock' },
          inventoryValue: { $sum: { $multiply: ['$stock', '$price'] } },
        },
      },
    ]),

    Order.aggregate([
      { $match: { supplier: supplierId } },
      { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$total' } } },
    ]),

    Order.find({ supplier: supplierId })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('buyer', 'name email buyerProfile.companyName')
      .lean(),

    // Products at or below their own threshold — the alert a supplier acts on.
    Product.find({
      supplier: supplierId,
      status: { $ne: PRODUCT_STATUS.DRAFT },
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    })
      .select('name slug stock lowStockThreshold priceUnit images status')
      .sort({ stock: 1 })
      .limit(8)
      .lean(),

    Order.aggregate([
      {
        $match: {
          supplier: supplierId,
          status: { $ne: ORDER_STATUS.CANCELLED },
          createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const statusCounts = Object.fromEntries(
    Object.values(ORDER_STATUS).map((s) => [s, 0])
  );
  let totalRevenue = 0;
  let totalOrders = 0;
  for (const row of orderAgg) {
    statusCounts[row._id] = row.count;
    totalOrders += row.count;
    if (row._id !== ORDER_STATUS.CANCELLED) totalRevenue += row.value;
  }

  const p = productAgg[0] || {};

  res.json({
    success: true,
    data: {
      products: {
        total: p.totalProducts ?? 0,
        active: p.activeProducts ?? 0,
        outOfStock: p.outOfStock ?? 0,
        drafts: p.drafts ?? 0,
        totalStock: Math.round(p.totalStock ?? 0),
        inventoryValue: Math.round(p.inventoryValue ?? 0),
      },
      orders: {
        total: totalOrders,
        byStatus: statusCounts,
        pending: statusCounts[ORDER_STATUS.PENDING],
        inProgress:
          statusCounts[ORDER_STATUS.ACCEPTED] +
          statusCounts[ORDER_STATUS.PREPARING] +
          statusCounts[ORDER_STATUS.READY],
        completed: statusCounts[ORDER_STATUS.COMPLETED],
        revenue: Math.round(totalRevenue),
      },
      recentOrders,
      inventoryAlerts: lowStock.map((l) => ({
        ...l,
        id: String(l._id),
        severity: l.stock === 0 ? 'critical' : 'warning',
      })),
      revenueTrend: revenueByDay.map((d) => ({
        date: d._id,
        revenue: Math.round(d.revenue),
        orders: d.orders,
      })),
    },
  });
});

/* ------------------------------------------------------------------ *
 * Inventory
 * ------------------------------------------------------------------ */

export const listMyProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(60, Number(req.query.limit) || 20);

  const filter = { supplier: req.supplier._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) filter.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.lowStock === 'true') filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };

  const sortMap = {
    newest: { createdAt: -1 },
    name: { name: 1 },
    stock_asc: { stock: 1 },
    price_desc: { price: -1 },
    price_asc: { price: 1 },
  };

  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(sortMap[req.query.sort] || sortMap.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: decorateProducts(items),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const getMyProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!product) throw ApiError.notFound('Product not found in your catalogue');
  res.json({ success: true, data: decorateProduct(product) });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create({ ...req.body, supplier: req.supplier._id });
  res.status(201).json({
    success: true,
    message: `${product.name} added to your catalogue`,
    data: decorateProduct(product),
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!product) throw ApiError.notFound('Product not found in your catalogue');

  Object.assign(product, req.body);
  await product.save(); // save() so slug/SKU/stock-status hooks all run
  res.json({ success: true, message: 'Product updated', data: decorateProduct(product) });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!product) throw ApiError.notFound('Product not found in your catalogue');

  // Refuse to delete anything an open order still references — historical
  // orders keep a denormalised copy, but live fulfilment needs the record.
  const openOrders = await Order.countDocuments({
    supplier: req.supplier._id,
    'items.product': product._id,
    status: { $nin: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED] },
  });
  if (openOrders > 0) {
    throw ApiError.conflict(
      `${openOrders} open order(s) include this fabric. Mark it out of stock instead of deleting it.`
    );
  }

  await product.deleteOne();
  res.json({ success: true, message: `${product.name} removed from your catalogue` });
});

export const updateStock = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!product) throw ApiError.notFound('Product not found in your catalogue');

  product.stock = req.body.stock;
  await product.save();
  res.json({ success: true, message: 'Stock updated', data: decorateProduct(product) });
});

export const updateProductStatus = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!product) throw ApiError.notFound('Product not found in your catalogue');

  const { status } = req.body;
  if (status === PRODUCT_STATUS.AVAILABLE && product.stock <= 0) {
    throw ApiError.badRequest('Add stock before marking this fabric available');
  }

  product.status = status;
  await product.save();
  res.json({ success: true, message: 'Availability updated', data: decorateProduct(product) });
});

/** Bulk stock edits from the inventory table — one round trip for many rows. */
export const bulkUpdateStock = asyncHandler(async (req, res) => {
  const updates = req.body.updates || [];
  if (!updates.length) throw ApiError.badRequest('No updates supplied');

  const results = await Promise.all(
    updates.map(async ({ id, stock }) => {
      const product = await Product.findOne({ _id: id, supplier: req.supplier._id });
      if (!product) return { id, ok: false, error: 'Not found' };
      product.stock = Math.max(0, Number(stock) || 0);
      await product.save();
      return { id, ok: true, stock: product.stock, status: product.status };
    })
  );

  res.json({
    success: true,
    message: `${results.filter((r) => r.ok).length} product(s) updated`,
    data: results,
  });
});

/* ------------------------------------------------------------------ *
 * Orders
 * ------------------------------------------------------------------ */

export const listSupplierOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 15);

  const filter = { supplier: req.supplier._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.scope === 'open') {
    filter.status = { $nin: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED] };
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('buyer', 'name email phone buyerProfile.companyName')
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: orders.map((o) => ({ ...o, allowedNextStatuses: allowedNextStatuses(o.status) })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const getSupplierOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, supplier: req.supplier._id })
    .populate('buyer', 'name email phone buyerProfile')
    .lean();
  if (!order) throw ApiError.notFound('Order not found');

  res.json({
    success: true,
    data: { ...order, allowedNextStatuses: allowedNextStatuses(order.status) },
  });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;

  const order = await Order.findOne({ _id: req.params.id, supplier: req.supplier._id });
  if (!order) throw ApiError.notFound('Order not found');

  const allowed = allowedNextStatuses(order.status);
  if (!allowed.includes(status)) {
    throw ApiError.badRequest(
      allowed.length
        ? `An order that is "${ORDER_STATUS_LABELS[order.status]}" can only move to ${allowed
            .map((s) => `"${ORDER_STATUS_LABELS[s]}"`)
            .join(' or ')}`
        : `This order is ${ORDER_STATUS_LABELS[order.status]} and can no longer change`
    );
  }

  order.status = status;
  order.timeline.push({ status, by: 'supplier', note });
  await order.save();

  // A cancelled order releases its reserved stock back to the catalogue.
  if (status === ORDER_STATUS.CANCELLED) {
    await Promise.all(
      order.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } }))
    );
  }

  res.json({
    success: true,
    message: `Order marked ${ORDER_STATUS_LABELS[status]}`,
    data: { ...order.toObject(), allowedNextStatuses: allowedNextStatuses(order.status) },
  });
});

/* ------------------------------------------------------------------ *
 * Profile
 * ------------------------------------------------------------------ */

export const getMyProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.supplier });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.supplier._id);
  const body = req.body;

  const scalar = [
    'businessName',
    'businessType',
    'tagline',
    'description',
    'logoUrl',
    'coverUrl',
    'moq',
    'moqUnit',
    'leadTimeDays',
    'establishedYear',
    'categories',
    'fabricTypes',
    'certifications',
  ];
  for (const key of scalar) if (body[key] !== undefined) supplier[key] = body[key];

  if (body.contact) supplier.contact = { ...supplier.contact?.toObject?.(), ...body.contact };
  if (body.address) supplier.address = { ...supplier.address?.toObject?.(), ...body.address };
  if (body.operatingHours) supplier.operatingHours = body.operatingHours;

  await supplier.save();
  res.json({ success: true, message: 'Business profile updated', data: supplier });
});
