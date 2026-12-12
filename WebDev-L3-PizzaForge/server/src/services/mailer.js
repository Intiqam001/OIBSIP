import nodemailer from 'nodemailer';
import { EmailLog } from '../models/EmailLog.js';
import { getSettings } from './settings.js';
import { env } from '../config/env.js';

function buildTransport(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port) || 587,
    secure: Boolean(cfg.secure) || Number(cfg.port) === 465,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
  });
}

/**
 * Sends an email.
 *  - email.mode = "local": stored in the database and shown in the in-app inbox
 *    (Admin -> Emails, or /dev/inbox for users). No email account needed.
 *  - email.mode = "smtp":  sent through a real SMTP server (Gmail, Brevo, Mailgun, ...).
 * Every message is logged either way.
 */
export async function sendMail({ to, subject, html, type = 'general' }, { throwOnError = false } = {}) {
  const settings = await getSettings();
  const cfg = settings.email;

  if (cfg.mode !== 'smtp' || !cfg.host) {
    const log = await EmailLog.create({ to, subject, html, type, transport: 'local', status: 'delivered-local' });
    if (!env.isProd) console.log(`✉️  [local inbox] "${subject}" -> ${to}  (open ${env.clientUrl}/dev/inbox)`);
    return log;
  }

  try {
    await buildTransport(cfg).sendMail({ from: cfg.from, to, subject, html });
    return await EmailLog.create({ to, subject, html, type, transport: 'smtp', status: 'sent' });
  } catch (err) {
    console.error('✉️  SMTP send failed:', err.message);
    const log = await EmailLog.create({ to, subject, html, type, transport: 'smtp', status: 'failed', error: err.message });
    if (throwOnError) throw err;
    return log;
  }
}

/** Used by the "Test connection" button in Admin Settings. */
export async function verifySmtp(cfg) {
  const transport = buildTransport(cfg);
  await transport.verify();
  return true;
}
