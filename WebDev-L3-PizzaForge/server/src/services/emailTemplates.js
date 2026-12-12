import { escapeHtml } from '../utils/helpers.js';

const STATUS_LABEL = {
  received: 'Order Received',
  in_kitchen: 'In the Kitchen',
  out_for_delivery: 'Sent to Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function layout(title, body) {
  return `<!doctype html><html><body style="margin:0;background:#f5efe6;font-family:Segoe UI,Arial,sans-serif;color:#2b2118">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.08)">
      <tr><td style="background:#17120e;padding:22px 28px;color:#fff;font-size:20px;font-weight:700">
        <span style="color:#ff6b35">●</span> PizzaForge
      </td></tr>
      <tr><td style="padding:28px">
        <h1 style="margin:0 0 14px;font-size:22px">${escapeHtml(title)}</h1>
        ${body}
      </td></tr>
      <tr><td style="padding:18px 28px;background:#faf6f0;color:#8a7a6a;font-size:12px">
        You received this email because of activity on your PizzaForge account.
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<p style="margin:24px 0"><a href="${href}" style="background:#ff6b35;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">${escapeHtml(label)}</a></p>
   <p style="font-size:12px;color:#8a7a6a;word-break:break-all">If the button doesn't work, open this link:<br>${href}</p>`;

export const verifyEmailTemplate = (name, link) =>
  layout(
    'Confirm your email',
    `<p>Hi ${escapeHtml(name)}, welcome to PizzaForge! 🍕</p>
     <p>Please confirm your email address to activate your account. This link is valid for 24 hours.</p>
     ${button(link, 'Verify email')}`
  );

export const resetPasswordTemplate = (name, link) =>
  layout(
    'Reset your password',
    `<p>Hi ${escapeHtml(name)},</p>
     <p>We received a request to reset your password. This link is valid for 1 hour. If you didn't ask for this, you can ignore this email.</p>
     ${button(link, 'Choose a new password')}`
  );

export const lowStockTemplate = (items, panelLink) =>
  layout(
    `⚠️ Low stock: ${items.length} item${items.length > 1 ? 's' : ''} need restocking`,
    `<p>The following inventory items are below their alert threshold:</p>
     <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:14px">
       <tr style="background:#faf6f0;text-align:left"><th>Item</th><th>Category</th><th>Stock</th><th>Threshold</th></tr>
       ${items
         .map(
           (i) => `<tr style="border-top:1px solid #eee">
             <td>${escapeHtml(i.name)}</td><td style="text-transform:capitalize">${escapeHtml(i.category)}</td>
             <td style="color:#d62828;font-weight:700">${i.stock}</td><td>${i.threshold}</td></tr>`
         )
         .join('')}
     </table>
     ${button(panelLink, 'Open inventory')}`
  );

export const orderConfirmedTemplate = (name, order, symbol, link) =>
  layout(
    `Order ${order.orderNumber} confirmed`,
    `<p>Hi ${escapeHtml(name)}, thanks for your order! Payment was successful and the kitchen has it.</p>
     <table width="100%" cellpadding="6" cellspacing="0" style="font-size:14px;border-collapse:collapse">
       ${order.items
         .map(
           (it) => `<tr style="border-top:1px solid #eee"><td>${it.quantity} × ${escapeHtml(it.name)} <span style="color:#8a7a6a">(${it.size})</span></td>
             <td align="right">${symbol}${it.lineTotal.toFixed(2)}</td></tr>`
         )
         .join('')}
       <tr style="border-top:2px solid #2b2118"><td><b>Total</b></td><td align="right"><b>${symbol}${order.total.toFixed(2)}</b></td></tr>
     </table>
     ${button(link, 'Track your order')}`
  );

export const statusUpdateTemplate = (name, order, link) =>
  layout(
    `Your order is now: ${STATUS_LABEL[order.status] || order.status}`,
    `<p>Hi ${escapeHtml(name)}, order <b>${order.orderNumber}</b> has a new status: <b>${STATUS_LABEL[order.status] || order.status}</b>.</p>
     ${button(link, 'View order')}`
  );

export const testEmailTemplate = () =>
  layout('Test email ✔', '<p>Your PizzaForge email settings work correctly.</p>');
