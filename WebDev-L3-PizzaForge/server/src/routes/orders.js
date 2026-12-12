import { Router } from 'express';
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Pizza } from '../models/Pizza.js';
import { Review } from '../models/Review.js';
import { requireCustomer } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/helpers.js';
import { buildOrderItems, computeTotals } from '../services/pricing.js';
import { findShortages, deductStockForOrder, restoreStockForOrder } from '../services/inventory.js';
import { createPaymentOrder, verifyRazorpaySignature, isRazorpayReady } from '../services/payment.js';
import { getSettings } from '../services/settings.js';
import { emitToAdmins, emitToUser } from '../services/socket.js';
import { sendMail } from '../services/mailer.js';
import { orderConfirmedTemplate } from '../services/emailTemplates.js';
import { env } from '../config/env.js';

const router = Router();
router.use(requireCustomer);

async function loadOwnOrder(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'Order not found.');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new AppError(404, 'Order not found.');
  return order;
}

function setStatus(order, status, by) {
  order.status = status;
  order.statusHistory.push({ status, by, at: new Date() });
}

async function startPayment(order, settings) {
  const payment = await createPaymentOrder(order, settings);
  order.payment = { method: order.payment?.method || 'card', provider: payment.provider, providerOrderId: payment.providerOrderId, status: 'created' };
  if (order.status === 'payment_failed') setStatus(order, 'pending_payment', 'customer');
  await order.save();
  return payment;
}

// ── Create order (from the order summary page) ─────────────
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const deliveryAddress = String(req.body.deliveryAddress || '').trim();
    const phone = String(req.body.phone || '').trim();
    if (deliveryAddress.length < 8) throw new AppError(400, 'Please enter a full delivery address.');
    if (!/^[+\d][\d\s-]{6,17}$/.test(phone)) throw new AppError(400, 'Please enter a valid phone number.');

    const items = await buildOrderItems(req.body.items);
    const shortages = await findShortages(items);
    if (shortages.length) {
      throw new AppError(409, `Not enough stock for: ${shortages.map((s) => s.name).join(', ')}.`, { shortages });
    }

    const settings = await getSettings();
    const totals = computeTotals(items, settings.store);
    const method = ['cod', 'card', 'upi'].includes(req.body.paymentMethod) ? req.body.paymentMethod : 'card';
    const order = new Order({
      user: req.user._id,
      items,
      ...totals,
      currency: settings.store.currency,
      deliveryAddress,
      phone,
      notes: String(req.body.notes || '').slice(0, 300),
      payment: { method, provider: method === 'cod' ? 'cod' : 'mock', status: method === 'cod' ? 'pending' : 'created' },
    });

    let payment;
    if (method === 'cod') {
      // Cash on Delivery: the order goes straight to the kitchen; it is paid when delivered.
      await deductStockForOrder(order);
      order.status = 'received';
      order.statusHistory = [{ status: 'received', by: 'customer (cash on delivery)', at: new Date() }];
      await order.save();
      payment = { provider: 'cod' };
      emitToAdmins('order:new', order);
      sendMail({
        to: req.user.email,
        subject: `Order ${order.orderNumber} confirmed 🍕`,
        html: orderConfirmedTemplate(req.user.name, order, settings.store.currencySymbol, `${env.clientUrl}/orders/${order._id}`),
        type: 'order',
      }).catch(() => {});
    } else {
      payment = await startPayment(order, settings);
    }

    // Remember address/phone for next time
    if (!req.user.address || !req.user.phone) {
      req.user.address ||= deliveryAddress;
      req.user.phone ||= phone;
      await req.user.save();
    }

    res.status(201).json({ order, payment });
  })
);

// ── Retry payment ──────────────────────────────────────────
router.post(
  '/:id/pay',
  asyncHandler(async (req, res) => {
    const order = await loadOwnOrder(req);
    if (!['pending_payment', 'payment_failed'].includes(order.status)) throw new AppError(400, 'This order is already paid or closed.');
    const shortages = await findShortages(order.items);
    if (shortages.length) throw new AppError(409, `Not enough stock for: ${shortages.map((s) => s.name).join(', ')}.`);
    const payment = await startPayment(order, await getSettings());
    res.json({ order, payment });
  })
);

