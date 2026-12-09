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
  const src = card?.slug ? `${baseUrl}assets/cards/${card.slug}.png` : '';
  const accent = COST_COLORS[card?.cost] || '#d4af37';

  if (!imgError && src) {
    return (
      <div className={`card-art ${compact ? 'compact' : ''}`}>
        <img
          src={src}
          alt={card?.name || 'Carta'}
          onError={() => setImgError(true)}
          loading="lazy"
        />
        <span className="cost-badge" style={{ backgroundColor: accent }}>
          {card?.cost ?? 0}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`card-art fallback is-text-open ${compact ? 'compact' : ''}`}
      style={{ '--accent': accent }}
    >
      <div className="fallback-inner">
        <strong>{card?.name}</strong>
        <span className="fallback-cost">Custo {card?.cost ?? 0}</span>
        {!compact && card?.condition && (
          <p className="fallback-line">
            <span>CONDIÇÃO:</span> {card.condition}
          </p>
        )}
        {!compact && card?.effect && (
          <p className="fallback-line">
            <span>EFEITO:</span> {card.effect}
          </p>
        )}
      </div>
    </div>
  );
}