import mongoose from 'mongoose';

export const INGREDIENT_CATEGORIES = ['base', 'sauce', 'cheese', 'veggie'];

const ingredientSchema = new mongoose.Schema(
  {
    category: { type: String, enum: INGREDIENT_CATEGORIES, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 }, // extra price added to a custom pizza
    stock: { type: Number, required: true, min: 0, default: 0 },
    threshold: { type: Number, min: 0, default: 20 }, // low-stock alert level
    unit: { type: String, default: 'units' },
    color: { type: String, default: '#e9c46a' }, // used to draw the live pizza preview
    isVeg: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    lastAlertAt: { type: Date, default: null }, // prevents repeated alert emails
  },
  { timestamps: true }
);

ingredientSchema.index({ category: 1, name: 1 }, { unique: true });

ingredientSchema.virtual('isLow').get(function isLow() {
  return this.stock < this.threshold;
});

ingredientSchema.set('toJSON', { virtuals: true });

export const Ingredient = mongoose.model('Ingredient', ingredientSchema);
