import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'pending_payment', // created, waiting for payment
  'received', // paid -> "Order Received"
  'in_kitchen', // "In the Kitchen"
  'out_for_delivery', // "Sent to Delivery"
  'delivered',
  'cancelled',
  'payment_failed',
];

/** Allowed admin transitions (keeps the flow realistic). */
export const STATUS_FLOW = {
  received: ['in_kitchen', 'cancelled'],
  in_kitchen: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
  pending_payment: ['cancelled'],
  payment_failed: ['cancelled'],
};

// Snapshot of an ingredient at order time (name + colour for the pizza preview)
const refName = new mongoose.Schema(
  { id: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' }, name: String, color: String },
  { _id: false }
);

// e.g. PF-20261211-0156
const newOrderNumber = () => {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `PF-${ymd}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
};

const orderItemSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['menu', 'custom', 'product'], required: true },
    category: { type: String, default: 'classic' },
    image: { type: String, default: '' },
    reviewed: { type: Boolean, default: false },
    pizza: { type: mongoose.Schema.Types.ObjectId, ref: 'Pizza' },
    name: { type: String, required: true },
    size: { type: String, enum: ['small', 'medium', 'large', 'regular'], default: 'medium' },
    base: refName,
    sauce: refName,
    cheese: refName,
    veggies: [refName],
    quantity: { type: Number, required: true, min: 1, max: 20 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, default: newOrderNumber },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    deliveryAddress: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    notes: { type: String, trim: true, default: '' },

    status: { type: String, enum: ORDER_STATUSES, default: 'pending_payment', index: true },
    statusHistory: [
      {
        status: { type: String, enum: ORDER_STATUSES },
        at: { type: Date, default: Date.now },
        by: { type: String, default: 'system' },
        _id: false,
      },
    ],

    payment: {
      method: { type: String, enum: ['cod', 'card', 'upi'], default: 'card' },
      provider: { type: String, enum: ['mock', 'razorpay', 'cod'], default: 'mock' },
      providerOrderId: String,
      paymentId: String,
      signature: String,
      status: { type: String, enum: ['created', 'pending', 'paid', 'failed'], default: 'created' },
      paidAt: Date,
      failureReason: String,
    },
    stockDeducted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.pre('validate', function initHistory(next) {
  if (!this.statusHistory?.length) this.statusHistory = [{ status: this.status, by: 'system' }];
  next();
});

export const Order = mongoose.model('Order', orderSchema);
