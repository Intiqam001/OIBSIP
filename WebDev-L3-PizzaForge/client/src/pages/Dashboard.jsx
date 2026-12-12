import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api.js';
import { useAuth, useSettings, useToast } from '../context/AppContext.jsx';
import { useSocket, usePolling } from '../utils/useSocket.js';
import { useT } from '../utils/i18n.jsx';
import { PizzaBrowser } from './Menu.jsx';
import OrderTracker from '../components/OrderTracker.jsx';
import { StatusBadge } from '../components/ui.jsx';
import { timeAgo } from '../utils/format.js';

const ACTIVE = ['received', 'in_kitchen', 'out_for_delivery'];

/** Customer dashboard: live active orders + all available pizzas. */
export default function Dashboard() {
  const { user } = useAuth();
  const { money } = useSettings();
  const { t } = useT();
  const toast = useToast();
  const [orders, setOrders] = useState([]);

  const load = useCallback(() => api('/orders/mine').then((d) => setOrders(d.orders)).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 15000);
  useSocket('user', {
    'order:updated': (o) => {
      setOrders((cur) => cur.map((x) => (x._id === o._id ? o : x)));
      toast.info(`${o.orderNumber}: ${t(`status.${o.status}`)}`);
    },
  });

  const active = orders.filter((o) => ACTIVE.includes(o.status));

  return (
    <div className="page">
      <div className="container">
        <div className="dash-hello">
          <div>
            <h1>{t('dash.greet', { name: user.name.split(' ')[0] })}</h1>
            <p className="muted">{t('dash.sub')}</p>
          </div>
          <Link to="/build" className="btn btn-primary btn-pill btn-lg">
            🛠️ {t('nav.build')}
          </Link>
        </div>

        {active.length > 0 && (
          <div className="stack" style={{ marginBottom: 30 }}>
            {active.map((o) => (
              <Link to={`/orders/${o._id}`} key={o._id} className="card live-card">
                <div className="row-between">
                  <div className="row" style={{ flexWrap: 'wrap' }}>
                    <span className="live-dot">{t('dash.live')}</span>
                    <b>{o.orderNumber}</b>
                    <span className="subtle">
                      {money(o.total)} · {timeAgo(o.createdAt)}
                    </span>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
                <OrderTracker status={o.status} />
              </Link>
            ))}
          </div>
        )}

        <PizzaBrowser />
      </div>
    </div>
  );
}
