import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { adminApi } from '../../utils/api.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { useSocket } from '../../utils/useSocket.js';
import { LangToggle, Logo, PasswordInput, Spinner } from '../../components/ui.jsx';
import Icon from '../../components/Icons.jsx';
import { useT } from '../../utils/i18n.jsx';
import { AuthShell } from '../Auth.jsx';

/** Shared live signals for admin pages (new orders, inventory changes). */
const AdminLiveCtx = createContext({ tick: 0, invTick: 0, activeCount: 0 });
export const useAdminLive = () => useContext(AdminLiveCtx);

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.15);
      o.stop(ctx.currentTime + i * 0.15 + 0.32);
    });
  } catch {
    /* audio not available */
  }
}

const LINKS = [
  ['/admin', 'grid', 'admin.dashboard', true],
  ['/admin/orders', 'cart', 'admin.orders'],
  ['/admin/products', 'box', 'admin.products'],
  ['/admin/categories', 'layers', 'admin.categories'],
  ['/admin/inventory', 'bag', 'admin.inventory'],
  ['/admin/customers', 'users', 'admin.customers'],
  ['/admin/reports', 'chart', 'admin.reports'],
  ['/admin/emails', 'mail', 'admin.emails'],
  ['/admin/settings', 'gear', 'admin.settings'],
];

export function AdminLayout() {
  const { admin, logoutAdmin } = useAuth();
  const { t } = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [tick, setTick] = useState(0);
  const [invTick, setInvTick] = useState(0);
  const [activeCount, setActiveCount] = useState(0);

  const refreshCount = useCallback(
    () =>
      adminApi('/orders?status=active&limit=1')
        .then((d) => setActiveCount(d.total))
        .catch(() => {}),
    []
  );
  useEffect(() => {
    refreshCount();
  }, [refreshCount, tick]);

  useSocket('admin', {
    'order:new': (o) => {
      playChime();
      toast.success(`🔔 New order ${o.orderNumber}`);
      setTick((t) => t + 1);
    },
    'order:updated': () => setTick((t) => t + 1),
    'inventory:updated': () => setInvTick((t) => t + 1),
    'inventory:low': (p) => {
      toast.error(`Low stock: ${p.items.map((i) => i.name).join(', ')}`);
      setInvTick((t) => t + 1);
    },
  });

  return (
    <AdminLiveCtx.Provider value={{ tick, invTick, activeCount, bump: () => setTick((t) => t + 1) }}>
      <div className="admin-shell">
        <aside className="admin-side">
          <Link to="/admin" className="admin-brand">
            <Logo light size="sm" sub={t('brand.admin')} />
          </Link>
          {LINKS.map(([to, ico, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <Icon name={ico} size={18} />
              {t(label)}
              {label === 'admin.orders' && activeCount > 0 && <span className="count">{activeCount}</span>}
            </NavLink>
          ))}
          <div className="side-foot" style={{ marginTop: 'auto', padding: '12px' }}>
            <LangToggle className="lang-dark" />
            <div className="subtle" style={{ margin: '10px 0 8px' }}>
              {t('admin.signedIn')}
              <br />
              <b style={{ color: 'var(--text)' }}>{admin?.email}</b>
            </div>
            <div className="row">
              <Link to="/" className="btn btn-ghost btn-sm" target="_blank">
                {t('admin.viewStore')}
              </Link>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  logoutAdmin();
                  nav('/admin/login');
                }}
              >
                Log out
              </button>
            </div>
          </div>
        </aside>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </AdminLiveCtx.Provider>
  );
}

export function AdminLogin() {
  const { loginAdmin, admin } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (admin) nav('/admin', { replace: true });
  }, [admin, nav]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const d = await adminApi('/auth/login', { method: 'POST', body: { email, password } });
      loginAdmin(d.token, d.user);
      nav('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <span className="badge tone-accent" style={{ marginBottom: 12 }}>
        Restricted area
      </span>
      <h1>Admin login</h1>
      <p className="muted">Staff access only. Customer accounts can&apos;t sign in here.</p>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="aemail">Admin email</label>
          <input id="aemail" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="apw">Password</label>
          <PasswordInput id="apw" value={password} onChange={setPassword} />
        </div>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? <Spinner small /> : 'Sign in to admin'}
        </button>
      </form>
      <div className="demo-box" style={{ marginTop: 16 }}>
        Default admin: <code>admin@pizzaforge.dev</code> / <code>Admin@12345</code>
        <br />
        <span className="subtle">Change it in server/.env before going live.</span>
      </div>
    </AuthShell>
  );
}
