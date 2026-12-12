import { fileURLToPath } from 'node:url';
import { User } from './models/User.js';
import { Ingredient } from './models/Ingredient.js';
import { Pizza } from './models/Pizza.js';
import { Order } from './models/Order.js';
import { EmailLog } from './models/EmailLog.js';
import { Review } from './models/Review.js';
import { Setting } from './models/Setting.js';
import { env } from './config/env.js';

// color = how the ingredient is drawn in the live pizza preview (prices in USD)
const INGREDIENTS = [
  // 5 bases
  { category: 'base', name: 'Classic Hand-Tossed', price: 5.5, stock: 120, color: '#e8b974', description: 'Soft, airy and golden.' },
  { category: 'base', name: 'Thin & Crispy', price: 5.5, stock: 110, color: '#dcae6a', description: 'Light and crunchy Roman style.' },
  { category: 'base', name: 'Neapolitan Sourdough', price: 6.5, stock: 90, color: '#efc78a', description: '48-hour fermented, leopard-spotted crust.' },
  { category: 'base', name: 'Whole Wheat', price: 6, stock: 80, color: '#c79a5e', description: 'Wholesome and nutty.' },
  { category: 'base', name: 'Cheese-Stuffed Crust', price: 7.5, stock: 70, color: '#f0c36b', description: 'Mozzarella baked into the edge.' },
  // 5 sauces
  { category: 'sauce', name: 'Classic Tomato', price: 0, stock: 150, color: '#c8361d', description: 'Bright, sweet Italian tomatoes.' },
  { category: 'sauce', name: 'Smoky BBQ', price: 0.75, stock: 100, color: '#6b2a14', description: 'Sweet, tangy and smoky.' },
  { category: 'sauce', name: 'Basil Pesto', price: 1, stock: 80, color: '#4f7a28', description: 'Fresh basil, garlic and parmesan.' },
  { category: 'sauce', name: 'Garlic Cream', price: 0.75, stock: 90, color: '#efe3c8', description: 'Silky white garlic sauce.' },
  { category: 'sauce', name: 'Spicy Arrabbiata', price: 0.5, stock: 100, color: '#a8240f', description: 'Tomato with a chili kick.' },
  // 5 cheeses
  { category: 'cheese', name: 'Mozzarella', price: 1.5, stock: 140, color: '#fff3d1', description: 'Classic stretchy melt.' },
  { category: 'cheese', name: 'Cheddar', price: 1.75, stock: 90, color: '#f6b73c', description: 'Sharp and golden.' },
  { category: 'cheese', name: 'Four-Cheese Blend', price: 2.75, stock: 70, color: '#fde7a9', description: 'Mozzarella, parmesan, gorgonzola, provolone.' },
  { category: 'cheese', name: 'Vegan Cheese', price: 2.25, stock: 50, color: '#f4e4bc', description: 'Plant-based, melts beautifully.' },
  { category: 'cheese', name: 'Fresh Burrata', price: 3.5, stock: 40, color: '#fffaf0', description: 'Creamy burrata, torn on top.' },
  // vegetables & toppings
  { category: 'veggie', name: 'Fresh Basil', price: 0.5, stock: 120, color: '#2f8f3a' },
  { category: 'veggie', name: 'Mushrooms', price: 1, stock: 120, color: '#a58a6c' },
  { category: 'veggie', name: 'Red Onion', price: 0.75, stock: 130, color: '#9b3f73' },
  { category: 'veggie', name: 'Bell Peppers', price: 0.75, stock: 120, color: '#2f9e44' },
  { category: 'veggie', name: 'Black Olives', price: 1, stock: 90, color: '#2b2b2b' },
  { category: 'veggie', name: 'Sweet Corn', price: 0.75, stock: 110, color: '#ffd43b' },
  { category: 'veggie', name: 'Jalapeños', price: 0.75, stock: 80, color: '#5c940d' },
  { category: 'veggie', name: 'Cherry Tomatoes', price: 1, stock: 100, color: '#e03131' },
  { category: 'veggie', name: 'Pepperoni', price: 1.75, stock: 90, color: '#b3261e', isVeg: false },
  { category: 'veggie', name: 'Grilled Chicken', price: 2, stock: 18, color: '#e3c29b', isVeg: false }, // starts LOW to demo alerts
];

