import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import cron from 'node-cron';
import { User } from '../models/User.js';
import { Order, STATUS_FLOW, ORDER_STATUSES } from '../models/Order.js';
import { Ingredient, INGREDIENT_CATEGORIES } from '../models/Ingredient.js';
import { Pizza, PRODUCT_CATEGORIES, isPizzaCategory } from '../models/Pizza.js';
import { EmailLog } from '../models/EmailLog.js';
import { requireAdmin, signToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/errors.js';
import { AppError, asyncHandler, EMAIL_RE } from '../utils/helpers.js';
import { getAdminSettings, getSettingsDoc, getSettings } from '../services/settings.js';
import { sendMail, verifySmtp } from '../services/mailer.js';
import { testEmailTemplate, statusUpdateTemplate } from '../services/emailTemplates.js';
import { testRazorpayKeys } from '../services/payment.js';
import { checkLowStock, startStockMonitor, getMonitorStatus } from '../services/stockMonitor.js';
import { restoreStockForOrder } from '../services/inventory.js';
import { emitToAdmins, emitToUser } from '../services/socket.js';
import { dbMode } from '../config/db.js';
import { env, SERVER_ROOT } from '../config/env.js';

export const UPLOAD_DIR = path.join(SERVER_ROOT, 'uploads');

const router = Router();

// ── Separate admin login (admins can't be created via public registration) ──
router.post(
  '/auth/login',
  rateLimit({ max: 15 }),
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const admin = await User.findOne({ email, role: 'admin' }).select('+password');
    if (!admin || !(await admin.comparePassword(password))) throw new AppError(401, 'Invalid admin credentials.');
    if (!admin.isActive) throw new AppError(403, 'This admin account is disabled.');
    admin.lastLoginAt = new Date();
    await admin.save();
    res.json({ token: signToken(admin), user: admin.toSafeJSON() });
  })
);

router.use(requireAdmin);

router.get('/auth/me', (req, res) => res.json({ user: req.user.toSafeJSON() }));

const validId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'Not found.');
  return id;
};

// ── Dashboard stats (range = today | week | month) ─────────
function rangeBounds(range) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (range === 'week') start.setDate(start.getDate() - 6);
  else if (range === 'month') start.setDate(1);
  const length = now.getTime() - start.getTime();
  const prevStart = new Date(start.getTime() - Math.max(length, 86400000));
  return { start, end: now, prevStart, prevEnd: start };
}
// Group by the server's local calendar day (not UTC), e.g. Asia/Baku
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const localKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const growth = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : cur ? 100 : 0);

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const range = ['today', 'week', 'month'].includes(req.query.range) ? req.query.range : 'month';
    const { start, end, prevStart, prevEnd } = rangeBounds(range);
    const paid = { status: { $nin: ['cancelled', 'pending_payment', 'payment_failed'] } };
    const sum = (from, to) =>
      Order.aggregate([{ $match: { ...paid, createdAt: { $gte: from, $lt: to } } }, { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } }]);

    const chartStart = range === 'month' ? start : new Date(end.getTime() - 13 * 86400000);
    chartStart.setHours(0, 0, 0, 0);

    const [cur, prev, custCur, custPrev, statusAgg, dailyAgg, lowStock, recent, topAgg, customers] = await Promise.all([
      sum(start, end),
      sum(prevStart, prevEnd),
      User.countDocuments({ role: 'user', createdAt: { $gte: start, $lt: end } }),
      User.countDocuments({ role: 'user', createdAt: { $gte: prevStart, $lt: prevEnd } }),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { ...paid, createdAt: { $gte: chartStart } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
      ]),
      Ingredient.find({ isActive: true, $expr: { $lt: ['$stock', '$threshold'] } }).sort({ stock: 1 }),
      Order.find().sort({ createdAt: -1 }).limit(6).populate('user', 'name email'),
      Order.aggregate([
        { $match: { ...paid, createdAt: { $gte: start, $lt: end } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', qty: { $sum: '$items.quantity' }, image: { $first: '$items.image' }, pizza: { $first: '$items.pizza' } } },
        { $sort: { qty: -1 } },
        { $limit: 5 },
      ]),
      User.countDocuments({ role: 'user' }),
    ]);

    const statusCounts = Object.fromEntries(ORDER_STATUSES.map((st) => [st, 0]));
    for (const st of statusAgg) statusCounts[st._id] = st.count;

    const daily = [];
    for (let d = new Date(chartStart); d <= end; d.setDate(d.getDate() + 1)) {
      const key = localKey(d);
      const found = dailyAgg.find((x) => x._id === key);
      daily.push({ date: key, revenue: found?.revenue || 0, count: found?.count || 0 });
    }

    const revenue = cur[0]?.revenue || 0;
    const orders = cur[0]?.count || 0;
    res.json({
      range,
      revenue: { value: revenue, growth: growth(revenue, prev[0]?.revenue || 0) },
      orders: { value: orders, growth: growth(orders, prev[0]?.count || 0) },
      customers: { value: customers, newInRange: custCur, growth: growth(custCur, custPrev) },
      pending: statusCounts.received + statusCounts.in_kitchen,
      active: statusCounts.received + statusCounts.in_kitchen + statusCounts.out_for_delivery,
      statusCounts,
      lowStock,
      recent,
      daily,
      topPizzas: topAgg.map((t) => ({ name: t._id, qty: t.qty, image: t.image, pizza: t.pizza })),
    });
  })
);

