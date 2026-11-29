import React, { useState } from 'react';

const COST_COLORS = {
  0: '#22c55e',
  1: '#3b82f6',
  2: '#f59e0b',
  3: '#ef4444'
};

export default function CardImage({ card, compact = false }) {
  const [imgError, setImgError] = useState(false);
  const baseUrl = import.meta.env.BASE_URL || './';
  const src = `${baseUrl}assets/cards/${card.slug}.png`;

  if (!imgError) {
    return (
      <div className={`card-art ${compact ? 'compact' : ''}`}>
        <img
          src={src}
          alt={card.name}
          onError={() => setImgError(true)}
          loading="lazy"
        />
        <span
          className="cost-badge"
          style={{ backgroundColor: COST_COLORS[card.cost] || '#d4af37' }}
        >
          {card.cost}
        </span>
      </div>
    );
  }

  // Fallback visual automático caso o PNG ainda não esteja em public/assets/cards/
  return (
    <div
      className={`card-art fallback ${compact ? 'compact' : ''}`}
      style={{ '--accent': COST_COLORS[card.cost] || '#d4af37' }}
    >
      <span
        className="cost-badge"
        style={{ backgroundColor: COST_COLORS[card.cost] || '#d4af37' }}
      >
        {card.cost}
      </span>
      <div className="fallback-inner">
        <span className="fallback-tag">TGA</span>
        <strong>{card.name}</strong>
        {!compact && <small>/assets/cards/{card.slug}.png</small>}
      </div>
    </div>
  );
}