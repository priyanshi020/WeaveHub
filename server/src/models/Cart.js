import mongoose from 'mongoose';

const { Schema } = mongoose;

const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    color: { type: String, trim: true },
    /** Snapshot so a supplier repricing mid-session cannot silently change the cart. */
    unitPrice: { type: Number, required: true, min: 0 },
    priceUnit: { type: String, default: 'meter' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

cartSchema.virtual('subtotal').get(function subtotal() {
  return this.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
});

cartSchema.virtual('itemCount').get(function itemCount() {
  return this.items.reduce((sum, i) => sum + i.quantity, 0);
});

export const Cart = mongoose.model('Cart', cartSchema);
export default Cart;
