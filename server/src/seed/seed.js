/**
 * Database seeder.
 *
 *   npm run seed         → upsert the demo dataset, leaving other data alone
 *   npm run seed:fresh   → wipe the marketplace collections first
 *
 * Documents are created through Mongoose models rather than inserted directly,
 * so slug generation, SKU assignment, password hashing and the stock/status
 * hooks all run exactly as they do at runtime.
 */

import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import logger from '../utils/logger.js';
import { User } from '../models/User.js';
import { Supplier } from '../models/Supplier.js';
import { Product } from '../models/Product.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { Conversation } from '../models/Conversation.js';
import { ORDER_STATUS, ROLES } from '../config/constants.js';
import { SUPPLIERS } from './data/suppliers.js';
import { PRODUCTS } from './data/products.js';
import { galleryFor } from './data/images.js';

const FRESH = process.argv.includes('--fresh');

const SHIPPING_PER_SUPPLIER = 500;
const TAX_RATE = 0.05;

/** Days-ago helper so seeded history spreads across a believable window. */
const daysAgo = (n, hour = 11) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, Math.floor((n * 17) % 60), 0, 0);
  return d;
};

/* ------------------------------------------------------------------ *
 * Buyers
 * ------------------------------------------------------------------ */

const BUYERS = [
  {
    /** The reviewer's demo login — fully onboarded with order history. */
    name: 'Aarav Mehta',
    email: 'buyer@weavehub.test',
    password: 'Password123',
    phone: '+91 98200 45671',
    onboardingCompleted: true,
    buyerProfile: {
      companyName: 'Loom & Co. Apparel',
      businessType: 'Apparel Brand',
      industry: 'Fashion & Apparel',
      categories: ['cotton', 'linen', 'sustainable'],
      fabricTypes: ['Poplin', 'Twill', 'Jersey'],
      orderQuantityBand: 'medium',
      budgetBand: 'mid',
      gstin: '27AABCL1234M1Z5',
      notes: 'Sourcing for an SS26 resort capsule. GOTS or OEKO-TEX preferred, and we need lead times under two weeks.',
      defaultShipping: {
        fullName: 'Aarav Mehta',
        phone: '+91 98200 45671',
        line1: 'Unit 4, Laxmi Woollen Mills',
        line2: 'Shakti Mills Lane, Mahalaxmi',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400011',
        country: 'India',
      },
    },
  },
  {
    name: 'Priya Nair',
    email: 'designer@weavehub.test',
    password: 'Password123',
    phone: '+91 99400 33218',
    onboardingCompleted: true,
    buyerProfile: {
      companyName: 'Studio Priya Nair',
      businessType: 'Fashion Designer',
      industry: 'Fashion & Apparel',
      categories: ['silk', 'linen'],
      fabricTypes: ['Satin', 'Georgette', 'Organza'],
      orderQuantityBand: 'small',
      budgetBand: 'luxury',
      notes: 'Bridal couture — small cuts, premium silks, colour matching matters more than price.',
      defaultShipping: {
        fullName: 'Priya Nair',
        phone: '+91 99400 33218',
        line1: '12 Kasturba Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
        country: 'India',
      },
    },
  },
  {
    /** Left un-onboarded on purpose, to demo the conversational setup flow. */
    name: 'Vikram Shah',
    email: 'newbuyer@weavehub.test',
    password: 'Password123',
    phone: '+91 98330 71120',
    onboardingCompleted: false,
    buyerProfile: {},
  },
];

/* ------------------------------------------------------------------ *
 * Order plans — referenced by product name so the data stays readable
 * ------------------------------------------------------------------ */

