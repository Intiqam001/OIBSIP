import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../utils/api.js';
import { useSettings, useToast } from '../../context/AppContext.jsx';
import { Modal, PageLoader, Spinner, Switch } from '../../components/ui.jsx';
import { fmtDate } from '../../utils/format.js';
import { useAdminLive } from './AdminLayout.jsx';

const CAT_LABEL = { base: 'Pizza bases', sauce: 'Sauces', cheese: 'Cheeses', veggie: 'Vegetables' };
const EMPTY = { category: 'veggie', name: '', description: '', price: 30, stock: 100, threshold: 20, color: '#7a9a3a', isActive: true };

function StockBar({ stock, threshold }) {
  const pct = Math.min(100, (stock / Math.max(threshold * 4, 1)) * 100);
  const cls = stock < threshold ? 'low' : stock < threshold * 2 ? 'mid' : '';
  return (
    <div className="stock-bar" title={`${stock} in stock, alert below ${threshold}`}>
      <i className={cls} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function AdminInventory() {
  const { money } = useSettings();
  const toast = useToast();
  const { invTick } = useAdminLive();
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(null); // item being edited / created
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [filter, setFilter] = useState('all');

  const load = useCallback(() => adminApi('/inventory').then(setData).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => {
    load();
  }, [load, invTick]);

  const adjust = async (item, delta) => {
    try {
      const d = await adminApi(`/inventory/${item._id}/adjust`, { method: 'POST', body: { delta } });
      setData((cur) => ({ ...cur, items: cur.items.map((i) => (i._id === item._id ? d.item : i)) }));
    } catch (e) {
      toast.error(e.message);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...edit, price: Number(edit.price), stock: Number(edit.stock), threshold: Number(edit.threshold) };
      if (edit._id) await adminApi(`/inventory/${edit._id}`, { method: 'PATCH', body });
      else await adminApi('/inventory', { method: 'POST', body });
      toast.success(edit._id ? 'Item updated' : 'Item added');
      setEdit(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${edit.name}" permanently?`)) return;
    try {
      await adminApi(`/inventory/${edit._id}`, { method: 'DELETE' });
      toast.success('Item deleted');
      setEdit(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const checkNow = async () => {
    setChecking(true);
    try {
      const d = await adminApi('/inventory/check-now', { method: 'POST' });
      toast.info(d.message);
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setChecking(false);
    }
  };

  if (!data) return <PageLoader />;
  const low = data.items.filter((i) => i.stock < i.threshold);
  const shown = data.items.filter((i) => (filter === 'all' ? true : filter === 'low' ? i.stock < i.threshold : i.category === filter));
  const groups = data.categories.map((c) => [c, shown.filter((i) => i.category === c)]).filter(([, list]) => list.length);

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Inventory</h1>
          <span className="muted">
            Stock drops automatically with every paid order. Alerts run on a schedule{data.monitor?.lastRun ? ` · last check ${fmtDate(data.monitor.lastRun.at)}` : ''}.
          </span>
        </div>
        <div className="row">
          <button className="btn btn-ghost" onClick={checkNow} disabled={checking}>
            {checking ? <Spinner small /> : '🔔 Run stock check now'}
          </button>
          <button className="btn btn-primary" onClick={() => setEdit({ ...EMPTY })}>
            + Add item
          </button>
        </div>
      </div>

      <div className="tabs">
        {[['all', 'All'], ['low', `Low stock (${low.length})`], ...data.categories.map((c) => [c, CAT_LABEL[c]])].map(([k, l]) => (
          <button key={k} className={`tab ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="stack" style={{ gap: 22 }}>
        {groups.map(([cat, list]) => (
          <div key={cat}>
            <h3 style={{ marginBottom: 10 }}>
              {CAT_LABEL[cat]} <span className="subtle">({list.length})</span>
            </h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Level</th>
                    <th>Alert below</th>
                    <th>Quick restock</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((i) => (
                    <tr key={i._id} style={{ opacity: i.isActive ? 1 : 0.5 }}>
                      <td>
                        <div className="row">
                          <span className="swatch" style={{ background: i.color, width: 26, height: 26 }} />
                          <div>
                            <b>{i.name}</b>
                            {!i.isActive && <span className="badge" style={{ marginLeft: 8 }}>Hidden</span>}
                          </div>
                        </div>
                      </td>
                      <td>{money(i.price)}</td>
                      <td>
                        <b style={{ color: i.stock < i.threshold ? 'var(--danger)' : 'inherit', fontSize: 16 }}>{i.stock}</b>
                        {i.stock < i.threshold && <span className="badge tone-danger" style={{ marginLeft: 8 }}>Low</span>}
                      </td>
                      <td>
                        <StockBar stock={i.stock} threshold={i.threshold} />
                      </td>
                      <td className="muted">{i.threshold}</td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => adjust(i, -1)} disabled={i.stock < 1} aria-label="Remove one">
                            −1
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => adjust(i, 10)}>
                            +10
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => adjust(i, 50)}>
                            +50
                          </button>
                        </div>
                      </td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...i })}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(edit)}
        onClose={() => setEdit(null)}
        title={edit?._id ? `Edit ${edit.name}` : 'Add inventory item'}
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
            <button className="btn btn-primary" form="inv-form" disabled={saving}>
              {saving ? <Spinner small /> : 'Save'}
            </button>
          </>
        }
      >
        {edit && (
          <form id="inv-form" className="stack" onSubmit={save}>
            {!edit._id && (
              <div className="field">
                <label>Category</label>
                <select className="input select" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                  {data.categories.map((c) => (
                    <option key={c} value={c}>
                      {CAT_LABEL[c]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Name</label>
              <input className="input" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Description</label>
              <input className="input" value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              <div className="field">
                <label>Price</label>
                <input className="input" type="number" min="0" step="1" required value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
              </div>
              <div className="field">
                <label>Stock</label>
                <input className="input" type="number" min="0" step="1" required value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} />
              </div>
              <div className="field">
                <label>Alert below</label>
                <input className="input" type="number" min="0" step="1" required value={edit.threshold} onChange={(e) => setEdit({ ...edit, threshold: e.target.value })} />
              </div>
            </div>
            <div className="row-between">
              <label className="row" style={{ cursor: 'pointer' }}>
                <input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} style={{ width: 44, height: 34, border: 0, background: 'none' }} />
                <span className="muted" style={{ fontSize: 13 }}>
                  Colour on the pizza preview
                </span>
              </label>
              <Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} label="Visible to customers" />
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