const IMG = (f) => `/images/pizzas/${f}`;
const PIZZAS = [
  { name: 'Margherita', category: 'classic', price: 8.5, image: IMG('margherita.jpg'), base: 'Neapolitan Sourdough', sauce: 'Classic Tomato', cheese: 'Mozzarella', veggies: ['Fresh Basil'], tags: ['Veg'], isFeatured: true, description: 'Fresh tomatoes, mozzarella, basil and olive oil.' },
  { name: 'Pepperoni', category: 'classic', price: 11, image: IMG('pepperoni.jpg'), base: 'Classic Hand-Tossed', sauce: 'Classic Tomato', cheese: 'Mozzarella', veggies: ['Pepperoni'], tags: ['Bestseller'], isFeatured: true, description: 'Spicy pepperoni, mozzarella and tomato sauce.' },
  { name: 'BBQ Chicken', category: 'chicken', price: 12.5, image: IMG('bbq-chicken.jpg'), base: 'Classic Hand-Tossed', sauce: 'Smoky BBQ', cheese: 'Cheddar', veggies: ['Grilled Chicken', 'Red Onion'], tags: ['Chicken'], isFeatured: true, description: 'Grilled chicken, BBQ sauce, red onion and cheese.' },
  { name: 'Garden Veggie', category: 'vegetarian', price: 10.5, image: IMG('garden-veggie.jpg'), base: 'Thin & Crispy', sauce: 'Classic Tomato', cheese: 'Mozzarella', veggies: ['Bell Peppers', 'Black Olives', 'Red Onion', 'Mushrooms'], tags: ['Veg'], isFeatured: true, description: 'Bell peppers, olives, onions, mushrooms and cheese.' },
  { name: 'Spicy Chicken Inferno', category: 'chicken', price: 13, image: IMG('spicy-chicken-inferno.jpg'), base: 'Thin & Crispy', sauce: 'Spicy Arrabbiata', cheese: 'Cheddar', veggies: ['Grilled Chicken', 'Jalapeños', 'Red Onion'], tags: ['Spicy'], description: 'Arrabbiata, grilled chicken, jalapeños and cheddar.' },
  { name: 'Pesto Garden', category: 'vegetarian', price: 11.5, image: IMG('pesto-garden.jpg'), base: 'Whole Wheat', sauce: 'Basil Pesto', cheese: 'Mozzarella', veggies: ['Cherry Tomatoes', 'Mushrooms', 'Sweet Corn'], tags: ['Healthy'], description: 'Basil pesto, cherry tomatoes, mushrooms and corn.' },
  { name: 'Four Cheese Special', category: 'special', price: 13.5, image: IMG('four-cheese-special.jpg'), base: 'Cheese-Stuffed Crust', sauce: 'Garlic Cream', cheese: 'Four-Cheese Blend', veggies: [], tags: ['Cheesy'], description: 'Four cheeses on garlic cream with a stuffed crust.' },
  { name: 'Burrata Royale', category: 'special', price: 14, image: IMG('burrata-royale.jpg'), base: 'Neapolitan Sourdough', sauce: 'Classic Tomato', cheese: 'Fresh Burrata', veggies: ['Cherry Tomatoes', 'Fresh Basil'], tags: ['Premium'], description: 'Creamy burrata, San Marzano tomatoes and basil.' },
  // non-pizza products (own stock)
  { name: 'Coca-Cola 0.5L', category: 'drinks', image: IMG('coca-cola.jpg'), price: 2, stock: 80, description: 'Ice-cold classic.' },
  { name: 'Fresh Lemonade', category: 'drinks', image: IMG('lemonade.jpg'), price: 2.5, stock: 50, description: 'House-made with mint.' },
  { name: 'Garlic Bread', category: 'sides', image: IMG('garlic-bread.jpg'), price: 4, stock: 40, description: 'Toasted with garlic butter and herbs.' },
  { name: 'Chicken Wings (6 pcs)', category: 'sides', image: IMG('chicken-wings.jpg'), price: 6.5, stock: 30, description: 'Crispy wings with BBQ dip.' },
  { name: 'Chocolate Lava Cake', category: 'desserts', image: IMG('lava-cake.jpg'), price: 4.5, stock: 25, description: 'Warm cake with a molten centre.' },
  { name: 'Tiramisu', category: 'desserts', image: IMG('tiramisu.jpg'), price: 5, stock: 20, description: 'Classic Italian coffee dessert.' },
];

/**
 * Removes accidental duplicates (e.g. if the starter data was written twice)
 * and makes sure the unique indexes exist, so it can never happen again.
 */
