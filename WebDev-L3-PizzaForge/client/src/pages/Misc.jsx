import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api.js';
import { useAuth, useToast } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';
import { Empty, PageLoader, PasswordInput, Spinner } from '../components/ui.jsx';
import { fmtDate } from '../utils/format.js';

/* ───────────────────────── Profile ───────────────────────── */
export function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', address: user.address || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy('profile');
    try {
      const d = await api('/auth/me', { method: 'PATCH', body: form });
      setUser(d.user);
      toast.success(d.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    setBusy('pw');
    try {
      const d = await api('/auth/change-password', { method: 'POST', body: pw });
      toast.success(d.message);
      setPw({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="page-head">
          <span className="eyebrow">Account</span>
          <h1>Your profile</h1>
        </div>
        <div className="stack" style={{ gap: 20 }}>
          <form className="card stack" onSubmit={save}>
            <h3 style={{ margin: 0 }}>Personal details</h3>
            <div className="field">
              <label>Email</label>
              <input className="input" value={user.email} disabled />
            </div>
            <div className="field">
              <label>Full name</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Default delivery address</label>
              <textarea className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <button className="btn btn-primary" disabled={busy === 'profile'}>
                {busy === 'profile' ? <Spinner small /> : 'Save changes'}
              </button>
            </div>
          </form>
          <form className="card stack" onSubmit={changePw}>
            <h3 style={{ margin: 0 }}>Change password</h3>
            <div className="field">
              <label>Current password</label>
              <PasswordInput value={pw.currentPassword} onChange={(v) => setPw({ ...pw, currentPassword: v })} />
            </div>
            <div className="field">
              <label>New password</label>
              <PasswordInput value={pw.newPassword} onChange={(v) => setPw({ ...pw, newPassword: v })} showRules autoComplete="new-password" />
            </div>
            <div>
              <button className="btn btn-ghost" disabled={busy === 'pw'}>
                {busy === 'pw' ? <Spinner small /> : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────── Local demo inbox (/dev/inbox) ─────────────────── */
export function DevInbox() {
  const [params, setParams] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') || '');
  const [emails, setEmails] = useState(null);
  const [active, setActive] = useState(null);
  const [error, setError] = useState('');

  const load = (addr) => {
    setError('');
    api(`/dev/inbox${addr ? `?email=${encodeURIComponent(addr)}` : ''}`)
      .then((d) => {
        setEmails(d.emails);
        setActive(d.emails[0] || null);
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load(params.get('email') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <div className="page">
      <div className="container">
        <div className="page-head row-between">
          <div>
            <span className="eyebrow">Demo mode</span>
            <h1>Local inbox</h1>
            <p className="muted" style={{ margin: 0 }}>
              While real email is not configured, verification and password-reset emails land here.
            </p>
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              setParams(email ? { email } : {});
            }}
          >
            <input className="input" style={{ width: 260 }} placeholder="Filter by email address" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn btn-ghost">Filter</button>
          </form>
        </div>
        {error ? (
          <Empty icon="📭" title="Inbox unavailable">{error}</Empty>
        ) : !emails ? (
          <PageLoader />
        ) : !emails.length ? (
          <Empty icon="📭" title="No emails yet">Register an account or request a password reset.</Empty>
        ) : (
          <EmailViewer emails={emails} active={active} setActive={setActive} />
        )}
        <p className="subtle" style={{ marginTop: 16 }}>
          Links inside these emails work normally. <Link to="/login">Go to login →</Link>
        </p>
      </div>
    </div>
  );
}

export function EmailViewer({ emails, active, setActive }) {
  return (
    <div className="email-list">
      <div className="card" style={{ padding: 8, maxHeight: 640, overflow: 'auto' }}>
        {emails.map((m) => (
          <button key={m._id} className={`email-item ${active?._id === m._id ? 'active' : ''}`} onClick={() => setActive(m)}>
            <b>{m.subject}</b>
            <span className="subtle">
              to {m.to} · {fmtDate(m.createdAt)}
            </span>
            {m.status === 'failed' && <span className="badge tone-danger" style={{ marginTop: 6 }}>Failed: {m.error}</span>}
          </button>
        ))}
      </div>
      <div>
        {active && (
          // The email HTML is rendered in a sandboxed iframe; links open in a new tab.
          <iframe className="email-frame" title={active.subject} sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={active.html.replace('<head>', '<head><base target="_blank">').replace('<html>', '<html><head><base target="_blank"></head>')} />
        )}
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="page">
      <div className="container">
        <Empty icon="🍕" title="Page not found" action={<Link to="/" className="btn btn-primary">Back home</Link>}>
          This slice seems to have been eaten.
        </Empty>
      </div>
    </div>
  );
}

/* ───────────────────────── About ───────────────────────── */
export function About() {
  const { t } = useT();
  return (
    <div className="page">
      <div className="container about">
        <div className="about-grid">
          <div>
            <span className="eyebrow">PizzaForge</span>
            <h1 className="page-title">{t('about.title')}</h1>
            <p className="lead-text">{t('about.lead')}</p>
            <p className="muted">{t('about.p1')}</p>
            <p className="muted">{t('about.p2')}</p>
            <div className="about-stats">
              <div>
                <b>5×5</b>
                <span>{t('about.stat1')}</span>
              </div>
              <div>
                <b>30–45</b>
                <span>{t('about.stat2')}</span>
              </div>
              <div>
                <b>100%</b>
                <span>{t('about.stat3')}</span>
              </div>
            </div>
          </div>
          <div className="about-img" style={{ backgroundImage: 'url(/images/hero.jpg)' }} />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Contact ───────────────────────── */
export function Contact() {
  const { t } = useT();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await api('/contact', { method: 'POST', body: form });
      toast.success(d.message);
      setForm({ name: '', email: '', message: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page">
      <div className="container narrow">
        <h1 className="page-title">{t('contact.title')}</h1>
        <p className="muted">{t('contact.lead')}</p>
        <div className="contact-grid">
          <form className="card stack" onSubmit={submit}>
            <input className="input" required placeholder={t('contact.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="input" type="email" required placeholder={t('contact.email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <textarea className="input" required rows={5} placeholder={t('contact.message')} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <button className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? <Spinner small /> : t('contact.send')}
            </button>
          </form>
          <div className="card stack contact-info">
            <div>
              <b>{t('contact.address')}</b>
              <p className="muted">Baku, Yasamal, A. Sharifzade St. 45</p>
            </div>
            <div>
              <b>{t('contact.email')}</b>
              <p className="muted">hello@pizzaforge.dev</p>
            </div>
            <div>
              <b>{t('contact.hours')}</b>
              <p className="muted">{t('contact.hoursVal')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