const ORDER_PLANS = [
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'meridian',
    placedAgo: 34,
    status: ORDER_STATUS.COMPLETED,
    lines: [
      { product: 'Organic Cotton Poplin 120 GSM', quantity: 1200, color: 'Sky' },
      { product: 'Cotton Twill 240 GSM', quantity: 600, color: 'Khaki' },
    ],
    trail: [
      [ORDER_STATUS.PENDING, 34, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 33, 'Confirmed, yarn allocated', 'supplier'],
      [ORDER_STATUS.PREPARING, 30, 'Weaving in progress', 'supplier'],
      [ORDER_STATUS.READY, 25, 'Rolls packed, 12 bales', 'supplier'],
      [ORDER_STATUS.COMPLETED, 22, 'Delivered and signed for', 'supplier'],
    ],
  },
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'aurora',
    placedAgo: 19,
    status: ORDER_STATUS.COMPLETED,
    lines: [{ product: 'European Flax Linen 165 GSM', quantity: 450, color: 'Natural Flax' }],
    trail: [
      [ORDER_STATUS.PENDING, 19, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 18, 'Accepted — stock available', 'supplier'],
      [ORDER_STATUS.PREPARING, 16, 'Stone wash batch running', 'supplier'],
      [ORDER_STATUS.READY, 12, 'Ready for dispatch from Kochi', 'supplier'],
      [ORDER_STATUS.COMPLETED, 9, 'Delivered', 'supplier'],
    ],
  },
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'shakti',
    placedAgo: 8,
    status: ORDER_STATUS.PREPARING,
    lines: [
      { product: 'Combed Cotton Single Jersey 160 GSM', quantity: 340, color: 'Navy' },
      { product: 'Pique Knit 210 GSM', quantity: 180, color: 'White' },
    ],
    trail: [
      [ORDER_STATUS.PENDING, 8, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 7, 'Accepted — dyeing slot booked', 'supplier'],
      [ORDER_STATUS.PREPARING, 4, 'Knitting done, in dyeing', 'supplier'],
    ],
  },
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'indigo',
    placedAgo: 3,
    status: ORDER_STATUS.ACCEPTED,
    lines: [{ product: 'Comfort Stretch Denim 11oz', quantity: 2400, color: 'Dark Indigo' }],
    trail: [
      [ORDER_STATUS.PENDING, 3, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 2, 'Accepted, scheduled on loom 14', 'supplier'],
    ],
  },
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'polytech',
    placedAgo: 1,
    status: ORDER_STATUS.PENDING,
    lines: [{ product: 'Recycled Polyester Ripstop 70D', quantity: 800, color: 'Olive' }],
    trail: [[ORDER_STATUS.PENDING, 1, 'Order placed', 'buyer']],
  },
  {
    buyer: 'designer@weavehub.test',
    supplier: 'kanchi',
    placedAgo: 12,
    status: ORDER_STATUS.READY,
    lines: [
      { product: 'Pure Mulberry Silk Charmeuse 16mm', quantity: 85, color: 'Ivory' },
      { product: 'Silk Organza 8mm', quantity: 40, color: 'Ivory' },
    ],
    trail: [
      [ORDER_STATUS.PENDING, 12, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 11, 'Accepted — reserved from current lot', 'supplier'],
      [ORDER_STATUS.PREPARING, 8, 'Cutting and inspection', 'supplier'],
      [ORDER_STATUS.READY, 3, 'Packed, awaiting courier pickup', 'supplier'],
    ],
  },
  {
    buyer: 'designer@weavehub.test',
    supplier: 'kanchi',
    placedAgo: 2,
    status: ORDER_STATUS.PENDING,
    lines: [{ product: 'Zari Jacquard Silk Brocade', quantity: 24, color: 'Emerald & Gold' }],
    trail: [[ORDER_STATUS.PENDING, 2, 'Order placed', 'buyer']],
  },
  {
    buyer: 'designer@weavehub.test',
    supplier: 'vardhman',
    placedAgo: 27,
    status: ORDER_STATUS.CANCELLED,
    lines: [{ product: 'Wool Velvet 380 GSM', quantity: 60, color: 'Bottle Green' }],
    trail: [
      [ORDER_STATUS.PENDING, 27, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 26, 'Accepted', 'supplier'],
      [ORDER_STATUS.CANCELLED, 24, 'Cancelled — shade could not be matched to the client sample', 'supplier'],
    ],
  },
  {
    buyer: 'buyer@weavehub.test',
    supplier: 'rajwada',
    placedAgo: 15,
    status: ORDER_STATUS.COMPLETED,
    lines: [{ product: 'Hand Block Print Cotton Sanganeri', quantity: 220, color: 'Indigo on Ivory' }],
    trail: [
      [ORDER_STATUS.PENDING, 15, 'Order placed', 'buyer'],
      [ORDER_STATUS.ACCEPTED, 14, 'Accepted', 'supplier'],
      [ORDER_STATUS.PREPARING, 12, 'Printing in progress', 'supplier'],
      [ORDER_STATUS.READY, 8, 'Ready', 'supplier'],
      [ORDER_STATUS.COMPLETED, 5, 'Delivered', 'supplier'],
    ],
  },
];