// ── Reports ────────────────────────────────────────────────
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const from = new Date(Date.now() - (days - 1) * 86400000);
    from.setHours(0, 0, 0, 0);
    const match = { createdAt: { $gte: from }, status: { $nin: ['cancelled', 'pending_payment', 'payment_failed'] } };
    const [daily, byCategory, byPayment, top, totals] = await Promise.all([
      Order.aggregate([
        { $match: match },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
        { $sort: { _id: -1 } },
      ]),
      Order.aggregate([{ $match: match }, { $unwind: '$items' }, { $group: { _id: '$items.category', qty: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } }, { $sort: { revenue: -1 } }]),
      Order.aggregate([{ $match: match }, { $group: { _id: '$payment.method', orders: { $sum: 1 }, revenue: { $sum: '$total' } } }]),
      Order.aggregate([{ $match: match }, { $unwind: '$items' }, { $group: { _id: '$items.name', qty: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } }, { $sort: { qty: -1 } }, { $limit: 10 }]),
      Order.aggregate([{ $match: match }, { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$total' }, avg: { $avg: '$total' } } }]),
    ]);
    res.json({ days, daily, byCategory, byPayment, top, totals: totals[0] || { orders: 0, revenue: 0, avg: 0 } });
  })
);

// ── Categories overview ────────────────────────────────────
router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const agg = await Pizza.aggregate([{ $group: { _id: '$category', total: { $sum: 1 }, active: { $sum: { $cond: ['$isActive', 1, 0] } } } }]);
    res.json({
      categories: PRODUCT_CATEGORIES.map((c) => {
        const f = agg.find((a) => a._id === c);
        return { key: c, isPizza: isPizzaCategory(c), total: f?.total || 0, active: f?.active || 0 };
      }),
    });
  })
);

// ── Image upload (base64 JSON → server/uploads) ────────────
const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
router.post(
  '/upload',
  asyncHandler(async (req, res) => {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.dataUrl || ''));
    if (!m) throw new AppError(400, 'Please upload a JPG, PNG or WEBP image.');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 5 * 1024 * 1024) throw new AppError(400, 'Image is too large (max 5 MB).');
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${IMAGE_TYPES[m[1]]}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    res.status(201).json({ url: `/uploads/${name}` });
  })
);

// ── Orders ─────────────────────────────────────────────────
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { status, q } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 20);
    const filter = {};
    if (status === 'active') filter.status = { $in: ['received', 'in_kitchen', 'out_for_delivery'] };
    else if (status && ORDER_STATUSES.includes(status)) filter.status = status;
    if (q) filter.orderNumber = { $regex: String(q).replace(/[^A-Za-z0-9-]/g, ''), $options: 'i' };

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email phone'),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, total, page, pages: Math.ceil(total / limit) || 1 });
  })
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(validId(req.params.id)).populate('user', 'name email');
    if (!order) throw new AppError(404, 'Order not found.');
    const next = String(req.body.status || '');
    const allowed = STATUS_FLOW[order.status] || [];
    if (!allowed.includes(next)) throw new AppError(400, `Can't move an order from "${order.status}" to "${next}".`);

    if (next === 'cancelled' && order.stockDeducted && order.status === 'received') {
      await restoreStockForOrder(order);
    }
    if (next === 'delivered' && order.payment.method === 'cod') {
      order.payment.status = 'paid';
      order.payment.paidAt = new Date();
    }
    if (next === 'cancelled' && order.payment.status === 'paid') {
      order.payment.failureReason = 'Cancelled by restaurant — refund required';
    }
    order.status = next;
    order.statusHistory.push({ status: next, by: req.user.email, at: new Date() });
    await order.save();

    emitToUser(order.user._id, 'order:updated', order);
    emitToAdmins('order:updated', order);
    if (order.user?.email) {
      sendMail({
        to: order.user.email,
        subject: `Order ${order.orderNumber}: status updated`,
        html: statusUpdateTemplate(order.user.name, order, `${env.clientUrl}/orders/${order._id}`),
        type: 'order',
      }).catch(() => {});
    }
    res.json({ order });
  })
);

