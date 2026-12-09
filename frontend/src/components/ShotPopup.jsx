import React, { useRef, useState } from 'react';

const SWIPE_THRESHOLD = 100;

export default function ShotPopup({ alertData, onDismiss }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(false);

  const startRef = useRef({ x: 0, y: 0, time: 0 });

  if (!alertData) return null;

  const dismissAnimated = (dirX = 0, dirY = -1) => {
    setExiting(true);
    setOffset({ x: dirX * 650, y: dirY * 650 });
    setTimeout(() => onDismiss(), 240);
  };

  const handlePointerDown = (e) => {
    if (exiting || e.target.closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
  };

  const handlePointerMove = (e) => {
    if (!dragging || exiting) return;
    setOffset({
      x: e.clientX - startRef.current.x,
      y: e.clientY - startRef.current.y
    });
  };

  const handlePointerUp = (e) => {
    if (!dragging || exiting) return;
    setDragging(false);

    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    const dist = Math.hypot(dx, dy);
    const elapsed = Math.max(1, Date.now() - startRef.current.time);
    const velocity = dist / elapsed;

    if (dist > SWIPE_THRESHOLD || (velocity > 0.65 && dist > 40)) {
      dismissAnimated(dx / (dist || 1), dy / (dist || 1));
    } else {
      setOffset({ x: 0, y: 0 });
    }
  };

  const rotation = Math.max(-20, Math.min(20, offset.x * 0.08));
  const opacity = exiting ? 0 : Math.max(0.35, 1 - Math.hypot(offset.x, offset.y) / 420);

  return (
    <div className="played-popup-backdrop">
      <div
        className={`played-popup-stage ${dragging ? 'is-dragging' : ''} ${exiting ? 'is-exiting' : ''}`}
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${rotation}deg)`,
          opacity
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className="shot-card-popup">
          {alertData.round != null && alertData.cycle != null && (
            <span className="shot-kicker">
              RODADA {alertData.round} • CICLO {alertData.cycle}
            </span>
          )}

          <div className="shot-glass-icon" aria-hidden="true">🥃</div>

          <h2 className="shot-title">{alertData.title}</h2>

          <div className="shot-amount-badge">
            BEBA {alertData.shots} {alertData.shots === 1 ? 'SHOT' : 'SHOTS'}
          </div>

          <p className="shot-subtitle">{alertData.subtitle}</p>

          {alertData.leftoverCards?.length > 0 && (
            <div className="shot-cards-list">
              <span>Cartas não usadas:</span>
              <div className="shot-card-chips">
                {alertData.leftoverCards.map((name, idx) => (
                  <span key={idx} className="mini-badge">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-gold full-width"
            onClick={() => dismissAnimated(0, -1)}
          >
            Já bebi! (Fechar)
          </button>
        </div>

        <div className="played-popup-hint">
          <strong>Arraste para fora</strong> ou toque em &quot;Já bebi!&quot; para dispensar
        </div>
      </div>
    </div>
  );
}