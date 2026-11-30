import React, { useState, useEffect } from 'react';

export default function OwnerPanel({
  state,
  busy,
  onSetRound,
  onUpdateSettings,
  onCommand,
  onOpenDeckSidebar
}) {
  const safeRound = Number(state?.round ?? 1);
  const safeCycle = Number(state?.cycle ?? 1);
  const safeMaxMarks = Number(state?.maxMarks ?? 5);
  const safeHandSize = Number(state?.defaultHandSize ?? 2);
  const safeAutoResolve = state?.autoResolveCycle ?? true;
  const safeDefaultCat = state?.defaultRoundCategory || 'quick';
  const safeTotalCards = Number(state?.totalConfiguredCards ?? 54);

  const [roundInput, setRoundInput] = useState(String(safeRound));
  const [maxMarksInput, setMaxMarksInput] = useState(String(safeMaxMarks));
  const [handSizeInput, setHandSizeInput] = useState(String(safeHandSize));

  useEffect(() => setRoundInput(String(safeRound)), [safeRound]);
  useEffect(() => setMaxMarksInput(String(safeMaxMarks)), [safeMaxMarks]);
  useEffect(() => setHandSizeInput(String(safeHandSize)), [safeHandSize]);

  return (
    <section className="owner-panel">
      <div className="panel-header">
        <h3>Controles do Dono</h3>
        <button
          type="button"
          className="btn-gold btn-sm"
          onClick={() => onOpenDeckSidebar?.()}
        >
          Baralho ({safeTotalCards})
        </button>
      </div>

      {/* Toggle: Resolver ciclo automaticamente */}
      <label className="toggle-row">
        <div>
          <strong>Resolver ciclo automaticamente</strong>
          <p className="muted">
            Aplica shots das cartas restantes e compra novas cartas ao mudar de ciclo
          </p>
        </div>
        <span className={`toggle-switch ${safeAutoResolve ? 'on' : ''}`}>
          <input
            type="checkbox"
            checked={Boolean(safeAutoResolve)}
            disabled={busy}
            onChange={(e) =>
              onUpdateSettings?.({ autoResolveCycle: e.target.checked })
            }
          />
          <span className="toggle-knob" />
        </span>
      </label>

      {/* Padrão de categoria ao iniciar cada nova rodada */}
      <div className="control-box">
        <label>Padrão das novas rodadas</label>
        <div className="default-cat-toggle">
          <button
            type="button"
            className={`default-cat-btn quick ${safeDefaultCat === 'quick' ? 'active' : ''}`}
            disabled={busy}
            onClick={() => onUpdateSettings?.({ defaultRoundCategory: 'quick' })}
          >
            ⭕ Rápida
          </button>
          <button
            type="button"
            className={`default-cat-btn important ${safeDefaultCat === 'important' ? 'active' : ''}`}
            disabled={busy}
            onClick={() => onUpdateSettings?.({ defaultRoundCategory: 'important' })}
          >
            ‼️ Importante
          </button>
        </div>
      </div>

      <div className="owner-grid">
        {/* Rodada */}
        <div className="control-box">
          <label>Rodada (1–30) • Ciclo {safeCycle}/6</label>
          <div className="inline-controls">
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy || safeRound <= 1}
              onClick={() => onSetRound?.(safeRound - 1)}
            >
              ⬅
            </button>
            <input
              type="number"
              min={1}
              max={30}
              value={roundInput}
              onChange={(e) => setRoundInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy}
              onClick={() => {
                const n = Number(roundInput);
                if (Number.isInteger(n)) onSetRound?.(n);
              }}
            >
              Ir
            </button>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={busy || safeRound >= 30}
              onClick={() => onSetRound?.(safeRound + 1)}
            >
              ➡
            </button>
          </div>
        </div>

        {/* Cartas padrão por mão */}
        <div className="control-box">
          <label>Cartas padrão por mão</label>
          <div className="inline-controls">
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy || safeHandSize <= 1}
              onClick={() =>
                onUpdateSettings?.({ defaultHandSize: Math.max(1, safeHandSize - 1) })
              }
            >
              −
            </button>
            <input
              type="number"
              min={1}
              max={10}
              value={handSizeInput}
              onChange={(e) => setHandSizeInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy || safeHandSize >= 10}
              onClick={() =>
                onUpdateSettings?.({ defaultHandSize: Math.min(10, safeHandSize + 1) })
              }
            >
              +
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy}
              onClick={() => {
                const n = Number(handSizeInput);
                if (Number.isInteger(n)) onUpdateSettings?.({ defaultHandSize: n });
              }}
            >
              OK
            </button>
          </div>
        </div>

        {/* Limite máximo de marcas */}
        <div className="control-box">
          <label>Limite Máximo de Marcas (Estouro)</label>
          <div className="inline-controls">
            <input
              type="number"
              min={1}
              max={20}
              value={maxMarksInput}
              onChange={(e) => setMaxMarksInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy}
              onClick={() => {
                const n = Number(maxMarksInput);
                if (Number.isInteger(n)) onUpdateSettings?.({ maxMarks: n });
              }}
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>

      {/* Comandos Especiais da Sala */}
      <div className="commands-bar">
        <button
          type="button"
          className={`btn-sm full-width ${state?.isCycleEndRound ? 'btn-danger' : 'btn-secondary'}`}
          disabled={busy}
          onClick={() => onCommand?.('resolve_end_of_cycle')}
        >
          {safeRound === 30
            ? 'Finalizar Ciclo 6 e Encerrar Jogo'
            : `Resolver Ciclo ${safeCycle} Agora (Shots + ${safeHandSize} cartas)`}
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('shuffle_hands_to_deck')}
        >
          Embaralhar Mãos no Monte
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('deal_to_all', { count: safeHandSize })}
        >
          Distribuir {safeHandSize} Cartas
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('deal_to_all', { count: 1 })}
        >
          +1 Carta p/ Todos
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('reshuffle_discard')}
        >
          Reembaralhar Descarte
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('reset_round_plays')}
        >
          Liberar Carta da Rodada
        </button>

        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={busy}
          onClick={() => onCommand?.('toggle_reveal_hands')}
        >
          {state?.revealHands ? 'Ocultar Mãos' : 'Revelar Mãos'}
        </button>

        <button
          type="button"
          className="btn-ghost btn-sm"
          disabled={busy}
          onClick={() => {
            if (window.confirm('Reiniciar toda a partida para a Rodada 1?')) {
              onCommand?.('restart_match');
            }
          }}
        >
          Reiniciar Partida
        </button>
      </div>
    </section>
  );
}