import React from 'react';

export default function RoomBottomDock({
  state,
  me,
  busy,
  onToggleVote
}) {
  const isImportantRound = state.roundCategory === 'important';
  const myVote = me?.roundVote || null;
  const votedCount = state.players.filter((p) => p.roundVote !== null).length;
  const allReady = votedCount === state.players.length && state.players.length > 0;
  const disabled = busy || state.status === 'finished';

  return (
    <footer className="wb-bottom-dock">
      <div className="dock-outcomes">
        <div
          className="vote-toggle-group"
          role="radiogroup"
          aria-label="Escolha da rodada (aplicada ao avançar)"
        >
          <button
            type="button"
            role="radio"
            aria-checked={myVote === 'correct'}
            className={`vote-toggle-opt hit ${myVote === 'correct' ? 'selected' : ''}`}
            disabled={disabled}
            onClick={() => onToggleVote('correct')}
            title="Marcar Acertei (aplicado quando o Dono avançar a rodada)"
          >
            ✓ Acertei
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={myVote === 'miss'}
            className={`vote-toggle-opt miss ${myVote === 'miss' ? 'selected' : ''}`}
            disabled={disabled}
            onClick={() => onToggleVote('miss')}
            title={
              isImportantRound
                ? 'Marcar Errei (‼️ 1 shot ao avançar a rodada)'
                : 'Marcar Errei (⭕ +1 marca ao avançar a rodada)'
            }
          >
            ✕ Errei <span className="vote-cat-tag">{isImportantRound ? '‼️' : '⭕'}</span>
          </button>
        </div>

        <span
          className={`vote-progress-pill ${allReady ? 'all-ready' : ''}`}
          title="Jogadores que já marcaram Acertei ou Errei nesta rodada"
        >
          {votedCount}/{state.players.length} prontos
        </span>
      </div>

      <span className="dock-gesture-hint">
        Resultado aplicado ao avançar a rodada • ⬆ Arraste carta p/ jogar
      </span>

      <div className="dock-status">
        <span className={`status-chip ${me?.playedThisRound ? 'used' : 'ready'}`}>
          {me?.playedThisRound ? 'Carta usada' : '1 carta livre'}
        </span>
      </div>
    </footer>
  );
}