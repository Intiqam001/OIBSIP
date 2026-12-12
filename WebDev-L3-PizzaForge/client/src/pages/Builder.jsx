import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PizzaArt from '../components/PizzaArt.jsx';
import { useMenu } from '../components/PizzaCard.jsx';
import { Empty, PageLoader, Qty } from '../components/ui.jsx';
import { useCart, useSettings, useToast } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';

const STEPS = ['base', 'sauce', 'cheese', 'veggie'];

/** 4-step custom pizza builder with a live SVG preview. */
export default function Builder() {
  const { data, error } = useMenu();
  const { money } = useSettings();
  const { t } = useT();
  const cart = useCart();
  const toast = useToast();
  const nav = useNavigate();

  const [step, setStep] = useState(0);
  const [pick, setPick] = useState({ base: null, sauce: null, cheese: null, veggie: [] });
  const [size, setSize] = useState('medium');
  const [qty, setQty] = useState(1);

  const opts = data?.options;
  const find = (cat, id) => opts?.[cat]?.find((o) => o.id === id);
  const base = find('base', pick.base);
  const sauce = find('sauce', pick.sauce);
  const cheese = find('cheese', pick.cheese);
  const veggies = pick.veggie.map((id) => find('veggie', id)).filter(Boolean);

  const unitPrice = useMemo(() => {
    const raw = (base?.price || 0) + (sauce?.price || 0) + (cheese?.price || 0) + veggies.reduce((s, v) => s + v.price, 0);
    return Math.round(raw * (data?.sizes?.[size] || 1) * 100) / 100;
  }, [base, sauce, cheese, veggies, size, data]);

  if (error) return <Empty icon="⚠️" title={error} />;
  if (!data) return <PageLoader />;

  const key = STEPS[step];
  const done = [Boolean(base), Boolean(sauce), Boolean(cheese), veggies.length > 0];
  const ready = base && sauce && cheese;

  const choose = (cat, id) => {
    if (cat === 'veggie') {
      setPick((p) => {
        const has = p.veggie.includes(id);
        if (!has && p.veggie.length >= data.maxVeggies) {
          toast.info(t('builder.max', { n: data.maxVeggies }));
          return p;
        }
        return { ...p, veggie: has ? p.veggie.filter((v) => v !== id) : [...p.veggie, id] };
      });
    } else {
      setPick((p) => ({ ...p, [cat]: id }));
      setTimeout(() => setStep((s) => (STEPS[s] === cat ? Math.min(3, s + 1) : s)), 260);
    }
  };

  const addToCart = (goToCart) => {
    if (!ready) {
      const missing = [0, 1, 2].find((i) => !done[i]);
      setStep(missing);
      toast.error(t('builder.choose', { step: t(`builder.${STEPS[missing]}`).toLowerCase() }));
      return;
    }
    const vIds = [...pick.veggie].sort();
    cart.add({
      kind: 'custom',
      name: 'Custom Forge Pizza',
      category: 'custom',
      isPizza: true,
      baseId: base.id,
      sauceId: sauce.id,
      cheeseId: cheese.id,
      veggieIds: vIds,
      basePrice: Math.round((unitPrice / (data.sizes[size] || 1)) * 100) / 100,
      size,
      quantity: qty,
      unitPrice,
      preview: { base, sauce, cheese, veggies },
      summary: [base.name, sauce.name, cheese.name, ...veggies.map((v) => v.name)].join(' · '),
      signature: `custom:${base.id}:${sauce.id}:${cheese.id}:${vIds.join(',')}:${size}`,
    });
    toast.success(t('builder.added'));
    if (goToCart) nav('/cart');
    else {
      setPick({ base: null, sauce: null, cheese: null, veggie: [] });
      setQty(1);
      setStep(0);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <div className="page-head">
          <span className="eyebrow">{t('builder.eyebrow')}</span>
          <h1>{t('builder.title')}</h1>
        </div>

        <div className="builder">
          <div>
            <div className="stepper" role="tablist">
              {STEPS.map((s, i) => (
                <button key={s} role="tab" aria-selected={step === i} className={`stepper-item ${step === i ? 'active' : ''} ${done[i] ? 'done' : ''}`} onClick={() => setStep(i)}>
                  <b>
                    {done[i] ? '✓ ' : ''}
                    {t('builder.step', { n: i + 1 })}
                  </b>
                  <span>{t(`builder.${s}`)}</span>
                </button>
              ))}
            </div>

            <h2 className="builder-h">{t(`builder.h.${key}`)}</h2>
            <p className="muted">{t(`builder.d.${key}`)}</p>

            <div className="option-grid">
              {opts[key].map((o) => {
                const selected = key === 'veggie' ? pick.veggie.includes(o.id) : pick[key] === o.id;
                return (
                  <button key={o.id} className={`option ${selected ? 'selected' : ''}`} disabled={!o.available} onClick={() => choose(key, o.id)} aria-pressed={selected}>
                    <span className="swatch" style={{ background: o.color }} />
                    <span style={{ flex: 1, paddingRight: 18 }}>
                      <div className="option-name">
                        {o.name} {o.isVeg === false && <span className="nonveg" title="Non-veg" />}
                      </div>
                      {o.description && <div className="option-desc">{o.description}</div>}
                      <div className="option-price">
                        {o.price ? `+ ${money(o.price)}` : t('builder.included')}
                        {!o.available && <span className="badge tone-danger" style={{ marginLeft: 8 }}>{t('builder.out')}</span>}
                        {o.available && o.fewLeft && <span className="badge tone-warn" style={{ marginLeft: 8 }}>{t('builder.few')}</span>}
                      </div>
                    </span>
                    <span className="option-check">{selected ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>

            <div className="row-between" style={{ marginTop: 26 }}>
              <button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                ← {t('builder.back')}
              </button>
              {step < 3 ? (
                <button className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
                  {t('builder.next', { step: t(`builder.${STEPS[step + 1]}`) })} →
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => addToCart(true)}>
                  {t('builder.review')} →
                </button>
              )}
            </div>
          </div>

          <aside className="card preview-card">
            <div className="row-between">
              <h3 style={{ margin: 0 }}>{t('builder.yourPizza')}</h3>
              <span className="badge tone-accent">{t('builder.live')}</span>
            </div>
            <div className="preview-stage">
              <PizzaArt base={base} sauce={sauce} cheese={cheese} veggies={veggies} size={270} />
            </div>
            <ul className="recipe-list">
              <li>
                {t('builder.base')} <b>{base?.name || '—'}</b>
              </li>
              <li>
                {t('builder.sauce')} <b>{sauce?.name || '—'}</b>
              </li>
              <li>
                {t('builder.cheese')} <b>{cheese?.name || '—'}</b>
              </li>
              <li>
                {t('builder.veggie')} <b style={{ textAlign: 'right', maxWidth: '65%' }}>{veggies.length ? veggies.map((v) => v.name).join(', ') : '—'}</b>
              </li>
            </ul>
            <div className="label" style={{ marginBottom: 8 }}>
              {t('builder.size')}
            </div>
            <div className="size-pills" style={{ marginBottom: 16 }}>
              {Object.keys(data.sizes).map((k) => (
                <button key={k} className={`size-pill ${size === k ? 'active' : ''}`} onClick={() => setSize(k)}>
                  {t(`size.${k}`)}
                </button>
              ))}
            </div>
            <div className="row-between" style={{ marginBottom: 16 }}>
              <Qty value={qty} onChange={setQty} />
              <span className="price">{money(unitPrice * qty)}</span>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              <button className="btn btn-primary btn-block btn-lg" onClick={() => addToCart(true)} disabled={!ready}>
                {t('builder.addCheckout')}
              </button>
              <button className="btn btn-ghost btn-block" onClick={() => addToCart(false)} disabled={!ready}>
                {t('builder.addAnother')}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
