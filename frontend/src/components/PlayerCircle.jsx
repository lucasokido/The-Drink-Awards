import React, { useMemo } from 'react';
import { getAvatarEmoji } from '../data/avatars.js';

const MAX_DRAWN_OPPONENT_CARDS = 7;

function OpponentCardFace({ card, revealed }) {
  if (!revealed || !card) {
    return (
      <div className="opp-card-back">
        <span className="opp-card-oval">TGA</span>
      </div>
    );
  }

  const baseUrl = import.meta.env.BASE_URL || './';
  const src = `${baseUrl}assets/cards/${card.slug}.png`;

  return (
    <div className={`opp-card-front cost-${card.cost}`}>
      <img
        src={src}
        alt={card.name}
        draggable={false}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <span className="opp-card-front-cost">{card.cost}</span>
    </div>
  );
}

function OpponentCardFan({ player, revealHands, tiltDeg }) {
  const count = player.handCount || 0;
  if (count === 0) {
    return <div className="opp-empty-hand">0 cartas</div>;
  }

  const drawnCount = Math.min(count, MAX_DRAWN_OPPONENT_CARDS);
  const extraCount = count - drawnCount;
  const revealed = Boolean(revealHands && player.hand);
  const cardsToDraw = revealed
    ? player.hand.slice(0, drawnCount)
    : Array.from({ length: drawnCount }, (_, i) => ({ instanceId: `h-${i}` }));

  return (
    <div
      className="opp-fan-container"
      style={{ '--fan-tilt': `${tiltDeg}deg` }}
      title={
        revealed
          ? `${count} carta(s) reveladas — clique em ${player.name} para ampliar`
          : `${count} carta(s) ocultas`
      }
    >
      {/* Fileira principal de cartas sobrepostas */}
      <div className="opp-fan-row">
        {cardsToDraw.map((card, idx) => (
          <div
            key={card.instanceId}
            className="opp-card-item"
            style={{ zIndex: idx + 1 }}
          >
            <OpponentCardFace card={card} revealed={revealed} />
          </div>
        ))}
        {extraCount > 0 && <span className="opp-card-extra">+{extraCount}</span>}
      </div>

      {/* Reflexo suave na superfície da mesa */}
      <div className="opp-fan-reflection" aria-hidden="true">
        {cardsToDraw.map((card, idx) => (
          <div
            key={`ref-${card.instanceId}`}
            className="opp-card-item"
            style={{ zIndex: idx + 1 }}
          >
            <OpponentCardFace card={card} revealed={revealed} />
          </div>
        ))}
      </div>
    </div>
  );
}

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
  roundModifiers = [],
  autoResolveCycle,
  maxMarks,
  deckCount,
  discardCount,
  revealHands,
  onSelectPlayer,
  onStepRound,
  onToggleCategory
}) {
  const { mePlayer, opponents } = useMemo(() => {
    const meIdx = players.findIndex((p) => p.id === myId);
    if (meIdx === -1) return { mePlayer: null, opponents: players };
    const rotated = [...players.slice(meIdx + 1), ...players.slice(0, meIdx)];
    return { mePlayer: players[meIdx], opponents: rotated };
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

  // Distribui oponentes no arco superior/lateral, deixando a base livre para o leque da mão
  const getOpponentLayout = (index, total) => {
    if (total === 1) {
      return { angleDeg: -90, tiltDeg: 0, side: 'top' };
    }
    if (total === 2) {
      const deg = index === 0 ? -145 : -35;
      return {
        angleDeg: deg,
        tiltDeg: index === 0 ? -16 : 16,
        side: index === 0 ? 'left' : 'right'
      };
    }
    if (total === 3) {
      const presets = [
        { angleDeg: -175, tiltDeg: -22, side: 'left' },
        { angleDeg: -90, tiltDeg: 0, side: 'top' },
        { angleDeg: -5, tiltDeg: 22, side: 'right' }
      ];
      return presets[index];
    }

    const startDeg = -188;
    const endDeg = 8;
    const angleDeg = startDeg + (index / (total - 1)) * (endDeg - startDeg);
    const tiltDeg = Math.round(((angleDeg + 90) / 90) * 20);
    const side = angleDeg < -120 ? 'left' : angleDeg > -60 ? 'right' : 'top';
    return { angleDeg, tiltDeg, side };
  };

  const renderMarks = (player) => {
    const renderPips = maxMarks <= 8;
    return (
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
    );
  };

  const renderBuffBadge = (player) => {
    const buffs = Array.isArray(player.buffs) ? player.buffs : [];
    if (buffs.length === 0) return null;
    const primary = buffs[0];
    return (
      <span
        className="buff-aura-badge"
        title={`Sob efeito de "${primary.cardName}"${
          buffs.length > 1 ? ` (+${buffs.length - 1})` : ''
        } — clique para inspecionar`}
      >
        ✦ {primary.cardName}
        {buffs.length > 1 ? ` +${buffs.length - 1}` : ''}
      </span>
    );
  };

  const meBuffs = Array.isArray(mePlayer?.buffs) ? mePlayer.buffs : [];
  const meHasBuff = meBuffs.length > 0;
  const meIsDanger = Boolean(mePlayer && maxMarks > 1 && mePlayer.marks >= maxMarks - 1);

  return (
    <div className="arena-circle-stage">
      {/* Anéis luminosos da mesa */}
      <div className="arena-ring outer" />
      <div className="arena-ring inner" />

      {/* Monte de compras em perspectiva no quadrante superior esquerdo */}
      <div className="table-deck-pile" title={`${deckCount} carta(s) restantes no monte`}>
        <div className="deck-stack-3d">
          <div className="opp-card-back">
            <span className="opp-card-oval">TGA</span>
          </div>
        </div>
        <span className="deck-pile-count">{deckCount}</span>
      </div>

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

        {/* Modificadores ativos na rodada (ex.: Amplificador, Língua presa, Dublagem) */}
        {Array.isArray(roundModifiers) && roundModifiers.length > 0 && (
          <div className="round-modifiers-strip">
            {roundModifiers.map((mod) => (
              <span
                key={mod.id}
                className="round-mod-chip"
                title={`${mod.cardName}: ${mod.description || mod.label}`}
              >
                ⚡ {mod.cardName} — {mod.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Oponentes ao redor da mesa com leque de cartas + perfil compacto */}
      {opponents.map((player, index) => {
        const { angleDeg, tiltDeg, side } = getOpponentLayout(index, opponents.length);
        const rad = (angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const isDanger = maxMarks > 1 && player.marks >= maxMarks - 1;
        const hasBuff = Array.isArray(player.buffs) && player.buffs.length > 0;

        return (
          <button
            key={player.id}
            type="button"
            className={[
              'player-node',
              `side-${side}`,
              isDanger ? 'is-danger' : '',
              hasBuff ? 'has-active-buff' : '',
              player.playedThisRound ? 'has-played' : ''
            ].join(' ')}
            style={{
              '--cos': cos.toFixed(4),
              '--sin': sin.toFixed(4)
            }}
            onClick={() => onSelectPlayer(player.id)}
          >
            <div className="uno-profile-card">
              <div className="uno-name-bar">
                {player.isOwner && <span className="crown-inline">👑</span>}
                <span className="truncate">{player.name}</span>
              </div>

              <div className="uno-avatar-row">
                <div className="pnode-avatar-wrap">
                  {renderBuffBadge(player)}
                  {isDanger && <span className="danger-flame" aria-hidden="true" />}
                  <div
                    className="pnode-avatar square"
                    style={{ backgroundColor: player.avatar?.bg || '#2563eb' }}
                  >
                    <span className="pnode-emoji">
                      {getAvatarEmoji(player.avatar?.iconId)}
                    </span>
                  </div>
                  <span className="pnode-side-badge" title="Acertos no bolão">
                    {player.correctPicks}
                  </span>
                  {player.roundVote && (
                    <span
                      className={`pnode-vote-badge ${player.roundVote}`}
                      title={
                        player.roundVote === 'correct'
                          ? 'Marcou: Acertei'
                          : 'Marcou: Errei'
                      }
                    >
                      {player.roundVote === 'correct' ? '✓' : '✕'}
                    </span>
                  )}
                </div>

                <div className="uno-card-counter" title={`${player.handCount} carta(s) na mão`}>
                  <span className="uno-counter-icon" aria-hidden="true" />
                  <strong>{player.handCount}</strong>
                </div>
              </div>

              {renderMarks(player)}
            </div>

            <OpponentCardFan
              player={player}
              revealHands={revealHands}
              tiltDeg={tiltDeg}
            />
          </button>
        );
      })}

      {/* Perfil do Jogador Local ancorado no canto inferior esquerdo */}
      {mePlayer && (
        <button
          type="button"
          className={`me-corner-card ${meIsDanger ? 'is-danger' : ''} ${
            meHasBuff ? 'has-active-buff' : ''
          }`}
          onClick={() => onSelectPlayer(mePlayer.id)}
          title="Clique para ver detalhes do seu perfil e efeitos ativos"
        >
          <div className="uno-name-bar is-me">
            {mePlayer.isOwner && <span className="crown-inline">👑</span>}
            <span className="truncate">{mePlayer.name}</span>
          </div>

          <div className="uno-avatar-row">
            <div className="pnode-avatar-wrap">
              {renderBuffBadge(mePlayer)}
              {meIsDanger && <span className="danger-flame" aria-hidden="true" />}
              <div
                className="pnode-avatar square"
                style={{ backgroundColor: mePlayer.avatar?.bg || '#2563eb' }}
              >
                <span className="pnode-emoji">
                  {getAvatarEmoji(mePlayer.avatar?.iconId)}
                </span>
              </div>
              <span className="pnode-side-badge" title="Acertos no bolão">
                {mePlayer.correctPicks}
              </span>
              {mePlayer.roundVote && (
                <span
                  className={`pnode-vote-badge ${mePlayer.roundVote}`}
                  title={
                    mePlayer.roundVote === 'correct'
                      ? 'Você marcou: Acertei'
                      : 'Você marcou: Errei'
                  }
                >
                  {mePlayer.roundVote === 'correct' ? '✓' : '✕'}
                </span>
              )}
            </div>

            <div className="uno-card-counter" title={`${mePlayer.handCount} carta(s) na sua mão`}>
              <span className="uno-counter-icon" aria-hidden="true" />
              <strong>{mePlayer.handCount}</strong>
            </div>
          </div>

          {renderMarks(mePlayer)}
        </button>
      )}
    </div>
  );
}