async function repairDuplicates() {
  const removed = { ingredients: 0, products: 0, settings: 0, users: 0 };

  // Ingredients: keep the oldest per (category, name) and remember id replacements
  const remap = new Map();
  const ings = await Ingredient.find().sort({ _id: 1 });
  const keepIng = new Map();
  for (const i of ings) {
    const k = `${i.category}|${i.name}`;
    if (keepIng.has(k)) {
      remap.set(String(i._id), keepIng.get(k));
      await Ingredient.deleteOne({ _id: i._id });
      removed.ingredients++;
    } else keepIng.set(k, i._id);
  }

  // Products: keep the oldest per name, and point recipes at the kept ingredients
  const prods = await Pizza.find().sort({ _id: 1 });
  const seen = new Set();
  for (const p of prods) {
    if (seen.has(p.name)) {
      await Pizza.deleteOne({ _id: p._id });
      removed.products++;
      continue;
    }
    seen.add(p.name);
    const fix = (id) => (id && remap.has(String(id)) ? remap.get(String(id)) : id);
    if (remap.size) {
      await Pizza.updateOne({ _id: p._id }, { base: fix(p.base), sauce: fix(p.sauce), cheese: fix(p.cheese), veggies: (p.veggies || []).map(fix) });
    }
  }

  // Settings & users
  const settings = await Setting.find().sort({ _id: 1 });
  for (const st of settings.slice(1)) {
    await Setting.deleteOne({ _id: st._id });
    removed.settings++;
  }
  const users = await User.find().sort({ _id: 1 });
  const emails = new Set();
  for (const u of users) {
    if (emails.has(u.email)) {
      await User.deleteOne({ _id: u._id });
      removed.users++;
    } else emails.add(u.email);
  }

  await Promise.all([Ingredient.syncIndexes(), Pizza.syncIndexes(), Setting.syncIndexes(), User.syncIndexes()]);
  const total = Object.values(removed).reduce((a, b) => a + b, 0);
  if (total) console.log(`🧽 Removed duplicates: ${JSON.stringify(removed)}`);
}

/** Creates the admin account and starter data. Safe to call on every start. */
export async function seedIfEmpty({ reset = false } = {}) {
  if (reset) {
    await Promise.all([Ingredient.deleteMany({}), Pizza.deleteMany({}), Order.deleteMany({}), EmailLog.deleteMany({}), Setting.deleteMany({}), User.deleteMany({}), Review.deleteMany({})]);
    console.log('🧹 Database cleared');
  }
  await repairDuplicates();

  if (!(await User.exists({ role: 'admin' }))) {
    await User.create({ name: 'PizzaForge Admin', email: env.adminEmail, password: env.adminPassword, role: 'admin', isVerified: true });
    console.log(`👤 Admin created: ${env.adminEmail} / ${env.adminPassword}`);
  }

  if (!(await User.exists({ email: 'demo@pizzaforge.dev' }))) {
    await User.create({ name: 'Demo Customer', email: 'demo@pizzaforge.dev', password: 'Demo@12345', role: 'user', isVerified: true, phone: '+994 50 123 45 67', address: 'Baku, Yasamal, A. Sharifzade St. 45' });
    console.log('👤 Demo customer created: demo@pizzaforge.dev / Demo@12345');
  }

  // Starter data is only added to an empty database. Upserts (keyed by name) mean
  // that even two processes starting at the same moment cannot create duplicates.
  if ((await Ingredient.countDocuments()) === 0) {
    for (const i of INGREDIENTS) {
      const doc = { threshold: 20, unit: 'portions', isVeg: true, ...i };
      await Ingredient.updateOne({ category: i.category, name: i.name }, { $setOnInsert: doc }, { upsert: true });
    }
    console.log(`🧂 Seeded ${INGREDIENTS.length} ingredients`);
  }

  if ((await Pizza.countDocuments()) === 0) {
    const all = await Ingredient.find();
    const id = (cat, name) => {
      const found = all.find((x) => x.category === cat && x.name === name);
      if (!found) throw new Error(`Seed error: ${cat} "${name}" not found`);
      return found._id;
    };
    for (const p of PIZZAS) {
      const doc = p.base
        ? { ...p, base: id('base', p.base), sauce: id('sauce', p.sauce), cheese: id('cheese', p.cheese), veggies: p.veggies.map((v) => id('veggie', v)) }
        : { ...p, veggies: [] };
      await Pizza.updateOne({ name: p.name }, { $setOnInsert: doc }, { upsert: true });
    }
    console.log(`🍕 Seeded ${PIZZAS.length} menu products`);
  }
}

// Allow `npm run seed` (resets everything)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { connectDB, disconnectDB } = await import('./config/db.js');
  await connectDB();
  await seedIfEmpty({ reset: process.argv.includes('--reset') });
  await disconnectDB();
  console.log('✅ Seed finished');
  process.exit(0);
}
