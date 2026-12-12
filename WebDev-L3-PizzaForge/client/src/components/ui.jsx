import { useEffect, useState } from 'react';
import { STATUS, passwordIssues } from '../utils/format.js';
import { useT } from '../utils/i18n.jsx';

export const Spinner = ({ small }) => <div className={`spinner ${small ? 'spinner-sm' : ''}`} aria-label="Loading" />;

export const PageLoader = () => (
  <div className="center-pad">
    <Spinner />
  </div>
);

export function Empty({ icon = '🍕', title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-ico">{icon}</div>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status }) {
  const { t } = useT();
  const s = STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`badge tone-${s.tone}`}>{t(`status.${status}`)}</span>;
}

export function Stars({ value = 0, count = 0, newLabel = 'New' }) {
  if (!count) return <span className="stars stars-new">★ {newLabel}</span>;
  return (
    <span className="stars">
      <b>★</b> {Number(value).toFixed(1)} <span>({count})</span>
    </span>
  );
}

export function LangToggle({ className = '' }) {
  const { t, toggle } = useT();
  return (
    <button type="button" className={`lang-toggle ${className}`} onClick={toggle} aria-label="Change language">
      {t('common.lang')}
    </button>
  );
}

export function Modal({ open, onClose, title, children, footer, wide, className = '', bare }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'modal-wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        {bare ? (
          children
        ) : (
          <>
            <div className="modal-head">
              <h3>{title}</h3>
              <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-foot">{footer}</div>}
          </>
        )}
      </div>
    </div>
  );
}

export function PasswordInput({ value, onChange, showRules, autoComplete = 'current-password', id, placeholder }) {
  const [show, setShow] = useState(false);
  const issues = passwordIssues(value || '');
  return (
    <>
      <div className="pw-wrap">
        <input
          id={id}
          className="input"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder || '••••••••'}
          required
        />
        <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {showRules && (
        <div className="checks">
          {['8+ characters', 'a number', 'a letter'].map((r) => (
            <span key={r} className={issues.includes(r) ? '' : 'ok'}>
              {issues.includes(r) ? '○' : '✓'} {r}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <label className="row" style={{ cursor: 'pointer' }}>
      <span className="switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span />
      </span>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Qty({ value, onChange, min = 1, max = 20 }) {
  return (
    <div className="qty">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease">
        −
      </button>
      <span>{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase">
        +
      </button>
    </div>
  );
}

/** Pizza-slice logo + "Pizza" (dark / white) + "Forge" (golden gradient). */
export function Logo({ light = false, size = 'md', sub }) {
  const { t } = useT();
  const dims = { sm: 34, md: 46, lg: 72 }[size];
  return (
    <span className={`brand brand-${size} ${light ? 'brand-light' : ''}`}>
      <svg className="brand-slice" width={dims} height={dims} viewBox="0 0 48 48" aria-hidden="true">
        <path d="M5 9 Q24 0 43 9 L24 46 Z" fill="#ffb02e" />
        <path d="M5 9 Q24 0 43 9 L41 13 Q24 5 7 13 Z" fill="#e5771b" />
        <path d="M8 14 Q24 7 40 14 L24 42 Z" fill="#e3262b" />
        <circle cx="18" cy="18" r="3.4" fill="#ffd27a" />
        <circle cx="29" cy="20" r="3.2" fill="#ffd27a" />
        <circle cx="23" cy="29" r="2.8" fill="#ffd27a" />
        <path d="M28 13l3-3" stroke="#2f9e44" strokeWidth="2" />
      </svg>
      <span className="brand-text">
        <span className="brand-name">
          Pizza<i>Forge</i>
        </span>
        <span className="brand-sub">{sub || t('brand.sub')}</span>
      </span>
    </span>
  );
}
