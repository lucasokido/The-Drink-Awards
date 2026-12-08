import React, { useEffect, useState } from 'react';
import { getAvatarEmoji } from '../data/avatars.js';

export default function TargetSelectModal({
  card,
  candidates = [],
  busy = false,
  onConfirm,
  onCancel
}) {
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    setSelectedId(null);
  }, [card?.instanceId]);

  if (!card) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-modal-title"
      onClick={onCancel}
    >
      <div
        className="target-select-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="target-select-header">
          <div>
            <span className="target-select-kicker">
              ALVO ÚNICO • {card.name.toUpperCase()}
            </span>
            <h3 id="target-modal-title">Escolha um jogador</h3>
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cancelar seleção de alvo"
          >
            ✕
          </button>
        </div>

        <p className="muted target-select-effect">{card.effect}</p>

        {candidates.length === 0 ? (
          <div className="target-empty-state">
            Nenhum jogador disponível para este alvo.
          </div>
        ) : (
          <div className="target-candidates-grid" role="radiogroup" aria-label="Jogadores">
            {candidates.map((player) => {
              const isSelected = selectedId === player.id;
              return (
                <button
                  key={player.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`target-player-tile ${isSelected ? 'is-selected' : ''}`}
                  disabled={busy}
                  onClick={() => setSelectedId(player.id)}
                >
                  <div
                    className="target-player-avatar"
                    style={{ backgroundColor: player.avatar?.bg || '#2563eb' }}
                  >
                    <span>{getAvatarEmoji(player.avatar?.iconId)}</span>
                  </div>
                  <span className="target-player-name">{player.name}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="target-select-actions">
          <button
            type="button"
            className="target-btn-cancel"
            disabled={busy}
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="target-btn-confirm"
            disabled={busy || !selectedId}
            onClick={() => selectedId && onConfirm?.(selectedId)}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}