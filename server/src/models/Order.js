import mongoose from 'mongoose';
import { ORDER_STATUS } from '../config/constants.js';

const { Schema } = mongoose;

/**
 * Line items store a denormalised copy of the product at purchase time. Orders
 * are historical records — they must not mutate when a catalogue entry changes.
 */
const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    image: { type: String },
    sku: { type: String },
    category: { type: String },
    color: { type: String },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    priceUnit: { type: String, default: 'meter' },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const timelineSchema = new Schema(
  {
    status: { type: String, enum: Object.values(ORDER_STATUS), required: true },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 500 },
    by: { type: String, trim: true }, // 'buyer' | 'supplier' | 'system'
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    buyer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /**
     * One order maps to one supplier. A multi-supplier cart is split at
     * checkout so each supplier owns a self-contained fulfilment record.
     */
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },

    items: { type: [orderItemSchema], required: true, validate: (v) => v.length > 0 },

    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },

    shippingInfo: {
      fullName: { type: String, required: true },
      company: String,
      phone: { type: String, required: true },
      email: String,
      line1: { type: String, required: true },
      line2: String,
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      country: { type: String, default: 'India' },
      deliveryNotes: String,
    },

    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
      index: true,
    },
    timeline: { type: [timelineSchema], default: [] },

    expectedDeliveryDate: { type: Date },
    paymentMethod: { type: String, default: 'invoice' }, // payments are out of scope
    placedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ supplier: 1, status: 1, createdAt: -1 });

orderSchema.virtual('itemCount').get(function itemCount() {
  return this.items.reduce((s, i) => s + i.quantity, 0);
});

orderSchema.pre('validate', function ensureOrderNumber(next) {
  if (!this.orderNumber) {
    const d = this.placedAt || new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate()
    ).padStart(2, '0')}`;
    this.orderNumber = `WH-${ymd}-${String(this._id).slice(-6).toUpperCase()}`;
  }
  if (!this.timeline.length) {
    this.timeline = [
      { status: ORDER_STATUS.PENDING, at: this.placedAt || new Date(), by: 'buyer', note: 'Order placed' },
    ];
  }
  next();
});

export const Order = mongoose.model('Order', orderSchema);
export default Order;
