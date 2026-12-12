import { STATUS, TRACK_STEPS } from '../utils/format.js';
import { useT } from '../utils/i18n.jsx';

/** Order Received → In the Kitchen → Sent to Delivery → Delivered */
export default function OrderTracker({ status }) {
  const { t } = useT();
  if (!TRACK_STEPS.includes(status)) return null;
  const idx = TRACK_STEPS.indexOf(status);
  const pct = (idx / (TRACK_STEPS.length - 1)) * 75;
  return (
    <div className="tracker">
      <div className="tracker-fill" style={{ width: `${pct}%` }} />
      {TRACK_STEPS.map((s, i) => (
        <div key={s} className={`tracker-step ${i <= idx ? 'done' : ''} ${i === idx && s !== 'delivered' ? 'current' : ''}`}>
          <div className="tracker-dot">{STATUS[s].icon}</div>
          <span>{t(`status.${s}`)}</span>
        </div>
      ))}
    </div>
  );
}
