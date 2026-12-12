export function money(amount, settings) {
  const n = Number(amount) || 0;
  const code = settings?.currency || 'INR';
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : undefined, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${settings?.currencySymbol || ''}${n.toFixed(2)}`;
  }
}

export const STATUS = {
  pending_payment: { label: 'Awaiting payment', tone: 'muted', icon: '⏳' },
  payment_failed: { label: 'Payment failed', tone: 'danger', icon: '✕' },
  received: { label: 'Order Received', tone: 'warn', icon: '🧾' },
  in_kitchen: { label: 'In the Kitchen', tone: 'accent', icon: '🔥' },
  out_for_delivery: { label: 'Sent to Delivery', tone: 'info', icon: '🛵' },
  delivered: { label: 'Delivered', tone: 'success', icon: '✓' },
  cancelled: { label: 'Cancelled', tone: 'danger', icon: '✕' },
};

export const TRACK_STEPS = ['received', 'in_kitchen', 'out_for_delivery', 'delivered'];

export const NEXT_STATUS = {
  received: ['in_kitchen', 'cancelled'],
  in_kitchen: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  pending_payment: ['cancelled'],
  payment_failed: ['cancelled'],
};

export const ACTION_LABEL = {
  in_kitchen: 'Start cooking',
  out_for_delivery: 'Send to delivery',
  delivered: 'Mark delivered',
  cancelled: 'Cancel',
};

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

export const SIZE_LABEL = { small: 'Small 8″', medium: 'Medium 10″', large: 'Large 12″', regular: 'Regular' };

export const CAT_EMOJI = { drinks: '🥤', sides: '🍞', desserts: '🍰', classic: '🍕', vegetarian: '🥬', chicken: '🍗', special: '⭐', custom: '🛠️' };

export const passwordIssues = (pw) => {
  const issues = [];
  if (pw.length < 8) issues.push('8+ characters');
  if (!/[0-9]/.test(pw)) issues.push('a number');
  if (!/[A-Za-z]/.test(pw)) issues.push('a letter');
  return issues;
};