/* ------------------------------------------------------------------ *
 * Seed steps
 * ------------------------------------------------------------------ */

async function wipe() {
  logger.warn('--fresh: clearing marketplace collections');
  await Promise.all([
    User.deleteMany({}),
    Supplier.deleteMany({}),
    Product.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    Conversation.deleteMany({}),
  ]);
}

async function seedSuppliers() {
  const bySupplierKey = new Map();

  for (const def of SUPPLIERS) {
    const { key, user: userDef, ...profile } = def;

    let user = await User.findOne({ email: userDef.email });
    if (!user) {
      user = await User.create({ ...userDef, role: ROLES.SUPPLIER, onboardingCompleted: true });
    }

    let supplier = await Supplier.findOne({ user: user._id });
    if (!supplier) supplier = new Supplier({ user: user._id, businessName: profile.businessName });

    Object.assign(supplier, profile, { onboardingCompleted: true });
    await supplier.save();

    bySupplierKey.set(key, supplier);
  }

  logger.success(`Suppliers ready: ${bySupplierKey.size}`);
  return bySupplierKey;
}

async function seedProducts(suppliersByKey) {
  const byName = new Map();
  let created = 0;
  let skipped = 0;

  for (const [key, list] of Object.entries(PRODUCTS)) {
    const supplier = suppliersByKey.get(key);
    if (!supplier) {
      logger.warn(`No supplier for product group "${key}" — skipping ${list.length} products`);
      continue;
    }

    for (const [index, def] of list.entries()) {
      const existing = await Product.findOne({ name: def.name, supplier: supplier._id });
      if (existing) {
        byName.set(def.name, existing);
        skipped += 1;
        continue;
      }

      const product = await Product.create({
        ...def,
        supplier: supplier._id,
        images: galleryFor(def.category, index, def.name),
        leadTimeDays: def.leadTimeDays ?? supplier.leadTimeDays,
        priceUnit: def.priceUnit ?? 'meter',
      });

      byName.set(def.name, product);
      created += 1;
    }
  }

  logger.success(`Products ready: ${created} created, ${skipped} already present`);
  return byName;
}

async function seedBuyers() {
  const byEmail = new Map();

  for (const def of BUYERS) {
    let user = await User.findOne({ email: def.email });
    if (!user) {
      user = await User.create({ ...def, role: ROLES.BUYER });
    }
    await Cart.findOneAndUpdate(
      { user: user._id },
      { $setOnInsert: { user: user._id, items: [] } },
      { upsert: true }
    );
    byEmail.set(def.email, user);
  }

  logger.success(`Buyers ready: ${byEmail.size}`);
  return byEmail;
}

