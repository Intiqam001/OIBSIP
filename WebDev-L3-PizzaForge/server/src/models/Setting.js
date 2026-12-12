import mongoose from 'mongoose';

/**
 * Single settings document edited from Admin Panel -> Settings.
 * This is what makes switching from demo mode to real services easy:
 * paste real keys in the panel, press "Test", switch the mode — no code changes.
 */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },

    store: {
      name: { type: String, default: 'PizzaForge' },
      currency: { type: String, default: 'USD' }, // ISO code: USD, INR, AZN, EUR...
      currencySymbol: { type: String, default: '$' },
      deliveryFee: { type: Number, default: 2.5 },
      freeDeliveryAbove: { type: Number, default: 30 },
      taxPercent: { type: Number, default: 0 },
    },

    payment: {
      mode: { type: String, enum: ['mock', 'razorpay'], default: 'mock' },
      razorpayKeyId: { type: String, default: '' },
      razorpayKeySecret: { type: String, default: '' },
    },

    email: {
      mode: { type: String, enum: ['local', 'smtp'], default: 'local' },
      host: { type: String, default: '' },
      port: { type: Number, default: 587 },
      secure: { type: Boolean, default: false },
      user: { type: String, default: '' },
      pass: { type: String, default: '' },
      from: { type: String, default: 'PizzaForge <no-reply@pizzaforge.dev>' },
    },

    alerts: {
      adminEmail: { type: String, default: '' },
      defaultThreshold: { type: Number, default: 20 },
      checkCron: { type: String, default: '*/15 * * * *' }, // every 15 minutes
      repeatAfterHours: { type: Number, default: 12 },
    },
  },
  { timestamps: true }
);

export const Setting = mongoose.model('Setting', settingSchema);
