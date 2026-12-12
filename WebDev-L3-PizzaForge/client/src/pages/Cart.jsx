import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ProductImage from '../components/ProductImage.jsx';
import { useMenu } from '../components/PizzaCard.jsx';
import { Empty, Qty, Spinner } from '../components/ui.jsx';
import Icon from '../components/Icons.jsx';
import { usePayment } from '../components/Payment.jsx';
import { useAuth, useCart, useSettings, useToast } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';
import { api } from '../utils/api.js';

const METHODS = [
  ['cod', 'cash', 'pay.cod', 'pay.codSub'],
  ['card', 'card', 'pay.card', 'pay.cardSub'],
  ['upi', 'wallet', 'pay.upi', 'pay.upiSub'],
];

/** Checkout: items, delivery address, payment method, order summary. */
export default function Cart() {
  const cart = useCart();
  const { user } = useAuth();
  const { settings, money } = useSettings();
  const { data: menu } = useMenu();
  const { t } = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [pay, paymentModal] = usePayment();

  const [address, setAddress] = useState(user?.address || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState('cod');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const subtotal = cart.estimate;
  const free = settings && settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove;
  const delivery = free ? 0 : settings?.deliveryFee || 0;
  const tax = Math.round(subtotal * (settings?.taxPercent || 0)) / 100;
  const total = subtotal + delivery + tax;

  if (!cart.items.length) {
    return (
      <div className="page">
        <div className="container">
          <Empty
            icon="🛒"
            title={t('cart.empty')}
            action={
              <div className="row" style={{ justifyContent: 'center' }}>
                <Link to="/menu" className="btn btn-primary">
                  {t('nav.menu')}
                </Link>
                <Link to="/build" className="btn btn-ghost">
                  {t('nav.build')}
                </Link>
              </div>
            }
          >
            {t('cart.emptySub')}
          </Empty>
        </div>
      </div>
    );
  }

  const changeSize = (item, size) => {
    const mult = menu?.sizes?.[size] || 1;
    const unitPrice = Math.round((item.basePrice || item.unitPrice) * mult * 100) / 100;
    cart.update(item.key, { size, unitPrice, signature: item.signature.replace(/:(small|medium|large)$/, `:${size}`) });
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    if (!user) {
      nav('/login', { state: { from: '/cart' } });
      return;
    }
    setBusy(true);
    try {
      const items = cart.items.map((i) =>
        i.kind === 'custom'
          ? { kind: 'custom', baseId: i.baseId, sauceId: i.sauceId, cheeseId: i.cheeseId, veggieIds: i.veggieIds, size: i.size, quantity: i.quantity }
          : { kind: 'menu', pizzaId: i.pizzaId, size: i.size, quantity: i.quantity }
      );
      const { order, payment } = await api('/orders', { method: 'POST', body: { items, deliveryAddress: address, phone, notes, paymentMethod: method } });
      if (payment.provider === 'cod') {
        cart.clear();
        toast.success(t('checkout.success'));
        nav(`/orders/${order._id}`, { replace: true });
        return;
      }
      const result = await pay(order, payment);
      if (result.ok) {
        cart.clear();
        toast.success(t('checkout.success'));
        nav(`/orders/${order._id}`, { replace: true });
      } else {
        toast.error(result.reason || t('checkout.payFailed'));
        nav(`/orders/${order._id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <h1 className="page-title">
          <button type="button" className="back-arrow" onClick={() => nav(-1)} aria-label={t('common.back')}>
            <Icon name="arrowLeft" size={26} />
          </button>
          {t('checkout.title')}
        </h1>

        <form className="checkout" onSubmit={placeOrder}>
          <div className="stack" style={{ gap: 18 }}>
            <div className="card">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>{t('checkout.items')}</h3>
                <button type="button" className="link-btn" onClick={cart.clear}>
                  {t('checkout.clear')}
                </button>
              </div>
              {cart.items.map((i) => (
                <div className="cart-item" key={i.key}>
                  <ProductImage item={i} height={64} rounded={10} className="cart-thumb" />
                  <div className="cart-item-info">
                    <h4>{i.name}</h4>
                    <p>{i.summary}</p>
                    {i.isPizza !== false && i.size !== 'regular' && (
                      <select className="size-select" value={i.size} onChange={(e) => changeSize(i, e.target.value)} aria-label={t('builder.size')}>
                        {['small', 'medium', 'large'].map((s) => (
                          <option key={s} value={s}>
                            {t(`size.${s}`)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <Qty value={i.quantity} onChange={(q) => cart.setQty(i.key, q)} />
                  <b className="cart-line">{money(i.unitPrice * i.quantity)}</b>
                  <button type="button" className="btn btn-ghost icon-btn" onClick={() => cart.remove(i.key)} aria-label="Remove">
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="card stack">
              <h3 style={{ margin: 0 }}>{t('checkout.address')}</h3>
              <label className="field-icon">
                <Icon name="pin" size={18} />
                <textarea className="input" required minLength={8} value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('checkout.addressPh')} />
              </label>
              <label className="field-icon">
                <Icon name="phone" size={18} />
                <input className="input" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('checkout.phone')} />
              </label>
              <input className="input" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('checkout.notesPh')} aria-label={t('checkout.notes')} />
            </div>

            <div className="card stack">
              <h3 style={{ margin: 0 }}>{t('checkout.payment')}</h3>
              {METHODS.map(([key, ico, label, sub]) => (
                <label key={key} className={`radio-row ${method === key ? 'checked' : ''}`}>
                  <input type="radio" name="pm" checked={method === key} onChange={() => setMethod(key)} />
                  <Icon name={ico} size={22} className="pm-ico" />
                  <span style={{ flex: 1 }}>
                    <b>{t(label)}</b>
                    <span className="subtle" style={{ display: 'block' }}>
                      {t(sub)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <aside className="card preview-card summary-card">
            <h3>{t('checkout.summary')}</h3>
            {cart.items.map((i) => (
              <div className="summary-line" key={i.key}>
                <span>
                  {i.name} × {i.quantity}
                </span>
                <span>{money(i.unitPrice * i.quantity)}</span>
              </div>
            ))}
            <div className="divider" />
            <div className="summary-line">
              <span>{t('checkout.subtotal')}</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="summary-line">
              <span>{t('checkout.delivery')}</span>
              <span>{delivery ? money(delivery) : <span style={{ color: 'var(--success)' }}>{t('checkout.free')}</span>}</span>
            </div>
            {tax > 0 && (
              <div className="summary-line">
                <span>
                  {t('checkout.tax')} ({settings?.taxPercent}%)
                </span>
                <span>{money(tax)}</span>
              </div>
            )}
            <div className="summary-total">
              <span>{t('checkout.total')}</span>
              <span>{money(total)}</span>
            </div>
            {settings?.freeDeliveryAbove > 0 && delivery > 0 && (
              <p className="subtle" style={{ marginTop: 10 }}>
                {t('checkout.freeHint', { amount: money(settings.freeDeliveryAbove - subtotal) })}
              </p>
            )}
            {error && (
              <div className="form-error" style={{ marginTop: 14 }}>
                {error}
              </div>
            )}
            <button className="btn btn-primary btn-block btn-lg" style={{ marginTop: 18 }} disabled={busy}>
              {busy ? <Spinner small /> : user ? `${t('checkout.place')} →` : t('checkout.loginToOrder')}
            </button>
            {method !== 'cod' && <div className="pay-badges">🔒 {settings?.paymentMode === 'razorpay' ? t('checkout.secureRzp') : t('checkout.secureTest')}</div>}
            <p className="subtle" style={{ marginTop: 10, textAlign: 'center' }}>
              {t('checkout.serverNote')}
            </p>
          </aside>
        </form>
      </div>
      {paymentModal}
    </div>
  );
}
