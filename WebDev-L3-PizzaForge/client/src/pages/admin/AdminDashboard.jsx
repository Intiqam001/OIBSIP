import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../utils/api.js';
import { useSettings } from '../../context/AppContext.jsx';
import { usePolling } from '../../utils/useSocket.js';
import { useT } from '../../utils/i18n.jsx';
import { PageLoader, StatusBadge } from '../../components/ui.jsx';
import Icon from '../../components/Icons.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { timeAgo } from '../../utils/format.js';
import { useAdminLive } from './AdminLayout.jsx';

function AreaChart({ data, money }) {
  const W = 640;
  const H = 210;
  const L = 46;
  const P = 16;
  const max = Math.max(10, ...data.map((d) => d.revenue)) * 1.15;
  const x = (i) => L + (i * (W - L - P)) / Math.max(1, data.length - 1);
  const y = (v) => H - 26 - (v / max) * (H - 26 - P);
  const pts = data.map((d, i) => [x(i), y(d.revenue)]);
  // smooth curve (Catmull-Rom → Bézier)
  const path = pts
    .map(([px, py], i) => {
      if (!i) return `M${px},${py}`;
      const [x0, y0] = pts[i - 2] || pts[i - 1];
      const [x1, y1] = pts[i - 1];
      const [x3, y3] = pts[i + 1] || [px, py];
      return `C${x1 + (px - x0) / 6},${y1 + (py - y0) / 6} ${px - (x3 - x1) / 6},${py - (y3 - y1) / 6} ${px},${py}`;
    })
    .join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const every = Math.ceil(data.length / 7);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="area-chart" role="img" aria-label="Sales chart">
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--red)" stopOpacity=".28" />
          <stop offset="100%" stopColor="var(--red)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - P} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--text-3)">
            {money(Math.round(v))}
          </text>
        </g>
      ))}
      {pts.length > 1 && <path d={`${path} L${x(data.length - 1)},${H - 26} L${x(0)},${H - 26} Z`} fill="url(#areaFill)" />}
      <path d={path} fill="none" stroke="var(--red)" strokeWidth="2.6" />
      {data.map((d, i) =>
        i % every === 0 || i === data.length - 1 ? (
          <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10.5" fill="var(--text-3)">
            {new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </text>
        ) : null
      )}
    </svg>
  );
}

function Kpi({ icon, value, label, growth }) {
  return (
    <div className="kpi">
      <span className="kpi-ico">
        <Icon name={icon} size={28} strokeWidth={1.7} />
      </span>
      <div>
        <div className="kpi-value">{value}</div>
        <div className="kpi-label">{label}</div>
        {growth !== undefined && <div className={`kpi-growth ${growth < 0 ? 'down' : ''}`}>{growth < 0 ? '▼' : '▲'} {growth > 0 ? '+' : ''}{growth}%</div>}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { money } = useSettings();
  const { t } = useT();
  const { tick, invTick } = useAdminLive();
  const [range, setRange] = useState('month');
  const [s, setS] = useState(null);
  const load = useCallback(() => adminApi(`/stats?range=${range}`).then(setS).catch(() => {}), [range]);
  useEffect(() => {
    load();
  }, [load, tick, invTick]);
  usePolling(load, 30000);

  if (!s) return <PageLoader />;

  return (
    <>
      <div className="admin-top">
        <h1>{t('admin.dashboard')}</h1>
        <select className="input select range-select" value={range} onChange={(e) => setRange(e.target.value)}>
          <option value="today">{t('admin.today')}</option>
          <option value="week">{t('admin.week')}</option>
          <option value="month">{t('admin.month')}</option>
        </select>
      </div>

      {s.lowStock.length > 0 && (
        <div className="banner banner-warn" style={{ marginBottom: 18 }}>
          <span style={{ flex: 1 }}>
            ⚠️ <b>{s.lowStock.length} low stock:</b> {s.lowStock.map((i) => `${i.name} (${i.stock})`).join(', ')}
          </span>
          <Link to="/admin/inventory" className="btn btn-sm btn-ghost">
            Restock →
          </Link>
        </div>
      )}

      <div className="kpis">
        <Kpi icon="layers" value={money(s.revenue.value)} label={t('admin.revenue')} growth={s.revenue.growth} />
        <Kpi icon="bag" value={s.orders.value} label={t('admin.totalOrders')} growth={s.orders.growth} />
        <Kpi icon="users" value={s.customers.value} label={t('admin.customers')} growth={s.customers.growth} />
        <Kpi icon="clock" value={s.pending} label={t('admin.pending')} />
      </div>

      <div className="dash-grid">
        <div className="card">
          <div className="row-between">
            <h3 style={{ margin: 0 }}>{t('admin.salesOverview')}</h3>
            <span className="subtle">{money(s.daily.reduce((a, d) => a + d.revenue, 0))}</span>
          </div>
          <AreaChart data={s.daily} money={money} />
        </div>
        <div className="card">
          <h3>{t('admin.topSelling')}</h3>
          {s.topPizzas.length ? (
            s.topPizzas.map((p) => (
              <div key={p.name} className="top-item">
                <ProductImage item={p} height={34} rounded={6} className="top-thumb" />
                <b>{p.name}</b>
                <span className="muted">{t('admin.ordersN', { n: p.qty })}</span>
              </div>
            ))
          ) : (
            <p className="muted">No sales in this period yet.</p>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: 0, marginTop: 18 }}>
        <div className="row-between" style={{ padding: '16px 20px' }}>
          <h3 style={{ margin: 0 }}>{t('admin.recent')}</h3>
          <Link to="/admin/orders" className="btn btn-ghost btn-sm">
            View all
          </Link>
        </div>
        <table className="table">
          <tbody>
            {s.recent.map((o) => (
              <tr key={o._id}>
                <td>
                  <b>{o.orderNumber}</b>
                  <div className="subtle">{o.user?.name}</div>
                </td>
                <td className="order-row-items">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                <td>{money(o.total)}</td>
                <td className="subtle">{o.payment?.method === 'cod' ? 'Cash' : 'Online'}</td>
                <td>
                  <StatusBadge status={o.status} />
                </td>
                <td className="subtle">{timeAgo(o.createdAt)}</td>
              </tr>
            ))}
            {!s.recent.length && (
              <tr>
                <td className="muted" style={{ padding: 30, textAlign: 'center' }}>
                  No orders yet — place one from the store and it appears here live.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
