import React, { useState } from 'react';

export default function RoomHud({
  state,
  me,
  isOwner,
  sidebarOpen,
  onExit,
  onOpenDeck,
  onOpenSidebar
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(state.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <header className="wb-top-hud">
      <div className="hud-group">
        <button
          type="button"
          className="hud-icon-btn leave-btn"
          onClick={onExit}
          title="Sair da sala"
          aria-label="Sair da sala"
        >
          ✕
        </button>
        <button
          type="button"
          className="hud-pill code-pill"
          onClick={handleCopyCode}
          title="Copiar código da sala"
        >
          <span>SALA</span>
          <strong>{state.code}</strong>
          <small>{copied ? '✓' : '⧉'}</small>
        </button>
        <div className="hud-pill" title="Jogadores na sala">
          👥 <strong>{state.players.length}</strong>
        </div>
        <div className="hud-pill" title="Seus acertos no bolão">
          🏆 <strong>{me?.correctPicks ?? 0}</strong>
        </div>
        <div className="hud-pill" title="Seus shots tomados">
          🥃 <strong>{me?.shots ?? 0}</strong>
        </div>
      </div>

      <div className="hud-group">
        <div className="hud-pill subtle" title="Cartas padrão por mão">
          Mão: <strong>{state.defaultHandSize}🃏</strong>
        </div>
        <div className="hud-pill subtle" title="Limite de marcas para estourar">
          Limite: <strong>{state.maxMarks}♥</strong>
        </div>
        {isOwner && (
          <button
            type="button"
            className="hud-pill owner-pill"
            onClick={onOpenDeck}
          >
            👑 Baralho ({state.totalConfiguredCards})
          </button>
        )}
        {!sidebarOpen && (
          <button
            type="button"
            className="hud-icon-btn"
            onClick={onOpenSidebar}
            title="Abrir Placar, Histórico e Controles"
          >
            ❮
          </button>
        )}
      </div>
    </header>
  );
}