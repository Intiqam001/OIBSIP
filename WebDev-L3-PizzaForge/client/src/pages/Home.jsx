import { Link } from 'react-router-dom';
import PizzaCard, { useMenu } from '../components/PizzaCard.jsx';
import { PageLoader } from '../components/ui.jsx';
import Icon from '../components/Icons.jsx';
import { useAuth } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';

const FEATURES = [
  ['truck', 'feat.fast', 'feat.fastSub'],
  ['chef', 'feat.fresh', 'feat.freshSub'],
  ['card', 'feat.secure', 'feat.secureSub'],
  ['heart', 'feat.love', 'feat.loveSub'],
];

const CATS = [
  ['pizzas', 'cat.pizzas', ''],
  ['drinks', 'cat.drinks', 'drinks'],
  ['sides', 'cat.sides', 'sides'],
  ['desserts', 'cat.desserts', 'desserts'],
];

export default function Home() {
  const { data } = useMenu();
  const { user } = useAuth();
  const { t } = useT();
  const menuPath = user ? '/dashboard' : '/menu';
  const popular = (data?.pizzas || []).filter((p) => p.isPizza && p.isFeatured).slice(0, 4);

  return (
    <>
      <section className="hero-photo">
        <div className="hero-bg" style={{ backgroundImage: 'url(/images/hero.jpg)' }} />
        <div className="hero-shade" />
        <div className="container hero-content">
          <h1>
            {t('hero.title1')}
            <br />
            <span>{t('hero.title2')}</span>
          </h1>
          <p className="lead">{t('hero.lead')}</p>
          <div className="hero-cta">
            <Link to={menuPath} className="btn btn-primary btn-pill btn-lg">
              {t('hero.order')} →
            </Link>
            <Link to={menuPath} className="btn btn-gold-outline btn-pill btn-lg">
              {t('hero.menu')}
            </Link>
          </div>
        </div>
        <div className="container hero-features">
          {FEATURES.map(([ico, k, sub]) => (
            <div key={k} className="hero-feature">
              <Icon name={ico} size={38} strokeWidth={1.6} className="hf-ico" />
              <div>
                <b>{t(k)}</b>
                <span>{t(sub)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section cats-section">
        <div className="container">
          <div className="cat-row">
            {CATS.map(([img, label, cat]) => (
              <Link key={img} to={cat ? `/menu?cat=${cat}` : '/menu'} className="cat">
                <span className="cat-ico">
                  <img src={`/images/categories/${img}.png`} alt="" />
                </span>
                {t(label)}
              </Link>
            ))}
            <Link to="/build" className="cat">
              <span className="cat-ico cat-build">🛠️</span>
              {t('nav.build')}
            </Link>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container">
          <div className="row-between" style={{ marginBottom: 22 }}>
            <h2 className="section-title">{t('home.popular')}</h2>
            <Link to={menuPath} className="see-all">
              {t('home.viewAll')}
            </Link>
          </div>
          {data ? (
            <div className="pizza-grid pizza-grid-4">
              {popular.map((p) => (
                <PizzaCard key={p.id} pizza={p} />
              ))}
            </div>
          ) : (
            <PageLoader />
          )}
        </div>
      </section>

      <section className="section how">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">{t('home.how')}</span>
            <h2>{t('home.howTitle')}</h2>
          </div>
          <div className="steps">
            {['s1', 's2', 's3', 's4'].map((k, i) => (
              <div className="step-card" key={k}>
                <div className="step-num">{i + 1}</div>
                <h3>{t(`home.${k}`)}</h3>
                <p className="muted">{t(`home.${k}d`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container">
          <div className="cta-band" style={{ backgroundImage: 'linear-gradient(90deg, rgba(20,10,6,.95) 35%, rgba(20,10,6,.55)), url(/images/hero.jpg)' }}>
            <div>
              <h2>{t('home.ctaTitle')}</h2>
              <p>{t('home.ctaText')}</p>
            </div>
            <Link to="/build" className="btn btn-primary btn-pill btn-lg">
              {t('home.ctaBtn')} →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
