import React, { useMemo } from 'react';
import { getAvatarEmoji } from '../data/avatars.js';

export default function PlayerCircle({
  players,
  myId,
  isOwner,
  busy,
  status,
  round,
  maxRounds,
  cycle,
  maxCycles,
  isCycleEndRound,
  roundCategory = 'quick',
  autoResolveCycle,
  maxMarks,
  deckCount,
  discardCount,
  revealHands,
  onSelectPlayer,
  onStepRound,
  onToggleCategory
}) {
  const orderedPlayers = useMemo(() => {
    const myIdx = players.findIndex((p) => p.id === myId);
    if (myIdx === -1) return players;
    return [...players.slice(myIdx), ...players.slice(0, myIdx)];
  }, [players, myId]);

  const progressPct = Math.min(100, (round / maxRounds) * 100);
  const circleRadius = 54;
  const circumference = 2 * Math.PI * circleRadius;
  const dashOffset = circumference - (progressPct / 100) * circumference;

  const canGoPrev = isOwner && !busy && round > 1;
  const canGoNext =
    isOwner &&
    !busy &&
    status !== 'finished' &&
    (round < maxRounds || (round === maxRounds && autoResolveCycle));

  const isImportant = roundCategory === 'important';
  const nextCategory = isImportant ? 'quick' : 'important';

  return (
    <div className="arena-circle-stage">
      <div className="arena-ring outer" />
      <div className="arena-ring inner" />

      {/* Núcleo Central: Setas do Dono + Contador de Rodada + Categoria (‼️ / ⭕) */}
      <div className="round-core-wrapper">
        <div className="round-core-hub">
          {isOwner && (
            <button
              type="button"
              className="round-arrow-btn prev"
              disabled={!canGoPrev}
              onClick={() => onStepRound(round - 1)}
              title="Voltar rodada"
              aria-label="Voltar rodada"
            >
              ⬅
            </button>
          )}

          <div className={`round-core ${isCycleEndRound ? 'cycle-alert' : ''}`}>
            <svg className="round-progress-svg" viewBox="0 0 128 128">
              <circle className="ring-track" cx="64" cy="64" r={circleRadius} />
              <circle
                className="ring-fill"
                cx="64"
                cy="64"
                r={circleRadius}
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="round-core-content">
              <span className="round-kicker">RODADA</span>
              <strong className="round-number">
                {round}
                <small>/{maxRounds}</small>
              </strong>
              <span className="cycle-tag">
                CICLO {cycle}/{maxCycles}
              </span>
              <div className="core-deck-pills">
                <span title="Cartas no monte">🂠 {deckCount}</span>
                <span title="Descarte">♻ {discardCount}</span>
              </div>
            </div>
          </div>

          {isOwner && (
            <button
              type="button"
              className="round-arrow-btn next"
              disabled={!canGoNext}
              onClick={() => onStepRound(round + 1)}
              title={
                round === maxRounds && autoResolveCycle
                  ? 'Resolver Ciclo 6 e encerrar partida'
                  : 'Avançar rodada'
              }
              aria-label="Avançar rodada"
            >
              ➡
            </button>
          )}
        </div>

        {/* Badge / Toggle da Categoria da Rodada (‼️ Importante ou ⭕ Rápida) */}
        {isOwner ? (
          <button
            type="button"
            className={`round-cat-pill owner-clickable ${isImportant ? 'important' : 'quick'}`}
            disabled={busy || status === 'finished'}
            onClick={() => onToggleCategory?.(nextCategory)}
            title="Clique para alternar entre Categoria Importante (‼️ = 1 shot) e Rápida (⭕ = +1 marca)"
          >
            <span className="cat-icon">{isImportant ? '‼️' : '⭕'}</span>
            <span>{isImportant ? 'Importante' : 'Rápida'}</span>
            <small>⇄</small>
          </button>
        ) : (
          <div
            className={`round-cat-pill ${isImportant ? 'important' : 'quick'}`}
            title={isImportant ? 'Erro nesta rodada = 1 shot' : 'Erro nesta rodada = +1 marca'}
          >
            <span className="cat-icon">{isImportant ? '‼️' : '⭕'}</span>
            <span>{isImportant ? 'Importante' : 'Rápida'}</span>
          </div>
        )}
      </div>

      {/* Jogadores distribuídos em círculo */}
      {orderedPlayers.map((player, index) => {
        const total = orderedPlayers.length;
        const angle = Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, total);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const isMe = player.id === myId;
        const isDanger = maxMarks > 1 && player.marks >= maxMarks - 1;
        const cardsRevealedForPlayer = Boolean(player.hand && (revealHands || isMe));
        const renderPips = maxMarks <= 8;

        return (
          <button
            key={player.id}
            type="button"
            className={[
              'player-node',
              isMe ? 'is-me' : '',
              isDanger ? 'is-danger' : '',
              player.playedThisRound ? 'has-played' : ''
            ].join(' ')}
            style={{
              '--cos': cos.toFixed(4),
              '--sin': sin.toFixed(4)
            }}
            onClick={() => onSelectPlayer(player.id)}
          >
            <span className="pnode-name">
              {player.isOwner && <span className="crown-inline" title="Dono da Sala">👑</span>}
              {player.name}
            </span>

            <div className="pnode-avatar-wrap">
              {isDanger && <span className="danger-flame" aria-hidden="true" />}
              <div
                className="pnode-avatar"
                style={{ backgroundColor: player.avatar?.bg || '#2563eb' }}
              >
                <span className="pnode-emoji">
                  {getAvatarEmoji(player.avatar?.iconId)}
                </span>
              </div>
              <span className="pnode-side-badge" title="Acertos no bolão">
                {player.correctPicks}
              </span>
            </div>

            <div
              className="pnode-marks"
              title={`Marcas: ${player.marks}/${maxMarks} • Shots: ${player.shots}`}
            >
              {renderPips ? (
                Array.from({ length: maxMarks }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`mark-heart ${idx < player.marks ? 'filled' : 'empty'}`}
                  >
                    ♥
                  </span>
                ))
              ) : (
                <span className="mark-compact">
                  ♥ {player.marks}/{maxMarks}
                </span>
              )}
            </div>

            <div className="pnode-cards" title={`${player.handCount} carta(s) na mão`}>
              {player.handCount === 0 ? (
                <span className="pnode-no-cards">0 cartas</span>
              ) : cardsRevealedForPlayer ? (
                player.hand.map((card) => (
                  <span
                    key={card.instanceId}
                    className={`mini-card-chip revealed cost-${card.cost}`}
                    title={`${card.name} (clique no jogador para ampliar)`}
                  >
                    {card.cost}
                  </span>
                ))
              ) : (
                Array.from({ length: player.handCount }).map((_, idx) => (
                  <span key={idx} className="mini-card-chip hidden" aria-label="Carta oculta" />
                ))
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}