import cron from 'node-cron';
import { Ingredient } from '../models/Ingredient.js';
import { getSettings } from './settings.js';
import { sendMail } from './mailer.js';
import { lowStockTemplate } from './emailTemplates.js';
import { emitToAdmins } from './socket.js';
import { env } from '../config/env.js';

let task = null;
let lastRun = null;

/**
 * Finds ingredients below their threshold and emails the admin.
 * An item is alerted once, then again only after `repeatAfterHours`
 * (or after it was restocked and dropped again) — no email spam.
 */
export async function checkLowStock({ force = false } = {}) {
  const settings = await getSettings();
  const repeatMs = (settings.alerts.repeatAfterHours || 12) * 3600 * 1000;

  // Items that recovered: clear their alert flag so a future drop alerts again
  await Ingredient.updateMany({ $expr: { $gte: ['$stock', '$threshold'] }, lastAlertAt: { $ne: null } }, { lastAlertAt: null });

  const low = await Ingredient.find({ isActive: true, $expr: { $lt: ['$stock', '$threshold'] } }).sort({ stock: 1 });
  const due = force ? low : low.filter((i) => !i.lastAlertAt || Date.now() - i.lastAlertAt.getTime() > repeatMs);

  lastRun = { at: new Date(), lowCount: low.length, alerted: due.length };

  if (due.length && settings.alerts.adminEmail) {
    await sendMail({
      to: settings.alerts.adminEmail,
      subject: `⚠️ PizzaForge low stock: ${due.map((i) => i.name).join(', ')}`,
      html: lowStockTemplate(due, `${env.clientUrl}/admin/inventory`),
      type: 'low-stock',
    });
    await Ingredient.updateMany({ _id: { $in: due.map((i) => i._id) } }, { lastAlertAt: new Date() });
    emitToAdmins('inventory:low', { items: due.map((i) => ({ id: i._id, name: i.name, stock: i.stock })) });
  }
  return { lowItems: low, alerted: due.length, lastRun };
}

/** Starts (or restarts after settings change) the scheduled job. */
export async function startStockMonitor() {
  const settings = await getSettings();
  let expr = settings.alerts.checkCron || '*/15 * * * *';
  if (!cron.validate(expr)) {
    console.warn(`⏰ Invalid cron "${expr}", falling back to every 15 minutes.`);
    expr = '*/15 * * * *';
  }
  task?.stop();
  task = cron.schedule(expr, () => {
    checkLowStock().catch((err) => console.error('Stock check failed:', err.message));
  });
  console.log(`⏰ Low-stock monitor scheduled (${expr})`);
  return expr;
}

export const getMonitorStatus = () => ({ running: Boolean(task), lastRun });
