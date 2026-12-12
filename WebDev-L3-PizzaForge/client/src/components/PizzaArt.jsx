import { memo, useId } from 'react';

/** Deterministic pseudo-random generator so toppings don't jump around on re-render. */
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shapeFor(name = '') {
  const n = name.toLowerCase();
  if (n.includes('olive')) return 'ring';
  if (n.includes('onion')) return 'arc';
  if (n.includes('pepper') && !n.includes('jalap')) return 'strip';
  if (n.includes('corn')) return 'dot';
  if (n.includes('mushroom')) return 'mushroom';
  if (n.includes('tomato')) return 'tomato';
  if (n.includes('jalap')) return 'chili';
  if (n.includes('spinach') || n.includes('basil')) return 'leaf';
  if (n.includes('paneer')) return 'cube';
  return 'circle';
}

function Topping({ shape, color, x, y, r, rot }) {
  const t = `translate(${x} ${y}) rotate(${rot})`;
  switch (shape) {
    case 'ring':
      return <circle transform={t} r={r * 0.7} fill="none" stroke={color} strokeWidth={r * 0.45} />;
    case 'arc':
      return <path transform={t} d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke={color} strokeWidth={r * 0.35} strokeLinecap="round" />;
    case 'strip':
      return <rect transform={t} x={-r * 1.3} y={-r * 0.3} width={r * 2.6} height={r * 0.6} rx={r * 0.3} fill={color} />;
    case 'dot':
      return (
        <g transform={t}>
          <circle r={r * 0.38} fill={color} />
          <circle cx={r * 0.8} cy={r * 0.3} r={r * 0.34} fill={color} />
          <circle cx={-r * 0.6} cy={r * 0.5} r={r * 0.32} fill={color} />
        </g>
      );
    case 'mushroom':
      return (
        <g transform={t}>
          <path d={`M ${-r} 0 A ${r} ${r * 0.85} 0 0 1 ${r} 0 Z`} fill={color} />
          <rect x={-r * 0.28} y={-1} width={r * 0.56} height={r * 0.8} rx={r * 0.2} fill={color} opacity=".85" />
        </g>
      );
    case 'tomato':
      return (
        <g transform={t}>
          <circle r={r} fill={color} />
          <circle r={r * 0.6} fill="none" stroke="#ff8787" strokeWidth={r * 0.12} opacity=".7" />
          <circle cx={-r * 0.35} cy={-r * 0.35} r={r * 0.2} fill="#fff" opacity=".35" />
        </g>
      );
    case 'chili':
      return (
        <g transform={t}>
          <circle r={r * 0.75} fill={color} />
          <circle r={r * 0.35} fill="#d8f5a2" />
        </g>
      );
    case 'leaf':
      return <ellipse transform={t} rx={r * 1.3} ry={r * 0.6} fill={color} opacity=".95" />;
    case 'cube':
      return <rect transform={t} x={-r * 0.7} y={-r * 0.7} width={r * 1.4} height={r * 1.4} rx={r * 0.25} fill={color} stroke="#d9c7a5" strokeWidth="1" />;
    default:
      return <circle transform={t} r={r * 0.8} fill={color} />;
  }
}

/**
 * Live, layered pizza illustration (pure SVG — no images needed).
 * Every ingredient in the database has a `color`, so new ingredients added
 * from the admin panel automatically appear on the pizza.
 */
function PizzaArt({ base, sauce, cheese, veggies = [], size = 260, spin = false, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const C = 100;
  const crust = base?.color || '#e3c79d';
  const sauceColor = sauce?.color;
  const cheeseColor = cheese?.color;

  const toppings = [];
  veggies.forEach((v, vi) => {
    const rand = seeded(`${v.name}-${vi}`);
    const count = 7;
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 64;
      toppings.push({
        key: `${v.name}-${i}`,
        shape: shapeFor(v.name),
        color: v.color || '#7a9a3a',
        x: C + Math.cos(angle) * dist,
        y: C + Math.sin(angle) * dist,
        r: 5 + rand() * 2.5,
        rot: rand() * 360,
      });
    }
  });

  return (
    <svg
      className={`pizza-art ${spin ? 'pizza-spin' : ''} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={[base?.name, sauce?.name, cheese?.name, ...veggies.map((v) => v.name)].filter(Boolean).join(', ') || 'Pizza'}
    >
      <defs>
        <radialGradient id={`crust-${uid}`} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor={crust} />
          <stop offset="85%" stopColor={crust} />
          <stop offset="100%" stopColor="#8a5a2b" />
        </radialGradient>
        <filter id={`melt-${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
        <filter id={`shadow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity=".35" />
        </filter>
      </defs>

      <g filter={`url(#shadow-${uid})`}>
        <circle cx={C} cy={C} r="92" fill={`url(#crust-${uid})`} />
        <circle cx={C} cy={C} r="92" fill="none" stroke="#7a4a1e" strokeOpacity=".25" strokeWidth="2" />
      </g>
      {/* crust bubbles */}
      {[...Array(14)].map((_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <circle key={i} cx={C + Math.cos(a) * 85} cy={C + Math.sin(a) * 85} r="2.4" fill="#8a5a2b" opacity=".22" />;
      })}

      {sauceColor && <circle className="layer-in" cx={C} cy={C} r="77" fill={sauceColor} />}
      {cheeseColor && (
        <g className="layer-in" filter={`url(#melt-${uid})`}>
          <circle cx={C} cy={C} r="70" fill={cheeseColor} opacity=".92" />
          <circle cx={C - 22} cy={C - 18} r="16" fill="#fff" opacity=".18" />
          <circle cx={C + 25} cy={C + 20} r="12" fill="#fff" opacity=".14" />
        </g>
      )}

      <g className="layer-in">
        {toppings.map((t) => (
          <Topping key={t.key} {...t} />
        ))}
      </g>

      {!sauceColor && !cheeseColor && !veggies.length && (
        <circle cx={C} cy={C} r="77" fill="#000" opacity=".06" />
      )}
    </svg>
  );
}

export default memo(PizzaArt);
