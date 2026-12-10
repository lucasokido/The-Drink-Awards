import React, { useRef, useState } from 'react';

const COST_COLORS = {
  0: '#22c55e',
  1: '#3b82f6',
  2: '#f59e0b',
  3: '#ef4444'
};

const DRAG_PLAY_THRESHOLD_Y = -95; // px para cima necessários para jogar
const CLICK_MAX_DIST = 10;

function HandCardVisual({ card }) {
  const [imgError, setImgError] = useState(false);
  const baseUrl = import.meta.env.BASE_URL || './';
  const src = card?.slug ? `${baseUrl}assets/cards/${card.slug}.png` : '';
  const accent = COST_COLORS[card?.cost] || '#eab308';

  return (
    <div className="fan-card-surface" style={{ '--card-accent': accent }}>
      {!imgError && src ? (
        <img
          src={src}
          alt={card.name}
          draggable={false}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="fan-card-fallback fan-card-info-layout">
          <div className="fan-card-header">
            <strong className="fan-card-title">{card.name}</strong>
          </div>
          <div className="fan-card-rules">
            {card.condition && (
              <p className="fan-card-line">
                <span className="fan-card-label-tag">Condição:</span> {card.condition}
              </p>
            )}
            {card.effect && (
              <p className="fan-card-line">
                <span className="fan-card-label-tag">Efeito:</span> {card.effect}
              </p>
            )}
          </div>
        </div>
      )}
      <span className="fan-card-cost" style={{ backgroundColor: accent }}>
        {card.cost}
      </span>
      {!imgError && src && <span className="fan-card-label">{card.name}</span>}
    </div>
  );
}

export default function PlayerHandFan({
  cards = [],
  playedThisRound = false,
  disabled = false,
  busy = false,
  onPlayCard,
  onInspectCard
}) {
  const [dragState, setDragState] = useState(null);
  // dragState: { instanceId, dx, dy, readyToPlay }
  const startRef = useRef({
    instanceId: null,
    card: null,
    x: 0,
    y: 0,
    time: 0,
    moved: false
  });

  const canPlayNow = !playedThisRound && !disabled && !busy;

  const handlePointerDown = (e, card) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = {
      instanceId: card.instanceId,
      card,
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      moved: false
    };
    setDragState({
      instanceId: card.instanceId,
      dx: 0,
      dy: 0,
      readyToPlay: false
    });
  };

  const handlePointerMove = (e) => {
    if (!startRef.current.instanceId) return;
    const rawDx = e.clientX - startRef.current.x;
    const rawDy = e.clientY - startRef.current.y;

    if (Math.hypot(rawDx, rawDy) > CLICK_MAX_DIST) {
      startRef.current.moved = true;
    }

    // Se já jogou nesta rodada, aplica resistência elástica mas continua permitindo clicar p/ inspecionar
    const dx = canPlayNow ? rawDx : rawDx * 0.25;
    const dy = canPlayNow ? Math.min(36, rawDy) : Math.max(-44, Math.min(20, rawDy * 0.25));
    const readyToPlay = canPlayNow && dy <= DRAG_PLAY_THRESHOLD_Y;

    setDragState({
      instanceId: startRef.current.instanceId,
      dx,
      dy,
      readyToPlay
    });
  };

  const handlePointerUp = (e) => {
    if (!startRef.current.instanceId) return;
    const { card, x, y, time, moved } = startRef.current;

    const dx = e.clientX - x;
    const dy = e.clientY - y;
    const dist = Math.hypot(dx, dy);
    const elapsed = Math.max(1, Date.now() - time);
    const velocityY = dy / elapsed; // negativo = deslize rápido para cima

    startRef.current.instanceId = null;
    setDragState(null);

    // 1) Clique / Toque curto -> abre modal de análise detalhada da carta
    if (!moved && dist <= CLICK_MAX_DIST) {
      onInspectCard?.(card);
      return;
    }

    // 2) Arraste ou flick para cima -> joga a carta
    const isUpwardFlick = dy <= -52 && velocityY <= -0.55;
    if (canPlayNow && (dy <= DRAG_PLAY_THRESHOLD_Y || isUpwardFlick)) {
      onPlayCard?.(card);
    }
  };

  const total = cards.length;
  const isDraggingAny = Boolean(dragState && startRef.current.moved);
  const isReadyToDrop = Boolean(dragState?.readyToPlay);

  return (
    <div className="player-hand-stage">
      {/* Indicador flutuante ao arrastar uma carta para cima */}
      {isDraggingAny && (
        <div
          className={`drag-play-zone ${
            !canPlayNow ? 'blocked' : isReadyToDrop ? 'ready' : ''
          }`}
        >
          {!canPlayNow
            ? 'Limite de 1 carta por rodada atingido'
            : isReadyToDrop
              ? '✨ Solte agora para jogar na mesa!'
              : '⬆ Arraste para cima para jogar'}
        </div>
      )}

      {total === 0 ? (
        <div className="empty-hand-badge">Sem cartas na mão</div>
      ) : (
        <div className="player-hand-fan" style={{ '--hand-count': total }}>
          {cards.map((card, idx) => {
            const centerOffset = idx - (total - 1) / 2;
            const baseAngle = centerOffset * (total > 4 ? 5.5 : 8);
            const baseLift = Math.abs(centerOffset) * (total > 4 ? 5 : 8);

            const isDraggingThis = dragState?.instanceId === card.instanceId;
            const style = isDraggingThis
              ? {
                  '--base-rot': '0deg',
                  '--base-y': '0px',
                  transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.08)`,
                  zIndex: 80
                }
              : {
                  '--base-rot': `${baseAngle.toFixed(1)}deg`,
                  '--base-y': `${baseLift.toFixed(1)}px`,
                  zIndex: idx + 1
                };

            return (
              <div
                key={card.instanceId}
                className={[
                  'fan-card-slot',
                  isDraggingThis ? 'is-dragging' : '',
                  isDraggingThis && dragState.readyToPlay ? 'is-ready-drop' : '',
                  !canPlayNow ? 'is-locked-round' : ''
                ].join(' ')}
                style={style}
                role="button"
                tabIndex={0}
                aria-label={`${card.name}, custo ${card.cost}. Clique para analisar ou arraste para cima para jogar.`}
                onPointerDown={(e) => handlePointerDown(e, card)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onInspectCard?.(card);
                  }
                }}
              >
                <HandCardVisual card={card} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}