// ── Inventory ──────────────────────────────────────────────
const INGREDIENT_FIELDS = ['name', 'description', 'price', 'stock', 'threshold', 'unit', 'color', 'isVeg', 'isActive'];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

router.get(
  '/inventory',
  asyncHandler(async (_req, res) => {
    const items = await Ingredient.find().sort({ category: 1, name: 1 });
    res.json({ items, categories: INGREDIENT_CATEGORIES, monitor: getMonitorStatus() });
  })
);

router.post(
  '/inventory',
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const data = pick(req.body, [...INGREDIENT_FIELDS, 'category']);
    if (!INGREDIENT_CATEGORIES.includes(data.category)) throw new AppError(400, 'Invalid category.');
    if (data.threshold === undefined) data.threshold = settings.alerts.defaultThreshold;
    const item = await Ingredient.create(data);
    emitToAdmins('inventory:updated', { reason: 'create' });
    res.status(201).json({ item });
  })
);

router.patch(
  '/inventory/:id',
  asyncHandler(async (req, res) => {
    const data = pick(req.body, INGREDIENT_FIELDS);
    for (const k of ['price', 'stock', 'threshold']) {
      if (data[k] !== undefined && (!Number.isFinite(Number(data[k])) || Number(data[k]) < 0)) {
        throw new AppError(400, `${k} must be a positive number.`);
      }
    }
    const item = await Ingredient.findByIdAndUpdate(validId(req.params.id), data, { new: true, runValidators: true });
    if (!item) throw new AppError(404, 'Item not found.');
    emitToAdmins('inventory:updated', { reason: 'update' });
    res.json({ item });
  })
);

/** Quick restock / correction: { delta: +50 } or { delta: -3 } */
router.post(
  '/inventory/:id/adjust',
  asyncHandler(async (req, res) => {
    const delta = Math.trunc(Number(req.body.delta));
    if (!Number.isFinite(delta) || delta === 0) throw new AppError(400, 'Delta must be a non-zero number.');
    const filter = { _id: validId(req.params.id) };
    if (delta < 0) filter.stock = { $gte: -delta };
    const item = await Ingredient.findOneAndUpdate(filter, { $inc: { stock: delta } }, { new: true });
    if (!item) throw new AppError(400, 'Stock cannot go below zero.');
    emitToAdmins('inventory:updated', { reason: 'adjust' });
    res.json({ item });
  })
);

router.delete(
  '/inventory/:id',
  asyncHandler(async (req, res) => {
    const id = validId(req.params.id);
    const used = await Pizza.exists({ $or: [{ base: id }, { sauce: id }, { cheese: id }, { veggies: id }] });
    if (used) throw new AppError(400, 'This ingredient is used by a menu pizza. Deactivate it instead.');
    await Ingredient.findByIdAndDelete(id);
    res.json({ ok: true });
  })
);

router.post(
  '/inventory/check-now',
  asyncHandler(async (_req, res) => {
    const result = await checkLowStock({ force: true });
    res.json({
      message: result.lowItems.length
        ? `Alert email sent for ${result.alerted} low-stock item(s).`
        : 'All stock levels are healthy — no alert needed.',
      ...result,
    });
  })
);

// ── Menu pizzas ────────────────────────────────────────────
const PIZZA_FIELDS = ['name', 'description', 'category', 'price', 'image', 'stock', 'base', 'sauce', 'cheese', 'veggies', 'tags', 'isFeatured', 'isActive'];

