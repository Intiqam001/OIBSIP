import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';
import { LangToggle, Logo } from './ui.jsx';
import Icon from './Icons.jsx';

function UserMenu() {
  const { user, logoutUser } = useAuth();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div className="menu-pop" ref={ref}>
      <button className="nav-icon" onClick={() => setOpen((o) => !o)} aria-label="Account">
        <Icon name="user" />
      </button>
      {open && (
        <div className="menu-pop-panel" onClick={() => setOpen(false)}>
          <div style={{ padding: '8px 12px 10px' }}>
            <b>{user.name}</b>
            <div className="subtle">{user.email}</div>
          </div>
          <Link to="/dashboard">{t('nav.dashboard')}</Link>
          <Link to="/orders">{t('nav.orders')}</Link>
          <Link to="/profile">{t('nav.profile')}</Link>
          <button
            onClick={() => {
              logoutUser();
              nav('/');
            }}
          >
            {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  );
}

export function SiteLayout() {
  const { user } = useAuth();
  const { count } = useCart();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const overHero = loc.pathname === '/';
  const menuPath = user ? '/dashboard' : '/menu';

  return (
    <>
      <header className={`nav ${overHero ? 'nav-over' : ''}`}>
        <div className="container nav-inner">
          <Link to="/" aria-label="PizzaForge home">
            <Logo light={overHero} />
          </Link>
          <nav className={`nav-links ${open ? 'open' : ''}`}>
            <NavLink to="/" end>
              {t('nav.home')}
            </NavLink>
            <NavLink to={menuPath}>{t('nav.menu')}</NavLink>
            <NavLink to="/build">{t('nav.build')}</NavLink>
            <NavLink to="/orders">{t('nav.track')}</NavLink>
            <NavLink to="/about">{t('nav.about')}</NavLink>
            <NavLink to="/contact">{t('nav.contact')}</NavLink>
          </nav>
          <div className="nav-actions">
            <LangToggle />
            <Link to="/menu" className="nav-icon" aria-label="Search">
              <Icon name="search" />
            </Link>
            <Link to="/cart" className="nav-icon cart-btn" aria-label="Cart">
              <Icon name="cart" />
              {count > 0 && (
                <span className="cart-count" key={count}>
                  {count}
                </span>
              )}
            </Link>
            {user ? (
              <UserMenu />
            ) : (
              <Link to="/login" className="nav-icon" aria-label={t('nav.login')}>
                <Icon name="user" />
              </Link>
            )}
            <button className="nav-icon burger" onClick={() => setOpen((o) => !o)} aria-label="Menu">
              <Icon name="menu" />
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <Logo light />
            <p className="footer-text">{t('footer.rights')}</p>
          </div>
          <div className="footer-links">
            <Link to={menuPath}>{t('nav.menu')}</Link>
            <Link to="/build">{t('nav.build')}</Link>
            <Link to="/orders">{t('nav.track')}</Link>
          </div>
          <div className="footer-links">
            <Link to="/about">{t('nav.about')}</Link>
            <Link to="/contact">{t('nav.contact')}</Link>
            <Link to="/admin">Admin</Link>
          </div>
        </div>
        <div className="container footer-bottom">© {new Date().getFullYear()} PizzaForge · Oasis Infobyte internship project</div>
      </footer>
    </>
  );
}
