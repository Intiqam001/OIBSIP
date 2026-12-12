import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, adminApi, getToken, setToken } from '../utils/api.js';
import { money as fmtMoney } from '../utils/format.js';
import { LangProvider } from '../utils/i18n.jsx';

/* ───────────────────────── Toasts ───────────────────────── */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const value = useMemo(
    () => ({ success: (m) => push(m, 'success'), error: (m) => push(m, 'error'), info: (m) => push(m, 'info') }),
    [push]
  );
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span className="toast-icon">{t.type === 'error' ? '!' : t.type === 'info' ? 'i' : '✓'}</span>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ──────────────────────── Settings ──────────────────────── */
const SettingsCtx = createContext(null);
export const useSettings = () => useContext(SettingsCtx);

function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const reload = useCallback(() => api('/settings').then(setSettings).catch(() => {}), []);
  useEffect(() => {
    reload();
  }, [reload]);
  const money = useCallback((n) => fmtMoney(n, settings), [settings]);
  return <SettingsCtx.Provider value={{ settings, money, reload }}>{children}</SettingsCtx.Provider>;
}

/* ────────────────────────── Auth ────────────────────────── */
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const loads = [];
    if (getToken('user')) loads.push(api('/auth/me').then((d) => setUser(d.user)).catch(() => setToken('user', null)));
    if (getToken('admin')) loads.push(adminApi('/auth/me').then((d) => setAdmin(d.user)).catch(() => setToken('admin', null)));
    Promise.all(loads).finally(() => setReady(true));

    const onLogout = (e) => (e.detail === 'admin' ? setAdmin(null) : setUser(null));
    window.addEventListener('pf:logout', onLogout);
    return () => window.removeEventListener('pf:logout', onLogout);
  }, []);

  const value = useMemo(
    () => ({
      user,
      admin,
      ready,
      setUser,
      loginUser: (token, u) => {
        setToken('user', token);
        setUser(u);
      },
      logoutUser: () => {
        setToken('user', null);
        setUser(null);
      },
      loginAdmin: (token, u) => {
        setToken('admin', token);
        setAdmin(u);
      },
      logoutAdmin: () => {
        setToken('admin', null);
        setAdmin(null);
      },
    }),
    [user, admin, ready]
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/* ────────────────────────── Cart ────────────────────────── */
const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);
const CART_KEY = 'pf_cart_v1';

function loadCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
}

function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const value = useMemo(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const estimate = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    return {
      items,
      count,
      estimate,
      add: (item) =>
        setItems((cur) => {
          const same = cur.find((c) => c.signature === item.signature);
          if (same) return cur.map((c) => (c === same ? { ...c, quantity: Math.min(20, c.quantity + item.quantity) } : c));
          return [...cur, { ...item, key: Math.random().toString(36).slice(2) }];
        }),
      setQty: (key, q) => setItems((cur) => cur.map((c) => (c.key === key ? { ...c, quantity: Math.max(1, Math.min(20, q)) } : c))),
      update: (key, patch) => setItems((cur) => cur.map((c) => (c.key === key ? { ...c, ...patch } : c))),
      remove: (key) => setItems((cur) => cur.filter((c) => c.key !== key)),
      clear: () => setItems([]),
    };
  }, [items]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function AppProviders({ children }) {
  return (
    <LangProvider>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <CartProvider>{children}</CartProvider>
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </LangProvider>
  );
}
