import React, { useState } from 'react';

const COST_COLORS = {
  0: '#22c55e',
  1: '#3b82f6',
  2: '#f59e0b',
  3: '#ef4444'
};

export default function InteractiveCard({
  card,
  size = 'md', // 'sm' | 'md' | 'lg'
  initialShowText = false,
  disableToggle = false,
  onClickOverride
}) {
  const [showText, setShowText] = useState(initialShowText);
  const [imgError, setImgError] = useState(false);

  const baseUrl = import.meta.env.BASE_URL || './';
  const src = card?.slug ? `${baseUrl}assets/cards/${card.slug}.png` : '';
  const accent = COST_COLORS[card?.cost] || '#d4af37';

  const handleClick = (e) => {
    if (onClickOverride) {
      onClickOverride(e);
      return;
    }
    if (!imgError && !disableToggle) {
      setShowText((prev) => !prev);
    }
  };

  if (imgError || !src) {
    return (
      <div
        className={`icard icard-${size} icard-no-art is-text-open`}
        style={{ '--card-accent': accent }}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleClick(e);
        }}
      >
        <div className="icard-text-overlay icard-text-direct">
          <div className="icard-text-head">
            <strong>{card?.name}</strong>
            <span className="icard-text-cost">Custo {card?.cost ?? 0}</span>
          </div>
          <div className="icard-text-body">
            {card?.condition && (
              <p>
                <span>CONDIÇÃO:</span> {card.condition}
              </p>
            )}
            <p>
              <span>EFEITO:</span> {card?.effect}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`icard icard-${size} ${showText ? 'is-text-open' : ''}`}
      style={{ '--card-accent': accent }}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleClick(e);
      }}
      title="Clique para alternar entre imagem PNG e texto da carta"
    >
      <img
        className="icard-img"
        src={src}
        alt={card?.name || 'Carta'}
        draggable={false}
        onError={() => {
          setImgError(true);
          setShowText(true);
        }}
      />

      <span className="icard-cost" style={{ backgroundColor: accent }}>
        {card?.cost ?? 0}
      </span>

      {!showText && !disableToggle && (
        <span className="icard-tap-hint">Toque p/ texto</span>
      )}

      {showText && (
        <div className="icard-text-overlay">
          <div className="icard-text-head">
            <strong>{card?.name}</strong>
            <span className="icard-text-cost">Custo {card?.cost ?? 0}</span>
          </div>
          <div className="icard-text-body">
            {card?.condition && (
              <p>
                <span>CONDIÇÃO:</span> {card.condition}
              </p>
            )}
            <p>
              <span>EFEITO:</span> {card?.effect}
            </p>
          </div>
          {!disableToggle && (
            <span className="icard-text-foot">Toque novamente p/ ver arte</span>
          )}
        </div>
      )}
    </div>
  );
}