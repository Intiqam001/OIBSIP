import mongoose from 'mongoose';
import { AppError } from '../utils/helpers.js';

export const PRODUCT_CATEGORIES = ['classic', 'vegetarian', 'chicken', 'special', 'drinks', 'sides', 'desserts'];
export const PIZZA_CATEGORIES = ['classic', 'vegetarian', 'chicken', 'special'];
export const isPizzaCategory = (c) => PIZZA_CATEGORIES.includes(c);

/**
 * A menu product.
 *  - Pizzas (classic / vegetarian / chicken / special) are built from inventory
 *    ingredients, so ordering one decrements the same stock as a custom pizza.
 *  - Drinks, sides and desserts have their own `stock` counter.
 */
const pizzaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true, default: '' },
    category: { type: String, enum: PRODUCT_CATEGORIES, default: 'classic', index: true },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, default: '' }, // /images/... or /uploads/...
    base: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' },
    sauce: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' },
    cheese: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' },
    veggies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' }],
    stock: { type: Number, min: 0, default: 0 }, // only for non-pizza products
    tags: [{ type: String, trim: true }],
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    likes: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

pizzaSchema.pre('validate', function requireRecipe(next) {
  if (isPizzaCategory(this.category) && (!this.base || !this.sauce || !this.cheese)) {
    return next(new AppError(400, 'A pizza needs a base, sauce and cheese.'));
  }
  next();
});

export const Pizza = mongoose.model('Pizza', pizzaSchema);
