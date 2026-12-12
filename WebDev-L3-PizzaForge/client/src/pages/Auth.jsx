import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api.js';
import { passwordIssues } from '../utils/format.js';
import { useAuth, useToast } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';
import { Logo, PasswordInput, Spinner } from '../components/ui.jsx';
import Icon from '../components/Icons.jsx';

export function AuthShell({ children, wide }) {
  return (
    <div className="auth-center">
      <div className={`auth-card ${wide ? 'auth-wide' : ''}`}>
        <div className="auth-logo">
          <Logo size="lg" />
        </div>
        {children}
      </div>
    </div>
  );
}

function IconField({ icon, children }) {
  return (
    <div className="icon-field">
      <Icon name={icon} size={18} />
      {children}
    </div>
  );
}

const InboxLink = ({ inbox, email }) => {
  const { t } = useT();
  return inbox ? (
    <div className="banner banner-info" style={{ marginTop: 14 }}>
      <span style={{ flex: 1 }}>{t('auth.inboxNote')}</span>
      <Link className="btn btn-sm btn-ghost" to={`${inbox}${email ? `?email=${encodeURIComponent(email)}` : ''}`}>
        {t('auth.openInbox')} →
      </Link>
    </div>
  ) : null;
};

/* ─────────────────────────── Login ─────────────────────────── */
export function Login() {
  const { loginUser } = useAuth();
  const { t } = useT();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setUnverified(null);
    setBusy(true);
    try {
      const d = await api('/auth/login', { method: 'POST', body: { email, password } });
      loginUser(d.token, d.user);
      nav(loc.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      if (err.details?.code === 'EMAIL_NOT_VERIFIED') setUnverified({ inbox: err.details.inbox });
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    const d = await api('/auth/resend-verification', { method: 'POST', body: { email } }).catch((e2) => ({ message: e2.message }));
    toast.info(d.message);
  };

  return (
    <AuthShell>
      <h1>{t('auth.welcome')}</h1>
      <form className="stack" onSubmit={submit} noValidate>
        <IconField icon="mail">
          <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email')} aria-label={t('auth.email')} />
        </IconField>
        <IconField icon="lock">
          <PasswordInput id="password" value={password} onChange={setPassword} placeholder={t('auth.password')} />
        </IconField>
        {error && <div className="form-error">{error}</div>}
        {unverified && (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resend}>
              {t('auth.resend')}
            </button>
            {unverified.inbox && (
              <Link to={`${unverified.inbox}?email=${encodeURIComponent(email)}`} className="btn btn-ghost btn-sm">
                {t('auth.openInbox')}
              </Link>
            )}
          </div>
        )}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy || !email || !password}>
          {busy ? <Spinner small /> : t('auth.login')}
        </button>
      </form>
      <Link to="/forgot-password" className="auth-link">
        {t('auth.forgot')}
      </Link>
      <p className="auth-foot">
        {t('auth.noAccount')} <Link to="/register">{t('auth.signup')}</Link>
      </p>
      <div className="demo-box">
        {t('auth.demo')}: <code>demo@pizzaforge.dev</code> / <code>Demo@12345</code>
      </div>
    </AuthShell>
  );
}

