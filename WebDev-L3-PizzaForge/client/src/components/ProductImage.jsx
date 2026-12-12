import { useState } from 'react';
import PizzaArt from './PizzaArt.jsx';
import { CAT_EMOJI } from '../utils/format.js';

/**
 * Shows a product photo when one exists (/images/... or uploaded /uploads/...).
 * Without a photo: pizzas get the live SVG illustration, other products an icon tile.
 * Works with menu products, cart items and order items.
 */
export default function ProductImage({ item, height = 160, rounded = 0, className = '', aspect }) {
  const [broken, setBroken] = useState(false);
  const src = item?.image;
  // `aspect` (e.g. "1 / 1") makes the image scale with its card instead of a fixed height
  const style = aspect ? { aspectRatio: aspect, height: 'auto', borderRadius: rounded } : { height, borderRadius: rounded };
  const artSize = aspect ? 210 : Math.round(height * 0.9);

  if (src && !broken) {
    return <img className={`product-img ${className}`} src={src} alt={item.name || ''} style={style} loading="lazy" onError={() => setBroken(true)} />;
  }
  const preview = item?.preview || item;
  const isPizza = preview?.base || preview?.sauce || item?.kind === 'custom' || item?.isPizza;
  if (isPizza) {
    return (
      <div className={`product-img product-art ${className}`} style={style}>
        <PizzaArt base={preview.base} sauce={preview.sauce} cheese={preview.cheese} veggies={preview.veggies || []} size={artSize} />
      </div>
    );
  }
  return (
    <div className={`product-img product-emoji ${className}`} style={{ ...style, fontSize: aspect ? 90 : Math.round(height * 0.45) }}>
      {CAT_EMOJI[item?.category] || '🍕'}
    </div>
  );
}
