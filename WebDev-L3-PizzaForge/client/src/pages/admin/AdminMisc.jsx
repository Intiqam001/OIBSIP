import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../utils/api.js';
import { useSettings, useToast } from '../../context/AppContext.jsx';
import { Empty, PageLoader } from '../../components/ui.jsx';
import { EmailViewer } from '../Misc.jsx';
import { fmtDate, CAT_EMOJI } from '../../utils/format.js';
import { useT } from '../../utils/i18n.jsx';
import { Link } from 'react-router-dom';

export function AdminCustomers() {
  const { money } = useSettings();
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => adminApi('/users').then((d) => setUsers(d.users)).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (u, field) => {
    try {
      await adminApi(`/users/${u.id}`, { method: 'PATCH', body: { [field]: !u[field] } });
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (!users) return <PageLoader />;
  const list = users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Customers</h1>
          <span className="muted">{users.length} registered customers</span>
        </div>
        <input className="input" style={{ width: 260 }} placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!list.length ? (
        <Empty icon="👥" title="No customers found" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Joined</th>
                <th>Orders</th>
                <th>Spent</th>
                <th>Email</th>
                <th>Account</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="row">
                      <span className="avatar">{u.name[0]?.toUpperCase()}</span>
                      <div>
                        <b>{u.name}</b>
                        <div className="subtle">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="muted">{fmtDate(u.createdAt)}</td>
                  <td>{u.orders}</td>
                  <td>{money(u.spent)}</td>
                  <td>
                    {u.isVerified ? (
                      <span className="badge tone-success">Verified</span>
                    ) : (
                      <button className="btn btn-ghost btn-sm" onClick={() => toggle(u, 'isVerified')}>
                        Mark verified
                      </button>
                    )}
                  </td>
                  <td>
                    <button className={`btn btn-sm ${u.isActive ? 'btn-ghost' : 'btn-danger'}`} onClick={() => toggle(u, 'isActive')}>
                      {u.isActive ? 'Active · disable' : 'Disabled · enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function AdminEmails() {
  const [emails, setEmails] = useState(null);
  const [active, setActive] = useState(null);
  const [type, setType] = useState('all');
  useEffect(() => {
    adminApi('/emails').then((d) => {
      setEmails(d.emails);
      setActive(d.emails[0] || null);
    });
  }, []);
  if (!emails) return <PageLoader />;
  const list = emails.filter((e) => type === 'all' || e.type === type);
  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Emails</h1>
          <span className="muted">Every email the system sent — verification, password reset, orders and low-stock alerts.</span>
        </div>
      </div>
      <div className="tabs">
        {['all', 'low-stock', 'verify', 'reset', 'order', 'test'].map((t) => (
          <button key={t} className={`tab ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
            {t}
          </button>
        ))}
      </div>
      {list.length ? <EmailViewer emails={list} active={active} setActive={setActive} /> : <Empty icon="📭" title="No emails yet" />}
    </>
  );
}

/* ───────────────────────── Categories ───────────────────────── */
export function AdminCategories() {
  const { t } = useT();
  const [cats, setCats] = useState(null);
  useEffect(() => {
    adminApi('/categories').then((d) => setCats(d.categories));
  }, []);
  if (!cats) return <PageLoader />;
  return (
    <>
      <div className="admin-top">
        <div>
          <h1>{t('admin.categories')}</h1>
          <span className="muted">Pizza categories use inventory ingredients; drinks, sides and desserts keep their own stock.</span>
        </div>
      </div>
      <div className="cat-cards">
        {cats.map((c) => (
          <Link key={c.key} to={`/admin/products?cat=${c.key}`} className="card cat-card">
            <span className="cat-card-ico">{CAT_EMOJI[c.key]}</span>
            <div style={{ flex: 1 }}>
              <b>{t(`cat.${c.key}`)}</b>
              <div className="subtle">{c.isPizza ? 'Pizza · built from inventory' : 'Product · own stock'}</div>
            </div>
            <div className="cat-count">
              <b>{c.active}</b>
              <span className="subtle">/ {c.total} active</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

/* ───────────────────────── Reports ───────────────────────── */
export function AdminReports() {
  const { t } = useT();
  const { money } = useSettings();
  const [days, setDays] = useState(30);
  const [r, setR] = useState(null);
  useEffect(() => {
    setR(null);
    adminApi(`/reports?days=${days}`).then(setR);
  }, [days]);

  const exportCsv = () => {
    const rows = [['Date', 'Orders', 'Revenue'], ...r.daily.map((d) => [d._id, d.orders, d.revenue.toFixed(2)])];
    const blob = new Blob([rows.map((x) => x.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pizzaforge-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="admin-top">
        <h1>{t('admin.reports')}</h1>
        <div className="row">
          <select className="input select range-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 12 months</option>
          </select>
          <button className="btn btn-ghost" onClick={exportCsv} disabled={!r}>
            Export CSV
          </button>
        </div>
      </div>
      {!r ? (
        <PageLoader />
      ) : (
        <>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div className="kpi"><div><div className="kpi-value">{money(r.totals.revenue)}</div><div className="kpi-label">{t('admin.revenue')}</div></div></div>
            <div className="kpi"><div><div className="kpi-value">{r.totals.orders}</div><div className="kpi-label">{t('admin.totalOrders')}</div></div></div>
            <div className="kpi"><div><div className="kpi-value">{money(r.totals.avg || 0)}</div><div className="kpi-label">Average order value</div></div></div>
          </div>
          <div className="dash-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="card">
              <h3>Top products</h3>
              <table className="table">
                <tbody>
                  {r.top.map((x) => (
                    <tr key={x._id}><td>{x._id}</td><td>{x.qty} sold</td><td><b>{money(x.revenue)}</b></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="stack" style={{ gap: 18 }}>
              <div className="card">
                <h3>By category</h3>
                {r.byCategory.map((x) => (
                  <div className="summary-line" key={x._id}><span>{t(`cat.${x._id}`)} · {x.qty}</span><b>{money(x.revenue)}</b></div>
                ))}
              </div>
              <div className="card">
                <h3>By payment method</h3>
                {r.byPayment.map((x) => (
                  <div className="summary-line" key={x._id}><span>{t(`pm.${x._id || 'card'}`)} · {x.orders} orders</span><b>{money(x.revenue)}</b></div>
                ))}
              </div>
            </div>
          </div>
          <div className="card" style={{ marginTop: 18 }}>
            <h3>Daily sales</h3>
            <table className="table">
              <thead><tr><th>Date</th><th>Orders</th><th>Revenue</th></tr></thead>
              <tbody>
                {r.daily.map((d) => (
                  <tr key={d._id}><td>{d._id}</td><td>{d.orders}</td><td><b>{money(d.revenue)}</b></td></tr>
                ))}
                {!r.daily.length && <tr><td colSpan={3} className="muted">No sales in this period yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
