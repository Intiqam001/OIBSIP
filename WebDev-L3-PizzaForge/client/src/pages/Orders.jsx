import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../utils/api.js';
import { useSettings, useToast } from '../context/AppContext.jsx';
import { useSocket, usePolling } from '../utils/useSocket.js';
import { useT } from '../utils/i18n.jsx';
import { Empty, Modal, PageLoader, StatusBadge, Spinner } from '../components/ui.jsx';
import OrderTracker from '../components/OrderTracker.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Icon from '../components/Icons.jsx';
import { usePayment } from '../components/Payment.jsx';
import { STATUS, fmtDate } from '../utils/format.js';

const IN_PROGRESS = ['pending_payment', 'payment_failed', 'received', 'in_kitchen', 'out_for_delivery'];
const TABS = [
  ['all', 'orders.all'],
  ['progress', 'orders.progress'],
  ['delivered', 'orders.delivered'],
  ['cancelled', 'orders.cancelled'],
];

export function OrdersList() {
  const { money } = useSettings();
  const { t } = useT();
  const [orders, setOrders] = useState(null);
  const [tab, setTab] = useState('all');
  const load = useCallback(() => api('/orders/mine').then((d) => setOrders(d.orders)).catch(() => setOrders([])), []);
  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 20000);
  useSocket('user', { 'order:updated': (o) => setOrders((cur) => cur?.map((x) => (x._id === o._id ? o : x))) });

  const shown = (orders || []).filter((o) => (tab === 'all' ? true : tab === 'progress' ? IN_PROGRESS.includes(o.status) : o.status === tab));

  return (
    <div className="page">
      <div className="container narrow">
        <h1 className="page-title">{t('orders.title')}</h1>
        <div className="tabs pill-tabs">
          {TABS.map(([k, l]) => (
            <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              {t(l)}
            </button>
          ))}
        </div>
        {!orders ? (
          <PageLoader />
        ) : !shown.length ? (
          <Empty icon="🧾" title={t('orders.none')} action={<Link to="/menu" className="btn btn-primary">{t('orders.first')}</Link>} />
        ) : (
          <div className="stack">
            {shown.map((o) => {
              const first = o.items[0];
              return (
                <Link to={`/orders/${o._id}`} key={o._id} className="order-card">
                  <div className="row-between">
                    <div>
                      <b className="order-no">{o.orderNumber}</b>
                      <div className="subtle">{fmtDate(o.createdAt)}</div>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="order-card-item">
                    <ProductImage item={first} height={52} rounded={8} className="order-thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>
                        {first.name} × {first.quantity}
                      </b>
                      {o.items.length > 1 && <span className="subtle"> {t('orders.more', { n: o.items.length - 1 })}</span>}
                      <div className="subtle">{t('orders.item', { sub: money(o.subtotal), fee: money(o.deliveryFee) })}</div>
                    </div>
                    <b className="order-card-total">{money(o.total)}</b>
                    <Icon name="chevron" size={20} className="chev" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function RateModal({ item, onClose, onSubmit }) {
  const { t } = useT();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title={item ? t('order.rateTitle', { name: item.name }) : ''}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSubmit(rating, comment);
              setBusy(false);
            }}
          >
            {busy ? <Spinner small /> : t('common.save')}
          </button>
        </>
      }
    >
      <div className="star-pick">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)} aria-label={`${n} stars`}>
            ★
          </button>
        ))}
      </div>
      <textarea className="input" style={{ marginTop: 14 }} maxLength={400} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="…" />
    </Modal>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const { money } = useSettings();
  const { t } = useT();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rateItem, setRateItem] = useState(null);
  const [pay, paymentModal] = usePayment();

  const load = useCallback(
    () =>
      api(`/orders/${id}`)
        .then((d) => setOrder(d.order))
        .catch((e) => setError(e.message)),
    [id]
  );
  useEffect(() => {
    load();
  }, [load]);

  const isLive = order && ['received', 'in_kitchen', 'out_for_delivery'].includes(order.status);
  usePolling(load, 10000, Boolean(isLive));
  useSocket('user', {
    'order:updated': (o) => {
      if (o._id === id) {
        setOrder(o);
        toast.info(`${STATUS[o.status]?.icon} ${t(`status.${o.status}`)}`);
      }
    },
  });

  if (error) return <Empty icon="⚠️" title={error} />;
  if (!order) return <PageLoader />;

  const retryPayment = async () => {
    setBusy(true);
    try {
      const { order: o, payment } = await api(`/orders/${order._id}/pay`, { method: 'POST' });
      const result = await pay(o, payment);
      if (result.ok) setOrder(result.order);
      else {
        toast.error(result.reason || t('checkout.payFailed'));
        load();
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm(t('order.cancelQ'))) return;
    try {
      const d = await api(`/orders/${order._id}/cancel`, { method: 'POST' });
      setOrder(d.order);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const submitRating = async (rating, comment) => {
    try {
      const d = await api(`/orders/${order._id}/review`, { method: 'POST', body: { pizzaId: rateItem.pizza, rating, comment } });
      setOrder(d.order);
      toast.success(d.message);
      setRateItem(null);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const canPay = ['pending_payment', 'payment_failed'].includes(order.status);
  const canCancel = ['pending_payment', 'payment_failed', 'received'].includes(order.status);
  const tracked = ['received', 'in_kitchen', 'out_for_delivery', 'delivered'].includes(order.status);

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 1000 }}>
        <Link to="/orders" className="subtle row" style={{ gap: 6 }}>
          <Icon name="arrowLeft" size={16} /> {t('order.back')}
        </Link>
        <div className="row-between" style={{ margin: '10px 0 22px' }}>
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>
              {t('order.title', { n: order.orderNumber })}
            </h1>
            <span className="muted">{t('order.placed', { date: fmtDate(order.createdAt) })}</span>
          </div>
          <div className="row">
            {isLive && <span className="live-dot">{t('order.liveUpdates')}</span>}
            <StatusBadge status={order.status} />
          </div>
        </div>

        {canPay && (
          <div className="banner banner-warn" style={{ marginBottom: 20 }}>
            <span style={{ flex: 1 }}>{order.status === 'payment_failed' ? t('order.failed', { reason: order.payment?.failureReason || '—' }) : t('order.waiting')}</span>
            <button className="btn btn-primary btn-sm" onClick={retryPayment} disabled={busy}>
              {busy ? <Spinner small /> : t('order.pay', { amount: money(order.total) })}
            </button>
          </div>
        )}
        {order.status === 'cancelled' && order.payment?.failureReason && (
          <div className="banner banner-info" style={{ marginBottom: 20 }}>
            {order.payment.failureReason}
          </div>
        )}

        {tracked && (
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: 0 }}>{t(`order.msg.${order.status}`)}</h3>
            <OrderTracker status={order.status} />
          </div>
        )}

        <div className="checkout" style={{ gridTemplateColumns: '1fr 320px' }}>
          <div className="card">
            <h3>{t('order.items')}</h3>
            {order.items.map((i, idx) => (
              <div className="cart-item" key={idx}>
                <ProductImage item={i} height={56} rounded={10} className="cart-thumb" />
                <div className="cart-item-info">
                  <h4>
                    {i.quantity}× {i.name} <span className="badge">{t(`size.${i.size}`)}</span>
                  </h4>
                  <p>{[i.base?.name, i.sauce?.name, i.cheese?.name, ...(i.veggies || []).map((v) => v.name)].filter(Boolean).join(' · ')}</p>
                </div>
                <b>{money(i.lineTotal)}</b>
                {order.status === 'delivered' && i.pizza && (
                  <button className="btn btn-ghost btn-sm" disabled={i.reviewed} onClick={() => setRateItem(i)}>
                    {i.reviewed ? t('order.rated') : `★ ${t('order.rate')}`}
                  </button>
                )}
              </div>
            ))}
            <div className="divider" />
            <div className="summary-line">
              <span>{t('checkout.subtotal')}</span>
              <span>{money(order.subtotal)}</span>
            </div>
            <div className="summary-line">
              <span>{t('checkout.delivery')}</span>
              <span>{order.deliveryFee ? money(order.deliveryFee) : t('checkout.free')}</span>
            </div>
            {order.tax > 0 && (
              <div className="summary-line">
                <span>{t('checkout.tax')}</span>
                <span>{money(order.tax)}</span>
              </div>
            )}
            <div className="summary-total">
              <span>{t('checkout.total')}</span>
              <span>{money(order.total)}</span>
            </div>
          </div>
          <div className="stack" style={{ gap: 18 }}>
            <div className="card card-tight">
              <h3>{t('order.delivery')}</h3>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                {order.deliveryAddress}
                <br />
                {order.phone}
              </p>
              {order.notes && <p className="subtle">“{order.notes}”</p>}
            </div>
            <div className="card card-tight">
              <h3>{t('order.payment')}</h3>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                {t(`pm.${order.payment?.method || 'card'}`)} · {order.payment?.status}
              </p>
            </div>
            <div className="card card-tight">
              <h3>{t('order.timeline')}</h3>
              <ul className="timeline">
                {order.statusHistory.map((h, i) => (
                  <li key={i}>
                    <span style={{ flex: 1 }}>{t(`status.${h.status}`)}</span>
                    <span className="subtle">{fmtDate(h.at)}</span>
                  </li>
                ))}
              </ul>
            </div>
            {canCancel && (
              <button className="btn btn-danger" onClick={cancel}>
                {t('order.cancel')}
              </button>
            )}
          </div>
        </div>
      </div>
      <RateModal item={rateItem} onClose={() => setRateItem(null)} onSubmit={submitRating} />
      {paymentModal}
    </div>
  );
}