/* ────────────────────────── Register ───────────────────────── */
export function Register() {
  const { t } = useT();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: typeof e === 'string' ? e : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || !form.password) return setError(t('auth.fill'));
    const issues = passwordIssues(form.password);
    if (issues.length) return setError(t('auth.pwRule', { rules: issues.join(', ') }));
    if (form.password !== form.confirm) return setError(t('auth.mismatch'));
    setBusy(true);
    try {
      setDone(await api('/auth/register', { method: 'POST', body: { name: form.name, email: form.email, phone: form.phone, password: form.password } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthShell>
        <div style={{ fontSize: 46, textAlign: 'center' }}>📬</div>
        <h1>{t('auth.checkEmail')}</h1>
        <p className="muted center">{t('auth.sentTo', { email: done.email })}</p>
        <InboxLink inbox={done.inbox} email={done.email} />
        <Link to="/login" className="btn btn-ghost btn-block" style={{ marginTop: 18 }}>
          {t('auth.backLogin')}
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>{t('auth.create')}</h1>
      <p className="muted center">{t('auth.createSub')}</p>
      <form className="stack" onSubmit={submit} noValidate>
        <IconField icon="user">
          <input id="name" className="input" autoComplete="name" value={form.name} onChange={set('name')} placeholder={`${t('auth.name')} *`} />
        </IconField>
        <IconField icon="mail">
          <input id="remail" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder={`${t('auth.email')} *`} />
        </IconField>
        <IconField icon="phone">
          <input id="rphone" className="input" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder={t('auth.phone')} />
        </IconField>
        <IconField icon="lock">
          <PasswordInput id="rpw" value={form.password} onChange={set('password')} showRules autoComplete="new-password" placeholder={`${t('auth.password')} *`} />
        </IconField>
        <IconField icon="lock">
          <PasswordInput id="rpw2" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder={`${t('auth.confirm')} *`} />
        </IconField>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? <Spinner small /> : t('auth.create')}
        </button>
      </form>
      <p className="auth-foot">
        {t('auth.haveAccount')} <Link to="/login">{t('auth.login')}</Link>
      </p>
    </AuthShell>
  );
}

/* ──────────────────────── Verify email ─────────────────────── */
export function VerifyEmail() {
  const [params] = useSearchParams();
  const { loginUser } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [state, setState] = useState({ status: 'loading' });
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const token = params.get('token');
    if (!token) return setState({ status: 'error', message: 'Verification token is missing.' });
    api('/auth/verify-email', { method: 'POST', body: { token } })
      .then((d) => {
        loginUser(d.token, d.user);
        setState({ status: 'ok', message: d.message });
        setTimeout(() => nav('/dashboard', { replace: true }), 1800);
      })
      .catch((e) => setState({ status: 'error', message: e.message }));
  }, [params, loginUser, nav]);

  return (
    <AuthShell>
      {state.status === 'loading' && (
        <div className="stack" style={{ alignItems: 'center' }}>
          <Spinner />
          <p className="muted">{t('auth.verifying')}</p>
        </div>
      )}
      {state.status === 'ok' && (
        <>
          <div style={{ fontSize: 46, textAlign: 'center' }}>✅</div>
          <h1>{t('auth.verified')}</h1>
          <p className="muted center">{state.message}</p>
        </>
      )}
      {state.status === 'error' && (
        <>
          <h1>{t('auth.invalidLink')}</h1>
          <div className="form-error">{state.message}</div>
          <Link to="/login" className="btn btn-primary btn-block" style={{ marginTop: 16 }}>
            {t('auth.backLogin')}
          </Link>
        </>
      )}
    </AuthShell>
  );
}

/* ─────────────────────── Forgot password ───────────────────── */
export function ForgotPassword() {
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      setResult(await api('/auth/forgot-password', { method: 'POST', body: { email } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1>{t('auth.forgotTitle')}</h1>
      <p className="muted center">{t('auth.forgotSub')}</p>
      {result ? (
        <>
          <div className="form-success">{result.message}</div>
          <InboxLink inbox={result.inbox} email={email} />
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          <IconField icon="mail">
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email')} />
          </IconField>
          {error && <div className="form-error">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? <Spinner small /> : t('auth.sendLink')}
          </button>
        </form>
      )}
      <p className="auth-foot">
        <Link to="/login">← {t('auth.backLogin')}</Link>
      </p>
    </AuthShell>
  );
}

/* ─────────────────────── Reset password ────────────────────── */
export function ResetPassword() {
  const [params] = useSearchParams();
  const { t } = useT();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const issues = passwordIssues(pw);
    if (issues.length) return setError(t('auth.pwRule', { rules: issues.join(', ') }));
    if (pw !== pw2) return setError(t('auth.mismatch'));
    setBusy(true);
    try {
      const d = await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token'), password: pw } });
      toast.success(d.message);
      nav('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1>{t('auth.newPassword')}</h1>
      <form className="stack" onSubmit={submit}>
        <IconField icon="lock">
          <PasswordInput value={pw} onChange={setPw} showRules autoComplete="new-password" placeholder={t('auth.password')} />
        </IconField>
        <IconField icon="lock">
          <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" placeholder={t('auth.confirm')} />
        </IconField>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? <Spinner small /> : t('auth.update')}
        </button>
      </form>
    </AuthShell>
  );
}
