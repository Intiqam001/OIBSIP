import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi } from '../../utils/api.js';
import { useSettings, useToast } from '../../context/AppContext.jsx';
import { usePolling } from '../../utils/useSocket.js';
import { Empty, Modal, PageLoader, StatusBadge, Spinner } from '../../components/ui.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { ACTION_LABEL, NEXT_STATUS, SIZE_LABEL, STATUS, fmtDate, timeAgo } from '../../utils/format.js';
import { useAdminLive } from './AdminLayout.jsx';

const FILTERS = [
  ['active', 'Active'],
  ['received', 'New'],
  ['in_kitchen', 'In kitchen'],
  ['out_for_delivery', 'Out for delivery'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
  ['pending_payment', 'Unpaid'],
  ['', 'All'],
];

export default function AdminOrders() {
  const { money } = useSettings();
  const toast = useToast();
  const { tick, bump } = useAdminLive();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'active';
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [view, setView] = useState(null);
  const seen = useRef(new Set());
  const [fresh, setFresh] = useState(new Set());

  const load = useCallback(
    () =>
      adminApi(`/orders?status=${status}&page=${page}&q=${encodeURIComponent(q)}`)
        .then((d) => {
          const newOnes = d.orders.filter((o) => seen.current.size && !seen.current.has(o._id)).map((o) => o._id);
          d.orders.forEach((o) => seen.current.add(o._id));
          if (newOnes.length) setFresh(new Set(newOnes));
          setData(d);
        })
        .catch((e) => toast.error(e.message)),
    [status, page, q, toast]
  );

  useEffect(() => {
    load();
  }, [load, tick]);
  usePolling(load, 15000);

  const move = async (order, next) => {
    if (next === 'cancelled' && !window.confirm(`Cancel order ${order.orderNumber}?${order.payment?.status === 'paid' ? ' The customer has paid — remember to refund.' : ''}`)) return;
    setBusyId(order._id);
    try {
      const d = await adminApi(`/orders/${order._id}/status`, { method: 'PATCH', body: { status: next } });
      toast.success(`${d.order.orderNumber} → ${STATUS[next].label}`);
      if (view?._id === order._id) setView({ ...view, ...d.order, user: view.user });
      bump();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Orders</h1>
          <span className="muted">Update a status and the customer sees it instantly.</span>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            load();
          }}
        >
          <input className="input" style={{ width: 220 }} placeholder="Search order no. (PF-…)" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-ghost">Search</button>
        </form>
      </div>

      <div className="tabs">
        {FILTERS.map(([k, l]) => (
          <button
            key={k || 'all'}
            className={`tab ${status === k ? 'active' : ''}`}
            onClick={() => {
              setPage(1);
              setParams(k ? { status: k } : { status: '' });
            }}
          >
            {l}
          </button>
        ))}
      </div>

      {!data ? (
        <PageLoader />
      ) : !data.orders.length ? (
        <div className="card">
          <Empty icon="🧾" title="No orders here">
            {status === 'active' ? 'New paid orders appear here automatically — with a sound.' : 'Try another filter.'}
          </Empty>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o._id} className={fresh.has(o._id) ? 'flash' : ''}>
                    <td>
                      <button className="btn-link" style={{ background: 'none', border: 0, color: 'var(--text)', cursor: 'pointer', padding: 0, textAlign: 'left' }} onClick={() => setView(o)}>
                        <b>{o.orderNumber}</b>
                        <div className="subtle">{timeAgo(o.createdAt)}</div>
                      </button>
                    </td>
                    <td>
                      {o.user?.name}
                      <div className="subtle">{o.phone}</div>
                    </td>
                    <td className="order-row-items">{o.items.map((i) => `${i.quantity}× ${i.name}${i.size !== 'regular' ? ` (${i.size[0].toUpperCase()})` : ''}`).join(', ')}</td>
                    <td>
                      <b>{money(o.total)}</b>
                      <div className="subtle">{o.payment?.method === 'cod' ? 'Cash' : 'Online'} · {o.payment?.status}</div>
                    </td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {(NEXT_STATUS[o.status] || []).map((n) => (
                          <button key={n} className={`btn btn-sm ${n === 'cancelled' ? 'btn-danger' : 'btn-primary'}`} disabled={busyId === o._id} onClick={() => move(o, n)}>
                            {busyId === o._id ? <Spinner small /> : ACTION_LABEL[n]}
                          </button>
                        ))}
                        <button className="btn btn-ghost btn-sm" onClick={() => setView(o)}>
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.pages > 1 && (
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                ← Prev
              </button>
              <span className="subtle">
                Page {data.page} of {data.pages}
              </span>
              <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
                Next →
              </button>
            </div>
          )}
        </>
      )}

      <Modal open={Boolean(view)} onClose={() => setView(null)} title={view ? `Order ${view.orderNumber}` : ''} wide>
        {view && (
          <div className="stack">
            <div className="row-between">
              <StatusBadge status={view.status} />
              <span className="subtle">{fmtDate(view.createdAt)}</span>
            </div>
            {view.items.map((i, idx) => (
              <div className="cart-item" key={idx}>
                <ProductImage item={i} height={56} rounded={8} className="cart-thumb" />
                <div className="cart-item-info">
                  <h4>
                    {i.quantity}× {i.name} · {SIZE_LABEL[i.size]}
                  </h4>
                  <p>{[i.base?.name, i.sauce?.name, i.cheese?.name, ...(i.veggies || []).map((v) => v.name)].filter(Boolean).join(' · ')}</p>
                </div>
                <b>{money(i.lineTotal)}</b>
              </div>
            ))}
            <div className="summary-total" style={{ fontSize: 16 }}>
              <span>Total</span>
              <span>{money(view.total)}</span>
            </div>
            <div className="card card-tight" style={{ background: 'var(--bg-2)' }}>
              <b>{view.user?.name}</b> · {view.user?.email}
              <div className="muted" style={{ fontSize: 14 }}>
                {view.deliveryAddress} · {view.phone}
              </div>
              {view.notes && <div className="subtle">Note: “{view.notes}”</div>}
            </div>
            <div className="subtle">
              Payment: {view.payment?.method === 'cod' ? 'Cash on Delivery' : view.payment?.provider} · {view.payment?.status} {view.payment?.paymentId && `· ${view.payment.paymentId}`}
              {view.payment?.failureReason && <div style={{ color: 'var(--warn)' }}>{view.payment.failureReason}</div>}
            </div>
            <ul className="timeline">
              {view.statusHistory.map((h, i) => (
                <li key={i}>
                  <span style={{ flex: 1 }}>{STATUS[h.status]?.label}</span>
                  <span className="subtle">
                    {h.by} · {fmtDate(h.at)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {(NEXT_STATUS[view.status] || []).map((n) => (
                <button key={n} className={`btn ${n === 'cancelled' ? 'btn-danger' : 'btn-primary'}`} disabled={busyId === view._id} onClick={() => move(view, n)}>
                  {ACTION_LABEL[n]}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
