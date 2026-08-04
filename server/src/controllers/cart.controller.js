import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { PRODUCT_STATUS } from '../config/constants.js';

const CART_POPULATE = {
  path: 'items.product',
  select: 'name slug images price priceUnit stock moq status category fabricType bulkTiers supplier',
  populate: { path: 'supplier', select: 'businessName slug logoUrl leadTimeDays' },
};

async function loadCart(userId) {
  let cart = await Cart.findOne({ user: userId }).populate(CART_POPULATE);
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
}

/**
 * Presents the cart grouped by supplier — this mirrors how it is split into
 * separate orders at checkout, so buyers see the real fulfilment shape upfront.
 */
function serialiseCart(cart) {
  const items = cart.items
    .filter((i) => i.product) // drop lines whose product was deleted by its supplier
    .map((i) => {
      const p = i.product;
      const lineTotal = i.unitPrice * i.quantity;
      const availableStock = p.stock ?? 0;
      return {
        id: String(i._id),
        productId: String(p._id),
        name: p.name,
        slug: p.slug,
        image: p.images?.[0]?.url ?? null,
        category: p.category,
        fabricType: p.fabricType,
        color: i.color,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        priceUnit: i.priceUnit,
        lineTotal,
        moq: p.moq,
        stock: availableStock,
        supplier: p.supplier
          ? { id: String(p.supplier._id), businessName: p.supplier.businessName, slug: p.supplier.slug, logoUrl: p.supplier.logoUrl, leadTimeDays: p.supplier.leadTimeDays }
          : null,
        /* Surfaced as warnings rather than hard errors so the cart still renders. */
        issues: [
          p.status !== PRODUCT_STATUS.AVAILABLE && 'This fabric is currently unavailable',
          availableStock < i.quantity && `Only ${availableStock} ${i.priceUnit}s left in stock`,
          i.quantity < (p.moq ?? 1) && `Supplier MOQ is ${p.moq} ${i.priceUnit}s`,
          i.unitPrice !== p.price && 'Price has changed since you added this',
        ].filter(Boolean),
      };
    });

  const groups = new Map();
  for (const item of items) {
    const key = item.supplier?.id || 'unknown';
    if (!groups.has(key)) groups.set(key, { supplier: item.supplier, items: [], subtotal: 0 });
    const g = groups.get(key);
    g.items.push(item);
    g.subtotal += item.lineTotal;
  }

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const shippingFee = subtotal > 0 ? groups.size * 500 : 0; // flat per-supplier freight
  const tax = Math.round(subtotal * 0.05 * 100) / 100; // 5% GST on textiles

  return {
    id: String(cart._id),
    items,
    groups: [...groups.values()],
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    lineCount: items.length,
    subtotal: Math.round(subtotal * 100) / 100,
    shippingFee,
    tax,
    total: Math.round((subtotal + shippingFee + tax) * 100) / 100,
    hasIssues: items.some((i) => i.issues.length > 0),
  };
}

export const getCart = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user._id);
  res.json({ success: true, data: serialiseCart(cart) });
});

export const addItem = asyncHandler(async (req, res) => {
  const { productId, quantity = 1, color } = req.body;

  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('That fabric is no longer listed');
  if (product.status === PRODUCT_STATUS.DRAFT) throw ApiError.badRequest('That fabric is not available');

  const qty = Math.max(1, Number(quantity));
  if (qty < product.moq) {
    throw ApiError.badRequest(
      `This supplier requires a minimum order of ${product.moq} ${product.priceUnit}s`
    );
  }

  const cart = await Cart.findOneAndUpdate(
    { user: req.user._id },
    { $setOnInsert: { user: req.user._id } },
    { new: true, upsert: true }
  );

  // Same product + same colour merges into one line rather than duplicating.
  const existing = cart.items.find(
    (i) => String(i.product) === String(product._id) && (i.color || '') === (color || '')
  );

  if (existing) {
    existing.quantity += qty;
    existing.unitPrice = product.priceForQuantity(existing.quantity);
  } else {
    cart.items.push({
      product: product._id,
      supplier: product.supplier,
      quantity: qty,
      color,
      unitPrice: product.priceForQuantity(qty),
      priceUnit: product.priceUnit,
    });
  }

  await cart.save();
  await cart.populate(CART_POPULATE);

  res.status(201).json({
    success: true,
    message: `${product.name} added to cart`,
    data: serialiseCart(cart),
  });
});

export const updateItem = asyncHandler(async (req, res) => {
  const { quantity, color } = req.body;
  const cart = await loadCart(req.user._id);

  const item = cart.items.id(req.params.itemId);
  if (!item) throw ApiError.notFound('That item is not in your cart');

  if (quantity !== undefined) {
    const qty = Math.max(1, Number(quantity));
    const product = await Product.findById(item.product);
    if (product && qty < product.moq) {
      throw ApiError.badRequest(`Minimum order for this fabric is ${product.moq} ${product.priceUnit}s`);
    }
    item.quantity = qty;
    // Re-resolve the tier price: crossing a volume break should be reflected.
    if (product) item.unitPrice = product.priceForQuantity(qty);
  }
  if (color !== undefined) item.color = color;

  await cart.save();
  await cart.populate(CART_POPULATE);
  res.json({ success: true, message: 'Cart updated', data: serialiseCart(cart) });
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw ApiError.notFound('That item is not in your cart');

  item.deleteOne();
  await cart.save();
  await cart.populate(CART_POPULATE);
  res.json({ success: true, message: 'Item removed', data: serialiseCart(cart) });
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user._id);
  cart.items = [];
  await cart.save();
  res.json({ success: true, message: 'Cart cleared', data: serialiseCart(cart) });
});

export { serialiseCart, loadCart, CART_POPULATE };
