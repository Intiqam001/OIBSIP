import { useEffect, useState } from 'react';
import { adminApi } from '../../utils/api.js';
import { useSettings, useToast } from '../../context/AppContext.jsx';
import { PageLoader, Spinner, Switch } from '../../components/ui.jsx';
import { fmtDate } from '../../utils/format.js';

const CURRENCIES = [
  ['INR', '₹', 'Indian Rupee'],
  ['AZN', '₼', 'Azerbaijani Manat'],
  ['USD', '$', 'US Dollar'],
  ['EUR', '€', 'Euro'],
  ['GBP', '£', 'British Pound'],
];

const SMTP_PRESETS = {
  Gmail: { host: 'smtp.gmail.com', port: 587, secure: false, hint: 'Use a Google "App Password" (Google Account → Security → 2-Step Verification → App passwords).' },
  Brevo: { host: 'smtp-relay.brevo.com', port: 587, secure: false, hint: 'Free plan: 300 emails/day. Use the SMTP key from Brevo → SMTP & API.' },
  Outlook: { host: 'smtp.office365.com', port: 587, secure: false, hint: 'Use your Outlook/Microsoft 365 email and password or app password.' },
};

const CRON_PRESETS = [
  ['*/5 * * * *', 'Every 5 minutes'],
  ['*/15 * * * *', 'Every 15 minutes'],
  ['*/30 * * * *', 'Every 30 minutes'],
  ['0 * * * *', 'Every hour'],
  ['0 9 * * *', 'Daily at 09:00'],
];

function Check({ ok, warn, title, children }) {
  const tone = ok ? 'tone-success' : warn ? 'tone-warn' : 'tone-muted';
  return (
    <li>
      <span className={`check-icon ${tone}`}>{ok ? '✓' : warn ? '!' : '○'}</span>
      <div style={{ flex: 1 }}>
        <b>{title}</b>
        <div className="subtle">{children}</div>
      </div>
    </li>
  );
}

function ModeToggle({ value, onChange, options }) {
  return (
    <div className="mode-toggle">
      {options.map(([v, title, sub]) => (
        <button type="button" key={v} className={`mode-option ${value === v ? 'active' : ''}`} onClick={() => onChange(v)}>
          <b>{title}</b>
          <span>{sub}</span>
        </button>
      ))}
    </div>
  );
}