router.get(
  '/pizzas',
  asyncHandler(async (_req, res) => {
    res.json({ pizzas: await Pizza.find().sort({ createdAt: 1 }).populate('base sauce cheese veggies') });
  })
);

router.post(
  '/pizzas',
  asyncHandler(async (req, res) => {
    const pizza = await Pizza.create(pick(req.body, PIZZA_FIELDS));
    res.status(201).json({ pizza: await pizza.populate('base sauce cheese veggies') });
  })
);

router.patch(
  '/pizzas/:id',
  asyncHandler(async (req, res) => {
    const pizza = await Pizza.findByIdAndUpdate(validId(req.params.id), pick(req.body, PIZZA_FIELDS), { new: true, runValidators: true }).populate(
      'base sauce cheese veggies'
    );
    if (!pizza) throw new AppError(404, 'Pizza not found.');
    res.json({ pizza });
  })
);

router.delete(
  '/pizzas/:id',
  asyncHandler(async (req, res) => {
    await Pizza.findByIdAndDelete(validId(req.params.id));
    res.json({ ok: true });
  })
);

// ── Customers ──────────────────────────────────────────────
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find({ role: 'user' }).sort({ createdAt: -1 }).limit(500);
    const counts = await Order.aggregate([
      { $match: { 'payment.status': 'paid' } },
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } },
    ]);
    const byUser = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
      users: users.map((u) => ({
        ...u.toSafeJSON(),
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        orders: byUser.get(String(u._id))?.orders || 0,
        spent: byUser.get(String(u._id))?.spent || 0,
      })),
    });
  })
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ _id: validId(req.params.id), role: 'user' });
    if (!user) throw new AppError(404, 'User not found.');
    if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
    if (req.body.isVerified !== undefined) user.isVerified = Boolean(req.body.isVerified);
    await user.save();
    res.json({ user: user.toSafeJSON() });
  })
);

// ── Email log ──────────────────────────────────────────────
router.get(
  '/emails',
  asyncHandler(async (_req, res) => {
    res.json({ emails: await EmailLog.find().sort({ createdAt: -1 }).limit(100) });
  })
);

// ── Settings / Go-live ─────────────────────────────────────
router.get(
  '/settings',
  asyncHandler(async (_req, res) => res.json({ settings: await getAdminSettings(), system: await systemStatus() }))
);

