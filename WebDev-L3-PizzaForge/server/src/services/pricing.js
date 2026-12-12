import mongoose from 'mongoose';
import { Ingredient } from '../models/Ingredient.js';
import { Pizza, isPizzaCategory } from '../models/Pizza.js';
import { AppError, round2 } from '../utils/helpers.js';

export const SIZE_MULTIPLIER = { small: 0.8, medium: 1, large: 1.35 };
export const MAX_VEGGIES = 8;

const isId = (v) => mongoose.isValidObjectId(v);
const ref = (ing) => ({ id: ing._id, name: ing.name, color: ing.color });

/**
 * Turns the cart sent by the browser into trusted order items.
 * Prices are ALWAYS calculated on the server — the client can't change them.
 */
export async function buildOrderItems(cart) {
  if (!Array.isArray(cart) || cart.length === 0) throw new AppError(400, 'Your cart is empty.');
  if (cart.length > 30) throw new AppError(400, 'Too many items in one order.');

  const ingredients = await Ingredient.find({ isActive: true });
  const ingById = new Map(ingredients.map((i) => [String(i._id), i]));
  const getIng = (id, category, label) => {
    const ing = isId(id) && ingById.get(String(id));
    if (!ing || ing.category !== category) throw new AppError(400, `Please choose a valid ${label}.`);
    return ing;
  };

  const items = [];
  for (const raw of cart) {
    const quantity = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 20) throw new AppError(400, 'Quantity must be between 1 and 20.');
    const size = SIZE_MULTIPLIER[raw.size] ? raw.size : 'medium';
    const mult = SIZE_MULTIPLIER[size];

    if (raw.kind === 'menu') {
      if (!isId(raw.pizzaId)) throw new AppError(400, 'Invalid pizza.');
      const pizza = await Pizza.findOne({ _id: raw.pizzaId, isActive: true });
      if (!pizza) throw new AppError(400, 'This item is no longer available.');
      if (!isPizzaCategory(pizza.category)) {
        const unitPrice = round2(pizza.price);
        items.push({
          kind: 'product',
          pizza: pizza._id,
          name: pizza.name,
          category: pizza.category,
          image: pizza.image,
          size: 'regular',
          veggies: [],
          quantity,
          unitPrice,
          lineTotal: round2(unitPrice * quantity),
        });
        continue;
      }
      const base = getIng(pizza.base, 'base', 'base');
      const sauce = getIng(pizza.sauce, 'sauce', 'sauce');
      const cheese = getIng(pizza.cheese, 'cheese', 'cheese');
      const veggies = pizza.veggies.map((v) => getIng(v, 'veggie', 'vegetable'));
      const unitPrice = round2(pizza.price * mult);
      items.push({
        kind: 'menu',
        pizza: pizza._id,
        name: pizza.name,
        category: pizza.category,
        image: pizza.image,
        size,
        base: ref(base),
        sauce: ref(sauce),
        cheese: ref(cheese),
        veggies: veggies.map(ref),
        quantity,
        unitPrice,
        lineTotal: round2(unitPrice * quantity),
      });
    } else if (raw.kind === 'custom') {
      const base = getIng(raw.baseId, 'base', 'pizza base');
      const sauce = getIng(raw.sauceId, 'sauce', 'sauce');
      const cheese = getIng(raw.cheeseId, 'cheese', 'cheese');
      const vIds = [...new Set(Array.isArray(raw.veggieIds) ? raw.veggieIds.map(String) : [])];
      if (vIds.length > MAX_VEGGIES) throw new AppError(400, `You can choose up to ${MAX_VEGGIES} vegetables.`);
      const veggies = vIds.map((id) => getIng(id, 'veggie', 'vegetable'));
      const raw$ = base.price + sauce.price + cheese.price + veggies.reduce((s, v) => s + v.price, 0);
      const unitPrice = round2(raw$ * mult);
      items.push({
        kind: 'custom',
        name: 'Custom Forge Pizza',
        category: 'custom',
        size,
        base: ref(base),
        sauce: ref(sauce),
        cheese: ref(cheese),
        veggies: veggies.map(ref),
        quantity,
        unitPrice,
        lineTotal: round2(unitPrice * quantity),
      });
    } else {
      throw new AppError(400, 'Unknown cart item.');
    }
  }
  return items;
}

export function computeTotals(items, store) {
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const deliveryFee = subtotal >= (store.freeDeliveryAbove || Infinity) ? 0 : round2(store.deliveryFee || 0);
  const tax = round2((subtotal * (store.taxPercent || 0)) / 100);
  const total = round2(subtotal + deliveryFee + tax);
  return { subtotal, deliveryFee, tax, total };
}