export default function AdminSettings() {
  const toast = useToast();
  const { reload: reloadPublic } = useSettings();
  const [data, setData] = useState(null);
  const [store, setStore] = useState(null);
  const [payment, setPayment] = useState(null);
  const [email, setEmail] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [busy, setBusy] = useState('');
  const [testTo, setTestTo] = useState('');

  const apply = (d) => {
    setData(d);
    setStore(d.settings.store);
    setPayment({ ...d.settings.payment, razorpayKeySecret: '' });
    setEmail({ ...d.settings.email, pass: '' });
    setAlerts(d.settings.alerts);
  };

  useEffect(() => {
    adminApi('/settings').then(apply).catch((e) => toast.error(e.message));
  }, [toast]);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy('');
    }
  };

  const saveSection = (section, body) =>
    run(section, async () => {
      const d = await adminApi('/settings', { method: 'PUT', body: { [section]: body } });
      apply(d);
      reloadPublic();
      toast.success(d.message);
    });

  if (!data) return <PageLoader />;
  const sys = data.system;

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Settings</h1>
          <span className="muted">Switch from demo mode to real services here — no code changes needed.</span>
        </div>
      </div>

      {/* ── Go-live checklist ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row-between">
          <h3 style={{ margin: 0 }}>🚀 Go-live checklist</h3>
          <span className={`badge ${sys.payment === 'razorpay' && sys.email === 'smtp' && sys.database === 'external' ? 'tone-success' : 'tone-warn'}`}>
            {sys.payment === 'razorpay' && sys.email === 'smtp' && sys.database === 'external' ? 'Production ready' : 'Demo mode'}
          </span>
        </div>
        <ul className="check-list">
          <Check ok={sys.payment === 'razorpay'} warn={sys.payment !== 'razorpay'} title={`Payments: ${sys.payment === 'razorpay' ? `Razorpay (${sys.razorpayEnvironment} keys)` : 'Test checkout'}`}>
            {sys.payment === 'razorpay' ? 'Real Razorpay Checkout is active.' : 'Add Razorpay keys below and switch the mode to go live.'}
          </Check>
          <Check ok={sys.email === 'smtp'} warn={sys.email !== 'smtp'} title={`Email: ${sys.email === 'smtp' ? 'SMTP (real emails)' : 'Local inbox'}`}>
            {sys.email === 'smtp' ? 'Emails are delivered to real inboxes.' : 'Emails are stored in Admin → Emails. Configure SMTP below to send real emails.'}
          </Check>
          <Check ok={sys.database === 'external'} warn={sys.database !== 'external'} title={`Database: ${sys.database === 'external' ? 'External MongoDB' : 'Built-in local MongoDB'}`}>
            {sys.database === 'external'
              ? 'Connected via MONGODB_URI.'
              : 'For hosting, create a free MongoDB Atlas cluster and put its connection string in server/.env as MONGODB_URI, then restart.'}
          </Check>
          <Check ok={sys.jwtSecretCustom} warn={!sys.jwtSecretCustom} title="Security: JWT secret">
            {sys.jwtSecretCustom ? 'A custom JWT_SECRET is set.' : 'Set a long random JWT_SECRET in server/.env before going live.'}
          </Check>
          <Check ok={sys.monitor?.running} title="Low-stock monitor (node-cron)">
            {sys.monitor?.running ? `Running. Last check: ${sys.monitor.lastRun ? fmtDate(sys.monitor.lastRun.at) : 'not yet'}` : 'Not running'}
          </Check>
        </ul>
      </div>

      <div className="settings-grid">
        {/* ── Payment ── */}
        <div className="card stack">
          <h3 style={{ margin: 0 }}>💳 Payments</h3>
          <ModeToggle
            value={payment.mode}
            onChange={(mode) => setPayment({ ...payment, mode })}
            options={[
              ['mock', 'Test checkout', 'Built-in, no account needed'],
              ['razorpay', 'Razorpay', 'Real checkout (test or live keys)'],
            ]}
          />
          <div className="field">
            <label>Razorpay Key ID</label>
            <input className="input" placeholder="rzp_test_xxxxxxxxxxxx" value={payment.razorpayKeyId} onChange={(e) => setPayment({ ...payment, razorpayKeyId: e.target.value })} />
          </div>
          <div className="field">
            <label>Razorpay Key Secret</label>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder={payment.hasSecret ? `Saved (${payment.razorpayKeySecretMasked}) — leave empty to keep` : 'Paste your key secret'}
              value={payment.razorpayKeySecret}
              onChange={(e) => setPayment({ ...payment, razorpayKeySecret: e.target.value })}
            />
            <span className="hint">Razorpay Dashboard → Account &amp; Settings → API Keys. Test keys start with rzp_test_. The secret is never sent back to the browser.</span>
          </div>
          {payment.envOverride && <div className="banner banner-info">Keys are currently provided by server/.env and override these fields.</div>}
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button
              className="btn btn-ghost"
              disabled={busy === 'rzp-test'}
              onClick={() =>
                run('rzp-test', async () => {
                  const d = await adminApi('/settings/test-razorpay', { method: 'POST', body: { keyId: payment.razorpayKeyId, keySecret: payment.razorpayKeySecret } });
                  toast.success(d.message);
                })
              }
            >
              {busy === 'rzp-test' ? <Spinner small /> : 'Test keys'}
            </button>
            <button
              className="btn btn-primary"
              disabled={busy === 'payment'}
              onClick={() => saveSection('payment', { mode: payment.mode, razorpayKeyId: payment.razorpayKeyId, razorpayKeySecret: payment.razorpayKeySecret })}
            >
              {busy === 'payment' ? <Spinner small /> : 'Save payment settings'}
            </button>
          </div>
        </div>

        {/* ── Email ── */}
        <div className="card stack">
          <h3 style={{ margin: 0 }}>✉️ Email delivery</h3>
          <ModeToggle
            value={email.mode}
            onChange={(mode) => setEmail({ ...email, mode })}
            options={[
              ['local', 'Local inbox', 'Emails shown in the app'],
              ['smtp', 'SMTP', 'Gmail, Brevo, Outlook…'],
            ]}
          />
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span className="subtle">Presets:</span>
            {Object.entries(SMTP_PRESETS).map(([name, p]) => (
              <button
                type="button"
                key={name}
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setEmail({ ...email, host: p.host, port: p.port, secure: p.secure });
                  toast.info(p.hint);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', gap: 12 }}>
            <div className="field">
              <label>SMTP host</label>
              <input className="input" placeholder="smtp.gmail.com" value={email.host} onChange={(e) => setEmail({ ...email, host: e.target.value })} />
            </div>
            <div className="field">
              <label>Port</label>
              <input className="input" type="number" value={email.port} onChange={(e) => setEmail({ ...email, port: e.target.value })} />
            </div>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Username</label>
              <input className="input" autoComplete="off" value={email.user} onChange={(e) => setEmail({ ...email, user: e.target.value })} />
            </div>
            <div className="field">
              <label>Password / app password</label>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                placeholder={email.hasPass ? `Saved (${email.passMasked})` : ''}
                value={email.pass}
                onChange={(e) => setEmail({ ...email, pass: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label>From address</label>
            <input className="input" value={email.from} onChange={(e) => setEmail({ ...email, from: e.target.value })} />
          </div>
          <Switch checked={email.secure} onChange={(v) => setEmail({ ...email, secure: v })} label="Use SSL/TLS (port 465)" />
          {email.envOverride && <div className="banner banner-info">SMTP is currently provided by server/.env and overrides these fields.</div>}
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              disabled={busy === 'email'}
              onClick={() => saveSection('email', { mode: email.mode, host: email.host, port: email.port, secure: email.secure, user: email.user, pass: email.pass, from: email.from })}
            >
              {busy === 'email' ? <Spinner small /> : 'Save email settings'}
            </button>
          </div>
          <div className="row">
            <input className="input" placeholder="Send a test email to…" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
            <button
              className="btn btn-ghost"
              disabled={busy === 'mail-test'}
              onClick={() =>
                run('mail-test', async () => {
                  const d = await adminApi('/settings/test-email', { method: 'POST', body: { to: testTo } });
                  toast.success(d.message);
                })
              }
            >
              {busy === 'mail-test' ? <Spinner small /> : 'Send test'}
            </button>
          </div>
          <span className="hint">Save first, then send a test.</span>
        </div>

        {/* ── Alerts ── */}
        <div className="card stack">
          <h3 style={{ margin: 0 }}>🔔 Low-stock alerts</h3>
          <div className="field">
            <label>Send alerts to</label>
            <input className="input" type="email" value={alerts.adminEmail} onChange={(e) => setAlerts({ ...alerts, adminEmail: e.target.value })} />
          </div>
          <div className="field">
            <label>Check schedule (node-cron)</label>
            <select
              className="input select"
              value={CRON_PRESETS.some(([v]) => v === alerts.checkCron) ? alerts.checkCron : 'custom'}
              onChange={(e) => e.target.value !== 'custom' && setAlerts({ ...alerts, checkCron: e.target.value })}
            >
              {CRON_PRESETS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
              <option value="custom">Custom…</option>
            </select>
            <input className="input" value={alerts.checkCron} onChange={(e) => setAlerts({ ...alerts, checkCron: e.target.value })} />
            <span className="hint">Cron format: minute hour day month weekday. Stock is also checked right after every order.</span>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Default threshold</label>
              <input className="input" type="number" min="0" value={alerts.defaultThreshold} onChange={(e) => setAlerts({ ...alerts, defaultThreshold: e.target.value })} />
            </div>
            <div className="field">
              <label>Repeat alert after (hours)</label>
              <input className="input" type="number" min="1" value={alerts.repeatAfterHours} onChange={(e) => setAlerts({ ...alerts, repeatAfterHours: e.target.value })} />
            </div>
          </div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-primary" disabled={busy === 'alerts'} onClick={() => saveSection('alerts', alerts)}>
              {busy === 'alerts' ? <Spinner small /> : 'Save alert settings'}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() =>
                window.confirm(`Set the alert threshold of ALL inventory items to ${alerts.defaultThreshold}?`) &&
                run('apply', async () => {
                  const d = await adminApi('/settings/apply-threshold', { method: 'POST', body: { threshold: alerts.defaultThreshold } });
                  toast.success(d.message);
                })
              }
            >
              Apply threshold to all items
            </button>
          </div>
        </div>

        {/* ── Store ── */}
        <div className="card stack">
          <h3 style={{ margin: 0 }}>🏪 Store &amp; pricing</h3>
          <div className="field">
            <label>Store name</label>
            <input className="input" value={store.name} onChange={(e) => setStore({ ...store, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Currency</label>
            <select
              className="input select"
              value={store.currency}
              onChange={(e) => {
                const c = CURRENCIES.find(([code]) => code === e.target.value);
                setStore({ ...store, currency: c[0], currencySymbol: c[1] });
              }}
            >
              {CURRENCIES.map(([code, sym, name]) => (
                <option key={code} value={code}>
                  {sym} {code} — {name}
                </option>
              ))}
            </select>
            <span className="hint">Razorpay works best with INR. Prices are not converted automatically.</span>
          </div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            <div className="field">
              <label>Delivery fee</label>
              <input className="input" type="number" min="0" value={store.deliveryFee} onChange={(e) => setStore({ ...store, deliveryFee: e.target.value })} />
            </div>
            <div className="field">
              <label>Free above</label>
              <input className="input" type="number" min="0" value={store.freeDeliveryAbove} onChange={(e) => setStore({ ...store, freeDeliveryAbove: e.target.value })} />
            </div>
            <div className="field">
              <label>Tax %</label>
              <input className="input" type="number" min="0" step="0.5" value={store.taxPercent} onChange={(e) => setStore({ ...store, taxPercent: e.target.value })} />
            </div>
          </div>
          <div>
            <button className="btn btn-primary" disabled={busy === 'store'} onClick={() => saveSection('store', store)}>
              {busy === 'store' ? <Spinner small /> : 'Save store settings'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
