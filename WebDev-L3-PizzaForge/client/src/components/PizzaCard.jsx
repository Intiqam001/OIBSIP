import { useEffect, useState } from 'react';
import { api } from '../utils/api.js';
import { useAuth, useCart, useSettings, useToast } from '../context/AppContext.jsx';
import { useT } from '../utils/i18n.jsx';
import ProductImage from './ProductImage.jsx';
import Icon from './Icons.jsx';
import { Stars } from './ui.jsx';

let menuCache = null;

/** Loads the menu + builder options (cached for the session). */
export function useMenu() {
  const [data, setData] = useState(menuCache);
  const [error, setError] = useState(null);
  const load = () =>
    api('/menu')
      .then((d) => {
        menuCache = d;
        setData(d);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  return { data, error, reload: load };
}

export function cartItemFromProduct(p) {
  const parts = p.isPizza ? [p.base?.name, p.sauce?.name, p.cheese?.name, ...p.veggies.map((v) => v.name)].filter(Boolean) : [p.description];
  return {
    kind: 'menu',
    pizzaId: p.id,
    name: p.name,
    category: p.category,
    image: p.image,
    isPizza: p.isPizza,
    basePrice: p.price,
    size: p.isPizza ? 'medium' : 'regular',
    quantity: 1,
    unitPrice: p.price,
    preview: p.isPizza ? { base: p.base, sauce: p.sauce, cheese: p.cheese, veggies: p.veggies } : null,
    summary: parts.join(' · '),
    signature: `menu:${p.id}:${p.isPizza ? 'medium' : 'regular'}`,
  };
}

export default function PizzaCard({ pizza }) {
  const { money } = useSettings();
  const { user, setUser } = useAuth();
  const { t } = useT();
  const cart = useCart();
  const toast = useToast();
  const [likes, setLikes] = useState(pizza.likes || 0);
  const liked = Boolean(user?.favorites?.some((f) => String(f) === String(pizza.id)));

  const add = () => {
    cart.add(cartItemFromProduct(pizza));
    toast.success(t('card.added', { name: pizza.name }));
  };

  const like = async () => {
    if (!user) return toast.info(t('card.loginToLike'));
    try {
      const d = await api(`/menu/${pizza.id}/like`, { method: 'POST' });
      setLikes(d.likes);
      setUser({ ...user, favorites: d.favorites });
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <article className="pizza-card">
      <div className="pizza-card-media">
        <ProductImage item={pizza} aspect="1 / 1" />
        {pizza.isFeatured && <span className="pc-tag">★ {pizza.tags?.[0] || 'Top'}</span>}
      </div>
      <div className="pizza-card-body">
        <h3>{pizza.name}</h3>
        <p>{pizza.description}</p>
        <Stars value={pizza.ratingAvg} count={pizza.ratingCount} newLabel={t('card.new')} />
        <div className="row-between pc-foot">
          <button type="button" className={`heart ${liked ? 'on' : ''}`} onClick={like} aria-pressed={liked} aria-label="Like">
            <Icon name="heart" size={16} /> {likes}
          </button>
          <span className="price">{money(pizza.price)}</span>
        </div>
        {pizza.available ? (
          <button className="btn btn-primary btn-block add-btn" onClick={add}>
            <Icon name="cart" size={16} /> {t('card.add')}
          </button>
        ) : (
          <button className="btn btn-block add-btn" disabled>
            {t('card.soldOut')}
          </button>
        )}
      </div>
    </article>
  );
}
