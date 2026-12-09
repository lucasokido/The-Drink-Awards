import React, { useRef, useState } from 'react';
import InteractiveCard from './InteractiveCard.jsx';
import { getAvatarEmoji } from '../data/avatars.js';

const SWIPE_THRESHOLD = 110;

export default function PlayedCardPopup({ playData, onDismiss }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [showText, setShowText] = useState(false);
  const [hasImage, setHasImage] = useState(true);

  const startRef = useRef({ x: 0, y: 0, time: 0, moved: false });

  if (!playData) return null;

  const baseUrl = import.meta.env.BASE_URL || './';
  const cardImgSrc = playData.card?.slug
    ? `${baseUrl}assets/cards/${playData.card.slug}.png`
    : '';

  const handlePointerDown = (e) => {
    if (exiting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      moved: false
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      startRef.current.moved = true;
    }
    setOffset({ x: dx, y: dy });
  };

  const handlePointerUp = (e) => {
    if (!dragging || exiting) return;
    setDragging(false);

    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    const dist = Math.hypot(dx, dy);
    const elapsed = Math.max(1, Date.now() - startRef.current.time);
    const velocity = dist / elapsed;

    if (!startRef.current.moved && dist < 10) {
      if (hasImage) {
        setShowText((prev) => !prev);
      }
      setOffset({ x: 0, y: 0 });
      return;
    }

    if (dist > SWIPE_THRESHOLD || (velocity > 0.65 && dist > 40)) {
      setExiting(true);
      const normX = dx / (dist || 1);
      const normY = dy / (dist || 1);
      setOffset({ x: normX * 680, y: normY * 680 });
      setTimeout(() => {
        onDismiss();
      }, 240);
    } else {
      setOffset({ x: 0, y: 0 });
    }
  };

  const rotation = Math.max(-22, Math.min(22, offset.x * 0.08));
  const opacity = exiting ? 0 : Math.max(0.35, 1 - Math.hypot(offset.x, offset.y) / 420);

  return (
    <div className="played-popup-backdrop">
      {/* Verificação silenciosa da imagem para definir o comportamento sem exibir .png */}
      {cardImgSrc && (
        <img
          src={cardImgSrc}
          alt=""
          aria-hidden="true"
          style={{ display: 'none' }}
          onLoad={() => setHasImage(true)}
          onError={() => {
            setHasImage(false);
            setShowText(true);
          }}
        />
      )}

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
        <div className="played-popup-banner">
          <span
            className="mini-avatar-circle"
            style={{ backgroundColor: playData.playerAvatar?.bg || '#2563eb' }}
          >
            {getAvatarEmoji(playData.playerAvatar?.iconId)}
          </span>
          <div className="played-popup-meta">
            <strong>{playData.playerName}</strong> jogou <span>{playData.card.name}</span>
            {playData.targetName && <small> • Alvo: {playData.targetName}</small>}
          </div>
          {playData.exploded && (
            <span className="explode-pill">ESTOUROU! +1 SHOT</span>
          )}
        </div>

        <InteractiveCard
          key={`${playData.playId}-${hasImage ? showText : 'no-art'}`}
          card={playData.card}
          size="lg"
          initialShowText={!hasImage ? true : showText}
          disableToggle={!hasImage}
        />

        <div className="played-popup-hint">
          {hasImage ? (
            <>
              Toque na carta para {showText ? 'ver a arte' : 'ler o texto'} •{' '}
            </>
          ) : null}
          <strong>Arraste para fora</strong> para fechar
        </div>
      </div>
    </div>
  );
}