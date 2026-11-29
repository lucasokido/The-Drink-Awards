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
  const src = `${baseUrl}assets/cards/${card.slug}.png`;
  const accent = COST_COLORS[card.cost] || '#d4af37';

  const handleClick = (e) => {
    if (onClickOverride) {
      onClickOverride(e);
      return;
    }
    if (!disableToggle) {
      setShowText((prev) => !prev);
    }
  };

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
      {/* Camada da Arte PNG */}
      {!imgError ? (
        <img
          className="icard-img"
          src={src}
          alt={card.name}
          draggable={false}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="icard-fallback">
          <span className="icard-kicker">TGA CARD</span>
          <strong className="icard-fallback-title">{card.name}</strong>
          <small className="icard-fallback-path">{card.slug}.png</small>
        </div>
      )}

      {/* Badge de custo */}
      <span className="icard-cost" style={{ backgroundColor: accent }}>
        {card.cost}
      </span>

      {/* Indicador discreto de clique para ler */}
      {!showText && !disableToggle && (
        <span className="icard-tap-hint">Toque p/ texto</span>
      )}

      {/* Sobreposição de Texto (revelada ao clicar na carta) */}
      {showText && (
        <div className="icard-text-overlay">
          <div className="icard-text-head">
            <strong>{card.name}</strong>
            <span className="icard-text-cost">Custo {card.cost}</span>
          </div>
          <div className="icard-text-body">
            <p>
              <span>CONDIÇÃO:</span> {card.condition}
            </p>
            <p>
              <span>EFEITO:</span> {card.effect}
            </p>
          </div>
          <span className="icard-text-foot">Toque novamente p/ ver arte</span>
        </div>
      )}
    </div>
  );
}