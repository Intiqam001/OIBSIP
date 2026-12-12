import { useCallback, useRef, useState } from 'react';
import { api } from '../utils/api.js';
import { useAuth, useSettings } from '../context/AppContext.jsx';
import { Modal, Spinner } from './ui.jsx';

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(window.Razorpay);
    s.onerror = () => reject(new Error('Could not load Razorpay Checkout. Check your internet connection.'));
    document.body.appendChild(s);
  });
}

const METHODS = [
  { id: 'upi', label: 'UPI', sub: 'Google Pay, PhonePe, Paytm', icon: '📱' },
  { id: 'card', label: 'Card', sub: 'Visa, Mastercard, RuPay', icon: '💳' },
  { id: 'netbanking', label: 'Netbanking', sub: 'All major banks', icon: '🏦' },
];

/**
 * usePayment() -> [pay, modalElement]
 *   const result = await pay(order, payment)   // { ok: true, order } | { ok: false, reason }
 *
 * provider "razorpay" -> opens the real Razorpay Checkout popup.
 * provider "mock"     -> opens the built-in test gateway (same flow: Success / Failure).
 * The server verifies the result either way.
 */
export function usePayment() {
  const { user } = useAuth();
  const { money } = useSettings();
  const [mock, setMock] = useState(null); // { order, payment }
  const [method, setMethod] = useState('upi');
  const [busy, setBusy] = useState(false);
  const resolver = useRef(null);

  const finish = (result) => {
    setMock(null);
    setBusy(false);
    resolver.current?.(result);
    resolver.current = null;
  };

  const verify = async (orderId, body) => {
    const data = await api(`/orders/${orderId}/pay/verify`, { method: 'POST', body });
    return { ok: true, order: data.order, message: data.message };
  };

  const fail = async (orderId, reason) => {
    const data = await api(`/orders/${orderId}/pay/fail`, { method: 'POST', body: { reason } }).catch(() => ({}));
    return { ok: false, reason, order: data.order };
  };

  const pay = useCallback(
    (order, payment) =>
      new Promise((resolve) => {
        resolver.current = resolve;

        if (payment.provider === 'razorpay') {
          loadRazorpay()
            .then((Razorpay) => {
              const rzp = new Razorpay({
                key: payment.keyId,
                amount: payment.amount,
                currency: payment.currency,
                order_id: payment.providerOrderId,
                name: 'PizzaForge',
                description: `Order ${order.orderNumber}`,
                prefill: { name: user?.name, email: user?.email, contact: order.phone },
                theme: { color: '#ff6b35' },
                handler: async (resp) => {
                  try {
                    finish(
                      await verify(order._id, {
                        providerOrderId: resp.razorpay_order_id,
                        paymentId: resp.razorpay_payment_id,
                        signature: resp.razorpay_signature,
                      })
                    );
                  } catch (err) {
                    finish({ ok: false, reason: err.message });
                  }
                },
                modal: { ondismiss: async () => resolver.current && finish(await fail(order._id, 'Payment window closed')) },
              });
              rzp.on('payment.failed', async (r) => finish(await fail(order._id, r?.error?.description || 'Payment failed')));
              rzp.open();
            })
            .catch((err) => finish({ ok: false, reason: err.message }));
        } else {
          setMethod('upi');
          setMock({ order, payment });
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user]
  );

  const mockSuccess = async () => {
    setBusy(true);
    try {
      finish(await verify(mock.order._id, { providerOrderId: mock.payment.providerOrderId, paymentId: `mock_pay_${method}_${Date.now().toString(36)}` }));
    } catch (err) {
      finish({ ok: false, reason: err.message });
    }
  };
  const mockFailure = async () => {
    setBusy(true);
    finish(await fail(mock.order._id, `Test payment declined (${method})`));
  };
  const mockClose = async () => {
    if (busy || !mock) return;
    finish(await fail(mock.order._id, 'Payment window closed'));
  };

  const modal = (
    <Modal open={Boolean(mock)} onClose={mockClose} bare className="paygate" title="Payment">
      {mock && (
        <>
          <div className="paygate-head">
            <div className="row-between">
              <b>PizzaForge</b>
              <button onClick={mockClose} style={{ background: 'none', border: 0, color: '#fff', fontSize: 18, cursor: 'pointer' }} aria-label="Close">
                ✕
              </button>
            </div>
            <small>Order {mock.order.orderNumber}</small>
            <div className="paygate-amount">{money(mock.order.total)}</div>
          </div>
          <div className="paygate-body">
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: '#4b5563' }}>Choose a payment method</div>
            {METHODS.map((m) => (
              <button key={m.id} className={`paygate-method ${method === m.id ? 'active' : ''}`} onClick={() => setMethod(m.id)}>
                <span style={{ fontSize: 22 }}>{m.icon}</span>
                <span>
                  <b style={{ display: 'block', fontSize: 14 }}>{m.label}</b>
                  <span style={{ fontSize: 12, color: '#6b7280' }}>{m.sub}</span>
                </span>
              </button>
            ))}
            <div className="paygate-test">
              <b>Test mode.</b> No real money is charged. Choose the result to simulate:
            </div>
            <div className="paygate-btns">
              <button className="btn paygate-fail" disabled={busy} onClick={mockFailure}>
                Failure
              </button>
              <button className="btn paygate-success" disabled={busy} onClick={mockSuccess}>
                {busy ? <Spinner small /> : 'Success'}
              </button>
            </div>
          </div>
          <div className="paygate-foot">🔒 Secured test checkout · switch to Razorpay in Admin → Settings</div>
        </>
      )}
    </Modal>
  );

  return [pay, modal];
}
