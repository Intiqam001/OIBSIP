import { Router } from 'express';
import { Pizza, isPizzaCategory, PRODUCT_CATEGORIES } from '../models/Pizza.js';
import { requireCustomer } from '../middleware/auth.js';
import { rateLimit } from '../middleware/errors.js';
import { sendMail } from '../services/mailer.js';
import { escapeHtml, EMAIL_RE } from '../utils/helpers.js';
import mongoose from 'mongoose';
import { Ingredient } from '../models/Ingredient.js';
import { EmailLog } from '../models/EmailLog.js';
import { asyncHandler, AppError } from '../utils/helpers.js';
import { getPublicSettings, getSettings } from '../services/settings.js';
import { SIZE_MULTIPLIER, MAX_VEGGIES } from '../services/pricing.js';
import { env } from '../config/env.js';

const router = Router();

router.get(
  '/settings',
  asyncHandler(async (_req, res) => res.json(await getPublicSettings()))
);

/** Menu + builder options. Stock numbers are hidden; only availability is shown. */
router.get(
  '/menu',
  asyncHandler(async (_req, res) => {
    const [pizzas, ingredients] = await Promise.all([
      Pizza.find({ isActive: true }).populate('base sauce cheese veggies').sort({ isFeatured: -1, price: 1 }),
      Ingredient.find({ isActive: true }).sort({ category: 1, price: 1, name: 1 }),
    ]);

    const toOption = (i) => ({
      id: i._id,
      name: i.name,
      description: i.description,
      price: i.price,
      color: i.color,
      isVeg: i.isVeg,
      available: i.stock > 0,
      fewLeft: i.stock > 0 && i.stock < 10,
    });

    const options = { base: [], sauce: [], cheese: [], veggie: [] };
    for (const i of ingredients) options[i.category].push(toOption(i));

    const pizzaOut = pizzas.map((p) => {
      const isPizza = isPizzaCategory(p.category);
      const parts = [p.base, p.sauce, p.cheese, ...p.veggies];
      return {
        id: p._id,
        name: p.name,
        description: p.description,
        category: p.category,
        isPizza,
        image: p.image,
        price: p.price,
        tags: p.tags,
        isFeatured: p.isFeatured,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        likes: p.likes,
        available: isPizza ? parts.every((x) => x && x.isActive && x.stock > 0) : p.stock > 0,
        base: p.base && toOption(p.base),
        sauce: p.sauce && toOption(p.sauce),
        cheese: p.cheese && toOption(p.cheese),
        veggies: p.veggies.filter(Boolean).map(toOption),
      };
    });

    res.json({ pizzas: pizzaOut, options, sizes: SIZE_MULTIPLIER, maxVeggies: MAX_VEGGIES, categories: PRODUCT_CATEGORIES });
  })
);

/** Like / unlike a product (the heart on menu cards). */
router.post(
  '/menu/:id/like',
  requireCustomer,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'Not found.');
    const pizza = await Pizza.findById(req.params.id);
    if (!pizza) throw new AppError(404, 'Not found.');
    const has = req.user.favorites.some((f) => String(f) === String(pizza._id));
    if (has) req.user.favorites = req.user.favorites.filter((f) => String(f) !== String(pizza._id));
    else req.user.favorites.push(pizza._id);
    await req.user.save();
    pizza.likes = Math.max(0, pizza.likes + (has ? -1 : 1));
    await pizza.save();
    res.json({ liked: !has, likes: pizza.likes, favorites: req.user.favorites });
  })
);

/** Contact form — forwarded to the admin's alert email (and logged in Admin → Emails). */
router.post(
  '/contact',
  rateLimit({ max: 5 }),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 80);
    const email = String(req.body.email || '').trim().toLowerCase();
    const message = String(req.body.message || '').trim().slice(0, 2000);
    if (name.length < 2 || !EMAIL_RE.test(email) || message.length < 5) throw new AppError(400, 'Please fill in your name, a valid email and a message.');
    const settings = await getSettings();
    await sendMail({
      to: settings.alerts.adminEmail,
      subject: `Contact form: ${name}`,
      html: `<p><b>${escapeHtml(name)}</b> &lt;${escapeHtml(email)}&gt; wrote:</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
      type: 'contact',
    });
    res.json({ message: 'Thanks! We will get back to you soon.' });
  })
);

/**
 * Development inbox — only active when email mode is "local" and NOT in production.
 * Lets you open verification / reset emails without a real email account.
 */
router.get(
  '/dev/inbox',
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    if (env.isProd || settings.email.mode !== 'local') {
      throw new AppError(404, 'The local inbox is disabled (real email is configured).');
    }
    const email = String(req.query.email || '').trim().toLowerCase();
    const filter = email ? { to: email } : { type: { $nin: ['low-stock', 'contact'] } };
    const emails = await EmailLog.find(filter).sort({ createdAt: -1 }).limit(30);
    res.json({ emails });
  })
);

export default router;
