import React from 'react';
import InteractiveCard from './InteractiveCard.jsx';
import { getAvatarEmoji } from '../data/avatars.js';

export default function PlayerInspectModal({
  player,
  maxMarks,
  isMe,
  isOwner,
  revealHands,
  busy,
  onClose,
  onOwnerMarks,
  onOwnerStats,
  onOwnerKick
}) {
  if (!player) return null;

  const canInspectCards = Boolean(player.hand && (revealHands || isMe));
  const buffs = Array.isArray(player.buffs) ? player.buffs : [];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="inspect-modal" onClick={(e) => e.stopPropagation()}>
        <div className="inspect-header">
          <div className="inspect-identity">
            <div
              className="inspect-avatar"
              style={{ backgroundColor: player.avatar?.bg || '#2563eb' }}
            >
              {getAvatarEmoji(player.avatar?.iconId)}
            </div>
            <div>
              <h3>
                {player.name}{' '}
                {player.isOwner && <span className="mini-badge gold">Dono</span>}
                {isMe && <span className="mini-badge">Você</span>}
              </h3>
              <p className="muted">
                Marcas: <strong>{player.marks}/{maxMarks}</strong> • Shots:{' '}
                <strong>{player.shots}</strong> • Bolão:{' '}
                <strong>{player.correctPicks}</strong>
              </p>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Efeitos / Buffs ativos e carta responsável */}
        {buffs.length > 0 && (
          <div className="inspect-section inspect-buffs-box">
            <div className="inspect-section-head">
              <h4>Efeitos Ativos ({buffs.length})</h4>
              <span className="muted">Carta responsável pelo efeito</span>
            </div>

            <div className="inspect-buffs-list">
              {buffs.map((buff) => {
                const sourceCard = {
                  id: buff.cardId,
                  slug: buff.slug || buff.cardId?.replaceAll('_', '-'),
                  name: buff.cardName,
                  cost: 0,
                  category: 'Efeito Ativo',
                  condition: 'Ativado na partida',
                  effect: buff.description || buff.label
                };

                return (
                  <div key={buff.id} className="inspect-buff-item">
                    <InteractiveCard card={sourceCard} size="sm" />
                    <div className="inspect-buff-meta">
                      <span className="buff-source-pill">Carta: {buff.cardName}</span>
                      <strong>{buff.label}</strong>
                      <p className="muted">{buff.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Cartas do jogador */}
        <div className="inspect-section">
          <div className="inspect-section-head">
            <h4>Cartas na Mão ({player.handCount})</h4>
            {canInspectCards && player.hand.length > 0 && (
              <span className="muted">Clique em uma carta para revelar o texto</span>
            )}
          </div>

          {player.handCount === 0 ? (
            <p className="muted">Este jogador não tem cartas na mão.</p>
          ) : !canInspectCards ? (
            <div className="hidden-cards-preview">
              {Array.from({ length: player.handCount }).map((_, idx) => (
                <div key={idx} className="hidden-card-large">
                  <span>🟥</span>
                  <small>Oculta</small>
                </div>
              ))}
              <p className="muted">
                As cartas ficam ocultas até o Fim do Ciclo ou até o Dono revelá-las.
              </p>
            </div>
          ) : (
            <div className="inspect-cards-grid">
              {player.hand.map((card) => (
                <InteractiveCard key={card.instanceId} card={card} size="md" />
              ))}
            </div>
          )}
        </div>

        {/* Controles rápidos exclusivos do Dono sobre este jogador */}
        {isOwner && (
          <div className="inspect-owner-box">
            <h4>Ajustes do Dono ({player.name})</h4>
            <div className="inspect-owner-actions">
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={busy}
                onClick={() => onOwnerMarks(player.id, { delta: -1 })}
              >
                −1 Marca
              </button>
              <button
                type="button"
                className="btn-warn btn-sm"
                disabled={busy}
                onClick={() => onOwnerMarks(player.id, { delta: 1 })}
              >
                +1 Marca
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={busy}
                onClick={() => onOwnerMarks(player.id, { value: 0 })}
              >
                Zerar Marcas
              </button>
              <button
                type="button"
                className="btn-ok btn-sm"
                disabled={busy}
                onClick={() => onOwnerStats(player.id, { correctDelta: 1 })}
              >
                +1 Acerto Bolão
              </button>
              <button
                type="button"
                className="btn-danger btn-sm"
                disabled={busy}
                onClick={() => onOwnerStats(player.id, { shotsDelta: 1 })}
              >
                +1 Shot
              </button>
              {!isMe && onOwnerKick && (
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  disabled={busy}
                  onClick={() => onOwnerKick(player.id)}
                >
                  Expulsar
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}