async function seedOrders(buyersByEmail, suppliersByKey, productsByName) {
  if ((await Order.countDocuments()) > 0) {
    logger.info('Orders already present — skipping order seed');
    return 0;
  }

  let created = 0;

  for (const plan of ORDER_PLANS) {
    const buyer = buyersByEmail.get(plan.buyer);
    const supplier = suppliersByKey.get(plan.supplier);
    if (!buyer || !supplier) continue;

    const items = [];
    for (const line of plan.lines) {
      const product = productsByName.get(line.product);
      if (!product) {
        logger.warn(`Order references unknown product "${line.product}" — line dropped`);
        continue;
      }
      const unitPrice = product.priceForQuantity(line.quantity);
      items.push({
        product: product._id,
        name: product.name,
        image: product.images?.[0]?.url,
        sku: product.sku,
        category: product.category,
        color: line.color,
        quantity: line.quantity,
        unitPrice,
        priceUnit: product.priceUnit,
        lineTotal: Math.round(unitPrice * line.quantity * 100) / 100,
      });
    }
    if (!items.length) continue;

    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    const total = Math.round((subtotal + SHIPPING_PER_SUPPLIER + tax) * 100) / 100;

    const placedAt = daysAgo(plan.placedAgo);
    const shipping = buyer.buyerProfile?.defaultShipping ?? {};
    const expected = new Date(placedAt);
    expected.setDate(expected.getDate() + (supplier.leadTimeDays || 10) + 3);

    await Order.create({
      buyer: buyer._id,
      supplier: supplier._id,
      items,
      subtotal,
      shippingFee: SHIPPING_PER_SUPPLIER,
      tax,
      total,
      status: plan.status,
      placedAt,
      createdAt: placedAt,
      expectedDeliveryDate: expected,
      shippingInfo: {
        fullName: shipping.fullName || buyer.name,
        company: buyer.buyerProfile?.companyName,
        phone: shipping.phone || buyer.phone || '+91 90000 00000',
        email: buyer.email,
        line1: shipping.line1 || 'Warehouse 3, Textile Park',
        line2: shipping.line2,
        city: shipping.city || 'Mumbai',
        state: shipping.state || 'Maharashtra',
        pincode: shipping.pincode || '400011',
        country: 'India',
      },
      timeline: plan.trail.map(([status, ago, note, by]) => ({
        status,
        at: daysAgo(ago, 14),
        note,
        by,
      })),
    });

    created += 1;
  }

  logger.success(`Orders ready: ${created}`);
  return created;
}

/** Puts a couple of lines in the demo buyer's cart so the flow starts mid-journey. */
async function seedCart(buyersByEmail, productsByName) {
  const buyer = buyersByEmail.get('buyer@weavehub.test');
  if (!buyer) return;

  const cart = await Cart.findOne({ user: buyer._id });
  if (!cart || cart.items.length) return;

  const picks = [
    { name: 'Double Gauze Muslin 130 GSM', quantity: 320, color: 'Oat' },
    { name: 'Linen Cotton Blend 145 GSM', quantity: 500, color: 'Sage' },
  ];

  for (const pick of picks) {
    const product = productsByName.get(pick.name);
    if (!product) continue;
    cart.items.push({
      product: product._id,
      supplier: product.supplier,
      quantity: pick.quantity,
      color: pick.color,
      unitPrice: product.priceForQuantity(pick.quantity),
      priceUnit: product.priceUnit,
    });
  }

  await cart.save();
  logger.success(`Demo cart seeded with ${cart.items.length} line(s)`);
}

/* ------------------------------------------------------------------ *
 * Runner
 * ------------------------------------------------------------------ */

async function run() {
  await connectDB();
  if (FRESH) await wipe();

  const suppliersByKey = await seedSuppliers();
  const productsByName = await seedProducts(suppliersByKey);
  const buyersByEmail = await seedBuyers();
  await seedOrders(buyersByEmail, suppliersByKey, productsByName);
  await seedCart(buyersByEmail, productsByName);

  const [products, available, orders] = await Promise.all([
    Product.countDocuments(),
    Product.countDocuments({ status: 'available' }),
    Order.countDocuments(),
  ]);

  logger.success('\n─────────────────────────────────────────────');
  logger.success(' WeaveHub seed complete');
  logger.success('─────────────────────────────────────────────');
  logger.info(` Suppliers  ${suppliersByKey.size}`);
  logger.info(` Products   ${products} (${available} available to buy)`);
  logger.info(` Orders     ${orders}`);
  logger.info('\n Demo logins — password for every account: Password123');
  logger.info('   Buyer     buyer@weavehub.test      (onboarded, has orders)');
  logger.info('   Buyer     newbuyer@weavehub.test   (fresh — shows AI onboarding)');
  logger.info('   Supplier  supplier@weavehub.test   (Meridian Mills)');
  logger.info('   Supplier  kanchi@weavehub.test     (Kanchipuram Silk House)');
  logger.success('─────────────────────────────────────────────\n');

  await disconnectDB();
}

run().catch(async (err) => {
  logger.error('Seed failed:', err);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
