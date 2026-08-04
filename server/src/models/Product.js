import mongoose from 'mongoose';
import {
  CATEGORY_SLUGS,
  PRICE_UNITS,
  PRODUCT_STATUS,
  WEAVES,
} from '../config/constants.js';

const { Schema } = mongoose;

const colorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, trim: true, default: '#cccccc' },
    inStock: { type: Boolean, default: true },
  },
  { _id: false }
);

const imageSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, trim: true },
  },
  { _id: false }
);

const specsSchema = new Schema(
  {
    composition: { type: String, trim: true }, // "100% Organic Cotton"
    gsm: { type: Number, min: 0 }, // grams per square metre
    width: { type: Number, min: 0 }, // inches
    weave: { type: String, enum: [...WEAVES, ''], default: '' },
    finish: { type: String, trim: true },
    pattern: { type: String, trim: true },
    stretch: { type: String, trim: true },
    shrinkage: { type: String, trim: true },
    careInstructions: { type: String, trim: true },
    countryOfOrigin: { type: String, trim: true, default: 'India' },
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },

    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 180 },
    slug: { type: String, unique: true, index: true, lowercase: true, trim: true },
    sku: { type: String, trim: true, uppercase: true },

    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: CATEGORY_SLUGS,
      index: true,
    },
    fabricType: { type: String, trim: true, index: true },

    description: { type: String, trim: true, maxlength: 5000 },
    shortDescription: { type: String, trim: true, maxlength: 300 },

    images: { type: [imageSchema], default: [] },
    colors: { type: [colorSchema], default: [] },
    specs: { type: specsSchema, default: () => ({}) },
    certifications: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],

    price: { type: Number, required: [true, 'Price is required'], min: 0 },
    priceUnit: { type: String, enum: PRICE_UNITS, default: 'meter' },
    compareAtPrice: { type: Number, min: 0 },
    /** Volume breaks, e.g. 500m+ at a lower rate. */
    bulkTiers: {
      type: [
        {
          _id: false,
          minQty: { type: Number, min: 0 },
          price: { type: Number, min: 0 },
        },
      ],
      default: [],
    },

    moq: { type: Number, min: 1, default: 50 },
    stock: { type: Number, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 100 },
    leadTimeDays: { type: Number, min: 0, default: 7 },

    status: {
      type: String,
      enum: Object.values(PRODUCT_STATUS),
      default: PRODUCT_STATUS.AVAILABLE,
      index: true,
    },
    featured: { type: Boolean, default: false, index: true },

    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
    ordersCount: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/* One text index per collection — weight name highest so exact product hits win. */
productSchema.index(
  { name: 'text', description: 'text', tags: 'text', fabricType: 'text' },
  { weights: { name: 10, fabricType: 6, tags: 4, description: 1 }, name: 'product_search' }
);
productSchema.index({ category: 1, status: 1, price: 1 });
productSchema.index({ createdAt: -1 });

productSchema.virtual('inStock').get(function inStock() {
  return this.status === PRODUCT_STATUS.AVAILABLE && this.stock > 0;
});

productSchema.virtual('isLowStock').get(function isLowStock() {
  return this.stock > 0 && this.stock <= this.lowStockThreshold;
});

productSchema.virtual('primaryImage').get(function primaryImage() {
  return this.images?.[0]?.url || null;
});

productSchema.pre('validate', function ensureSlugAndSku(next) {
  if (!this.slug && this.name) {
    const base = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 70);
    this.slug = `${base}-${String(this._id).slice(-6)}`;
  }
  if (!this.sku) {
    this.sku = `WH-${(this.category || 'gen').slice(0, 3).toUpperCase()}-${String(this._id)
      .slice(-6)
      .toUpperCase()}`;
  }
  next();
});

/** Stock and availability must never disagree. */
productSchema.pre('save', function syncStatusWithStock(next) {
  if (this.status !== PRODUCT_STATUS.DRAFT) {
    if (this.stock <= 0) this.status = PRODUCT_STATUS.OUT_OF_STOCK;
    else if (this.status === PRODUCT_STATUS.OUT_OF_STOCK) this.status = PRODUCT_STATUS.AVAILABLE;
  }
  next();
});

/** Resolves the effective unit price for a quantity, honouring bulk tiers. */
productSchema.methods.priceForQuantity = function priceForQuantity(qty) {
  const tier = [...(this.bulkTiers || [])]
    .filter((t) => qty >= t.minQty)
    .sort((a, b) => b.minQty - a.minQty)[0];
  return tier ? tier.price : this.price;
};

export const Product = mongoose.model('Product', productSchema);
export default Product;
