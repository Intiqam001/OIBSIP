import crypto from 'node:crypto';
import { AppError } from '../utils/helpers.js';

const RZP_API = 'https://api.razorpay.com/v1';

const authHeader = (keyId, secret) => 'Basic ' + Buffer.from(`${keyId}:${secret}`).toString('base64');

/**
 * Payment provider abstraction.
 * "mock"     -> built-in test checkout (no account needed). Same flow, same screens.
 * "razorpay" -> real Razorpay Checkout (test or live keys). Switched from Admin -> Settings.
 */
export function isRazorpayReady(settings) {
  const p = settings.payment;
  return p.mode === 'razorpay' && p.razorpayKeyId && p.razorpayKeySecret;
}

export async function createPaymentOrder(order, settings) {
  if (isRazorpayReady(settings)) {
    const { razorpayKeyId, razorpayKeySecret } = settings.payment;
    const res = await fetch(`${RZP_API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authHeader(razorpayKeyId, razorpayKeySecret) },
      body: JSON.stringify({
        amount: Math.round(order.total * 100), // smallest currency unit (paise)
        currency: order.currency,
        receipt: order.orderNumber,
        notes: { orderId: String(order._id) },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AppError(502, `Razorpay error: ${data?.error?.description || res.statusText}`);
    }
    return {
      provider: 'razorpay',
      keyId: razorpayKeyId,
      providerOrderId: data.id,
      amount: data.amount,
      currency: data.currency,
    };
  }

  return {
    provider: 'mock',
    keyId: 'mock_key',
    providerOrderId: `mock_order_${crypto.randomBytes(6).toString('hex')}`,
    amount: Math.round(order.total * 100),
    currency: order.currency,
  };
}

/** Razorpay signature check: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyRazorpaySignature({ providerOrderId, paymentId, signature }, secret) {
  if (!providerOrderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${providerOrderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Used by Admin -> Settings -> "Test keys". */
export async function testRazorpayKeys(keyId, secret) {
  const res = await fetch(`${RZP_API}/orders?count=1`, { headers: { Authorization: authHeader(keyId, secret) } });
  if (res.status === 401) throw new AppError(400, 'Razorpay rejected these keys (401 Unauthorized).');
  if (!res.ok) throw new AppError(502, `Razorpay responded with ${res.status}.`);
  return { ok: true, mode: keyId.startsWith('rzp_live_') ? 'live' : 'test' };
}