async function systemStatus() {
  const s = await getSettings();
  return {
    database: dbMode(), // embedded | external
    payment: s.payment.mode === 'razorpay' && s.payment.razorpayKeyId && s.payment.razorpayKeySecret ? 'razorpay' : 'mock',
    razorpayEnvironment: s.payment.razorpayKeyId?.startsWith('rzp_live_') ? 'live' : s.payment.razorpayKeyId ? 'test' : null,
    email: s.email.mode === 'smtp' && s.email.host ? 'smtp' : 'local',
    jwtSecretCustom: Boolean(process.env.JWT_SECRET),
    nodeEnv: env.nodeEnv,
    clientUrl: env.clientUrl,
    monitor: getMonitorStatus(),
  };
}

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const doc = await getSettingsDoc();
    const { store, payment, email, alerts } = req.body;

    if (store) {
      for (const k of ['name', 'currency', 'currencySymbol']) if (store[k] !== undefined) doc.store[k] = String(store[k]).trim();
      for (const k of ['deliveryFee', 'freeDeliveryAbove', 'taxPercent']) {
        if (store[k] !== undefined) {
          const n = Number(store[k]);
          if (!Number.isFinite(n) || n < 0) throw new AppError(400, `${k} must be a positive number.`);
          doc.store[k] = n;
        }
      }
      if (doc.store.currency && !/^[A-Z]{3}$/.test(doc.store.currency)) throw new AppError(400, 'Currency must be a 3-letter code like INR, AZN or USD.');
    }

    if (payment) {
      if (payment.razorpayKeyId !== undefined) doc.payment.razorpayKeyId = String(payment.razorpayKeyId).trim();
      // Empty secret = keep the old one (the panel never receives the real secret)
      if (payment.razorpayKeySecret) doc.payment.razorpayKeySecret = String(payment.razorpayKeySecret).trim();
      if (payment.mode !== undefined) {
        if (!['mock', 'razorpay'].includes(payment.mode)) throw new AppError(400, 'Invalid payment mode.');
        if (payment.mode === 'razorpay' && !(doc.payment.razorpayKeyId && doc.payment.razorpayKeySecret) && !env.razorpayKeyId) {
          throw new AppError(400, 'Add your Razorpay Key ID and Key Secret before switching to Razorpay.');
        }
        doc.payment.mode = payment.mode;
      }
    }

    if (email) {
      for (const k of ['host', 'user', 'from']) if (email[k] !== undefined) doc.email[k] = String(email[k]).trim();
      if (email.port !== undefined) doc.email.port = Number(email.port) || 587;
      if (email.secure !== undefined) doc.email.secure = Boolean(email.secure);
      if (email.pass) doc.email.pass = String(email.pass);
      if (email.mode !== undefined) {
        if (!['local', 'smtp'].includes(email.mode)) throw new AppError(400, 'Invalid email mode.');
        if (email.mode === 'smtp' && !doc.email.host && !env.smtp.host) throw new AppError(400, 'Add the SMTP host before switching to real email.');
        doc.email.mode = email.mode;
      }
    }

    let restartCron = false;
    if (alerts) {
      if (alerts.adminEmail !== undefined) {
        const e = String(alerts.adminEmail).trim().toLowerCase();
        if (e && !EMAIL_RE.test(e)) throw new AppError(400, 'Admin alert email is not valid.');
        doc.alerts.adminEmail = e;
      }
      if (alerts.defaultThreshold !== undefined) doc.alerts.defaultThreshold = Math.max(0, Number(alerts.defaultThreshold) || 0);
      if (alerts.repeatAfterHours !== undefined) doc.alerts.repeatAfterHours = Math.max(1, Number(alerts.repeatAfterHours) || 12);
      if (alerts.checkCron !== undefined && alerts.checkCron !== doc.alerts.checkCron) {
        if (!cron.validate(String(alerts.checkCron))) throw new AppError(400, 'Invalid cron expression (example: */15 * * * *).');
        doc.alerts.checkCron = String(alerts.checkCron);
        restartCron = true;
      }
    }

    await doc.save();
    if (restartCron) await startStockMonitor();
    res.json({ message: 'Settings saved.', settings: await getAdminSettings(), system: await systemStatus() });
  })
);

/** Apply the same threshold to every inventory item. */
router.post(
  '/settings/apply-threshold',
  asyncHandler(async (req, res) => {
    const t = Number(req.body.threshold);
    if (!Number.isFinite(t) || t < 0) throw new AppError(400, 'Threshold must be a positive number.');
    const r = await Ingredient.updateMany({}, { threshold: t });
    res.json({ message: `Threshold ${t} applied to ${r.modifiedCount} items.` });
  })
);

router.post(
  '/settings/test-email',
  asyncHandler(async (req, res) => {
    const to = String(req.body.to || req.user.email).trim().toLowerCase();
    if (!EMAIL_RE.test(to)) throw new AppError(400, 'Enter a valid email address.');
    const s = await getSettings();
    if (s.email.mode === 'smtp') {
      try {
        await verifySmtp(s.email);
      } catch (err) {
        throw new AppError(400, `SMTP connection failed: ${err.message}`);
      }
    }
    const log = await sendMail({ to, subject: 'PizzaForge test email', html: testEmailTemplate(), type: 'test' }, { throwOnError: true }).catch(
      (err) => {
        throw new AppError(400, `Sending failed: ${err.message}`);
      }
    );
    res.json({
      message: log.transport === 'smtp' ? `Test email sent to ${to}.` : `Saved to the local inbox (Admin → Emails). Switch to SMTP to send real emails.`,
    });
  })
);

router.post(
  '/settings/test-razorpay',
  asyncHandler(async (req, res) => {
    const s = await getSettings();
    const keyId = String(req.body.keyId || s.payment.razorpayKeyId || '').trim();
    const keySecret = String(req.body.keySecret || s.payment.razorpayKeySecret || '').trim();
    if (!keyId || !keySecret) throw new AppError(400, 'Enter both Key ID and Key Secret.');
    if (!/^rzp_(test|live)_/.test(keyId)) throw new AppError(400, 'Key ID should start with rzp_test_ or rzp_live_.');
    const result = await testRazorpayKeys(keyId, keySecret);
    res.json({ message: `Razorpay keys are valid (${result.mode} mode).`, ...result });
  })
);

export default router;
