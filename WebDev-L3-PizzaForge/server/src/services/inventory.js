import { Ingredient } from '../models/Ingredient.js';
import { Pizza } from '../models/Pizza.js';
import { AppError } from '../utils/helpers.js';
import { emitToAdmins } from './socket.js';
import { checkLowStock } from './stockMonitor.js';

/** Every pizza uses 1 base + 1 sauce + 1 cheese + 1 portion of each chosen veggie. */
export function computeRequirements(items) {
  const need = new Map();
  const add = (id, qty) => {
    if (!id) return;
    const key = String(id);
    need.set(key, (need.get(key) || 0) + qty);
  };
  for (const it of items) {
    add(it.base?.id, it.quantity);
    add(it.sauce?.id, it.quantity);
    add(it.cheese?.id, it.quantity);
    for (const v of it.veggies || []) add(v.id, it.quantity);
  }
  return need;
}

/** Drinks / sides / desserts keep their own stock on the product. */
export function computeProductNeeds(items) {
  const need = new Map();
  for (const it of items) {
    if (it.kind !== 'product' || !it.pizza) continue;
    const key = String(it.pizza);
    need.set(key, (need.get(key) || 0) + it.quantity);
  }
  return need;
}

/** Returns the list of ingredients / products that don't have enough stock. */
export async function findShortages(items) {
  const need = computeRequirements(items);
  const docs = await Ingredient.find({ _id: { $in: [...need.keys()] } });
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const shortages = [];
  for (const [id, qty] of need) {
    const ing = byId.get(id);
    if (!ing || !ing.isActive || ing.stock < qty) {
      shortages.push({ id, name: ing?.name || 'Unknown item', available: ing?.stock ?? 0, required: qty });
    }
  }
  const pNeed = computeProductNeeds(items);
  if (pNeed.size) {
    const prods = await Pizza.find({ _id: { $in: [...pNeed.keys()] } });
    for (const [id, qty] of pNeed) {
      const p = prods.find((x) => String(x._id) === id);
      if (!p || !p.isActive || p.stock < qty) shortages.push({ id, name: p?.name || 'Unknown item', available: p?.stock ?? 0, required: qty });
    }
  }
  return shortages;
}

/**
 * Atomically decrements stock for an order. If any item runs out midway,
 * everything already taken is put back (manual rollback, works without replica sets).
 */
export async function deductStockForOrder(order) {
  if (order.stockDeducted) return;
  const need = computeRequirements(order.items);
  const pNeed = computeProductNeeds(order.items);
  const done = [];
  try {
    for (const [id, qty] of need) {
      const updated = await Ingredient.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { new: true });
      if (!updated) {
        const ing = await Ingredient.findById(id);
        throw new AppError(409, `Sorry, "${ing?.name || 'an ingredient'}" just went out of stock.`);
      }
      done.push([Ingredient, id, qty]);
    }
    for (const [id, qty] of pNeed) {
      const updated = await Pizza.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { new: true });
      if (!updated) {
        const p = await Pizza.findById(id);
        throw new AppError(409, `Sorry, "${p?.name || 'an item'}" just went out of stock.`);
      }
      done.push([Pizza, id, qty]);
    }
  } catch (err) {
    for (const [Model, id, qty] of done) await Model.updateOne({ _id: id }, { $inc: { stock: qty } });
    throw err;
  }
  order.stockDeducted = true;
  emitToAdmins('inventory:updated', { reason: 'order', orderNumber: order.orderNumber });
  // Immediate check after each order, in addition to the scheduled cron job
  checkLowStock().catch((e) => console.error('Low-stock check failed:', e.message));
}

/** Puts stock back (used when a paid order is cancelled before cooking). */
export async function restoreStockForOrder(order) {
  if (!order.stockDeducted) return;
  const need = computeRequirements(order.items);
  for (const [id, qty] of need) await Ingredient.updateOne({ _id: id }, { $inc: { stock: qty } });
  for (const [id, qty] of computeProductNeeds(order.items)) await Pizza.updateOne({ _id: id }, { $inc: { stock: qty } });
  order.stockDeducted = false;
  emitToAdmins('inventory:updated', { reason: 'cancel', orderNumber: order.orderNumber });
}