// ── Confirm payment ────────────────────────────────────────
router.post(
  '/:id/pay/verify',
  asyncHandler(async (req, res) => {
    const order = await loadOwnOrder(req);
    if (order.payment.status === 'paid') return res.json({ order });
    if (!['pending_payment', 'payment_failed'].includes(order.status)) throw new AppError(400, 'This order cannot be paid.');

    const settings = await getSettings();
    const { providerOrderId, paymentId, signature } = req.body;

    if (order.payment.provider === 'razorpay') {
      if (!isRazorpayReady(settings)) throw new AppError(400, 'Razorpay is not configured.');
      if (providerOrderId !== order.payment.providerOrderId) throw new AppError(400, 'Payment does not match this order.');
      const ok = verifyRazorpaySignature({ providerOrderId, paymentId, signature }, settings.payment.razorpayKeySecret);
      if (!ok) throw new AppError(400, 'Payment signature verification failed.');
      order.payment.paymentId = paymentId;
      order.payment.signature = signature;
    } else {
      if (settings.payment.mode !== 'mock') throw new AppError(400, 'Test payments are disabled. Please pay again.');
      order.payment.paymentId = paymentId || `mock_pay_${Date.now().toString(36)}`;
    }

    // Payment OK -> take ingredients from stock
    try {
      await deductStockForOrder(order);
    } catch (err) {
      order.payment.status = 'paid';
      order.payment.paidAt = new Date();
      order.payment.failureReason = 'Paid but out of stock — refund required';
      setStatus(order, 'cancelled', 'system');
      await order.save();
      emitToAdmins('order:updated', order);
      throw err;
    }

    order.payment.status = 'paid';
    order.payment.paidAt = new Date();
    setStatus(order, 'received', 'payment');
    await order.save();

    emitToAdmins('order:new', order);
    emitToUser(req.user._id, 'order:updated', order);
    sendMail({
      to: req.user.email,
      subject: `Order ${order.orderNumber} confirmed 🍕`,
      html: orderConfirmedTemplate(req.user.name, order, settings.store.currencySymbol, `${env.clientUrl}/orders/${order._id}`),
      type: 'order',
    }).catch(() => {});

    res.json({ order, message: 'Payment successful! Your order is in.' });
  })
);

router.post(
  '/:id/pay/fail',
  asyncHandler(async (req, res) => {
    const order = await loadOwnOrder(req);
    if (order.status !== 'pending_payment') return res.json({ order });
    order.payment.status = 'failed';
    order.payment.failureReason = String(req.body.reason || 'Payment was not completed').slice(0, 200);
    setStatus(order, 'payment_failed', 'payment');
    await order.save();
    res.json({ order });
  })
);

// ── Read ───────────────────────────────────────────────────
router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ orders });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => res.json({ order: await loadOwnOrder(req) }))
);

// ── Rate a product from a delivered order ──────────────────
router.post(
  '/:id/review',
  asyncHandler(async (req, res) => {
    const order = await loadOwnOrder(req);
    if (order.status !== 'delivered') throw new AppError(400, 'You can rate items after your order is delivered.');
    const rating = Math.round(Number(req.body.rating));
    if (!(rating >= 1 && rating <= 5)) throw new AppError(400, 'Rating must be between 1 and 5.');
    const item = order.items.find((i) => i.pizza && String(i.pizza) === String(req.body.pizzaId));
    if (!item) throw new AppError(400, 'This item is not in the order.');
    if (item.reviewed) throw new AppError(409, 'You already rated this item.');

    await Review.create({ user: req.user._id, pizza: item.pizza, order: order._id, rating, comment: String(req.body.comment || '').slice(0, 400) });
    const [agg] = await Review.aggregate([
      { $match: { pizza: item.pizza } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    await Pizza.updateOne({ _id: item.pizza }, { ratingAvg: Math.round((agg?.avg || 0) * 10) / 10, ratingCount: agg?.count || 0 });
    item.reviewed = true;
    await order.save();
    res.json({ order, message: 'Thanks for your rating!' });
  })
);

// ── Cancel (customer) — only before the kitchen starts ─────
router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await loadOwnOrder(req);
    if (!['pending_payment', 'payment_failed', 'received'].includes(order.status)) {
      throw new AppError(400, 'The kitchen already started this order, so it can no longer be cancelled.');
    }
    if (order.status === 'received') {
      await restoreStockForOrder(order);
      if (order.payment.status === 'paid') order.payment.failureReason = 'Cancelled by customer — refund required';
    }
    setStatus(order, 'cancelled', 'customer');
    await order.save();
    emitToAdmins('order:updated', order);
    res.json({ order, message: 'Order cancelled.' });
  })
);

export default router;
