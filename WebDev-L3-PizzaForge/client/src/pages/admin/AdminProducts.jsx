import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminApi } from '../../utils/api.js';
import { useSettings, useToast } from '../../context/AppContext.jsx';
import { useT } from '../../utils/i18n.jsx';
import { Modal, PageLoader, Spinner, Switch } from '../../components/ui.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import PizzaArt from '../../components/PizzaArt.jsx';
import Icon from '../../components/Icons.jsx';

const CATS = ['classic', 'vegetarian', 'chicken', 'special', 'drinks', 'sides', 'desserts'];
const PIZZA_CATS = ['classic', 'vegetarian', 'chicken', 'special'];
const blank = { name: '', description: '', category: 'classic', price: 9.5, image: '', stock: 20, base: '', sauce: '', cheese: '', veggies: [], tags: '', isFeatured: false, isActive: true };

/** Products (menu) management with the "Add / Edit Product" form and image upload. */
export default function AdminProducts() {
  const { money } = useSettings();
  const { t } = useT();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const filter = params.get('cat') || 'all';
  const [products, setProducts] = useState(null);
  const [ings, setIngs] = useState([]);
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([adminApi('/pizzas'), adminApi('/inventory')]);
      setProducts(p.pizzas);
      setIngs(i.items);
    } catch (e) {
      toast.error(e.message);
    }
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const byCat = (c) => ings.filter((i) => i.category === c);
  const ing = (id) => ings.find((i) => i._id === id);
  const isPizza = edit && PIZZA_CATS.includes(edit.category);

  const open = (p) =>
    setEdit(
      p
        ? { ...p, base: p.base?._id || '', sauce: p.sauce?._id || '', cheese: p.cheese?._id || '', veggies: (p.veggies || []).map((v) => v._id), tags: (p.tags || []).join(', ') }
        : { ...blank, base: byCat('base')[0]?._id, sauce: byCat('sauce')[0]?._id, cheese: byCat('cheese')[0]?._id }
    );

  const upload = (file) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast.error('Please choose a JPG, PNG or WEBP image.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image is too large (max 5 MB).');
    const reader = new FileReader();
    reader.onload = async () => {
      setUploading(true);
      try {
        const d = await adminApi('/upload', { method: 'POST', body: { dataUrl: reader.result } });
        setEdit((e) => ({ ...e, image: d.url }));
      } catch (err) {
        toast.error(err.message);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const body = {
      name: edit.name,
      description: edit.description,
      category: edit.category,
      price: Number(edit.price),
      image: edit.image,
      tags: edit.tags.split(',').map((x) => x.trim()).filter(Boolean),
      isFeatured: edit.isFeatured,
      isActive: edit.isActive,
      ...(isPizza
        ? { base: edit.base, sauce: edit.sauce, cheese: edit.cheese, veggies: edit.veggies }
        : { stock: Number(edit.stock), base: null, sauce: null, cheese: null, veggies: [] }),
    };
    try {
      if (edit._id) await adminApi(`/pizzas/${edit._id}`, { method: 'PATCH', body });
      else await adminApi('/pizzas', { method: 'POST', body });
      toast.success('Product saved');
      setEdit(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${edit.name}"?`)) return;
    await adminApi(`/pizzas/${edit._id}`, { method: 'DELETE' }).catch((e) => toast.error(e.message));
    setEdit(null);
    load();
  };

  if (!products) return <PageLoader />;
  const list = products.filter((p) => filter === 'all' || p.category === filter);

  return (
    <>
      <div className="admin-top">
        <h1>{t('admin.products')}</h1>
        <button className="btn btn-primary" onClick={() => open(null)}>
          + Add Product
        </button>
      </div>
      <div className="tabs">
        {['all', ...CATS].map((c) => (
          <button key={c} className={`tab ${filter === c ? 'active' : ''}`} onClick={() => setParams(c === 'all' ? {} : { cat: c })}>
            {t(`cat.${c}`)}
          </button>
        ))}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Rating</th>
              <th>Stock</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const pizza = PIZZA_CATS.includes(p.category);
              return (
                <tr key={p._id} style={{ opacity: p.isActive ? 1 : 0.55 }}>
                  <td>
                    <div className="row">
                      <ProductImage item={{ ...p, isPizza: pizza }} height={44} rounded={8} className="table-thumb" />
                      <div>
                        <b>{p.name}</b>
                        <div className="subtle" style={{ maxWidth: 280 }}>
                          {p.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge">{t(`cat.${p.category}`)}</span>
                  </td>
                  <td>
                    <b>{money(p.price)}</b>
                  </td>
                  <td>{p.ratingCount ? `★ ${p.ratingAvg} (${p.ratingCount})` : '—'}</td>
                  <td>{pizza ? <span className="subtle">from inventory</span> : <b style={{ color: p.stock < 10 ? 'var(--danger)' : 'inherit' }}>{p.stock}</b>}</td>
                  <td>{p.isActive ? <span className="badge tone-success">Active</span> : <span className="badge">Hidden</span>}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => open(p)}>
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(edit)}
        onClose={() => setEdit(null)}
        wide
        title="Add / Edit Product"
        footer={
          <>
            {edit?._id && (
              <button className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={remove}>
                Delete
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => setEdit(null)}>
              Cancel
            </button>
            <button className="btn btn-primary" form="product-form" disabled={saving || uploading}>
              {saving ? <Spinner small /> : 'Save Product'}
            </button>
          </>
        }
      >
        {edit && (
          <form id="product-form" className="product-form" onSubmit={save}>
            <div className="stack" style={{ gap: 10 }}>
              <div className="field">
                <label>
                  Product Name <i className="req">*</i>
                </label>
                <input className="input" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
              </div>
              <div className="field">
                <label>
                  Category <i className="req">*</i>
                </label>
                <select className="input select" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                  {CATS.map((c) => (
                    <option key={c} value={c}>
                      {t(`cat.${c}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>
                    Price <i className="req">*</i>
                  </label>
                  <input className="input" type="number" min="0" step="0.05" required value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
                </div>
                {!isPizza && (
                  <div className="field">
                    <label>Stock</label>
                    <input className="input" type="number" min="0" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="input" rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
              </div>
              {isPizza && (
                <>
                  <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                    {['base', 'sauce', 'cheese'].map((c) => (
                      <div className="field" key={c}>
                        <label style={{ textTransform: 'capitalize' }}>{c}</label>
                        <select className="input select" value={edit[c] || ''} onChange={(e) => setEdit({ ...edit, [c]: e.target.value })}>
                          {byCat(c).map((i) => (
                            <option key={i._id} value={i._id}>
                              {i.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                  <div className="field">
                    <label>Toppings (used for stock)</label>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                      {byCat('veggie').map((v) => {
                        const on = edit.veggies.includes(v._id);
                        return (
                          <button type="button" key={v._id} className={`chip ${on ? 'on' : ''}`} onClick={() => setEdit({ ...edit, veggies: on ? edit.veggies.filter((x) => x !== v._id) : [...edit.veggies, v._id] })}>
                            {on ? '✓ ' : ''}
                            {v.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
              <div className="field">
                <label>Tags (comma separated)</label>
                <input className="input" value={edit.tags} onChange={(e) => setEdit({ ...edit, tags: e.target.value })} placeholder="Veg, Bestseller" />
              </div>
              <div className="row" style={{ gap: 24 }}>
                <Switch checked={edit.isFeatured} onChange={(v) => setEdit({ ...edit, isFeatured: v })} label="Featured" />
                <Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} label="On the menu" />
              </div>
            </div>

            <div className="product-image-col">
              <label className="label">Product Image</label>
              <div className="product-image-box">
                {edit.image ? (
                  <img src={edit.image} alt="" />
                ) : isPizza ? (
                  <PizzaArt base={ing(edit.base)} sauce={ing(edit.sauce)} cheese={ing(edit.cheese)} veggies={edit.veggies.map(ing).filter(Boolean)} size={130} />
                ) : (
                  <span style={{ fontSize: 48 }}>📷</span>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
              <button type="button" className="btn btn-primary btn-block" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Spinner small /> : <><Icon name="upload" size={16} /> Upload Image</>}
              </button>
              <span className="subtle">JPG, PNG, WEBP (max. 5 MB)</span>
              <input className="input input-sm" placeholder="…or paste an image URL" value={edit.image} onChange={(e) => setEdit({ ...edit, image: e.target.value })} />
              {edit.image && (
                <button type="button" className="link-btn" onClick={() => setEdit({ ...edit, image: '' })}>
                  Remove image
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
