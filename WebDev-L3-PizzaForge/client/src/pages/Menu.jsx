import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PizzaCard, { useMenu } from '../components/PizzaCard.jsx';
import { Empty, PageLoader } from '../components/ui.jsx';
import Icon from '../components/Icons.jsx';
import { useT } from '../utils/i18n.jsx';

const TABS = ['all', 'classic', 'vegetarian', 'chicken', 'special', 'drinks', 'sides', 'desserts'];

/** Menu grid with category tabs + search. Used on /menu and the customer dashboard. */
export function PizzaBrowser({ title }) {
  const { data, error } = useMenu();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const cat = TABS.includes(params.get('cat')) ? params.get('cat') : 'all';

  const list = useMemo(
    () =>
      (data?.pizzas || []).filter(
        (p) => (cat === 'all' || p.category === cat) && `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase())
      ),
    [data, q, cat]
  );

  if (error) return <Empty icon="⚠️" title={error} />;
  if (!data) return <PageLoader />;

  return (
    <>
      <div className="menu-head">
        <h1 className="menu-title">{title || t('menu.title')}</h1>
        <div className="tabs">
          {TABS.map((k) => (
            <button key={k} className={`tab ${cat === k ? 'active' : ''}`} onClick={() => setParams(k === 'all' ? {} : { cat: k })}>
              {t(`cat.${k}`)}
            </button>
          ))}
        </div>
        <label className="search-box">
          <Icon name="search" size={18} />
          <input placeholder={t('menu.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      {list.length ? (
        <div className="pizza-grid pizza-grid-4">
          {list.map((p) => (
            <PizzaCard key={p.id} pizza={p} />
          ))}
          {['all', 'classic', 'vegetarian', 'chicken', 'special'].includes(cat) && (
            <Link to="/build" className="pizza-card build-card">
              <div>
                <div style={{ fontSize: 46 }}>🛠️</div>
                <h3>{t('menu.buildOwn')}</h3>
                <p className="muted">{t('menu.buildOwnText')}</p>
                <span className="btn btn-primary btn-sm">{t('nav.build')} →</span>
              </div>
            </Link>
          )}
        </div>
      ) : (
        <Empty icon="🔍" title={t('menu.none')} />
      )}
    </>
  );
}

export default function Menu() {
  return (
    <div className="page">
      <div className="container">
        <PizzaBrowser />
      </div>
    </div>
  );
}
