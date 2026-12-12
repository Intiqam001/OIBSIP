import { Setting } from '../models/Setting.js';
import { env } from '../config/env.js';
import { maskSecret } from '../utils/helpers.js';

/** Returns the settings document (creates it on first call). */
export async function getSettingsDoc() {
  // Atomic "find or create" — never creates a second settings document
  return Setting.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global', 'alerts.adminEmail': env.adminEmail } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

/** Effective settings = DB values, with optional .env overrides for secrets. */
export async function getSettings() {
  const s = (await getSettingsDoc()).toObject();
  if (env.razorpayKeyId && env.razorpayKeySecret) {
    s.payment.razorpayKeyId = env.razorpayKeyId;
    s.payment.razorpayKeySecret = env.razorpayKeySecret;
    s.payment.envOverride = true;
  }
  if (env.smtp.host && env.smtp.user) {
    Object.assign(s.email, {
      host: env.smtp.host,
      port: env.smtp.port,
      user: env.smtp.user,
      pass: env.smtp.pass,
      from: env.smtp.from || s.email.from,
      envOverride: true,
    });
  }
  if (!s.alerts.adminEmail) s.alerts.adminEmail = env.adminEmail;
  return s;
}

/** Safe to send to any visitor. */
export async function getPublicSettings() {
  const s = await getSettings();
  return {
    storeName: s.store.name,
    currency: s.store.currency,
    currencySymbol: s.store.currencySymbol,
    deliveryFee: s.store.deliveryFee,
    freeDeliveryAbove: s.store.freeDeliveryAbove,
    taxPercent: s.store.taxPercent,
    paymentMode: s.payment.mode,
    razorpayKeyId: s.payment.mode === 'razorpay' ? s.payment.razorpayKeyId : '',
    emailMode: s.email.mode,
  };
}

/** For the admin panel — secrets are masked, never sent back in full. */
export async function getAdminSettings() {
  const s = await getSettings();
  return {
    store: s.store,
    payment: {
      mode: s.payment.mode,
      razorpayKeyId: s.payment.razorpayKeyId,
      razorpayKeySecretMasked: maskSecret(s.payment.razorpayKeySecret),
      hasSecret: Boolean(s.payment.razorpayKeySecret),
      envOverride: Boolean(s.payment.envOverride),
    },
    email: {
      mode: s.email.mode,
      host: s.email.host,
      port: s.email.port,
      secure: s.email.secure,
      user: s.email.user,
      from: s.email.from,
      passMasked: maskSecret(s.email.pass),
      hasPass: Boolean(s.email.pass),
      envOverride: Boolean(s.email.envOverride),
    },
    alerts: s.alerts,
  };
}
